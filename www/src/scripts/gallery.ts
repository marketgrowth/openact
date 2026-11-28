// The arrow buttons and the "1 of 3" count for each screenshot row (components/apps/Gallery.astro).
// The row scrolls without this script. The script only adds the buttons and the count.
function setup(root: HTMLElement) {
  const track = root.querySelector<HTMLElement>("[data-gallery-track]");
  const prev = root.querySelector<HTMLButtonElement>("[data-gallery-prev]");
  const next = root.querySelector<HTMLButtonElement>("[data-gallery-next]");
  const count = root.querySelector<HTMLElement>("[data-gallery-count]");
  if (!track || !prev || !next) return;
  const slides = () => [...track.children] as HTMLElement[];

  // The slide whose left edge is nearest the left edge of the row.
  const current = () => {
    const left = track.getBoundingClientRect().left + parseFloat(getComputedStyle(track).scrollPaddingLeft || "0");
    let best = 0;
    let dist = Infinity;
    slides().forEach((s, i) => {
      const d = Math.abs(s.getBoundingClientRect().left - left);
      if (d < dist) [best, dist] = [i, d];
    });
    return best;
  };

  const update = () => {
    const max = track.scrollWidth - track.clientWidth;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max - 2;
    if (count) count.textContent = String(next.disabled ? slides().length : current() + 1);
  };

  const go = (step: number) => {
    const list = slides();
    const target = list[Math.max(0, Math.min(list.length - 1, current() + step))];
    if (!target) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const left = target.offsetLeft - track.offsetLeft - parseFloat(getComputedStyle(track).scrollPaddingLeft || "0");
    track.scrollTo({ left, behavior: reduce ? "auto" : "smooth" });
  };

  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  track.addEventListener("keydown", (e) => {
    if (e.key === "ArrowRight") (e.preventDefault(), go(1));
    if (e.key === "ArrowLeft") (e.preventDefault(), go(-1));
  });
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
}

document.querySelectorAll<HTMLElement>("[data-gallery]").forEach(setup);
