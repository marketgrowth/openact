/*
 * Finds the parts of the journal that answer a question. It has no network calls, so the tests can run it.
 * The index comes from /ask-index.json (src/pages/ask-index.json.ts). One entry for each section of each post.
 * The score is BM25 over the words in a section, with the post title and section heading counted twice.
 */

export interface AskSection {
  heading: string;
  /** The anchor on the post page, such as "what-is-openact-core". */
  slug: string;
  text: string;
}

export interface AskPost {
  id: string;
  title: string;
  sections: AskSection[];
}

export interface AskIndex {
  posts: AskPost[];
}

export interface AskHit {
  post: AskPost;
  section: AskSection;
  score: number;
}

const STOP = new Set(
  "a an and are as at be but by can do does for from has have how i if in into is it its me my of on or our so than that the their them then there these they this to us was we what when where which who why will with you your".split(" ")
);

export const MAX_SECTION_CHARS = 6000;
export const MAX_CONTEXT_CHARS = 12000;

const words = (text: string): string[] =>
  (text.toLowerCase().match(/[a-z0-9][a-z0-9.+#-]*[a-z0-9]|[a-z0-9]/g) || []).filter((w) => w.length > 1 && !STOP.has(w));

/** True when the reader wants an overview of the whole post. */
export const wantsSummary = (question: string): boolean => /\b(summar(y|ize|ise)|tl;?dr|overview|key points|main points|take-?aways?|in short)\b/i.test(question);

/** The sections to show the model. Best matches first. */
export function findSections(index: AskIndex, question: string, currentId = "", max = 3): AskHit[] {
  const docs = index.posts.flatMap((post) =>
    post.sections.map((section) => ({ post, section, terms: words(`${post.title} ${post.title} ${section.heading} ${section.heading} ${section.text}`) }))
  );
  if (!docs.length) return [];
  const average = docs.reduce((sum, d) => sum + d.terms.length, 0) / docs.length || 1;
  const query = [...new Set(words(question))];
  const have = new Map<string, number>();
  for (const d of docs) for (const t of new Set(d.terms)) have.set(t, (have.get(t) || 0) + 1);

  const scored: AskHit[] = docs.map((d) => {
    const count = new Map<string, number>();
    for (const t of d.terms) count.set(t, (count.get(t) || 0) + 1);
    let score = 0;
    for (const q of query) {
      const f = count.get(q) || 0;
      if (!f) continue;
      const n = have.get(q) || 0;
      const idf = Math.log(1 + (docs.length - n + 0.5) / (n + 0.5));
      score += idf * ((f * 2.2) / (f + 1.2 * (0.25 + (0.75 * d.terms.length) / average)));
    }
    // The reader is on this post, so its sections count a little more.
    if (currentId && d.post.id === currentId) score *= 1.4;
    return { post: d.post, section: d.section, score };
  });

  const picked: AskHit[] = [];
  const add = (hit: AskHit | undefined) => {
    if (hit && !picked.some((p) => p.section === hit.section)) picked.push(hit);
  };

  if (wantsSummary(question) && currentId) {
    // Start with the post's own short answer and its take-aways.
    const own = scored.filter((s) => s.post.id === currentId);
    add(own[0]);
    add(own.find((s) => /take-?aways?/i.test(s.section.heading)));
  }
  for (const hit of scored.filter((s) => s.score > 0).sort((a, b) => b.score - a.score)) {
    if (picked.length >= max) break;
    add(hit);
  }
  if (!picked.length && currentId) add(scored.find((s) => s.post.id === currentId));
  return picked.slice(0, max);
}

/** The text that goes to the model: numbered excerpts that stay under the size limit. */
export function buildContext(hits: AskHit[]): string {
  const parts: string[] = [];
  let used = 0;
  hits.forEach((hit, i) => {
    const room = Math.min(MAX_SECTION_CHARS, MAX_CONTEXT_CHARS - used);
    if (room < 300) return;
    const text = hit.section.text.length > room ? hit.section.text.slice(0, room) + " ..." : hit.section.text;
    parts.push(`[${i + 1}] ${hit.post.title}, section "${hit.section.heading}"\n${text}`);
    used += text.length;
  });
  return parts.join("\n\n");
}
