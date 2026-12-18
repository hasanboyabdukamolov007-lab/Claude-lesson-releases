import Stripe from "stripe";
import type { PaymentProvider } from "./types";
import { fulfilOrder, upsertProviderSubscription } from "../billing";

let client: Stripe | null = null;
function stripe(): Stripe {
  client ??= new Stripe(process.env.STRIPE_SECRET_KEY!);
  return client;
}

/** Stripe Price ids, made in the Stripe dashboard, one per period. */
function priceId(period: string): string | undefined {
  return period === "year" ? process.env.STRIPE_PRICE_YEAR : process.env.STRIPE_PRICE_MONTH;
}

export const stripeProvider: PaymentProvider = {
  id: "stripe",
  currencies: ["USD"],
  enabled: () => Boolean(process.env.STRIPE_SECRET_KEY && process.env.STRIPE_WEBHOOK_SECRET && process.env.STRIPE_PRICE_MONTH),
  async checkout({ orderId, userId, email, price, returnUrl }) {
    const id = priceId(price.period);
    if (!id) return { kind: "unavailable", reason: "no_price" };
    const session = await stripe().checkout.sessions.create({
      mode: "subscription",
      line_items: [{ price: id, quantity: 1 }],
      customer_email: email,
      client_reference_id: orderId,
      metadata: { orderId, userId },
      subscription_data: { metadata: { orderId, userId } },
      success_url: `${returnUrl}?paid=1`,
      cancel_url: `${returnUrl}?canceled=1`,
    });
    return session.url ? { kind: "redirect", url: session.url } : { kind: "unavailable", reason: "no_url" };
  },
};

/** Verifies Stripe's signature, then applies the event. Returns false when the signature is bad. */
export async function handleStripeWebhook(rawBody: string, signature: string | null): Promise<boolean> {
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(rawBody, signature ?? "", process.env.STRIPE_WEBHOOK_SECRET!);
  } catch {
    return false;
  }
  await applyStripeEvent(event);
  return true;
}

export async function applyStripeEvent(event: Stripe.Event) {
  switch (event.type) {
    case "checkout.session.completed": {
      const s = event.data.object;
      const orderId = s.metadata?.orderId ?? s.client_reference_id;
      if (orderId && s.payment_status === "paid") await fulfilOrder(orderId, typeof s.subscription === "string" ? s.subscription : null);
      break;
    }
    case "customer.subscription.updated":
    case "customer.subscription.deleted": {
      const sub = event.data.object;
      const userId = sub.metadata?.userId;
      const end = sub.items.data[0]?.current_period_end;
      if (!userId || !end) break;
      await upsertProviderSubscription({
        userId,
        provider: "stripe",
        providerRef: sub.id,
        status: event.type === "customer.subscription.deleted" ? "canceled" : sub.status === "active" || sub.status === "trialing" ? "active" : sub.status === "past_due" ? "past_due" : "canceled",
        currentPeriodEnd: new Date(end * 1000),
      });
      break;
    }
  }
}
