import type { Env } from "./env.ts";
import type { CompanyKeyService } from "../shared/ai.ts";
import { partnerLink } from "./partner-link.ts";
import { openKey, sealKey } from "./secret-box.ts";

/*
 * Where the keys for services other than the AI provider are kept, such as TypeSafe (Jev) and Cloudflare (Clef).
 *
 * Order for each request (companyServiceKey): the company's own key, then for a client company the partner's key,
 * then the deploy's key (such as the TYPESAFE_API_KEY secret). A partner that brings its own AI never gets the
 * deploy's key: without its own key, the service is off for it and its clients. See docs/partners.md.
 *
 * Keys are encrypted with AES-GCM, bound to the company id, with their own purpose. They never go back to the web app.
 * The routes that read and write them are in company-keys.ts. Everything that only needs a key reads it from here,
 * so nothing has to import the routes.
 */

export const keyPurpose = (service: CompanyKeyService) => ({ salt: "openact/company-key", info: `${service} v1` });

export const noKeyTable = (e: unknown) => /no such (table|column)/i.test(String(e));

/** The secret that protects saved keys. Only a localhost APP_URL may run without AUTH_SECRET. */
export function keySecret(env: Env): string | null {
  if (env.AUTH_SECRET && env.AUTH_SECRET.length >= 16) return env.AUTH_SECRET;
  if (/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test((env.APP_URL || "").trim())) return "openact-local-development-only";
  return null;
}

export type KeyRow = { key_cipher: string; key_hint: string; account_id: string | null };

export async function readKeyRow(env: Env, companyId: string, service: CompanyKeyService): Promise<KeyRow | null> {
  try {
    return await env.DB.prepare("SELECT key_cipher, key_hint, account_id FROM company_keys WHERE company_id = ? AND service = ?")
      .bind(companyId, service)
      .first<KeyRow>();
  } catch (e) {
    // Before migration 0015 runs, no company has a key. Before 0019, none has an account id.
    if (noKeyTable(e)) return null;
    throw e;
  }
}

export async function openKeyRow(env: Env, companyId: string, service: CompanyKeyService, row: KeyRow): Promise<string | null> {
  const secret = keySecret(env);
  return secret ? openKey(secret, companyId, row.key_cipher, keyPurpose(service)) : null;
}

export async function sealServiceKey(env: Env, companyId: string, service: CompanyKeyService, key: string): Promise<string | null> {
  const secret = keySecret(env);
  return secret ? await sealKey(secret, companyId, key, keyPurpose(service)) : null;
}

/**
 * The deploy's own key for a service, from its secret.
 * Cloudflare has none on purpose: Clef runs on this deploy's own Workers AI binding, which needs no key.
 */
function deployKey(env: Env, service: CompanyKeyService): string | null {
  if (service === "typesafe") return (env.TYPESAFE_API_KEY || "").trim() || null;
  return null;
}

export interface ServiceKey {
  /** The key to send. Null with source "deploy" means: the deploy has no secret, and a gateway may hold the key. */
  key: string | null;
  /** The Cloudflare account id saved with the key, for a service that needs one. Null when the key needs none. */
  accountId: string | null;
  /** "none": the service is off for this company. Never call it. */
  source: "company" | "partner" | "deploy" | "none";
}

/** The key that a company uses for a service, by the order above. */
export async function companyServiceKey(env: Env, companyId: string | null | undefined, service: CompanyKeyService): Promise<ServiceKey> {
  if (companyId) {
    const row = await readKeyRow(env, companyId, service);
    const own = row ? await openKeyRow(env, companyId, service, row) : null;
    if (own) return { key: own, accountId: row?.account_id ?? null, source: "company" };
  }
  const link = await partnerLink(env, companyId);
  if (link?.isClient) {
    const row = await readKeyRow(env, link.partnerId, service);
    const theirs = row ? await openKeyRow(env, link.partnerId, service, row) : null;
    if (theirs) return { key: theirs, accountId: row?.account_id ?? null, source: "partner" };
  }
  if (link?.ownAiRequired) return { key: null, accountId: null, source: "none" };
  return { key: deployKey(env, service), accountId: null, source: "deploy" };
}
