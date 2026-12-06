import { getCollection } from "astro:content";

/** A staging build sets SHOW_DRAFTS=1. The live build leaves it out, so drafts never ship. */
export const SHOW_DRAFTS = process.env.SHOW_DRAFTS === "1";

/** Posts for this build, newest first. */
export async function getPosts() {
  const posts = await getCollection("blog", ({ data }) => SHOW_DRAFTS || !data.draft);
  return posts.sort((a, b) => b.data.pubDate.valueOf() - a.data.pubDate.valueOf());
}

export const formatDate = (date: Date) =>
  date.toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
