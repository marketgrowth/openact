import { test } from "node:test";
import assert from "node:assert/strict";
import { DatabaseSync } from "node:sqlite";
import { effectiveProjectRole } from "../apps/projects/src/shared/access.ts";
import { defineServerApp } from "../packages/core/src/server/apps.ts";
import { permissionRolesProblem, rolesWithPermission, type PermissionDef } from "../packages/core/src/shared/permissions.ts";
import { makeDeploy, migrationFiles, type Deploy, type Person } from "./harness/deploy.ts";

/*
 * The viewer role (docs/permissions.md): a viewer sees a company's work, never changes it, and can save a copy
 * to their own company. The tests call the real routes on an in-memory deploy.
 */

async function quietly<T>(f: () => Promise<T>): Promise<T> {
  const log = console.log;
  console.log = () => {};
  try {
    return await f();
  } finally {
    console.log = log;
  }
}

const roleOf = (d: Deploy, companyId: string, userId: string) =>
  d.one<{ role: string } | undefined>("SELECT role FROM company_members WHERE company_id = ? AND user_id = ?", companyId, userId)?.role;

async function company(d: Deploy, who: Person, name: string): Promise<string> {
  const r = await d.call(who, "POST", "/api/companies", { name });
  assert.equal(r.status, 201, r.text);
  return (r.json!.company as { id: string }).id;
}

/** Acme has two workspaces and a project in each, a task with a file, and a viewer in the default workspace. */
const setup = () =>
  quietly(async () => {
    const d = makeDeploy();
    const owner = d.person("owner@acme.test");
    const viewer = d.person("vera@else.test");
    const acme = await company(d, owner, "Acme");
    const other = ((await d.call(owner, "POST", `/api/companies/${acme}/workspaces`, { name: "Brand B" })).json!.workspace as { id: string }).id;
    const project = async (name: string, extra: object = {}) => {
      const r = await d.call(owner, "POST", "/api/projects", { name, companyId: acme, ...extra });
      assert.equal(r.status, 201, r.text);
      return r.json!.id as string;
    };
    const main = d.one<{ id: string }>("SELECT id FROM workspaces WHERE company_id = ? AND is_default = 1", acme).id;
    const open = await project("Launch plan", { workspaceId: main });
    const elsewhere = await project("Brand B plan", { workspaceId: other });
    const secret = await project("Secret plan", { workspaceId: main, visibility: "secret" });
    assert.equal((await d.call(owner, "POST", `/api/projects/${open}/tasks`, { title: "Write the brief", notes: "Two pages" })).status, 201);
    const task = d.one<{ id: string }>("SELECT id FROM tasks WHERE project_id = ?", open).id;
    const form = new FormData();
    form.set("file", new File(["file body"], "brief.txt", { type: "text/plain" }));
    assert.equal((await d.call(owner, "POST", `/api/tasks/${task}/attachments`, form)).status, 201);
    const attachment = d.one<{ id: string }>("SELECT id FROM attachments WHERE task_id = ?", task).id;
    await d.join(owner, acme, viewer, "viewer");
    return { d, owner, viewer, acme, main, other, open, elsewhere, secret, task, attachment };
  });

/** Everything a viewer could change in Acme. */
const snapshot = (d: Deploy, companyId: string) =>
  JSON.stringify([
    d.all("SELECT * FROM companies WHERE id = ?", companyId),
    d.all("SELECT * FROM company_members WHERE company_id = ? ORDER BY user_id", companyId),
    d.all("SELECT * FROM company_apps WHERE company_id = ?", companyId),
    d.all("SELECT * FROM company_invitations WHERE company_id = ?", companyId),
    d.all("SELECT * FROM workspaces WHERE company_id = ? ORDER BY id", companyId),
    d.all("SELECT * FROM projects WHERE company_id = ? ORDER BY id", companyId),
    ...["tasks", "board_columns", "attachments", "project_members", "invitations"].map((t) =>
      d.all(`SELECT * FROM ${t} WHERE project_id IN (SELECT id FROM projects WHERE company_id = ?)`, companyId)
    )
  ]);

