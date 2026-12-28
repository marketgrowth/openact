import { Hono } from "hono";
import type { AppEnv, Env } from "./env";
import { COMPANY_ROLES, INVITE_ROLES, limitedToWorkspaces, type Company, type CompanyDetail, type CompanyRole, type User } from "../shared/types";
import { emailDomainProblem } from "../shared/access";
import { COMPANY_NAME_MAX, ENTITY_TYPES, type EntityType } from "../shared/onboarding";
import { getApps, runHook } from "./apps";
import { MAX_COMPANIES_PER_PERSON, deleteCompanyData } from "./company-copy";
import { companyRole, requireCompanyRole } from "./data";
import { hasRenewingSubscription } from "./billing";
import type { InvitationLevel } from "../shared/invitations";
import { assertInviteBudget, mailInvitation, saveInvitation } from "./invitations";
import { removeAgentGrants } from "./agent-grants";
import { addWorkspaceMember, defaultWorkspaceId, listWorkspaces } from "./workspaces";
import { forgetPartners, partnerForNewCompany } from "./partners";
import { forgetPartnerLinks, partnerLink } from "./partner-link";
import { HttpError, appUrl, isEmail, newId, normalizeEmail, nowIso, oneOf, readJson, requireUser, text } from "./util";

export const companyRoutes = new Hono<AppEnv>();

const LOGO_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
const MAX_LOGO_BYTES = 1024 * 1024;

type CompanyRow = { id: string; name: string; role: CompanyRole; logo_key: string | null; logo_updated_at: string | null };

const logoUrl = (r: { id: string; logo_key: string | null; logo_updated_at: string | null }) =>
  r.logo_key ? `/api/companies/${r.id}/logo?v=${encodeURIComponent(r.logo_updated_at ?? "")}` : null;

const toCompany = (r: CompanyRow): Company => ({ id: r.id, name: r.name, role: r.role, logoUrl: logoUrl(r) });

export async function listCompanies(env: Env, userId: string): Promise<Company[]> {
  const rows = await env.DB.prepare(
    `SELECT c.id, c.name, c.logo_key, c.logo_updated_at, m.role
     FROM companies c JOIN company_members m ON m.company_id = c.id AND m.user_id = ?
     ORDER BY c.name COLLATE NOCASE`
  )
    .bind(userId)
    .all<CompanyRow>();
  // Workspaces for the switcher. Guests get none: they see what they are invited to, in every workspace.
  const ids = rows.results.filter((r) => r.role !== "guest").map((r) => r.id);
  const roles = new Map(rows.results.map((r) => [r.id, r.role] as const));
  const [workspaces, links] = await Promise.all([listWorkspaces(env, ids, { forUser: { userId, roles } }), Promise.all(rows.results.map((r) => partnerLink(env, r.id)))]);
  return rows.results.map((r, i) => ({ ...toCompany(r), workspaces: workspaces.get(r.id) ?? [], pausedBy: links[i]?.paused ? links[i]!.name : null }));
}

/** The company the person last used, or their first one. */
export async function currentCompanyId(env: Env, userId: string, companies?: Company[]): Promise<string | null> {
  const list = companies ?? (await listCompanies(env, userId));
  const row = await env.DB.prepare("SELECT current_company_id FROM users WHERE id = ?").bind(userId).first<{ current_company_id: string | null }>();
  const found = list.find((c) => c.id === row?.current_company_id);
  return found?.id ?? list[0]?.id ?? null;
}

async function ownerCount(env: Env, companyId: string): Promise<number> {
  const row = await env.DB.prepare("SELECT COUNT(*) AS n FROM company_members WHERE company_id = ? AND role = 'owner'").bind(companyId).first<{ n: number }>();
  return row?.n ?? 0;
}

companyRoutes.get("/", async (c) => {
  const user = requireUser(c);
  const companies = await listCompanies(c.env, user.id);
  // The saved workspace: an id, "all", or null. The web app checks it against the current company with pickWorkspace().
  const saved = await c.env.DB.prepare("SELECT current_workspace_id FROM users WHERE id = ?").bind(user.id).first<{ current_workspace_id: string | null }>();
  return c.json({ companies, currentId: await currentCompanyId(c.env, user.id, companies), currentWorkspaceId: saved?.current_workspace_id ?? null });
});

