// The Human and AI views. Human shows the page. AI shows the same page as Markdown, made from the page itself
// with the converter that also writes /index.md and the other .md files at build time.
// public/theme.js applies a saved "ai" choice before the page paints, so the page does not flash.
import { toMarkdown } from "./markdown.mjs";

const root = document.documentElement;
const KEY = "openact-view";
const main = document.getElementById("main");
const aiView = document.getElementById("ai-view");
const buttons = [...document.querySelectorAll<HTMLButtonElement>("[data-view-set]")];

function mdPath() {
  const p = location.pathname.replace(/\/$/, "");
  return p === "" ? "/index.md" : `${p}.md`;
}

function setView(view: "human" | "ai", save = true) {
  if (!main || !aiView) return;
  if (view === "ai") {
    const base = location.origin + location.pathname;
    aiView.textContent = `Source: ${base} (also at ${location.origin}${mdPath()} and ${location.origin}/llms.txt)\n\n` + toMarkdown(main, base);
    aiView.hidden = false;
    root.setAttribute("data-view", "ai");
  } else {
    aiView.hidden = true;
    root.removeAttribute("data-view");
  }
  buttons.forEach((b) => b.setAttribute("aria-checked", String(b.dataset.viewSet === view)));
  if (save) {
    try {
      if (view === "ai") localStorage.setItem(KEY, "ai");
      else localStorage.removeItem(KEY);
    } catch {
      // Storage can be blocked. The switch still works for this visit.
    }
  }
}

buttons.forEach((b) => b.addEventListener("click", () => setView(b.dataset.viewSet === "ai" ? "ai" : "human")));
document.querySelectorAll<HTMLElement>("[data-view-switch]").forEach((group) =>
  group.addEventListener("keydown", (e) => {
    if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)) return;
    e.preventDefault();
    const next = root.getAttribute("data-view") === "ai" ? "human" : "ai";
    setView(next);
    group.querySelector<HTMLButtonElement>(`[data-view-set="${next}"]`)?.focus();
  })
);
// A link into the page, such as #plans, goes back to the Human view first.
document.addEventListener("click", (e) => {
  const a = e.target instanceof Element ? e.target.closest('a[href^="#"], a[href^="/#"]') : null;
  if (a && root.getAttribute("data-view") === "ai") setView("human");
});
setView(root.getAttribute("data-view") === "ai" ? "ai" : "human", false);
