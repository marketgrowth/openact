/*
 * The A/B test for the home page hero at https://openact.ing.
 * GET / serves version A (the built home page) or version B (the page built at /v/hero-b), 50 / 50.
 * The visitor keeps the same version for 30 days in the oa_hero cookie. The cookie holds only "a" or "b".
 * Add ?hero=a or ?hero=b to the address to see one version and keep it. Use this to check each version.
 * Search engines and AI crawlers always get version A, and no cookie.
 * The hero tags every event with its version (src/scripts/track.ts), so Workers Logs and Analytics Engine can compare the two.
 * To end the test, delete the loser, remove this file and its line in index.ts, and set the winner in src/pages/index.astro.
 */

export const HERO_COOKIE = "oa_hero";
const VARIANT_PATH = { a: "/", b: "/v/hero-b" } as const;
type Variant = keyof typeof VARIANT_PATH;
const MAX_AGE = 60 * 60 * 24 * 30;
const BOT = /bot|crawl|spider|slurp|bing|google|gpt|claude|anthropic|perplexity|facebookexternalhit|embed|preview|curl|wget/i;

const isVariant = (v: unknown): v is Variant => v === "a" || v === "b";

function readCookie(request: Request): Variant | null {
  const match = (request.headers.get("cookie") || "").match(new RegExp(`(?:^|;\\s*)${HERO_COOKIE}=([ab])(?:;|$)`));
  return match ? (match[1] as Variant) : null;
}

/** True for the addresses that this module answers. */
export const isHomeRoute = (request: Request, pathname: string) =>
  (request.method === "GET" || request.method === "HEAD") && pathname === "/";

/** Visitors never open the version B page by its own address. Send them to the home page. */
export const isVariantAddress = (pathname: string) => pathname === "/v" || pathname.startsWith("/v/");

export async function serveHome(request: Request, assets: Fetcher): Promise<Response> {
  const url = new URL(request.url);
  const forced = url.searchParams.get("hero");
  const bot = BOT.test(request.headers.get("user-agent") || "");
  const saved = readCookie(request);
  const variant: Variant = isVariant(forced) ? forced : bot ? "a" : saved ?? (Math.random() < 0.5 ? "a" : "b");

  const page = await assets.fetch(new Request(new URL(VARIANT_PATH[variant], url), request));
  const res = new Response(page.body, page);
  // The answer depends on the cookie, so no cache may share it between visitors.
  res.headers.set("Cache-Control", "private, max-age=0, must-revalidate");
  res.headers.append("Vary", "Cookie");
  if (!bot && saved !== variant) {
    res.headers.append("Set-Cookie", `${HERO_COOKIE}=${variant}; Max-Age=${MAX_AGE}; Path=/; Secure; SameSite=Lax`);
  }
  return res;
}
