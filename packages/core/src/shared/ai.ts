/*
 * Bring your own AI.
 * The deploy has a default AI (AI_PROVIDER and AI_MODEL). A company owner can replace it for the company.
 * Each person can replace both with their own provider, model and API key, when their company allows it.
 * Order for each request: the person's own AI, then the company AI, then the deploy default.
 */

/** Providers a company or a person can choose. Each one needs a converter in the agent and a key check in the core. */
export const COMPANY_AI_PROVIDERS = ["anthropic", "openai", "google"] as const;
export type CompanyAiProvider = (typeof COMPANY_AI_PROVIDERS)[number];

export const COMPANY_AI_PROVIDER_LABELS: Record<CompanyAiProvider, string> = {
  anthropic: "Claude (Anthropic)",
  openai: "GPT (OpenAI)",
  google: "Gemini (Google)"
};

/** Where to make a key, by provider. */
export const AI_KEY_LINKS: Record<CompanyAiProvider, { url: string; name: string; placeholder: string }> = {
  anthropic: { url: "https://console.anthropic.com/settings/keys", name: "console.anthropic.com", placeholder: "sk-ant-..." },
  openai: { url: "https://platform.openai.com/api-keys", name: "platform.openai.com", placeholder: "sk-..." },
  google: { url: "https://aistudio.google.com/apikey", name: "aistudio.google.com", placeholder: "Your Gemini API key" }
};

export interface AiModelChoice {
  id: string;
  label: string;
  help: string;
}

/**
 * The models people can choose, by provider. The first one is the recommended default.
 * List only models that pass `npm run ai:check`: a real request with tools, a tool result, and a second step.
 * The agent depends on tool calls, so a model that is weak at tool use does not go on this list.
 */
export const COMPANY_AI_MODELS: Record<CompanyAiProvider, AiModelChoice[]> = {
  anthropic: [
    { id: "claude-sonnet-5-5", label: "Claude Sonnet 5.5", help: "Strong at planning and tool use. A good default." },
    { id: "claude-haiku-5-5", label: "Claude Haiku 5.5", help: "The fastest and lowest cost." },
    { id: "claude-opus-5-5", label: "Claude Opus 5.5", help: "The strongest model. It costs the most." }
  ],
  openai: [
    { id: "gpt-6.2-sol", label: "GPT-6.2 Sol", help: "OpenAI's model for everyday agent work. A good default." },
    { id: "gpt-6.2-astra", label: "GPT-6.2 Astra", help: "OpenAI's strongest model for hard reasoning. It costs the most." }
  ],
  google: [
    { id: "gemini-3.8-flash", label: "Gemini 3.8 Flash", help: "Google's model for agents. Fast, and a good default." },
    { id: "gemini-4-argon", label: "Gemini 4 Argon", help: "Google's strongest reasoning model. It costs more." }
  ]
};

/** The small, fast model for the topic check, by provider. The topic check sends no tools. */
export const COMPANY_AI_SCOPE_MODELS: Record<CompanyAiProvider, string> = {
  anthropic: "claude-haiku-5-5",
  openai: "gpt-6-luna",
  google: "gemini-3.5-flash-lite"
};

/** The longest API key we accept. Real keys are much shorter. */
export const AI_KEY_MAX = 300;

/** Shown wherever a person or a company adds their own key. */
export const AI_KEY_NOTICE = [
  "Your own key charges your account with the provider for each request.",
  "AI output is not deterministic. The same request can give a different answer.",
  "Always check the work before you use it."
] as const;

/** GET /api/companies/:id/ai. The API key never comes back, only its last 4 characters. */
export interface CompanyAiSettings {
  /** "default" means the company uses the deploy default. */
  provider: CompanyAiProvider | "default";
  /** The chosen model, or null with the deploy default. */
  model: string | null;
  /** The last 4 characters of the saved key, or null. */
  keyHint: string | null;
  /** True when a key is saved but this deploy cannot read it, for example after AUTH_SECRET changed. */
  keyBroken: boolean;
  /** The deploy default, so the page can say what "default" means. */
  deployDefault: { provider: string; model: string };
  /** True when members can use their own AI key in this company. On by default. */
  memberKeys: boolean;
  /** True when this person can change the setting. Only company owners can. */
  canEdit: boolean;
  /**
   * Set when the company belongs to a partner (docs/partners.md). With ownAiRequired, the site's own AI never runs
   * here: the person's key, the company key or, for a client company, the partner's key must be set.
   */
  partner?: {
    name: string;
    /** True for a client company of the partner. */
    isClient: boolean;
    ownAiRequired: boolean;
    /** For a client company: the AI that the partner set, which runs when the company has none. */
    partnerAi: { provider: CompanyAiProvider; model: string } | null;
  } | null;
}

