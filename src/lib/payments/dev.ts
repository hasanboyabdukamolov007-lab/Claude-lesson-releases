import type { PaymentProvider } from "./types";

/** Local testing only: "pays" at once. Never available in production. */
export const devProvider: PaymentProvider = {
  id: "dev",
  currencies: ["UZS", "USD"],
  enabled: () => process.env.NODE_ENV !== "production" && process.env.DEV_PAYMENTS === "1",
  async checkout({ orderId, returnUrl }) {
    return { kind: "redirect", url: `/api/billing/dev-confirm?order=${encodeURIComponent(orderId)}&back=${encodeURIComponent(returnUrl)}` };
  },
};
