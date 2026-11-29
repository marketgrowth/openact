// Shows the message for the checkout result. The Worker sends people to /checkout?status=thanks, unavailable or error.
const status = new URLSearchParams(location.search).get("status");
const known = ["thanks", "unavailable", "error"];
const show = known.includes(status ?? "") ? (status as string) : "error";
document.querySelectorAll<HTMLElement>("[data-status]").forEach((el) => {
  el.hidden = el.dataset.status !== show;
});