test("a viewer sees the projects in their workspace, with tasks and files, and nothing outside it", async () => {
  const { d, viewer, acme, open, elsewhere, secret, attachment } = await setup();
  assert.equal(roleOf(d, acme, viewer.id), "viewer");
  const list = (await d.call(viewer, "GET", `/api/projects?company=${acme}`)).json!.projects as Array<{ id: string; role: string }>;
  assert.deepEqual(list.map((p) => [p.id, p.role]), [[open, "viewer"]]);
  const detail = await d.call(viewer, "GET", `/api/projects/${open}`);
  assert.equal(detail.status, 200);
  assert.match(detail.text, /Write the brief/);
  assert.equal(detail.json!.canCopy, true);
  assert.equal((await d.call(viewer, "GET", `/api/attachments/${attachment}`)).status, 200);
  assert.equal((await d.call(viewer, "GET", `/api/projects/${elsewhere}`)).status, 403, "another workspace");
  assert.equal((await d.call(viewer, "GET", `/api/projects/${secret}`)).status, 403, "a secret project");
  const ws = (await d.call(viewer, "GET", `/api/companies/${acme}/workspaces`)).json!.workspaces as unknown[];
  assert.equal(ws.length, 1, "only the workspace they are in");
  assert.equal((await d.call(viewer, "GET", `/api/projects?company=${acme}&workspace=all`)).json!.workspaceId !== null, true, "never all workspaces");
});

test("a viewer cannot change anything in the company", async () => {
  await quietly(async () => {
    const { d, owner, viewer, acme, main, other, open, task, attachment } = await setup();
    const column = d.one<{ id: string }>("SELECT id FROM board_columns WHERE project_id = ?", open).id;
    const file = () => {
      const f = new FormData();
      f.set("file", new File(["x"], "x.png", { type: "image/png" }));
      return f;
    };
    const before = snapshot(d, acme);
    const calls: Array<[string, string, unknown?]> = [
      ["POST", "/api/projects", { name: "Mine", companyId: acme }],
      ["PATCH", `/api/projects/${open}`, { name: "Mine" }],
      ["PATCH", `/api/projects/${open}`, { visibility: "secret" }],
      ["DELETE", `/api/projects/${open}`],
      ["POST", `/api/projects/${open}/tasks`, { title: "Mine" }],
      ["PATCH", `/api/tasks/${task}`, { title: "Mine" }],
      ["DELETE", `/api/tasks/${task}`],
      ["POST", `/api/tasks/${task}/attachments`, file()],
      ["DELETE", `/api/attachments/${attachment}`],
      ["POST", `/api/projects/${open}/columns`, { name: "Mine" }],
      ["PATCH", `/api/columns/${column}`, { name: "Mine" }],
      ["DELETE", `/api/columns/${column}`],
      ["POST", `/api/projects/${open}/members`, { email: "x@x.test", role: "viewer" }],
      ["PATCH", `/api/projects/${open}/ai-policy`, { readNotes: true }],
      ["GET", `/api/companies/${acme}`],
      ["PATCH", `/api/companies/${acme}`, { name: "Mine" }],
      ["DELETE", `/api/companies/${acme}`],
      ["PUT", `/api/companies/${acme}/logo`, file()],
      ["POST", `/api/companies/${acme}/members`, { email: "x@x.test" }],
      ["PATCH", `/api/companies/${acme}/members/${viewer.id}`, { role: "owner" }],
      ["DELETE", `/api/companies/${acme}/members/${owner.id}`],
      ["PATCH", `/api/companies/${acme}/apps/projects`, { enabled: false }],
      ["POST", `/api/companies/${acme}/workspaces`, { name: "Mine" }],
      ["PATCH", `/api/companies/${acme}/workspaces/${main}`, { name: "Mine" }],
      ["GET", `/api/companies/${acme}/workspaces/${main}/members`],
      ["POST", `/api/companies/${acme}/workspaces/${main}/invite`, { email: "x@x.test" }],
      ["POST", `/api/companies/${acme}/workspaces/${other}/switch`]
    ];
    for (const [method, path, body] of calls) {
      const r = await d.call(viewer, method, path, body);
      assert.ok(r.status === 403 || r.status === 404, `${method} ${path}: ${r.status} ${r.text}`);
    }
    assert.equal(snapshot(d, acme), before);
  });
});

