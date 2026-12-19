import type { Env } from "./env.ts";
import {
  DECISION_KEY_SERVICE,
  DECISION_MODELS,
  decisionModelLabel,
  decisionProviderOf,
  isDecisionModel,
  isDecisionProvider,
  type DecisionChoice,
  type DecisionProvider,
  type DecisionSettings
} from "../shared/ai.ts";
import { companyServiceKey } from "./service-keys.ts";
import { siteState } from "./site-state.ts";
import { HttpError } from "./util.ts";

/*
 * Which decision model runs, and with whose key.
 *
 * A decision model answers typed questions and returns probabilities. Jev (TypeSafe) and Clef (Cloudflare) take the
 * same request, so an app writes its questions once and either model can answer them.
 *
 * Order for each request: the company's choice, then the site's choice (Site settings > AI), then the deploy default
 * from DECISION_PROVIDER and DECISION_MODEL. Nothing set anywhere gives the first model of the first provider.
 *
 * The key follows companyServiceKey: the company's own key, then a partner's key, then the deploy's secret.
 * Jev needs a key, so without one it cannot run. Clef runs on this deploy's Workers AI binding with no key at all,
 * which is why a deploy with no keys still gets typed judgments.
 */

/**
 * The deploy default, from DECISION_PROVIDER and DECISION_MODEL. TYPESAFE_MODEL still works for Jev.
 *
 * The default is Clef, because it runs on this deploy's own Workers AI binding. Nobody has to bring a key, so the
 * judgment checks work on a fresh deploy and in every company on it. Jev is one setting away for a deploy that
 * has a TypeSafe key and wants it.
 */
export function deployDecision(env: Env): { provider: DecisionProvider; model: string } {
  const provider = isDecisionProvider((env.DECISION_PROVIDER || "").trim()) ? ((env.DECISION_PROVIDER || "").trim() as DecisionProvider) : "cloudflare";
  const set = (env.DECISION_MODEL || "").trim() || (provider === "typesafe" ? (env.TYPESAFE_MODEL || "").trim() : "");
  // An unknown id from a secret is still sent, so a deploy can pin a model this release does not list yet.
  const model = set || DECISION_MODELS[provider][0].id;
  return { provider, model };
}

/** The site's choice, or the deploy default. Site settings are cached per isolate, so this stays a plain function. */
export function siteDecision(env: Env): DecisionChoice {
  const s = siteState();
  const provider = s?.decisionProvider ?? "";
  const model = s?.decisionModel ?? "";
  if (isDecisionProvider(provider) && model) return { provider, model, source: "site" };
  return { ...deployDecision(env), source: "default" };
}

type CompanyRow = { decision_provider: string | null; decision_model: string | null };

const noColumn = (e: unknown) => /no such (table|column)/i.test(String(e));

/** The decision model a company chose, or null to use the site's choice. */
export async function companyDecision(env: Env, companyId: string | null | undefined): Promise<DecisionChoice | null> {
  if (!companyId) return null;
  try {
    const row = await env.DB.prepare("SELECT decision_provider, decision_model FROM companies WHERE id = ?").bind(companyId).first<CompanyRow>();
    const provider = row?.decision_provider ?? "";
    const model = row?.decision_model ?? "";
    if (!isDecisionProvider(provider) || !model) return null;
    return { provider, model, source: "company" };
  } catch (e) {
    // Before migration 0019 runs, every company uses the site's choice.
    if (noColumn(e)) return null;
    throw e;
  }
}

/** What runs for this company, after the company, site and deploy fallbacks. The key is not read. */
export async function decisionChoice(env: Env, companyId: string | null | undefined): Promise<DecisionChoice> {
  return (await companyDecision(env, companyId)) ?? siteDecision(env);
}

export interface DecisionRun extends DecisionChoice {
  /** The key to send. Null for Clef on this deploy's Workers AI binding, which needs no key. */
  key: string | null;
  /** The company's own Cloudflare account id, for Clef with the company's own key. Null uses this deploy's binding. */
  accountId: string | null;
  /** Whose key it is. "none": the service is off for this company, so the app must not call it. */
  keySource: "company" | "partner" | "deploy" | "none";
}

