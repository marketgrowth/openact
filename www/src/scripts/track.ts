// Event tracking for clicks on links to the demo ("Try the demo", "Live demo", "Open the demo" and the others) and to Deploy to Cloudflare.
// It sends one "demo_click" or "deploy_click" event to /api/event for each click. The Worker logs it (worker/event.ts).
// The event holds the button text, where on the page the button is and the page path. It holds no personal data.
// It sends nothing when the browser sends Do Not Track or Global Privacy Control.
import { DEMO_URL, DEPLOY_URL } from "../site";

const DEMO_HOST = new URL(DEMO_URL).host;
const DEPLOY_HOST = new URL(DEPLOY_URL).host;
const EVENT_API = "/api/event";

const optedOut = () => navigator.doNotTrack === "1" || (navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true;

/** Names where on the page a link sits: a band or section id, or header, mobile menu or footer. */
function placeOf(link: Element): string {
  const named = link.closest("[data-track-location]")?.getAttribute("data-track-location");
  if (named) return named;
  if (link.closest("#mobile-menu, [data-mobile-menu]")) return "mobile-menu";
  if (link.closest("header")) return "header";
  if (link.closest("footer")) return "footer";
  return link.closest("section[id]")?.id ?? "page";
}

/** The home page hero version (A/B test) that this visitor sees. Empty on other pages. */
const variant = document.querySelector("[data-hero-variant]")?.getAttribute("data-hero-variant") ?? "";

function send(event: string, data: Record<string, string>) {
  if (optedOut()) return;
  if (variant) data = { ...data, variant };
  const body = JSON.stringify({ event, ...data });
  try {
    const queued = navigator.sendBeacon?.(EVENT_API, new Blob([body], { type: "application/json" }));
    if (!queued) void fetch(EVENT_API, { method: "POST", body, headers: { "content-type": "application/json" }, keepalive: true }).catch(() => {});
  } catch {
    // A tracking error never blocks the click.
  }
  // Cloudflare Zaraz, when it runs on the zone, sends the same event to the tools set up in the Cloudflare dashboard.
  try {
    (window as Window & { zaraz?: { track: (name: string, props?: Record<string, string>) => void } }).zaraz?.track(event, data);
  } catch {
    // A tag error never blocks the click.
  }
  // A tag manager that a page adds later can read the same event.
  (window as Window & { dataLayer?: unknown[] }).dataLayer?.push({ event, ...data });
}

function onClick(e: MouseEvent) {
  const link = (e.target as Element | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
  if (!link) return;
  let host = "";
  try {
    host = new URL(link.href, location.href).host;
  } catch {
    return;
  }
  if (host !== DEMO_HOST && host !== DEPLOY_HOST) return;
  send(host === DEMO_HOST ? "demo_click" : "deploy_click", {
    label: (link.textContent ?? "").replace(/\s+/g, " ").trim().slice(0, 60),
    location: placeOf(link),
    path: location.pathname
  });
}

// One "home_view" event for each home page view, so click rates have a count of visitors for each version.
if (variant) send("home_view", { label: "", location: "hero", path: location.pathname });

// "click" covers left clicks and keyboard use. "auxclick" covers the middle button, which opens a new tab.
document.addEventListener("click", onClick, { capture: true });
document.addEventListener("auxclick", (e) => e.button === 1 && onClick(e), { capture: true });