test("an old project role never lifts a viewer above view only", async () => {
  await quietly(async () => {
    const { d, owner, acme, open, secret, task } = await setup();
    const ed = d.person("ed@else.test");
    await d.join(owner, acme, ed, "member");
    for (const id of [open, secret]) assert.equal((await d.call(owner, "POST", `/api/projects/${id}/members`, { email: ed.email, role: "owner" })).status, 201);
    assert.equal((await d.call(ed, "PATCH", `/api/tasks/${task}`, { title: "Edited" })).status, 200);

    assert.equal((await d.call(owner, "PATCH", `/api/companies/${acme}/members/${ed.id}`, { role: "viewer" })).status, 200);
    assert.equal((await d.call(ed, "GET", `/api/projects/${secret}`)).json!.role, "viewer", "still on the secret project, to look");
    assert.equal((await d.call(ed, "PATCH", `/api/tasks/${task}`, { title: "Again" })).status, 403);
    assert.equal((await d.call(ed, "DELETE", `/api/projects/${secret}`)).status, 403);

    // The role works again when they are a member again.
    await d.call(owner, "PATCH", `/api/companies/${acme}/members/${ed.id}`, { role: "member" });
    assert.equal((await d.call(ed, "PATCH", `/api/tasks/${task}`, { title: "Again" })).status, 200);
  });
});

test("a project refuses to give a company viewer more than Viewer", async () => {
  await quietly(async () => {
    const { d, owner, viewer, open, secret } = await setup();
    const add = await d.call(owner, "POST", `/api/projects/${secret}/members`, { email: viewer.email, role: "editor" });
    assert.equal(add.status, 400);
    assert.match(add.text, /viewer in the company/);
    assert.equal((await d.call(owner, "POST", `/api/projects/${secret}/members`, { email: viewer.email, role: "viewer" })).status, 201);
    assert.equal((await d.call(owner, "PATCH", `/api/projects/${secret}/members/${viewer.id}`, { role: "owner" })).status, 400);
    assert.equal((await d.call(viewer, "GET", `/api/projects/${secret}`)).json!.role, "viewer");
    assert.equal((await d.call(viewer, "GET", `/api/projects/${open}`)).json!.role, "viewer");
  });
});

