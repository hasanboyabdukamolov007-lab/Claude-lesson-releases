import { handleStripeWebhook } from "@/lib/payments/stripe";
import { stripeProvider } from "@/lib/payments/stripe";

export async function POST(req: Request) {
  if (!stripeProvider.enabled()) return new Response("not configured", { status: 404 });
  const ok = await handleStripeWebhook(await req.text(), req.headers.get("stripe-signature"));
  return new Response(ok ? "ok" : "bad signature", { status: ok ? 200 : 400 });
}
