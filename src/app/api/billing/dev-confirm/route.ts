import { NextResponse } from "next/server";
import { and, eq } from "drizzle-orm";
import { devProvider } from "@/lib/payments/dev";
import { fulfilOrder } from "@/lib/billing";
import { currentUser, safeNext } from "@/lib/session";
import { db, schema } from "@/db";

/** Local testing only: confirms a "dev" order of the signed-in learner. */
export async function GET(req: Request) {
  if (!devProvider.enabled()) return new Response("not found", { status: 404 });
  const url = new URL(req.url);
  const user = await currentUser();
  const orderId = url.searchParams.get("order") ?? "";
  const d = await db();
  const [order] = user
    ? await d.select().from(schema.orders).where(and(eq(schema.orders.id, orderId), eq(schema.orders.userId, user.id), eq(schema.orders.provider, "dev")))
    : [];
  if (!order) return new Response("not found", { status: 404 });
  await fulfilOrder(order.id, "dev");
  return NextResponse.redirect(new URL(`${safeNext(url.searchParams.get("back"), "/pricing")}?paid=1`, url));
}