test("a viewer saves a copy to their own company, and owns it", async () => {
  await quietly(async () => {
    const { d, viewer, owner, acme, open, elsewhere } = await setup();
    const none = (await d.call(viewer, "GET", "/api/companies/where/projects.create")).json!.companies as unknown[];
    assert.deepEqual(none, [], "Acme is not a place to save to");
    const mine = await company(d, viewer, "Vera Co");
    const places = (await d.call(viewer, "GET", "/api/companies/where/projects.create")).json!.companies as Array<{ id: string }>;
    assert.deepEqual(places.map((c) => c.id), [mine]);

    // Acme lets its agent read notes. The copy follows the new company's own AI settings.
    d.db.prepare("UPDATE projects SET ai_policy = json_set(ai_policy, '$.readNotes', json('true')) WHERE id = ?").run(open);
    d.db.prepare("UPDATE tasks SET assignee_id = ? WHERE project_id = ?").run(owner.id, open);
    const before = snapshot(d, acme);
    const r = await d.call(viewer, "POST", `/api/projects/${open}/copy`, { companyId: mine });
    assert.equal(r.status, 201, r.text);
    const copy = await d.call(viewer, "GET", `/api/projects/${r.json!.id}`);
    const detail = copy.json as unknown as {
      role: string;
      project: { name: string; companyId: string; workspaceId: string };
      members: Array<{ userId: string }>;
      tasks: Array<{ title: string; notes: string; assigneeId: string | null; columnId: string }>;
      columns: Array<{ id: string }>;
      attachments: Array<{ id: string; filename: string }>;
      aiPolicy: { readNotes: boolean };
    };
    assert.equal(detail.role, "owner");
    assert.equal(detail.project.name, "Launch plan");
    assert.equal(detail.project.companyId, mine);
    assert.equal(d.one<{ company_id: string }>("SELECT company_id FROM workspaces WHERE id = ?", detail.project.workspaceId).company_id, mine);
    assert.deepEqual(detail.members.map((m) => m.userId), [viewer.id]);
    assert.equal(detail.tasks.length, 1);
    assert.deepEqual([detail.tasks[0]!.title, detail.tasks[0]!.notes, detail.tasks[0]!.assigneeId], ["Write the brief", "Two pages", null]);
    assert.ok(detail.columns.some((c) => c.id === detail.tasks[0]!.columnId), "the task sits in a column of the copy");
    assert.equal(detail.aiPolicy.readNotes, false);
    assert.equal((await d.call(viewer, "GET", `/api/attachments/${detail.attachments[0]!.id}`)).text, "file body");
    assert.equal((await d.call(viewer, "PATCH", `/api/projects/${r.json!.id}`, { name: "Mine now" })).status, 200);
    assert.equal(snapshot(d, acme), before, "the original does not change");
    assert.equal(d.one<{ n: number }>("SELECT COUNT(*) AS n FROM projects WHERE company_id = ?", mine).n, 1, "only the one project is copied");

    assert.equal((await d.call(viewer, "POST", `/api/projects/${open}/copy`, { companyId: acme })).status, 403, "not back into Acme");
    assert.equal((await d.call(viewer, "POST", `/api/projects/${elsewhere}/copy`, { companyId: mine })).status, 403, "not a project they cannot see");
  });
});

test("a company can turn off copies for viewers, and a guest never has them", async () => {
  await quietly(async () => {
    const { d, owner, viewer, acme, open } = await setup();
    const mine = await company(d, viewer, "Vera Co");
    const guest = d.person("gus@else.test");
    const his = await company(d, guest, "Gus Co");
    await d.call(owner, "POST", `/api/projects/${open}/members`, { email: guest.email, role: "editor" });
    assert.equal(roleOf(d, acme, guest.id), "guest");
    assert.equal((await d.call(guest, "POST", `/api/projects/${open}/copy`, { companyId: his })).status, 403);

    assert.equal((await d.call(owner, "PATCH", `/api/companies/${acme}/apps/projects`, { permissions: { "projects.copy": ["admin", "member"] } })).status, 200);
    assert.equal((await d.call(viewer, "GET", `/api/projects/${open}`)).json!.canCopy, false);
    assert.equal((await d.call(viewer, "POST", `/api/projects/${open}/copy`, { companyId: mine })).status, 403);
    assert.equal(d.one<{ n: number }>("SELECT COUNT(*) AS n FROM projects WHERE company_id = ?", mine).n, 0);
  });
});

test("a copy that fails leaves no files behind", async () => {
  await quietly(async () => {
    const { d, viewer, open } = await setup();
    const mine = await company(d, viewer, "Vera Co");
    const keys = [...d.env.FILES.objects.keys()].sort();
    d.db.exec("CREATE TRIGGER stop BEFORE INSERT ON attachments BEGIN SELECT RAISE(ABORT, 'stop'); END");
    const error = console.error;
    console.error = () => {};
    const r = await d.call(viewer, "POST", `/api/projects/${open}/copy`, { companyId: mine });
    console.error = error;
    assert.equal(r.status, 500);
    assert.deepEqual([...d.env.FILES.objects.keys()].sort(), keys);
    assert.equal(d.one<{ n: number }>("SELECT COUNT(*) AS n FROM projects WHERE company_id = ?", mine).n, 0);
  });
});

