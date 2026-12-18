import type { PaymentProvider } from "./types";

/**
 * Payme and Click: the two common payment systems in Uzbekistan. Both need a merchant
 * contract and a sandbox before code can be tested, so these stay switched off until then.
 * What is ready: orders in UZS, and fulfilOrder() in billing.ts, which their callbacks will call
 * after checking the merchant signature.
 */
function notYet(id: "payme" | "click"): PaymentProvider {
  return {
    id,
    currencies: ["UZS"],
    enabled: () => false,
    async checkout() {
      return { kind: "unavailable", reason: `${id}_not_connected` };
    },
  };
}
export const paymeProvider = notYet("payme");
export const clickProvider = notYet("click");
