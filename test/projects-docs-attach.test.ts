import { test } from "node:test";
import assert from "node:assert/strict";
import { defineServerApp, setApps } from "../packages/core/src/server/apps.ts";
import { apps } from "../.openact/server.ts";
import { makeDeploy } from "./harness/deploy.ts";

/*
 * Attach a file from Docs (see "Use another app when it is there" in docs/apps.md). Projects reads Docs through appService("docs", "library").
 * Without Docs, the routes say so. With a stand-in Docs, a task gets its own copy of a PDF.
 */

async function setup() {
  const d = makeDeploy();
  const owner = d.person("owner@acme.test");
  assert.equal((await d.call(owner, "POST", "/api/companies", { name: "Acme" })).status, 201);
  const companyId = d.one<{ company_id: string }>("SELECT company_id FROM company_members WHERE user_id = ?", owner.id).company_id;
  const rp = await d.call(owner, "POST", "/api/projects", { name: "P", companyId });
  assert.equal(rp.status, 201, rp.text);
  const projectId = (rp.json!.project?.id ?? rp.json!.id) as string;
  const rt = await d.call(owner, "POST", `/api/projects/${projectId}/tasks`, { title: "T" });
  assert.equal(rt.status, 201, rt.text);
  const taskId = (rt.json!.task?.id ?? rt.json!.id) as string;
  return { d, owner, taskId };
}

test("without Docs, the task has no Docs link", async () => {
  const { d, owner, taskId } = await setup();
  const r = await d.call(owner, "GET", `/api/tasks/${taskId}/docs`);
  assert.equal(r.status, 200, r.text);
  assert.deepEqual(r.json, { available: false, items: [] });
  assert.equal((await d.call(owner, "POST", `/api/tasks/${taskId}/attachments/docs`, { docId: "x" })).status, 404);
});

test("with Docs, a person lists PDFs and the task gets its own copy", async () => {
  const { d, owner, taskId } = await setup();
  const bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 1, 2, 3]);
  setApps([
    ...apps,
    defineServerApp({
      id: "docs",
      name: "Docs",
      permissions: { "docs.view": { label: "See docs", description: "Open docs.", roles: ["owner", "admin", "member"] } },
      services: {
        library: {
          listPdfs: async () => [{ id: "d1", title: "Contract", name: "contract.pdf", size: bytes.length, folder: "Clients", updatedAt: "2026-11-28T00:00:00Z" }],
          readPdf: async (_e: unknown, _c: string, id: string) => (id === "d1" ? { title: "Contract", name: "contract.pdf", bytes } : null)
        }
      }
    })
  ]);
  try {
    const list = await d.call(owner, "GET", `/api/tasks/${taskId}/docs?query=con`);
    assert.equal(list.json!.available, true, list.text);
    assert.equal((list.json!.items as unknown[]).length, 1);
    const ok = await d.call(owner, "POST", `/api/tasks/${taskId}/attachments/docs`, { docId: "d1" });
    assert.equal(ok.status, 201, ok.text);
    assert.equal(ok.json!.attachment.filename, "contract.pdf");
    assert.equal(ok.json!.attachment.contentType, "application/pdf");
    assert.equal((await d.call(owner, "POST", `/api/tasks/${taskId}/attachments/docs`, { docId: "gone" })).status, 404);
    assert.equal((await d.call(owner, "POST", `/api/tasks/${taskId}/attachments/docs`, {})).status, 400);
  } finally {
    setApps(apps);
  }
});
