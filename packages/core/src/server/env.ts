import type { User } from "../shared/types";

export interface Env {
  DB: D1Database;
  FILES: R2Bucket;
  AI: Ai;
  ASSETS: Fetcher;

  APP_NAME: string;
  /** Emails of the super admins, separated by commas. They set the app name and logo for this deploy. */
  SUPER_ADMIN_EMAILS?: string;
  APP_URL?: string;
  EMAIL_FROM: string;
  SIGNUP_MODE?: string;
  ALLOWED_EMAIL_DOMAINS?: string;
  AI_PROVIDER?: string;
  AI_MODEL?: string;
  /** A small, fast model for the scope check. Empty uses the default for the provider. */
  AI_SCOPE_MODEL?: string;
  /** One Durable Object per project for live updates over WebSockets. Optional: without it, pages poll. */
  PROJECT_ROOMS?: DurableObjectNamespace<import("./live").ProjectRoom>;
  /** Vectorize index for search by meaning. Optional: without it, search uses words only. */
  VECTORS?: VectorizeIndex;
  /** Workers AI embedding model. It must give vectors with the index's dimensions (768). */
  AI_EMBED_MODEL?: string;
  /** Secret. When set, Jev (TypeSafe) runs the scope check. */
  TYPESAFE_API_KEY?: string;
  /** A versioned Jev model, such as jev-1.14.0. Empty uses the pinned default. */
  TYPESAFE_MODEL?: string;
  /** Optional. Another base URL for the TypeSafe API, such as a gateway. */
  TYPESAFE_BASE_URL?: string;
  /**
   * The deploy's decision model: "typesafe" for Jev, or "cloudflare" for Clef. Empty means typesafe.
   * Site settings > AI replaces it, and a company can replace that. See docs/decision-models.md.
   */
  DECISION_PROVIDER?: string;
  /** A versioned decision model, such as jev-1.14.0 or @cf/cloudflare/clef-flash. Empty uses the first one listed. */
  DECISION_MODEL?: string;
  AI_GATEWAY_ID?: string;
  CF_ACCOUNT_ID?: string;
  /**
   * "on" lets AI agents sign in with OAuth 2.1 and call the apps' tools at /mcp. Empty or "off": the agent
   * routes answer 404. See docs/agent-access.md.
   */
  AGENT_ACCESS?: string;

  /**
   * Not a Worker setting. On a partner host (docs/partners.md), each request gets its own copy of env with the
   * partner's name here, so appName(env) and the emails of that request show the partner.
   */
  PARTNER_NAME?: string;

  /** Plans: the Stripe Price ids of the annual Director and Producer prices. A plan is for sale when its price is set. */
  STRIPE_PRICE_DIRECTOR?: string;
  STRIPE_PRICE_PRODUCER?: string;
  /** Plans: an optional page or mailto link to ask about plans, such as for Producer. */
  PLANS_CONTACT_URL?: string;
  /** The Director store. Empty uses https://on.openact.ing. */
  OPENACT_STORE_URL?: string;

  // Secrets
  /** A self-hosted deploy's license key from MarketGrowth. It gives every company on the deploy its plan. */
  OPENACT_LICENSE?: string;
  /** Stripe secret key. Plans use it, and so do contributions on the host. */
  STRIPE_SECRET_KEY?: string;
  /** The signing secret of the Stripe webhook for plans (whsec_...). */
  STRIPE_WEBHOOK_SECRET?: string;
  RESEND_API_KEY?: string;
  AUTH_SECRET?: string;
  ANTHROPIC_API_KEY?: string;
  OPENAI_API_KEY?: string;
  AI_GATEWAY_TOKEN?: string;
}

export type AppEnv = {
  Bindings: Env;
  Variables: { user: User | null; partner: import("./partners").Partner | null };
};