/* Keys for other services, such as TypeSafe (Jev). Company settings, under AI provider. */

export const COMPANY_KEY_SERVICES = ["typesafe", "cloudflare"] as const;
export type CompanyKeyService = (typeof COMPANY_KEY_SERVICES)[number];

export interface CompanyKeyInfo {
  label: string;
  use: string;
  /** Where to make the key. */
  url: string;
  name: string;
  /** True when the service also needs the company's own Cloudflare account id. */
  needsAccountId?: boolean;
  /** True when the service still runs without a company key, on this site's own account. */
  optional?: boolean;
}

export const COMPANY_KEY_INFO: Record<CompanyKeyService, CompanyKeyInfo> = {
  typesafe: {
    label: "TypeSafe (Jev)",
    use: "Jev is a judgment model. Apps use it for fast yes-or-no checks, such as whether a page answers a search.",
    url: "https://console.typesafe.ai/keys",
    name: "console.typesafe.ai"
  },
  cloudflare: {
    label: "Cloudflare (Clef)",
    use: "Clef is a judgment model on Workers AI. It answers the same typed questions as Jev. Without a key, it runs on this site's own Cloudflare account.",
    url: "https://dash.cloudflare.com/profile/api-tokens",
    name: "dash.cloudflare.com",
    needsAccountId: true,
    optional: true
  }
};

export function isCompanyKeyService(v: unknown): v is CompanyKeyService {
  return typeof v === "string" && (COMPANY_KEY_SERVICES as readonly string[]).includes(v);
}

/** Cleans a pasted service key. */
export function cleanServiceKey(raw: unknown): { key: string } | { problem: string } {
  if (typeof raw !== "string") return { problem: "Paste the API key as text." };
  const key = raw.trim();
  if (!key) return { problem: "Paste the API key." };
  if (key.length < 16 || key.length > AI_KEY_MAX || /\s/.test(key)) return { problem: "This does not look like an API key. Copy it again, without spaces." };
  return { key };
}

/** GET /api/companies/:id/keys. Keys never come back, only their last 4 characters. */
export interface CompanyKeySettings {
  keys: Array<{
    service: CompanyKeyService;
    /** The last 4 characters of this company's own key, or null. */
    keyHint: string | null;
    keyBroken: boolean;
    /** The company's own Cloudflare account id, for a service that needs one. Null when it is not set. */
    accountId: string | null;
    /** Whose key runs now. "none": the service is off for this company. */
    source: "company" | "partner" | "deploy" | "none";
  }>;
  /** The decision model of this company, with the choice it falls back to. */
  decision: DecisionSettings;
  /** The partner's name, when the company belongs to a partner. */
  partnerName: string | null;
  canEdit: boolean;
}

/*
 * Decision models (also called System One models).
 * A decision model answers typed questions about a state and returns probabilities, never prose.
 * Apps use one for fast judgments, such as whether a message is about the current project.
 * The judgments come from the model. The decision stays in code, in a truth table the app can test.
 *
 * Order for each request: the company's choice, then the site's choice, then the deploy default.
 */

export const DECISION_PROVIDERS = ["typesafe", "cloudflare"] as const;
export type DecisionProvider = (typeof DECISION_PROVIDERS)[number];

export const DECISION_PROVIDER_LABELS: Record<DecisionProvider, string> = {
  typesafe: "Jev (TypeSafe)",
  cloudflare: "Clef (Cloudflare)"
};

/** The service key that each decision model needs. Clef runs without one, on this site's Cloudflare account. */
export const DECISION_KEY_SERVICE: Record<DecisionProvider, CompanyKeyService> = {
  typesafe: "typesafe",
  cloudflare: "cloudflare"
};