companyRoutes.post("/", async (c) => {
  const user = requireUser(c);
  const body = await readJson(c);
  const name = text(body.name, "Company name", { max: 80, required: true });
  const count = await c.env.DB.prepare("SELECT COUNT(*) AS n FROM company_members WHERE user_id = ? AND role = 'owner'").bind(user.id).first<{ n: number }>();
  if ((count?.n ?? 0) >= MAX_COMPANIES_PER_PERSON)
    throw new HttpError(400, `You own ${MAX_COMPANIES_PER_PERSON} companies, which is the limit. Delete one first.`);
  const id = newId();
  const iso = nowIso();
  // On a partner host, a company that the partner's owners or admins make is a client company of the partner.
  const partnerId = await partnerForNewCompany(c.env, c.get("partner") ?? null, user.id);
  await c.env.DB.batch([
    partnerId
      ? c.env.DB.prepare("INSERT INTO companies (id, name, partner_id, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)").bind(id, name, partnerId, user.id, iso, iso)
      : c.env.DB.prepare("INSERT INTO companies (id, name, created_by, created_at, updated_at) VALUES (?, ?, ?, ?, ?)").bind(id, name, user.id, iso, iso),
    c.env.DB.prepare("INSERT INTO company_members (company_id, user_id, role, created_at) VALUES (?, ?, 'owner', ?)").bind(id, user.id, iso),
    c.env.DB.prepare("UPDATE users SET current_company_id = ? WHERE id = ?").bind(id, user.id)
  ]);
  await runHook("companyCreated", c.env, id, user.id);
  // A trigger made the default workspace with the company.
  const company: Company = { id, name, role: "owner", logoUrl: null, workspaces: (await listWorkspaces(c.env, [id])).get(id) ?? [] };
  return c.json({ company }, 201);
});

/** Remembers the company that the person works in. */
companyRoutes.post("/:id/switch", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, [...COMPANY_ROLES]);
  await c.env.DB.prepare("UPDATE users SET current_company_id = ? WHERE id = ?").bind(id, user.id).run();
  return c.json({ currentId: id });
});

companyRoutes.get("/:id", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const role = await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const [co, members, invites] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT id, name, logo_key, logo_updated_at, email_domain, legal_name, entity_type, member_invites FROM companies WHERE id = ?").bind(id),
    c.env.DB.prepare(
      "SELECT u.id AS user_id, u.email, u.name, m.role FROM company_members m JOIN users u ON u.id = m.user_id WHERE m.company_id = ? ORDER BY CASE m.role WHEN 'owner' THEN 0 WHEN 'admin' THEN 1 WHEN 'member' THEN 2 WHEN 'viewer' THEN 3 ELSE 4 END, u.name COLLATE NOCASE"
    ).bind(id),
    c.env.DB.prepare("SELECT i.id, i.email, i.role, i.level, i.created_at, i.expires_at, w.name AS workspace_name FROM company_invitations i LEFT JOIN workspaces w ON w.id = i.workspace_id WHERE i.company_id = ? ORDER BY i.created_at").bind(id)
  ]);
  const r = co.results[0] as { id: string; name: string; logo_key: string | null; logo_updated_at: string | null; email_domain: string | null; legal_name: string | null; entity_type: EntityType | null; member_invites: number };
  const detail: CompanyDetail = {
    id: r.id,
    name: r.name,
    role,
    logoUrl: logoUrl(r),
    emailDomain: r.email_domain,
    legalName: r.legal_name,
    entityType: r.entity_type,
    memberInvites: r.member_invites === 1,
    members: (members.results as Array<{ user_id: string; email: string; name: string; role: CompanyRole }>).map((m) => ({
      userId: m.user_id,
      email: m.email,
      name: m.name,
      role: m.role
    })),
    invitations: (invites.results as Array<{ id: string; email: string; role: CompanyRole; level: InvitationLevel; created_at: string; expires_at: string; workspace_name: string | null }>).map((i) => ({
      id: i.id,
      email: i.email,
      role: i.role,
      level: i.level,
      workspaceName: i.workspace_name,
      createdAt: i.created_at,
      expiresAt: i.expires_at
    }))
  };
  // Apps add their company settings, such as AI defaults.
  const extra = Object.assign({}, ...(await runHook("companyDetail", c.env, id)));
  return c.json({ ...extra, ...detail });
});

