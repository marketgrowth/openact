/*
 * Turns a page into Markdown, the way an AI agent reads it. Ported from hustle.sh (site/public/md.js).
 * Two users, one converter, so the Markdown always matches the page:
 *   - the AI view in the browser (src/scripts/view.ts), on the live DOM
 *   - the build (integrations/markdown-pages.mjs), on node-html-parser, for /index.md, /build.md and more
 * It reads only standard node fields, so it works on both.
 * Skipped: scripts, art, buttons, forms, anything aria-hidden, and anything marked data-md="skip".
 */

const SKIP = new Set(["SCRIPT", "STYLE", "SVG", "CANVAS", "NOSCRIPT", "TEMPLATE", "BUTTON", "FORM", "INPUT", "LABEL", "SELECT", "TEXTAREA", "DIALOG"]);
const BLOCK = /^(P|LI|DT|DD|FIGCAPTION|BLOCKQUOTE|PRE|H[1-6]|SUMMARY|BUTTON)$/;

const textOf = (n) => (n.nodeType === 3 ? (n.text ?? n.textContent ?? "") : "");
const tag = (n) => (n.tagName || "").toUpperCase();
const clean = (s) => s.replace(/\s+/g, " ");
const attr = (n, a) => (n.getAttribute ? n.getAttribute(a) : null);
// Tabs are buttons, but their labels are content, so they stay.
const skipped = (n) => (SKIP.has(tag(n)) && !(tag(n) === "BUTTON" && attr(n, "role") === "tab")) || attr(n, "data-md") === "skip" || attr(n, "aria-hidden") === "true" || attr(n, "hidden") !== null && attr(n, "hidden") !== undefined;
const kids = (n) => Array.from(n.childNodes || []);

function absolute(href, base) {
  if (!href) return "";
  if (href.startsWith("#")) return base + href;
  try {
    return new URL(href, base).href;
  } catch {
    return href;
  }
}

/** The text of an element on one line. Child elements are always split by a space, so words never join. */
function inline(node, base) {
  let out = "";
  for (const c of kids(node)) {
    if (c.nodeType === 3) out += clean(textOf(c));
    else if (c.nodeType === 1) {
      if (skipped(c)) continue;
      const t = tag(c);
      if (t === "BR") {
        out += " ";
        continue;
      }
      const inner = inline(c, base).trim();
      if (!inner) continue;
      if (t === "A") out += ` [${inner}](${absolute(attr(c, "href"), base)}) `;
      else if (t === "STRONG" || t === "B") out += ` **${inner}** `;
      else if (t === "CODE") out += ` \`${inner}\` `;
      else out += ` ${inner} `;
    }
  }
  return out.replace(/ +/g, " ").replace(/ ([.,:;!?)])/g, "$1").replace(/\( /g, "(");
}

function block(node, base, out) {
  for (const c of kids(node)) {
    if (c.nodeType === 3) {
      const s = clean(textOf(c)).trim();
      if (s) out.push(s);
      continue;
    }
    if (c.nodeType !== 1 || skipped(c)) continue;
    const t = tag(c);
    if (/^H[1-6]$/.test(t)) out.push(`${"#".repeat(Number(t[1]))} ${inline(c, base).trim()}`);
    else if (t === "P" || t === "FIGCAPTION" || t === "BLOCKQUOTE") {
      const s = inline(c, base).trim();
      if (s) out.push(t === "BLOCKQUOTE" ? `> ${s}` : s);
    } else if (t === "PRE") out.push("```\n" + (c.text ?? c.textContent ?? "").replace(/\n+$/, "") + "\n```");
    else if (t === "UL" || t === "OL") {
      let i = 1;
      const items = [];
      for (const li of kids(c)) {
        if (li.nodeType !== 1 || tag(li) !== "LI" || skipped(li)) continue;
        const s = inline(li, base).trim();
        if (s) items.push(`${t === "OL" ? `${i++}.` : "-"} ${s}`);
      }
      if (items.length) out.push(items.join("\n"));
    } else if (t === "DL") {
      const items = [];
      const walk = (n) => {
        for (const x of kids(n)) {
          if (x.nodeType !== 1 || skipped(x)) continue;
          const xt = tag(x);
          if (xt === "DT") items.push(`- **${inline(x, base).trim()}**`);
          else if (xt === "DD") {
            const s = inline(x, base).trim();
            if (s) items.push(`  ${s}`);
          } else walk(x);
        }
      };
      walk(c);
      if (items.length) out.push(items.join("\n"));
    } else if (t === "DETAILS") {
      const sum = kids(c).find((x) => x.nodeType === 1 && tag(x) === "SUMMARY");
      if (sum) out.push(`### ${inline(sum, base).trim()}`);
      for (const x of kids(c)) if (x !== sum && x.nodeType === 1 && !skipped(x)) block({ childNodes: [x] }, base, out);
    } else if (t === "IMG") {
      const alt = attr(c, "alt");
      if (alt) out.push(`(Image: ${alt})`);
    } else if (t === "A") {
      const s = inline(c, base).trim();
      if (s) out.push(`[${s}](${absolute(attr(c, "href"), base)})`);
    } else if (BLOCK.test(t)) {
      const s = inline(c, base).trim();
      if (s) out.push(s);
    } else if (hasBlockChild(c)) block(c, base, out);
    else {
      const s = inline(c, base).trim();
      if (s) out.push(s);
    }
  }
  return out;
}

/** True when an element holds headings, paragraphs, lists or other blocks, so it is a container, not a line of text. */
function hasBlockChild(n) {
  for (const c of kids(n)) {
    if (c.nodeType !== 1) continue;
    const t = tag(c);
    if (/^(H[1-6]|P|UL|OL|DL|DETAILS|FIGURE|PRE|BLOCKQUOTE|IMG|SECTION|ARTICLE|DIV|NAV|HEADER|FOOTER)$/.test(t)) return true;
  }
  return false;
}

/** Markdown for one root element, such as <main>. Links become absolute, based on `base`. */
export function toMarkdown(root, base = "https://openact.ing/") {
  return block(root, base, []).filter(Boolean).join("\n\n").replace(/\n{3,}/g, "\n\n") + "\n";
}