/**
 * The decision models people can choose, by provider. The first one is the recommended default.
 * Jev runs on the TypeSafe API and needs a key. Clef runs on Workers AI, so it works on any deploy with no key.
 *
 * Clef leads the Cloudflare list, not the cheaper Clef-flash. Cloudflare's own figures put Clef-flash at 66.8 on
 * CLINC150 with its out-of-scope class, against 97.4 for Clef, and telling an out-of-scope request from an in-scope
 * one is the whole job of a scope check. The numbers are the vendor's own, so treat them as a starting point.
 */
export const DECISION_MODELS: Record<DecisionProvider, AiModelChoice[]> = {
  typesafe: [
    { id: "jev-1.14.0", label: "Jev 1.14", help: "The release the question wording and thresholds were set for. A good default." },
    { id: "jev-1.16.0", label: "Jev 1.16", help: "TypeSafe supports this release until December 2028. Check your thresholds after you switch." }
  ],
  cloudflare: [
    { id: "@cf/cloudflare/clef", label: "Clef", help: "Runs on this deploy's Cloudflare account. No key to add. The best of these at spotting an off-topic request." },
    { id: "@cf/cloudflare/clef-flash", label: "Clef-flash", help: "About six times cheaper per token, and much weaker at spotting an off-topic request." },
    { id: "@cf/cloudflare/clef-omni", label: "Clef-omni", help: "Reads audio and video as well as text and images. Use it only when an app sends those." }
  ]
};

