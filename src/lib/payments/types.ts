import type { Price } from "../plans";

export type CheckoutRequest = { orderId: string; userId: string; email: string; price: Price; returnUrl: string };
export type CheckoutResult = { kind: "redirect"; url: string } | { kind: "unavailable"; reason: string };

export interface PaymentProvider {
  id: "stripe" | "payme" | "click" | "dev";
  /** Shown on the pricing page only when this is true. */
  enabled(): boolean;
  currencies: Array<Price["currency"]>;
  checkout(req: CheckoutRequest): Promise<CheckoutResult>;
}