companyRoutes.patch("/:id", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const body = await readJson(c);
  const sets: string[] = [];
  const vals: unknown[] = [];
  if (body.name !== undefined) {
    sets.push("name = ?");
    vals.push(text(body.name, "Company name", { max: 80, required: true }));
  }
  if (body.legalName !== undefined) {
    sets.push("legal_name = ?");
    vals.push(body.legalName === null || body.legalName === "" ? null : text(body.legalName, "Official company name", { max: COMPANY_NAME_MAX }));
  }
  if (body.memberInvites !== undefined) {
    if (typeof body.memberInvites !== "boolean") throw new HttpError(400, "memberInvites must be true or false.");
    sets.push("member_invites = ?");
    vals.push(body.memberInvites ? 1 : 0);
  }
  if (body.entityType !== undefined) {
    sets.push("entity_type = ?");
    vals.push(body.entityType === null || body.entityType === "" ? null : oneOf(body.entityType, "Company type", ENTITY_TYPES));
  }
  if (body.emailDomain !== undefined) {
    if (body.emailDomain === null || body.emailDomain === "") {
      sets.push("email_domain = NULL");
    } else {
      const domain = text(body.emailDomain, "Email domain", { max: 253, required: true }).toLowerCase().replace(/^@/, "");
      const problem = emailDomainProblem(domain, user.email);
      if (problem) throw new HttpError(400, problem);
      const taken = await c.env.DB.prepare("SELECT id FROM companies WHERE email_domain = ? AND id != ?").bind(domain, id).first();
      if (taken) throw new HttpError(409, `Another company already uses ${domain} for auto-join.`);
      sets.push("email_domain = ?");
      vals.push(domain);
    }
  }
  // Apps handle their own fields, such as AI defaults.
  const appChanged = (await runHook("companyUpdate", c.env, id, body)).some(Boolean);
  if (!sets.length && !appChanged) throw new HttpError(400, "Nothing to change.");
  sets.push("updated_at = ?");
  vals.push(nowIso());
  const rename = c.env.DB.prepare(
    // The default workspace keeps the company name, until someone gives it its own name.
    "UPDATE workspaces SET name = (SELECT name FROM companies WHERE id = ?), updated_at = ? WHERE company_id = ? AND is_default = 1 AND name = ?"
  );
  const before = await c.env.DB.prepare("SELECT name FROM companies WHERE id = ?").bind(id).first<{ name: string }>();
  await c.env.DB.batch([
    c.env.DB.prepare(`UPDATE companies SET ${sets.join(", ")} WHERE id = ?`).bind(...vals, id),
    rename.bind(id, nowIso(), id, before?.name ?? "")
  ]);
  return c.json({ ok: true });
});

companyRoutes.delete("/:id", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner"]);
  if (await hasRenewingSubscription(c.env, id))
    throw new HttpError(400, "This company pays for a plan that renews. Cancel it with Manage billing on the Plan page first. Then delete the company.", "has_plan");
  // Apps delete their data and files for the company first.
  await deleteCompanyData(c.env, id, getApps());
  return c.json({ ok: true });
});

/* Logo */

companyRoutes.get("/:id/logo", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, [...COMPANY_ROLES]);
  const row = await c.env.DB.prepare("SELECT logo_key, logo_type FROM companies WHERE id = ?")
    .bind(id)
    .first<{ logo_key: string | null; logo_type: string | null }>();
  if (!row?.logo_key) throw new HttpError(404, "This company has no logo.");
  const obj = await c.env.FILES.get(row.logo_key);
  if (!obj) throw new HttpError(404, "The logo file is missing. Upload it again.");
  return new Response(obj.body, {
    headers: {
      "Content-Type": row.logo_type || "application/octet-stream",
      "Cache-Control": "private, max-age=86400",
      "Content-Security-Policy": "default-src 'none'",
      "X-Content-Type-Options": "nosniff"
    }
  });
});