/**
 * The decision model to call for one company, with its key.
 * Returns null when the chosen model cannot run: Jev without a key anywhere, or a partner that brings its own AI
 * and has not added one. A caller treats null as "no decision model", never as an answer.
 */
export async function decisionModel(env: Env, companyId: string | null | undefined): Promise<DecisionRun | null> {
  const choice = await decisionChoice(env, companyId);
  const service = DECISION_KEY_SERVICE[choice.provider];
  const { key, source, accountId } = await companyServiceKey(env, companyId, service);
  if (choice.provider === "typesafe") return key ? { ...choice, key, accountId: null, keySource: source } : null;
  // Clef: a company key needs its account id as well. Without a usable pair, the deploy's own binding runs it.
  if (source === "none") return null;
  const own = key && accountId ? { key, accountId } : null;
  return { ...choice, key: own?.key ?? null, accountId: own?.accountId ?? null, keySource: own ? source : "deploy" };
}

/** What the "default" option means on a settings page, such as "Site choice (Clef-flash)". */
export function decisionDefaultLabel(env: Env, scope: "site" | "company"): string {
  if (scope === "site") {
    const d = deployDecision(env);
    return `Deploy default (${decisionModelLabel(d.model)})`;
  }
  const s = siteDecision(env);
  return `${s.source === "site" ? "Site choice" : "Deploy default"} (${decisionModelLabel(s.model)})`;
}

/** The settings shape that the company and site pages both read. */
export function decisionSettings(env: Env, chosen: DecisionChoice | null, effective: DecisionChoice, scope: "site" | "company", canEdit: boolean): DecisionSettings {
  return {
    provider: chosen?.provider ?? "default",
    model: chosen?.model ?? null,
    effective,
    defaultLabel: decisionDefaultLabel(env, scope),
    canEdit
  };
}

/** Reads a saved provider and model from a request body. Returns a problem as text, or the choice, or null to clear it. */
export function cleanDecision(provider: unknown, model: unknown): { choice: { provider: DecisionProvider; model: string } | null } | { problem: string } {
  if (provider === "default" || provider === null || provider === undefined || provider === "") return { choice: null };
  if (!isDecisionProvider(provider)) return { problem: "Choose Jev or Clef as the decision model." };
  if (!isDecisionModel(provider, model)) return { problem: `Choose a model that ${provider === "typesafe" ? "TypeSafe" : "Cloudflare"} offers.` };
  // A model id belongs to one provider, so a mismatched pair is a bug in the caller, not a choice.
  if (decisionProviderOf(model) !== provider) return { problem: "That model does not belong to that provider." };
  return { choice: { provider, model } };
}

/** The decision settings that Company settings shows, with what it falls back to. */
export async function companyDecisionSettings(env: Env, companyId: string, canEdit: boolean): Promise<DecisionSettings> {
  const chosen = await companyDecision(env, companyId);
  return decisionSettings(env, chosen, chosen ?? siteDecision(env), "company", canEdit);
}

/** The decision settings that Site settings shows. */
export function siteDecisionSettings(env: Env, canEdit: boolean): DecisionSettings {
  const s = siteState();
  const provider = s?.decisionProvider ?? "";
  const model = s?.decisionModel ?? "";
  const chosen: DecisionChoice | null = isDecisionProvider(provider) && model ? { provider, model, source: "site" } : null;
  return decisionSettings(env, chosen, chosen ?? { ...deployDecision(env), source: "default" }, "site", canEdit);
}

/** Saves a company's decision model, or clears it so the company follows the site. Throws HttpError on bad input. */
export async function saveCompanyDecision(env: Env, companyId: string, provider: unknown, model: unknown): Promise<void> {
  const r = cleanDecision(provider, model);
  if ("problem" in r) throw new HttpError(400, r.problem);
  try {
    await env.DB.prepare("UPDATE companies SET decision_provider = ?, decision_model = ? WHERE id = ?")
      .bind(r.choice?.provider ?? null, r.choice?.model ?? null, companyId)
      .run();
  } catch (e) {
    if (noColumn(e)) throw new HttpError(503, "The decision model columns are missing. Run the database migrations, then try again.");
    throw e;
  }
}
