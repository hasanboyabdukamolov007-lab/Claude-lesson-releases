import { and, eq, gt, inArray } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Lesson } from "./content-schema";
import { isFree } from "./content";
import { newId } from "./security";
import { periodEnd } from "./plans";

export async function activeSubscription(userId: string) {
  const d = await db();
  const [sub] = await d
    .select()
    .from(schema.subscriptions)
    .where(
      and(
        eq(schema.subscriptions.userId, userId),
        inArray(schema.subscriptions.status, ["active", "past_due"]),
        gt(schema.subscriptions.currentPeriodEnd, new Date()),
      ),
    )
    .limit(1);
  return sub ?? null;
}

export async function hasPro(userId: string | undefined): Promise<boolean> {
  return userId ? (await activeSubscription(userId)) !== null : false;
}

export async function canOpen(lesson: Lesson, userId: string | undefined): Promise<boolean> {
  return isFree(lesson) || (await hasPro(userId));
}

/**
 * Marks an order paid and grants or extends Pro. Safe to call twice for the same order:
 * payment providers resend their notifications.
 */
export async function fulfilOrder(orderId: string, providerRef: string | null): Promise<"granted" | "already" | "missing"> {
  const d = await db();
  return d.transaction(async (tx) => {
    const [order] = await tx.select().from(schema.orders).where(eq(schema.orders.id, orderId)).for("update");
    if (!order) return "missing";
    if (order.status === "paid") return "already";
    const now = new Date();
    await tx.update(schema.orders).set({ status: "paid", paidAt: now, providerRef }).where(eq(schema.orders.id, orderId));
    const period = order.period === "year" ? "year" : "month";
    const [current] = await tx
      .select()
      .from(schema.subscriptions)
      .where(and(eq(schema.subscriptions.userId, order.userId), eq(schema.subscriptions.provider, order.provider), eq(schema.subscriptions.status, "active")))
      .limit(1);
    if (current) {
      const from = current.currentPeriodEnd > now ? current.currentPeriodEnd : now;
      await tx
        .update(schema.subscriptions)
        .set({ currentPeriodEnd: periodEnd(from, period), updatedAt: now })
        .where(eq(schema.subscriptions.id, current.id));
    } else {
      await tx.insert(schema.subscriptions).values({
        id: newId(),
        userId: order.userId,
        plan: order.plan,
        status: "active",
        provider: order.provider,
        providerRef: `order:${order.id}`,
        currentPeriodEnd: periodEnd(now, period),
      });
    }
    return "granted";
  });
}

/** Stripe keeps the subscription itself; we mirror its state by its id. */
export async function upsertProviderSubscription(input: {
  userId: string;
  provider: string;
  providerRef: string;
  status: string;
  currentPeriodEnd: Date;
}) {
  const d = await db();
  const now = new Date();
  await d
    .insert(schema.subscriptions)
    .values({ id: newId(), plan: "pro", ...input })
    .onConflictDoUpdate({
      target: [schema.subscriptions.provider, schema.subscriptions.providerRef],
      set: { status: input.status, currentPeriodEnd: input.currentPeriodEnd, updatedAt: now },
    });
}
