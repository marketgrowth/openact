// The blog posts at https://openact.ing/blog. One Markdown file for each post in src/content/blog/.
// A post with draft: true stays out of the live build. A staging build shows drafts (SHOW_DRAFTS=1, see src/blog.ts).
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";

const blog = defineCollection({
  loader: glob({ pattern: "**/*.md", base: "./src/content/blog" }),
  schema: z.object({
    title: z.string(),
    /** One sentence under the title. */
    deck: z.string(),
    /** The search result text. */
    description: z.string(),
    author: z.string(),
    section: z.string(),
    tags: z.array(z.string()).default([]),
    /** Questions that the Ask panel suggests on this post. */
    questions: z.array(z.string()).default([]),
    pubDate: z.coerce.date(),
    updatedDate: z.coerce.date().optional(),
    readingTime: z.string().optional(),
    comments: z.boolean().default(false),
    draft: z.boolean().default(false)
  })
});

export const collections = { blog };
