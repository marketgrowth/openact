// The journal as plain text, one entry for each section of each post. The Worker (worker/ask.ts) searches it to answer questions in the Ask panel.
// It lists only published posts. A staging build with SHOW_DRAFTS=1 also lists drafts.
import { render } from "astro:content";
import { getPosts } from "../blog";

/** Markdown and HTML to the plain text that a reader sees. */
const plain = (md: string) =>
  md
    .replace(/<details[\s\S]*?<\/details>/g, "")
    .replace(/<[^>]+>/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, "")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, "")
    .replace(/\s\[\d+(,\s*\d+)*\]/g, "")
    .replace(/[*_`]{1,3}/g, "")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export async function GET() {
  const posts = await getPosts();
  const out = [];
  for (const post of posts) {
    const { headings } = await render(post);
    const slugs = headings.filter((h) => h.depth === 2);
    // The text before the first H2 is the intro. Each later piece starts with its own H2 line.
    const pieces = (post.body ?? "").split(/^## .*$/m);
    const sections = slugs.map((h, i) => ({ heading: h.text, slug: h.slug, text: plain(pieces[i + 1] ?? "") })).filter((s) => s.text);
    out.push({ id: post.id, title: post.data.title, sections });
  }
  return new Response(JSON.stringify({ posts: out }), { headers: { "Content-Type": "application/json; charset=utf-8" } });
}
