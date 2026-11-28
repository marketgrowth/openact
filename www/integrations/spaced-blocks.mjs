// Puts a line break between block-level tags that sit back to back in the built HTML, such as </li><li>.
// Lists made in code (array.map) render with no space between items, so their words run together in the
// page text ("Docs" and "Contribute" read as "DocsContribute") for search, screen-reader copy and AI agents.
// A line break between block tags changes nothing on screen. <pre> blocks are left as they are.
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join } from "node:path";

const BLOCKS = "li|div|p|dt|dd|h[1-6]|section|article|summary|details|ul|ol|dl|tr|td|th|figure|figcaption|blockquote|nav|header|footer|main|aside|a|button";
const GAP = new RegExp(`(</(?:${BLOCKS})>)(?=<(?:${BLOCKS}|/(?:${BLOCKS}))[\\s>])`, "g");

export function spaceBlocks(html) {
  // Split out <pre> blocks, where whitespace is content.
  return html
    .split(/(<pre[\s\S]*?<\/pre>)/)
    .map((part) => (part.startsWith("<pre") ? part : part.replace(GAP, "$1\n")))
    .join("");
}

export default function spacedBlocks() {
  return {
    name: "openact-spaced-blocks",
    hooks: {
      "astro:build:done": ({ dir }) => {
        const out = fileURLToPath(dir);
        for (const name of readdirSync(out)) {
          if (!name.endsWith(".html")) continue;
          const file = join(out, name);
          writeFileSync(file, spaceBlocks(readFileSync(file, "utf8")));
        }
      }
    }
  };
}
