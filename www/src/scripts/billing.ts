// The Annual and Monthly switch on the Director plan. Markup:
//   <div data-billing> <button data-billing-set="yearly"> ... <p data-billing-panel="yearly"> ... <p data-billing-panel="monthly" class="hidden">
// Without JavaScript, the Annual price and button show.
document.querySelectorAll<HTMLElement>("[data-billing]").forEach((root) => {
  const buttons = [...root.querySelectorAll<HTMLButtonElement>("[data-billing-set]")];
  const panels = [...root.querySelectorAll<HTMLElement>("[data-billing-panel]")];
  const set = (period: string) => {
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.billingSet === period)));
    panels.forEach((p) => p.classList.toggle("hidden", p.dataset.billingPanel !== period));
  };
  buttons.forEach((b) => b.addEventListener("click", () => set(b.dataset.billingSet ?? "yearly")));
});