companyRoutes.put("/:id/logo", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") throw new HttpError(400, "Choose an image file.");
  if (!(LOGO_TYPES as readonly string[]).includes(file.type)) throw new HttpError(400, "Use a PNG, JPEG or WebP image.");
  if (file.size > MAX_LOGO_BYTES) throw new HttpError(400, "The logo must be 1 MB or smaller.");
  const key = `companies/${id}/logo`;
  await c.env.FILES.put(key, await file.arrayBuffer(), { httpMetadata: { contentType: file.type } });
  const iso = nowIso();
  await c.env.DB.prepare("UPDATE companies SET logo_key = ?, logo_type = ?, logo_updated_at = ?, updated_at = ? WHERE id = ?")
    .bind(key, file.type, iso, iso, id)
    .run();
  forgetPartners();
  return c.json({ logoUrl: logoUrl({ id, logo_key: key, logo_updated_at: iso }) });
});

companyRoutes.delete("/:id/logo", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  await c.env.FILES.delete(`companies/${id}/logo`);
  await c.env.DB.prepare("UPDATE companies SET logo_key = NULL, logo_type = NULL, logo_updated_at = NULL, updated_at = ? WHERE id = ?")
    .bind(nowIso(), id)
    .run();
  forgetPartners();
  return c.json({ ok: true });
});

/* People */

/**
 * Invites a person to the company. Body: { email, role?, workspaceId? }
 * The person joins only when they accept. A known account and a new email get the same reply.
 * An owner or admin invites. Only an owner invites an owner. workspaceId is the workspace the person starts in.
 */
companyRoutes.post("/:id/members", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const actorRole = await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const body = await readJson(c);
  const email = normalizeEmail(body.email);
  if (!isEmail(email)) throw new HttpError(400, "Type a valid email address.");
  const role = body.role === undefined ? "member" : oneOf(body.role, "Role", INVITE_ROLES);
  if (role === "admin" && actorRole !== "owner" && actorRole !== "admin") throw new HttpError(403, "Only company owners and admins can add admins.");
  if (role === "owner" && actorRole !== "owner") throw new HttpError(403, "Only a company owner can add owners.");
  let workspaceId: string | null = null;
  if (body.workspaceId !== undefined && body.workspaceId !== null && body.workspaceId !== "") {
    const w = await c.env.DB.prepare("SELECT id FROM workspaces WHERE id = ? AND company_id = ? AND archived_at IS NULL")
      .bind(String(body.workspaceId), id)
      .first<{ id: string }>();
    if (!w) throw new HttpError(400, "Pick a workspace of this company.");
    workspaceId = w.id;
  }
  const existing = await c.env.DB.prepare("SELECT id FROM users WHERE email = ?").bind(email).first<{ id: string }>();
  if (existing) {
    const current = await companyRole(c.env, id, existing.id);
    // Owners and admins see the people list, so this tells them nothing new.
    if (current && current !== "guest") throw new HttpError(409, "This person is already in the company.");
  }
  await assertInviteBudget(c.env, { companyId: id });
  const co = await c.env.DB.prepare("SELECT name FROM companies WHERE id = ?").bind(id).first<{ name: string }>();
  await saveInvitation(c.env, { companyId: id, email, role, level: "company", workspaceId, invitedBy: user.id });
  mailInvitation(c.env, c.executionCtx, { to: email, companyName: co!.name, inviterName: user.name, role, url: `${appUrl(c)}/?company=${id}` });
  return c.json({ ok: true }, 201);
});

companyRoutes.patch("/:id/members/:userId", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const target = c.req.param("userId");
  const actorRole = await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const role = oneOf((await readJson(c)).role, "Role", COMPANY_ROLES);
  const current = await companyRole(c.env, id, target);
  if (!current) throw new HttpError(404, "This person is not in the company.");
  if ((current === "owner" || role === "owner") && actorRole !== "owner") throw new HttpError(403, "Only a company owner can add or change owners.");
  if (current === "owner" && role !== "owner" && (await ownerCount(c.env, id)) <= 1)
    throw new HttpError(400, "A company needs at least one owner. Make someone else an owner first.");
  const stmts = [c.env.DB.prepare("UPDATE company_members SET role = ? WHERE company_id = ? AND user_id = ?").bind(role, id, target)];
  // A person who becomes a member or a viewer starts in the default workspace, so they do not lose every workspace. Owners and admins can then adjust it.
  if (limitedToWorkspaces(role)) stmts.push(addWorkspaceMember(c.env, id, await defaultWorkspaceId(c.env, id), target));
  await c.env.DB.batch(stmts);
  return c.json({ role });
});

