import { Hono } from "hono";
import type { AppEnv, Env } from "./env.ts";
import {
  COMPANY_KEY_INFO,
  COMPANY_KEY_SERVICES,
  cleanServiceKey,
  isCompanyKeyService,
  keyHintOf,
  type CompanyKeyService,
  type CompanyKeySettings
} from "../shared/ai.ts";
import { requireCompanyRole } from "./data.ts";
import { partnerLink } from "./partner-link.ts";
import { companyDecisionSettings, saveCompanyDecision } from "./decision.ts";
import { companyServiceKey, keySecret, noKeyTable, openKeyRow, readKeyRow, sealServiceKey } from "./service-keys.ts";
import { HttpError, nowIso, readJson, requireUser, text } from "./util.ts";

/*
 * Keys for services other than the AI provider, such as TypeSafe (Jev) and Cloudflare (Clef).
 *
 * GET /api/companies/:id/keys: owners and admins. PUT and DELETE /api/companies/:id/keys/:service: owners only,
 * because the key bills the company. PUT /api/companies/:id/decision: owners only, for the same reason.
 *
 * Where the keys live, and the order they are read in, is in service-keys.ts.
 * Which decision model runs is in decision.ts.
 */

/** The longest Cloudflare account id we accept. Real ids are 32 hexadecimal characters. */
const ACCOUNT_ID_MAX = 64;

/** Cleans a pasted Cloudflare account id. An empty value clears it. */
function cleanAccountId(raw: unknown): { accountId: string | null } | { problem: string } {
  if (raw === undefined || raw === null || raw === "") return { accountId: null };
  const id = text(raw, "Account id", { max: ACCOUNT_ID_MAX });
  if (!id) return { accountId: null };
  if (!/^[0-9a-f]{32}$/i.test(id)) return { problem: "A Cloudflare account id is 32 letters and numbers. Copy it from the Cloudflare dashboard." };
  return { accountId: id.toLowerCase() };
}

async function settings(env: Env, companyId: string, canEdit: boolean): Promise<CompanyKeySettings> {
  const link = await partnerLink(env, companyId);
  const keys: CompanyKeySettings["keys"] = [];
  for (const service of COMPANY_KEY_SERVICES) {
    const row = await readKeyRow(env, companyId, service);
    const broken = row ? !(await openKeyRow(env, companyId, service, row)) : false;
    const { source } = await companyServiceKey(env, companyId, service);
    keys.push({ service, keyHint: row?.key_hint ?? null, keyBroken: broken, accountId: row?.account_id ?? null, source });
  }
  return { keys, decision: await companyDecisionSettings(env, companyId, canEdit), partnerName: link?.name ?? null, canEdit };
}

export const companyKeyRoutes = new Hono<AppEnv>();

companyKeyRoutes.get("/:id/keys", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  const role = await requireCompanyRole(c.env, id, user.id, ["owner", "admin"]);
  return c.json(await settings(c.env, id, role === "owner"));
});

companyKeyRoutes.put("/:id/keys/:service", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner"]);
  const service = c.req.param("service");
  if (!isCompanyKeyService(service)) throw new HttpError(404, "This service does not exist.");
  const body = await readJson(c);
  const r = cleanServiceKey(body.apiKey);
  if ("problem" in r) throw new HttpError(400, r.problem);
  const account = cleanAccountId(body.accountId);
  if ("problem" in account) throw new HttpError(400, account.problem);
  // A key for an account we do not know cannot be used, so the account id comes with it.
  if (COMPANY_KEY_INFO[service].needsAccountId && !account.accountId)
    throw new HttpError(400, `Add your Cloudflare account id with the key. ${COMPANY_KEY_INFO[service].label} needs both.`);
  const sealed = await sealServiceKey(c.env, id, service, r.key);
  if (!sealed) throw new HttpError(500, "The server is missing AUTH_SECRET, so it cannot protect the key. Ask the person who runs this deploy to set it.");
  try {
    await c.env.DB.prepare(
      `INSERT INTO company_keys (company_id, service, key_cipher, key_hint, account_id, updated_by, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (company_id, service) DO UPDATE SET key_cipher = excluded.key_cipher, key_hint = excluded.key_hint,
         account_id = excluded.account_id, updated_by = excluded.updated_by, updated_at = excluded.updated_at`
    )
      .bind(id, service, sealed, keyHintOf(r.key), account.accountId, user.id, nowIso())
      .run();
  } catch (e) {
    if (noKeyTable(e)) throw new HttpError(503, "The company keys table is missing. Run the database migrations, then try again.");
    throw e;
  }
  return c.json(await settings(c.env, id, true));
});

companyKeyRoutes.delete("/:id/keys/:service", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner"]);
  const service = c.req.param("service");
  if (!isCompanyKeyService(service)) throw new HttpError(404, "This service does not exist.");
  try {
    await c.env.DB.prepare("DELETE FROM company_keys WHERE company_id = ? AND service = ?").bind(id, service).run();
  } catch (e) {
    if (!noKeyTable(e)) throw e;
  }
  return c.json(await settings(c.env, id, true));
});

/**
 * The decision model for this company. Body: { provider, model }, or { provider: "default" } to follow the site.
 * Owners only, because the choice decides which service the company pays for.
 */
companyKeyRoutes.put("/:id/decision", async (c) => {
  const user = requireUser(c);
  const id = c.req.param("id");
  await requireCompanyRole(c.env, id, user.id, ["owner"]);
  const body = await readJson(c);
  await saveCompanyDecision(c.env, id, body.provider, body.model);
  return c.json(await settings(c.env, id, true));
});

/** Kept so apps and tests that imported it from here still work. The code lives in service-keys.ts. */
export { companyServiceKey, keySecret, type ServiceKey } from "./service-keys.ts";
