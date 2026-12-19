// The Ask panel on journal pages (src/components/blog/AskPanel.astro). The header button opens it.
// Each question goes to POST /api/ask (worker/ask.ts). The chat lives in this page only. Nothing is saved in the browser.
const panel = document.querySelector<HTMLElement>("[data-ask]");
if (panel) {
  const log = panel.querySelector<HTMLElement>("[data-ask-log]")!;
  const intro = panel.querySelector<HTMLElement>("[data-ask-intro]")!;
  const form = panel.querySelector<HTMLFormElement>("[data-ask-form]")!;
  const input = form.querySelector<HTMLInputElement>("input")!;
  const send = form.querySelector<HTMLButtonElement>("button[type=submit]")!;
  const openers = [...document.querySelectorAll<HTMLElement>("[data-ask-open]")];
  const slug = panel.dataset.slug || "";
  let history: { role: "user" | "assistant"; content: string }[] = [];
  let busy = false;
  let opener: HTMLElement | null = null;

  const setOpen = (open: boolean) => {
    panel.toggleAttribute("data-open", open);
    panel.toggleAttribute("inert", !open);
    openers.forEach((b) => b.setAttribute("aria-expanded", String(open)));
    if (open) setTimeout(() => input.focus(), 50);
    else opener?.focus();
  };
  panel.setAttribute("inert", "");

  openers.forEach((b) =>
    b.addEventListener("click", () => {
      opener = b;
      setOpen(!panel.hasAttribute("data-open"));
    })
  );
  panel.querySelector("[data-ask-close]")!.addEventListener("click", () => setOpen(false));
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && panel.hasAttribute("data-open")) setOpen(false);
  });

  const node = (cls: string, text = "") => {
    const el = document.createElement("div");
    el.className = cls;
    if (text) el.textContent = text;
    return el;
  };
  const scroll = () => (log.scrollTop = log.scrollHeight);

  const sourcesBlock = (sources: { heading: string; url: string }[]) => {
    const box = node("ask-from");
    box.append("From the journal:");
    const list = document.createElement("ul");
    for (const s of sources) {
      const li = document.createElement("li");
      const a = document.createElement("a");
      a.href = s.url;
      a.textContent = s.heading;
      li.append(a);
      list.append(li);
    }
    box.append(list);
    return box;
  };

  const ask = async (question: string) => {
    if (busy || !question.trim()) return;
    busy = true;
    send.disabled = true;
    intro.hidden = true;
    log.append(node("ask-msg ask-user", question));
    const reply = node("ask-msg ask-bot ask-wait", "Looking through the journal...");
    log.append(reply);
    scroll();
    try {
      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({ question, history, slug })
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; answer?: string; message?: string; sources?: { heading: string; url: string }[] };
      reply.className = "ask-msg ask-bot";
      reply.textContent = "";
      if (res.ok && data.ok && data.answer) {
        for (const part of data.answer.split(/\n{2,}/)) {
          const p = document.createElement("p");
          p.textContent = part.trim();
          reply.append(p);
        }
        if (data.sources?.length) reply.append(sourcesBlock(data.sources));
        history = [...history, { role: "user" as const, content: question }, { role: "assistant" as const, content: data.answer }].slice(-6);
      } else {
        reply.classList.add("ask-error");
        reply.textContent = data.message || "Ask could not answer now. Try again in a minute.";
        if (data.sources?.length) reply.append(sourcesBlock(data.sources));
      }
    } catch {
      reply.className = "ask-msg ask-bot ask-error";
      reply.textContent = "The connection failed. Check your network and try again.";
    } finally {
      busy = false;
      send.disabled = false;
      scroll();
      input.focus();
    }
  };

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const q = input.value.trim();
    input.value = "";
    void ask(q);
  });
  panel.querySelectorAll<HTMLElement>("[data-ask-q]").forEach((chip) => chip.addEventListener("click", () => void ask(chip.dataset.askQ || "")));
  panel.querySelector("[data-ask-new]")!.addEventListener("click", () => {
    if (busy) return;
    history = [];
    log.querySelectorAll(".ask-msg").forEach((m) => m.remove());
    intro.hidden = false;
    input.focus();
  });
}
