/*
 * Site events at https://openact.ing. src/scripts/track.ts sends POST /api/event for each click on a link to the demo or to Deploy to Cloudflare, and once for each home page view.
 * The Worker checks the event, writes one structured line to Workers Logs (observability is on in wrangler.jsonc) and, when the EVENTS binding exists, one data point to Workers Analytics Engine.
 * It stores no IP address and no user agent. The answer is always 204, so a failed event never shows in the page.
 * To chart the events, add the Analytics Engine binding that wrangler.jsonc shows in a comment, then query the dataset.
 */

export const EVENT_API = "/api/event";

/** The events that the site sends. The Worker drops any other name. */
const EVENTS = new Set(["demo_click", "deploy_click", "home_view"]);

export interface EventEnv {
  /** Optional. A Workers Analytics Engine dataset. Without it, events go to Workers Logs only. */
  EVENTS?: AnalyticsEngineDataset;
}

const clean = (value: unknown, max: number) =>
  typeof value === "string" ? value.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "";

export async function handleEvent(request: Request, env: EventEnv): Promise<Response> {
  const done = new Response(null, { status: 204 });
  if (request.method !== "POST") return new Response(null, { status: 405, headers: { allow: "POST" } });
  const origin = request.headers.get("origin");
  if (origin && new URL(origin).host !== new URL(request.url).host) return done;
  try {
    const text = await request.text();
    if (text.length > 1024) return done;
    const body = JSON.parse(text) as Record<string, unknown>;
    const event = clean(body.event, 40);
    if (!EVENTS.has(event)) return done;
    const label = clean(body.label, 60);
    const location = clean(body.location, 60);
    const path = clean(body.path, 100);
    // The home page hero A/B test: "a" or "b". Empty on other pages.
    const variant = ["a", "b"].includes(clean(body.variant, 8)) ? clean(body.variant, 8) : "";
    console.log(JSON.stringify({ type: "site_event", event, label, location, path, variant }));
    env.EVENTS?.writeDataPoint({ indexes: [event], blobs: [label, location, path, variant], doubles: [1] });
  } catch {
    // Bad input is dropped.
  }
  return done;
}
