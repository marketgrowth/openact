import { handleContribute, isContributeRoute, type ContributeEnv } from "./contribute.ts";
import { isHomeRoute, isVariantAddress, serveHome } from "./ab.ts";
import { CONTACT_API, handleContact, type ContactEnv } from "./contact.ts";
import { handleProducer, PRODUCER_API, type ProducerEnv } from "./producer.ts";
import { CHECKOUT_API, handleCheckout, type CheckoutEnv } from "./checkout.ts";
import { EVENT_API, handleEvent, type EventEnv } from "./event.ts";
import { ASK_API, handleAsk, type AskEnv } from "./ask.ts";

/*
 * The openact-site Worker at https://openact.ing.
 * It picks the home page hero for the A/B test (/), sends www.openact.ing to openact.ing, answers the contribution routes (/api/contribute), sends the Producer form (/api/producer) and the Contact form (/api/contact), starts the Director checkout (/api/checkout), logs demo clicks (/api/event), answers questions about the journal (/api/ask) and serves the files that Astro builds into dist/.
 * The Promptbook (design.html) lives at https://design.openact.ing. That host shows it at "/", and openact.ing/design sends people there.
 * The files under /design/ (promptbook.md and promptbook.json) stay on both hosts, because the docs and agents link to them.
 * The open source page (oss.html) lives at https://oss.openact.ing. That host shows it at "/", and openact.ing/oss sends people there.
 * The journal (blog) lives at https://journal.openact.ing. That host shows the list (blog.html) at "/". The posts stay at /blog/<slug> on that host. openact.ing/blog sends people there.
 * Unlike the design host, the oss host serves the whole site, so its header, footer and drawers work. Its other pages are copies, and their canonical address is openact.ing.
 */

const DESIGN_HOST = "design.openact.ing";
const isDesignPage = (pathname: string) => pathname === "/design" || pathname === "/design/" || pathname === "/design.html";
const OSS_HOST = "oss.openact.ing";
const isOssPage = (pathname: string) => pathname === "/oss" || pathname === "/oss/" || pathname === "/oss.html";
const JOURNAL_HOST = "journal.openact.ing";
const isBlogPath = (pathname: string) => pathname === "/blog" || pathname === "/blog/" || pathname.startsWith("/blog/");

interface Env extends ContributeEnv, ProducerEnv, ContactEnv, CheckoutEnv, EventEnv, AskEnv {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    if (url.hostname === "www.openact.ing") {
      url.hostname = "openact.ing";
      return Response.redirect(url.toString(), 301);
    }
    if (url.hostname === DESIGN_HOST) {
      if (isDesignPage(url.pathname)) return Response.redirect(`https://${DESIGN_HOST}/`, 301);
      if (url.pathname === "/") return env.ASSETS.fetch(new Request(new URL("/design", url), request));
      return env.ASSETS.fetch(request);
    }
    if (isDesignPage(url.pathname)) return Response.redirect(`https://${DESIGN_HOST}/`, 301);
    if (isOssPage(url.pathname)) return Response.redirect(`https://${OSS_HOST}/`, 301);
    if (url.hostname === OSS_HOST && url.pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
      return env.ASSETS.fetch(new Request(new URL("/oss", url), request));
    }
    if (url.hostname === JOURNAL_HOST) {
      if (url.pathname === "/blog" || url.pathname === "/blog/" || url.pathname === "/blog.html") return Response.redirect(`https://${JOURNAL_HOST}/`, 301);
      if (url.pathname === "/" && (request.method === "GET" || request.method === "HEAD")) {
        return env.ASSETS.fetch(new Request(new URL("/blog", url), request));
      }
    } else if (url.hostname === "openact.ing" && isBlogPath(url.pathname)) {
      const rest = url.pathname === "/blog" || url.pathname === "/blog/" ? "/" : url.pathname;
      return Response.redirect(`https://${JOURNAL_HOST}${rest}`, 301);
    }
    if (url.pathname === "/open-source/" || url.pathname === "/features/") {
      url.pathname = url.pathname.slice(0, -1);
      return Response.redirect(url.toString(), 301);
    }
    if (isVariantAddress(url.pathname)) return Response.redirect(`${url.origin}/`, 302);
    if (isHomeRoute(request, url.pathname)) return serveHome(request, env.ASSETS);
    if (isContributeRoute(url.pathname)) return handleContribute(request, env);
    if (url.pathname === CONTACT_API) return handleContact(request, env);
    if (url.pathname === PRODUCER_API) return handleProducer(request, env);
    if (url.pathname === CHECKOUT_API) return handleCheckout(request, env);
    if (url.pathname === EVENT_API) return handleEvent(request, env);
    if (url.pathname === ASK_API) return handleAsk(request, env);
    return env.ASSETS.fetch(request);
  }
} satisfies ExportedHandler<Env>;
