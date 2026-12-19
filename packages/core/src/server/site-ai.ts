import type { Env } from "./env.ts";
import { SITE_AI_PROVIDERS, isSiteAiModel, isSiteAiProvider, type SiteAiProvider } from "../shared/ai.ts";
import { siteState } from "./site-state.ts";

/*
 * The site-wide AI, from Site settings > AI.
 *
 * A super admin picks the agent that every company uses until the company picks its own. Nothing set here means the
 * deploy default from AI_PROVIDER and AI_MODEL, so an untouched deploy keeps working exactly as before.
 *
 * The deploy's own API keys stay in its secrets. Only Workers AI runs without one, so a provider whose key this
 * deploy does not have is never offered and never saved. That keeps a super admin from choosing an AI that fails
 * on the first request.
 */

export interface SiteAiChoice {
  /** The provider to use. It is a SiteAiProvider when a super admin chose one, otherwise whatever AI_PROVIDER says. */
  provider: string;
  /** The model a super admin chose, or null to let the caller pick its own default for the provider. */
  model: string | null;
  /** True when a super admin chose this. False means the deploy default. */
  fromSite: boolean;
}

/** The providers this deploy can reach. Workers AI needs no key, so it is always one of them. */
export function readyProviders(env: Env): SiteAiProvider[] {
  return SITE_AI_PROVIDERS.filter((p) => {
    if (p === "workers-ai") return true;
    if (p === "anthropic") return !!(env.ANTHROPIC_API_KEY || "").trim();
    if (p === "openai") return !!(env.OPENAI_API_KEY || "").trim();
    return false;
  });
}

/**
 * The site-wide agent. Site settings are cached per isolate, so this stays a plain function.
 * A saved provider whose key is gone falls back to the deploy default, so a removed secret does not break requests.
 */
export function siteAi(env: Env): SiteAiChoice {
  const s = siteState();
  const provider = s?.aiProvider ?? "";
  if (isSiteAiProvider(provider) && readyProviders(env).includes(provider)) {
    const model = s?.aiModel ?? "";
    return { provider, model: isSiteAiModel(provider, model) ? model : null, fromSite: true };
  }
  return { provider: (env.AI_PROVIDER || "workers-ai").trim().toLowerCase(), model: null, fromSite: false };
}
