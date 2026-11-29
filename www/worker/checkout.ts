import { CHECKOUT_API, DIRECTOR_PRICES, isDirectorPlan, type DirectorPlan } from "../src/pricing.ts";

/*
 * Buy Director on https://openact.ing. The pricing section links to GET /api/checkout?plan=yearly or ?plan=monthly.
 * The Worker makes a Stripe Checkout Session through the REST API (no SDK) and sends the buyer there with a 303.
 * The price is set in src/pricing.ts and goes in the session as price_data, so no Stripe Price ids are needed.
 * The buyer can give the site address in a Checkout field, so the license key can name its host.
 * A 303 to /checkout?status=thanks or ?status=unavailable or ?status=error ends every path that is not a redirect to Stripe.
 * The Worker does not make license keys. A person issues the key in License Keys at on.openact.ing after the payment.
 */

export interface CheckoutEnv {
  /** Secret. A Stripe secret key or a restricted key that can write Checkout Sessions. The Contribute page uses the same key. */
  STRIPE_SECRET_KEY?: string;
  /** Optional. A connected account id (acct_...). Checkout then runs on that account. */
  STRIPE_ACCOUNT?: string;
}

export { CHECKOUT_API };

const back = (origin: string, status: "unavailable" | "error") => Response.redirect(`${origin}/checkout?status=${status}`, 303);

function sessionForm(origin: string, plan: DirectorPlan): URLSearchParams {
  const p = DIRECTOR_PRICES[plan];
  // Both plans are Stripe subscriptions: one bills every month, the other every year.
  return new URLSearchParams({
    mode: "subscription",
    "line_items[0][quantity]": "1",
    "line_items[0][price_data][currency]": "usd",
    "line_items[0][price_data][unit_amount]": String(p.cents),
    "line_items[0][price_data][recurring][interval]": plan === "monthly" ? "month" : "year",
    "line_items[0][price_data][product_data][name]": p.name,
    "line_items[0][price_data][product_data][description]": p.description,
    allow_promotion_codes: "true",
    "custom_fields[0][key]": "site_address",
    "custom_fields[0][type]": "text",
    "custom_fields[0][optional]": "true",
    "custom_fields[0][label][type]": "custom",
    "custom_fields[0][label][custom]": "Site address, such as app.example.com",
    success_url: `${origin}/checkout?status=thanks&plan=${plan}`,
    cancel_url: `${origin}/#pricing`,
    "metadata[source]": "openact-director",
    "metadata[plan]": plan,
    "subscription_data[metadata][source]": "openact-director",
    "subscription_data[metadata][plan]": plan
  });
}

export async function handleCheckout(request: Request, env: CheckoutEnv): Promise<Response> {
  const url = new URL(request.url);
  const origin = url.origin;
  if (request.method !== "GET" && request.method !== "HEAD") return new Response("Use GET.", { status: 405, headers: { Allow: "GET, HEAD" } });
  const plan = url.searchParams.get("plan");
  if (!isDirectorPlan(plan)) return new Response("Choose a plan: yearly or monthly.", { status: 400 });
  const key = (env.STRIPE_SECRET_KEY || "").trim();
  if (!key) return back(origin, "unavailable");

  const headers: Record<string, string> = { Authorization: `Bearer ${key}`, "Content-Type": "application/x-www-form-urlencoded" };
  const account = (env.STRIPE_ACCOUNT || "").trim();
  if (account) headers["Stripe-Account"] = account;

  let res: Response;
  try {
    res = await fetch("https://api.stripe.com/v1/checkout/sessions", { method: "POST", headers, body: sessionForm(origin, plan), signal: AbortSignal.timeout(15000) });
  } catch {
    return back(origin, "error");
  }
  const data = (await res.json().catch(() => null)) as { url?: string; error?: { type?: string; code?: string } } | null;
  if (!res.ok || !data?.url || !data.url.startsWith("https://checkout.stripe.com/")) {
    // Log the error type only. Never log the key.
    console.warn("[openact] Director checkout failed", res.status, data?.error?.type, data?.error?.code);
    return back(origin, "error");
  }
  return new Response(null, { status: 303, headers: { Location: data.url, "Cache-Control": "no-store" } });
}
