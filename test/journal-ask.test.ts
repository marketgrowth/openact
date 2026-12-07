import { test } from "node:test";
import assert from "node:assert/strict";
import { buildContext, findSections, wantsSummary, type AskIndex } from "../www/worker/ask-search.ts";
import { handleAsk } from "../www/worker/ask.ts";

const index: AskIndex = {
  posts: [
    {
      id: "cloudflare",
      title: "Why We Chose Cloudflare",
      sections: [
        { heading: "Summarized answer", slug: "summarized-answer", text: "We chose Cloudflare so a business owns its data and its agents." },
        { heading: "What does the platform leave to you?", slug: "what-does-the-platform-leave-to-you", text: "Cloudflare secures the network. You secure your accounts, your keys and your own code." },
        { heading: "Your take-aways", slug: "your-take-aways", text: "Compare where your app runs and where its data lives." }
      ]
    },
    { id: "other", title: "Another post", sections: [{ heading: "Pricing notes", slug: "pricing-notes", text: "Plans start free." }] }
  ]
};

test("search finds the section that answers the question", () => {
  const hits = findSections(index, "What do I have to secure myself?", "cloudflare");
  assert.equal(hits[0]?.section.slug, "what-does-the-platform-leave-to-you");
});

test("a summary request starts with the short answer and the take-aways", () => {
  assert.ok(wantsSummary("Summarize this article"));
  const hits = findSections(index, "Summarize this article", "cloudflare");
  assert.equal(hits[0]?.section.slug, "summarized-answer");
  assert.ok(hits.some((h) => h.section.slug === "your-take-aways"));
});

test("a question with no match still gets the current post", () => {
  const hits = findSections(index, "zzz qqq", "cloudflare");
  assert.equal(hits.length, 1);
  assert.equal(hits[0]?.post.id, "cloudflare");
});

test("the context stays under the size limit", () => {
  const big: AskIndex = { posts: [{ id: "p", title: "P", sections: Array.from({ length: 5 }, (_, i) => ({ heading: `H${i}`, slug: `h${i}`, text: "word ".repeat(5000) })) }] };
  const context = buildContext(findSections(big, "word", "p", 5));
  assert.ok(context.length < 13000);
});

// The route, with a fake AI binding and a fake assets binding.
const env = (ai?: { run: (...a: unknown[]) => Promise<unknown> }) =>
  ({ AI: ai, ASSETS: { fetch: async () => new Response(JSON.stringify(index)) } }) as never;
const post = (body: unknown, headers: Record<string, string> = {}) =>
  new Request("https://journal.openact.ing/api/ask", { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body) });

(globalThis as { caches?: unknown }).caches = { default: { match: async () => undefined, put: async () => undefined } };

test("ask answers with sources, and cleans markdown and em dashes", async () => {
  let seen: { messages: { role: string; content: string }[] } | undefined;
  const ai = { run: async (_m: unknown, input: unknown) => ((seen = input as never), { response: "**You** secure your keys \u2014 and your code." }) };
  const res = await handleAsk(post({ question: "What do I secure?", slug: "cloudflare" }), env(ai));
  const data = (await res.json()) as { ok: boolean; answer: string; sources: { url: string }[] };
  assert.equal(res.status, 200);
  assert.equal(data.answer, "You secure your keys, and your code.");
  assert.ok(data.sources[0]?.url.startsWith("/blog/cloudflare#"));
  assert.match(seen!.messages[0]!.content, /Excerpts from the journal/);
  assert.equal(seen!.messages.at(-1)!.content, "What do I secure?");
});

test("ask reads the chat completion shape too", async () => {
  const ai = { run: async () => ({ choices: [{ message: { content: "Fine." } }] }) };
  const data = (await (await handleAsk(post({ question: "hi" }), env(ai))).json()) as { answer: string };
  assert.equal(data.answer, "Fine.");
});

test("ask refuses other origins, empty questions, GET and a missing binding", async () => {
  const ai = { run: async () => ({ response: "x" }) };
  assert.equal((await handleAsk(post({ question: "hi" }, { origin: "https://evil.example" }), env(ai))).status, 403);
  assert.equal((await handleAsk(post({ question: "  " }), env(ai))).status, 400);
  assert.equal((await handleAsk(new Request("https://journal.openact.ing/api/ask"), env(ai))).status, 405);
  assert.equal((await handleAsk(post({ question: "hi" }), env())).status, 503);
});

test("ask keeps the links when the model fails", async () => {
  const ai = { run: async () => { throw new Error("down"); } };
  const res = await handleAsk(post({ question: "What do I secure?", slug: "cloudflare" }), env(ai));
  const data = (await res.json()) as { ok: boolean; sources: unknown[] };
  assert.equal(res.status, 502);
  assert.equal(data.ok, false);
  assert.ok(data.sources.length > 0);
});