/** Removes a person from the company and from everything in it. Everyone can leave. */
companyRoutes.delete("/:id/members/:userId", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const target = c.req.param("userId");
  const actorRole = await requireCompanyRole(c.env, id, user.id, target === user.id ? [...COMPANY_ROLES] : ["owner", "admin"]);
  const current = await companyRole(c.env, id, target);
  if (!current) throw new HttpError(404, "This person is not in the company.");
  if (current === "owner" && target !== user.id && actorRole !== "owner") throw new HttpError(403, "Only a company owner can remove an owner.");
  if (current === "owner" && (await ownerCount(c.env, id)) <= 1)
    throw new HttpError(400, "A company needs at least one owner. Make someone else an owner first, or delete the company.");
  await removeFromCompany(c.env, id, target);
  return c.json({ ok: true });
});

export async function removeFromCompany(env: Env, companyId: string, userId: string): Promise<void> {
  // Apps remove the person's access to their data in this company first.
  await runHook("companyMemberRemoved", env, companyId, userId);
  // Agents the person connected in this company stop working.
  await removeAgentGrants(env, companyId, userId);
  await env.DB.batch([
    env.DB.prepare("DELETE FROM workspace_members WHERE company_id = ? AND user_id = ?").bind(companyId, userId),
    env.DB.prepare("DELETE FROM company_members WHERE company_id = ? AND user_id = ?").bind(companyId, userId),
    env.DB.prepare("UPDATE users SET current_company_id = NULL WHERE id = ? AND current_company_id = ?").bind(userId, companyId)
  ]);
}

companyRoutes.delete("/:id/invitations/:invId", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  const res = await c.env.DB.prepare("DELETE FROM company_invitations WHERE id = ? AND company_id = ?").bind(c.req.param("invId"), id).run();
  // An id from another company removes nothing. Say so, rather than report success.
  if (!res.meta.changes) throw new HttpError(404, "This invitation does not exist.");
  return c.json({ ok: true });
});

/**
 * Runs at sign-in. Adds people whose email domain a company claimed.
 * Invitations are not applied here. The person accepts them in the app.
 * Failures here never block a sign-in.
 */
export async function joinCompaniesAtSignIn(env: Env, user: User): Promise<void> {
  const domain = user.email.toLowerCase().split("@")[1] ?? "";
  if (!domain) return;
  await env.DB.batch([
    // A person who joins by domain starts in the default workspace. Only the first time, so a removal sticks.
    env.DB.prepare(
      `INSERT OR IGNORE INTO workspace_members (workspace_id, company_id, user_id, created_at)
       SELECT w.id, c.id, ?, ? FROM companies c JOIN workspaces w ON w.company_id = c.id AND w.is_default = 1
       WHERE c.email_domain = ?
         AND NOT EXISTS (SELECT 1 FROM company_members m WHERE m.company_id = c.id AND m.user_id = ? AND m.role != 'guest')`
    ).bind(user.id, nowIso(), domain, user.id),
    env.DB.prepare(
      `INSERT INTO company_members (company_id, user_id, role, created_at)
       SELECT id, ?, 'member', ? FROM companies WHERE email_domain = ?
       ON CONFLICT (company_id, user_id) DO UPDATE SET role = CASE WHEN company_members.role = 'guest' THEN 'member' ELSE company_members.role END`
    ).bind(user.id, nowIso(), domain)
  ]);
}

/** True when a company invitation or a claimed email domain lets this email sign up. */
export async function companyAllowsSignup(env: Env, email: string): Promise<boolean> {
  const domain = email.toLowerCase().split("@")[1] ?? "";
  const row = await env.DB.prepare("SELECT 1 AS ok FROM company_invitations WHERE email = ? AND level != 'workspace' AND expires_at > ? UNION SELECT 1 FROM companies WHERE email_domain = ? LIMIT 1")
    .bind(email, nowIso(), domain)
    .first();
  return !!row;
}