test("apps are closed to viewers until they opt in, and the web app hides them", async () => {
  const { d, owner, viewer, acme } = await setup();
  assert.equal((await d.call(owner, "PATCH", `/api/companies/${acme}/apps/workspent`, { enabled: true })).status, 200);
  const a = (await d.call(viewer, "GET", `/api/companies/${acme}/access`)).json as unknown as { role: string; permissions: string[]; hiddenApps: string[] };
  assert.equal(a.role, "viewer");
  assert.deepEqual([...a.permissions].sort(), ["library.view", "projects.browse", "projects.copy"]);
  assert.ok(a.hiddenApps.includes("workspent"));
  assert.ok(!a.hiddenApps.includes("projects") && !a.hiddenApps.includes("library"));
  const o = (await d.call(owner, "GET", `/api/companies/${acme}/access`)).json as unknown as { hiddenApps: string[] };
  assert.deepEqual(o.hiddenApps, []);
  const bad = await d.call(owner, "PATCH", `/api/companies/${acme}/apps/projects`, { permissions: { "projects.create": ["viewer"] } });
  assert.equal(bad.status, 400);
  assert.match(bad.text, /Viewers cannot get/);
});

test("permission rules for viewers", () => {
  const write: PermissionDef = { label: "Write", roles: ["owner", "admin", "member"] };
  const read: PermissionDef = { ...write, label: "Read", viewers: true };
  assert.deepEqual(rolesWithPermission(read), ["owner", "admin", "member", "viewer"]);
  assert.deepEqual(rolesWithPermission(read, ["member"]), ["owner", "member"], "a company can take it away");
  assert.deepEqual(rolesWithPermission(write, ["viewer", "member"]), ["owner", "member"], "a planted choice does not count");
  assert.equal(permissionRolesProblem(read, ["viewer"]), null);
  assert.match(permissionRolesProblem(write, ["viewer"])!, /Viewers cannot get/);
  assert.throws(() => defineServerApp({ id: "demo", name: "Demo", permissions: { "demo.write": { label: "Write", roles: ["viewer"] } } }), /viewers: true/);
  assert.equal(effectiveProjectRole({ visibility: "company", projectRole: "owner", companyRole: "viewer" }), "viewer");
  assert.equal(effectiveProjectRole({ visibility: "company", projectRole: null, companyRole: "viewer", canBrowse: false }), null);
  assert.equal(effectiveProjectRole({ visibility: "secret", projectRole: null, companyRole: "viewer" }), null);
});

test("migration 0020 keeps every person and invitation of an older deploy", () => {
  const db = new DatabaseSync(":memory:");
  db.exec("PRAGMA foreign_keys = ON");
  const files = migrationFiles();
  const at = files.findIndex((sql) => sql.startsWith("-- The viewer role."));
  assert.ok(at > 0);
  for (const sql of files.slice(0, at)) db.exec(sql);
  const T = "2026-01-01T00:00:00.000Z";
  db.prepare("INSERT INTO companies (id, name, created_at, updated_at) VALUES ('c1', 'Acme', ?, ?)").run(T, T);
  for (const r of ["owner", "admin", "member", "guest"]) {
    db.prepare("INSERT INTO users (id, email, name, created_at) VALUES (?, ?, ?, ?)").run(r, `${r}@x.test`, r, T);
    db.prepare("INSERT INTO company_members (company_id, user_id, role, created_at) VALUES ('c1', ?, ?, ?)").run(r, r, T);
  }
  db.prepare("INSERT INTO company_invitations (id, company_id, email, role, level, created_at, expires_at) VALUES ('i1', 'c1', 'new@x.test', 'admin', 'company', ?, ?)").run(T, T);
  const read = () => JSON.stringify([db.prepare("SELECT * FROM company_members ORDER BY user_id").all(), db.prepare("SELECT * FROM company_invitations").all()]);
  const before = read();
  for (const sql of files.slice(at)) db.exec(sql);
  assert.equal(read(), before);
  assert.equal(db.prepare("PRAGMA foreign_key_check").all().length, 0);
  db.prepare("UPDATE company_members SET role = 'viewer' WHERE user_id = 'member'").run();
  assert.throws(() => db.prepare("UPDATE company_members SET role = 'boss' WHERE user_id = 'member'").run(), /CHECK/);
});
