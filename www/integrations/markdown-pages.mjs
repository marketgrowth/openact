// Writes a Markdown copy of each page, and llms.txt, after the site builds.
// The copies use the same converter as the AI view in the browser (src/scripts/markdown.mjs), so they match the page.
//   /oss.md (the oss.openact.ing page), /index.md, /features.md, /open-source.md, /build.md, /producer.md, /pricing.md, /apps-roadmap.md, /contribute.md  and  /llms.txt
import { readFileSync, writeFileSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { parse } from "node-html-parser";
import { toMarkdown } from "../src/scripts/markdown.mjs";

const ORIGIN = "https://openact.ing";
const PAGES = [
  { html: "index.html", md: "index.md", path: "/", about: "what OpenAct is on Cloudflare, the screens, what it runs on, pricing ($349 a year or $119 a month for Director) and the questions people ask" },
  { html: "features.html", md: "features.md", path: "/features", about: "what the free core gives every app, the demo tour, how to deploy it and the Director plans" },
  { html: "open-source.html", md: "open-source.md", path: "/open-source", about: "the open source core, the demo tour, the Director apps and the plans" },
  { html: "build.html", md: "build.md", path: "/build", about: "how to build your own apps on the free core with a coding agent" },
  { html: "producer.html", md: "producer.md", path: "/producer", about: "Producer, the done-for-you plan: we build your custom app with you" },
  { html: "pricing.html", md: "pricing.md", path: "/pricing", about: "the plans (free core, Director at $349 a year or $119 a month, Producer) and what Cloudflare hosting costs" },
  { html: "apps-roadmap.html", md: "apps-roadmap.md", path: "/apps-roadmap", about: "every planned app, official and third-party, with its stage and plan" },
  { html: "contribute.html", md: "contribute.md", path: "/contribute", about: "how to help build OpenAct" },
  // oss.html is served at https://oss.openact.ing/. Its Markdown copy is /oss.md on that host.
  { html: "oss.html", md: "oss.md", path: "/", origin: "https://oss.openact.ing", about: "the open source code, the MPL 2.0 license in plain words, how to deploy it and how to help" }
];

export default function markdownPages() {
  return {
    name: "openact-markdown-pages",
    hooks: {
      "astro:build:done": ({ dir, logger }) => {
        const out = fileURLToPath(dir);
        const written = [];
        for (const page of PAGES) {
          const file = join(out, page.html);
          if (!existsSync(file)) continue;
          // pre is parsed as normal HTML, so code blocks come out as text, not as raw markup.
          const doc = parse(readFileSync(file, "utf8"), { blockTextElements: { script: true, noscript: true, style: true } });
          const main = doc.querySelector("main");
          if (!main) throw new Error(`${page.html} has no <main>.`);
          const title = doc.querySelector("title")?.text ?? "OpenAct";
          const description = doc.querySelector('meta[name="description"]')?.getAttribute("content") ?? "";
          const url = (page.origin ?? ORIGIN) + (page.path === "/" ? "/" : page.path);
          const md = toMarkdown(main, url);
          writeFileSync(join(out, page.md), `Title: ${title}\nSource: ${url}\n\n> ${description}\n\n${md}`);
          written.push({ ...page, title });
        }
        const list = written.map((p) => `- [${p.title}](${p.origin ?? ORIGIN}/${p.md}): ${p.about}.`).join("\n");
        writeFileSync(
          join(out, "llms.txt"),
          `# OpenAct

> OpenAct is an open source framework for business apps on Cloudflare. It comes with a Projects app and runs in your own Cloudflare account. Under the Mozilla Public License 2.0.

OpenAct is made by MarketGrowth CX LLC. The demo runs at https://a.openact.ing and resets every night. The docs are at https://docs.openact.ing.

## Pages

${list}

## More

- [Docs](https://docs.openact.ing): guides for app builders and site owners.
- [GitHub](https://github.com/marketgrowth/openact): the code.
- [Design system](https://design.openact.ing): the Promptbook for app makers and their coding agents.
- [Open source](https://oss.openact.ing): the MPL 2.0 code, the license in plain words and how to help.
`
        );
        logger.info(`Wrote ${written.length} Markdown pages and llms.txt.`);
      }
    }
  };
}
