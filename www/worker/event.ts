/*
 * Site events at https://openact.ing. src/scripts/track.ts sends POST /api/event for each click on a link to the demo.
 * The Worker checks the event, writes one structured line to Workers Logs (observability is on in wrangler.jsonc) and, when the EVENTS binding exists, one data point to Workers Analytics Engine.
 * It stores no IP address and no user agent. The answer is always 204, so a failed event never shows in the page.
 * When GTM_SERVER_URL is set, the Worker also sends each event to the Measurement Protocol client of a server-side Google Tag Manager container. Without it, nothing leaves Cloudflare.
 * To chart the events, add the Analytics Engine binding that wrangler.jsonc shows in a comment, then query the dataset.
 */

export const EVENT_API = "/api/event";

/** The events that the site sends. The Worker drops any other name. */
const EVENTS = new Set(["demo_click"]);

export interface EventEnv {
  /** Optional. A Workers Analytics Engine dataset. Without it, events go to Workers Logs only. */
  EVENTS?: AnalyticsEngineDataset;
  /** Optional. The first-party URL of the server container, for example https://t.openact.ing. */
  GTM_SERVER_URL?: string;
  /** Optional. The activation path of the Measurement Protocol client in the server container. Default: /mp/collect. */
  GTM_MP_PATH?: string;
  /** Optional. A secret that the server container checks, so other senders cannot post events. */
  GTM_MP_SECRET?: string;
}

/** Send one event to the server container. A failure never reaches the visitor. */
async function forward(env: EventEnv, event: string, params: Record<string, string>) {
  if (!env.GTM_SERVER_URL) return;
  try {
    const url = new URL(env.GTM_MP_PATH || "/mp/collect", env.GTM_SERVER_URL);
    await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", ...(env.GTM_MP_SECRET ? { "x-mp-secret": env.GTM_MP_SECRET } : {}) },
      body: JSON.stringify({ client_id: crypto.randomUUID(), events: [{ name: event, params }] }),
      signal: AbortSignal.timeout(2000),
    });
  } catch {
    // The server container is down or slow. The event stays in Workers Logs.
  }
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
    console.log(JSON.stringify({ type: "site_event", event, label, location, path }));
    env.EVENTS?.writeDataPoint({ indexes: [event], blobs: [label, location, path], doubles: [1] });
    await forward(env, event, { label, location, page_path: path });
  } catch {
    // Bad input is dropped.
  }
  return done;
}
