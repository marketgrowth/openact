// A carousel of cards, after Better Stack's product carousels. Markup:
//   <div data-carousel> <button data-carousel-prev> <button data-carousel-next> <div data-carousel-track> <article> ...
// The track scrolls and snaps by itself. Without JavaScript, people scroll it with a finger or a trackpad.
document.querySelectorAll<HTMLElement>("[data-carousel]").forEach((root) => {
  const track = root.querySelector<HTMLElement>("[data-carousel-track]");
  const prev = root.querySelector<HTMLButtonElement>("[data-carousel-prev]");
  const next = root.querySelector<HTMLButtonElement>("[data-carousel-next]");
  if (!track || !prev || !next) return;
  const step = () => {
    const card = track.firstElementChild as HTMLElement | null;
    return card ? card.getBoundingClientRect().width + parseFloat(getComputedStyle(track).columnGap || "0") : track.clientWidth;
  };
  const update = () => {
    const max = track.scrollWidth - track.clientWidth - 2;
    prev.disabled = track.scrollLeft <= 2;
    next.disabled = track.scrollLeft >= max;
  };
  const go = (dir: number) => track.scrollBy({ left: dir * step(), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  prev.addEventListener("click", () => go(-1));
  next.addEventListener("click", () => go(1));
  track.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  update();
});
