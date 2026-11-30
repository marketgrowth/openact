/*
 * The Contact drawer on every page of https://openact.ing. The header opens it.
 * POST /api/contact takes the form and emails it through Resend. Reply-To is the visitor, so a reply goes straight to them.
 * A plain form post (no JavaScript) gets a 303 back to the page it came from, with #contact-sent or #contact-error.
 * A post with Accept: application/json gets { ok: true } or { ok: false, message }.
 * Read www/README.md for the settings.
 */

/** Settings for the Contact form, on the openact-site Worker. */
export interface ContactEnv {
  /** Secret. A Resend API key that can send email. The Producer form uses the same key. */
  RESEND_API_KEY?: string;
  /** Where messages go. One address, or more with commas. When unset, PRODUCER_TO is used. */
  CONTACT_TO?: string;
  /** The sender, such as "OpenAct <hello@openact.ing>". Resend must have the domain verified. When unset, PRODUCER_FROM is used. */
  CONTACT_FROM?: string;
  PRODUCER_TO?: string;
  PRODUCER_FROM?: string;
}

export const CONTACT_API = "/api/contact";

const MAX_MESSAGE = 4000;
const LIMIT_PER_HOUR = 5;
const EMAIL_RE = /^[^\s@<>"]{1,64}@[^\s@<>"]{1,190}\.[a-z]{2,}$/i;
const TOPICS = ["A question about OpenAct", "Pricing and plans", "Producer: a custom app", "A partnership", "Something else"];

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" }
  });
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const clean = (v: FormDataEntryValue | null, n: number) => (typeof v === "string" ? v.replace(/\r\n?/g, "\n").trim().slice(0, n) : "");
const oneLine = (v: FormDataEntryValue | null, n: number) => clean(v, n).replace(/[\r\n<>]/g, " ");
const isLocal = (origin: string) => /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin);

/** Counts posts per IP for one hour in this data center's cache. It slows spam. It is not a strict limit. */
async function overLimit(ip: string, origin: string): Promise<boolean> {
  const cache = caches.default;
  const key = new Request(`${origin}/__limit/contact/${encodeURIComponent(ip)}`);
  const hit = await cache.match(key);
  const count = hit ? Number(await hit.text()) || 0 : 0;
  if (count >= LIMIT_PER_HOUR) return true;
  await cache.put(key, new Response(String(count + 1), { headers: { "Cache-Control": "max-age=3600" } }));
  return false;
}

/** The page a plain form post goes back to. Only a page on this site counts. */
function backTo(request: Request, origin: string): string {
  try {
    const ref = new URL(request.headers.get("referer") || "");
    if (ref.origin === origin) return origin + ref.pathname;
  } catch {
    // No usable referrer. Go to the home page.
  }
  return origin + "/";
}

export async function handleContact(request: Request, env: ContactEnv): Promise<Response> {
  const url = new URL(request.url);
  const wantsJson = (request.headers.get("Accept") || "").includes("application/json");
  const reply = (ok: boolean, message = "", status = 200) =>
    wantsJson
      ? json(ok ? { ok: true } : { ok: false, message }, status)
      : new Response(null, { status: 303, headers: { Location: `${backTo(request, url.origin)}#${ok ? "contact-sent" : "contact-error"}`, "Cache-Control": "no-store" } });

  if (request.method !== "POST") return json({ ok: false, message: "Use POST to send the form." }, 405);
  // Only a page on this site sends this form. A browser always sends Origin on a POST.
  const from = request.headers.get("origin");
  if (from && from !== url.origin && !isLocal(from)) return reply(false, "Send the form from openact.ing.", 403);

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return reply(false, "Send the form again.", 400);
  }
  // The honeypot box. People leave it clear. Report success and send nothing.
  if (clean(form.get("botcheck"), 10)) return reply(true);

  const name = oneLine(form.get("name"), 200);
  const email = oneLine(form.get("email"), 254);
  const asked = oneLine(form.get("topic"), 100);
  const topic = TOPICS.includes(asked) ? asked : TOPICS[TOPICS.length - 1];
  const message = clean(form.get("message"), MAX_MESSAGE);
  if (!name) return reply(false, "Enter your name.", 400);
  if (!EMAIL_RE.test(email)) return reply(false, "Enter a valid email address.", 400);
  if (!message) return reply(false, "Write a message.", 400);

  const key = (env.RESEND_API_KEY || "").trim();
  const to = (env.CONTACT_TO || env.PRODUCER_TO || "").split(",").map((s) => s.trim()).filter(Boolean);
  const sender = (env.CONTACT_FROM || env.PRODUCER_FROM || "").trim();
  if (!key || !to.length || !sender) {
    console.warn("[openact] Set RESEND_API_KEY, CONTACT_TO and CONTACT_FROM on openact-site to turn on the Contact form.");
    return reply(false, "The form is not set up yet. Try again later.", 503);
  }
  if (await overLimit(request.headers.get("CF-Connecting-IP") || "unknown", url.origin)) {
    return reply(false, "Too many messages. Try again in an hour.", 429);
  }

  const subject = `OpenAct contact: ${topic}`;
  const text = `Name: ${name}\nEmail: ${email}\nTopic: ${topic}\n\n${message}\n\nReply to this email to answer the visitor.`;
  const rows: [string, string][] = [["Name", name], ["Email", email], ["Topic", topic], ["Message", message]];
  const html = `<!doctype html><html lang="en"><body style="margin:0;background:#f3f5f4;">
<div style="max-width:600px;margin:0 auto;padding:28px 24px;font-family:'IBM Plex Sans',Arial,sans-serif;font-size:15px;line-height:1.55;color:#0c110f;">
<p style="margin:0 0 18px;font-weight:700;font-size:18px;">${esc(subject)}</p>
<table role="presentation" style="width:100%;border-collapse:collapse;">
${rows.map(([label, value]) => `<tr><th style="text-align:left;vertical-align:top;padding:8px 12px 8px 0;border-top:1px solid #d6ddd9;font-weight:600;width:24%;">${esc(label)}</th><td style="padding:8px 0;border-top:1px solid #d6ddd9;white-space:pre-wrap;">${esc(value)}</td></tr>`).join("\n")}
</table>
<p style="margin:18px 0 0;font-size:13px;color:#66706c;">Sent from the Contact drawer on openact.ing. Reply to this email to answer the visitor.</p>
</div></body></html>`;

  let res: Response;
  try {
    res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: sender,
        to,
        reply_to: `"${name.replace(/"/g, "")}" <${email}>`,
        subject,
        text,
        html,
        tags: [{ name: "source", value: "contact-form" }]
      }),
      signal: AbortSignal.timeout(15000)
    });
  } catch {
    return reply(false, "We could not send your message. Try again in a minute.", 502);
  }
  if (!res.ok) {
    console.warn("[openact] Resend did not send the Contact form:", res.status);
    return reply(false, "We could not send your message. Try again in a minute.", 502);
  }
  return reply(true);
}
