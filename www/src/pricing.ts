// The Director prices that openact.ing sells. The pricing section and the checkout Worker both read this file.
// Stripe takes the payment. The checkout makes the price in the Checkout Session, so no Stripe Price ids are needed.
export type DirectorPlan = "yearly" | "monthly";

export const DIRECTOR_PRICES: Record<DirectorPlan, { cents: number; price: string; period: string; name: string; description: string }> = {
  yearly: {
    cents: 34900,
    price: "$349",
    period: "a year",
    name: "OpenAct Director, yearly",
    description: "Docs, Advisory, eSign and new Director apps, with updates while you subscribe. One price per site."
  },
  monthly: {
    cents: 11900,
    price: "$119",
    period: "a month",
    name: "OpenAct Director, monthly",
    description: "Docs, Advisory, eSign and new Director apps, with updates while you subscribe. One price per site."
  }
};

export const CHECKOUT_API = "/api/checkout";
export const isDirectorPlan = (v: unknown): v is DirectorPlan => v === "yearly" || v === "monthly";