/** The Workers AI model selector that goes in the request body, such as "clef-flash". */
export const clefSelector = (model: string) => model.replace(/^@cf\/cloudflare\//, "");

/** What runs after the fallbacks, for labels in the web app. */
export interface DecisionChoice {
  provider: DecisionProvider;
  model: string;
  /** Whose choice it is. */
  source: "company" | "site" | "default";
}

/** The decision model of a company or of the site. "default" means: use the next choice in the order. */
export interface DecisionSettings {
  provider: DecisionProvider | "default";
  model: string | null;
  /** What runs now, after the fallbacks. */
  effective: DecisionChoice;
  /** What "default" means here, as text, such as "Site choice (Clef-flash)". */
  defaultLabel: string;
  canEdit: boolean;
}

export function isDecisionProvider(v: unknown): v is DecisionProvider {
  return typeof v === "string" && (DECISION_PROVIDERS as readonly string[]).includes(v);
}

export function isDecisionModel(provider: DecisionProvider, model: unknown): model is string {
  return typeof model === "string" && DECISION_MODELS[provider].some((m) => m.id === model);
}

/** A readable name for a decision model id, such as "Clef-flash". Unknown ids come back as they are. */
export function decisionModelLabel(model: string): string {
  for (const list of Object.values(DECISION_MODELS)) {
    const found = list.find((m) => m.id === model);
    if (found) return found.label;
  }
  return model;
}

/** The provider that a decision model id belongs to, or null when no provider lists it. */
export function decisionProviderOf(model: string): DecisionProvider | null {
  for (const p of DECISION_PROVIDERS) if (DECISION_MODELS[p].some((m) => m.id === model)) return p;
  return null;
}

/*
 * The site-wide AI, in Site settings > AI.
 * A super admin picks the agent that every company uses until the company picks its own.
 * The deploy's own API keys stay in its secrets. The page only reports which providers have a key,
 * so a super admin cannot choose a provider that this deploy cannot reach.
 * Nothing set here means the deploy default from AI_PROVIDER, AI_MODEL and AI_SCOPE_MODEL.
 */

export const SITE_AI_PROVIDERS = ["workers-ai", "anthropic", "openai"] as const;
export type SiteAiProvider = (typeof SITE_AI_PROVIDERS)[number];

export const SITE_AI_PROVIDER_LABELS: Record<SiteAiProvider, string> = {
  "workers-ai": "Workers AI (this Cloudflare account)",
  anthropic: "Claude (Anthropic)",
  openai: "GPT (OpenAI)"
};

/** Workers AI needs no key, because the deploy already has the AI binding. */
export const SITE_AI_MODELS: Record<SiteAiProvider, AiModelChoice[]> = {
  "workers-ai": [
    { id: "@cf/meta/llama-3.3-70b-instruct-fp8-fast", label: "Llama 3.3 70B Fast", help: "Runs on this deploy's Cloudflare account. No key to add. A good default." },
    { id: "@cf/meta/llama-3.1-8b-instruct-fast", label: "Llama 3.1 8B Fast", help: "The fastest and lowest cost. It is weaker at tool use." }
  ],
  anthropic: COMPANY_AI_MODELS.anthropic,
  openai: COMPANY_AI_MODELS.openai
};

export function isSiteAiProvider(v: unknown): v is SiteAiProvider {
  return typeof v === "string" && (SITE_AI_PROVIDERS as readonly string[]).includes(v);
}

export function isSiteAiModel(provider: SiteAiProvider, model: unknown): model is string {
  return typeof model === "string" && SITE_AI_MODELS[provider].some((m) => m.id === model);
}

/** A readable name for any model id this app offers, site models included. */
export function anyModelLabel(model: string): string {
  for (const list of [...Object.values(SITE_AI_MODELS), ...Object.values(COMPANY_AI_MODELS)]) {
    const found = list.find((m) => m.id === model);
    if (found) return found.label;
  }
  return model;
}

/** GET /api/site, for super admins. The deploy's keys never come back, only whether each provider has one. */
export interface SiteAiSettings {
  /** The agent a super admin chose. "default" means the deploy default. */
  provider: SiteAiProvider | "default";
  /** The chosen model, or null with the deploy default. */
  model: string | null;
  /** The deploy default, so the page can say what "default" means. */
  deployDefault: { provider: string; model: string };
  /** The providers this deploy can reach. Workers AI is always one of them. A provider without a key is not offered. */
  providersReady: SiteAiProvider[];
  /** The decision model for the whole site. */
  decision: DecisionSettings;
}

/** GET /api/me/ai. A person's own AI. The key never comes back, only its last 4 characters. */
export interface UserAiSettings {
  /** "default" means the person uses the company AI or the deploy default. */
  provider: CompanyAiProvider | "default";
  model: string | null;
  keyHint: string | null;
  keyBroken: boolean;
  /** The companies of this person that turned off personal keys. The person's key does not run there. */
  blockedIn: string[];
}

export function isCompanyAiProvider(v: unknown): v is CompanyAiProvider {
  return typeof v === "string" && (COMPANY_AI_PROVIDERS as readonly string[]).includes(v);
}

export function isCompanyAiModel(provider: CompanyAiProvider, model: unknown): model is string {
  return typeof model === "string" && COMPANY_AI_MODELS[provider].some((m) => m.id === model);
}

/** A readable name for a model id, such as "Claude Sonnet 5.5". Unknown ids come back as they are. */
export function aiModelLabel(model: string): string {
  for (const list of Object.values(COMPANY_AI_MODELS)) {
    const found = list.find((m) => m.id === model);
    if (found) return found.label;
  }
  return model;
}

/** Cleans a pasted API key. Returns a problem as text, or the clean key. */
export function cleanApiKey(provider: CompanyAiProvider, raw: unknown): { key: string } | { problem: string } {
  if (typeof raw !== "string") return { problem: "Paste the API key as text." };
  const key = raw.trim();
  if (!key) return { problem: "Paste the API key." };
  if (key.length > AI_KEY_MAX || /\s/.test(key)) return { problem: "This does not look like an API key. Copy it again, without spaces." };
  if (provider === "anthropic" && !key.startsWith("sk-ant-")) return { problem: "Anthropic API keys start with sk-ant-. Copy the key again from console.anthropic.com." };
  if (provider === "openai" && (!key.startsWith("sk-") || key.startsWith("sk-ant-"))) {
    return { problem: "OpenAI API keys start with sk-. Copy the key again from platform.openai.com." };
  }
  if (provider === "google" && key.startsWith("sk-")) return { problem: "This looks like an OpenAI or Anthropic key. Copy your Gemini key from aistudio.google.com." };
  return { key };
}

/** The last 4 characters of a key, so people can tell which key is saved. */
export const keyHintOf = (key: string) => key.slice(-4);
