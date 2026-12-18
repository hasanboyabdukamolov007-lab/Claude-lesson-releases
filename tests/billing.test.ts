import { describe, expect, it } from "vitest";
import { db, schema } from "@/db";
import { canOpen, fulfilOrder, hasPro, upsertProviderSubscription } from "@/lib/billing";
import { signUp } from "@/lib/auth";
import { getLesson } from "@/lib/content";
import { newId } from "@/lib/security";
import { applyStripeEvent } from "@/lib/payments/stripe";
import type Stripe from "stripe";

async function newUser() {
  const r = await signUp({ name: "U", email: `${newId()}@example.com`, password: "long enough pw" }, "uz", newId());
  if (!r.ok) throw new Error("signup failed");
  return r.user;
}

async function newOrder(userId: string, period = "month") {
  const d = await db();
  const id = newId();
  await d.insert(schema.orders).values({ id, userId, plan: "pro", period, amount: 100, currency: "UZS", provider: "payme" });
  return id;
}

describe("entitlements", () => {
  it("opens free levels to everyone and the rest only with Pro", async () => {
    const user = await newUser();
    const free = getLesson("basics")!;
    const paid = (await import("@/lib/content")).allLessons().find((l) => l.level >= 3)!;
    expect(await canOpen(free, undefined)).toBe(true);
    expect(await canOpen(paid, undefined)).toBe(false);
    expect(await canOpen(paid, user.id)).toBe(false);
    await fulfilOrder(await newOrder(user.id), "ref");
    expect(await canOpen(paid, user.id)).toBe(true);
  });

  it("fulfils an order once even if the provider calls twice", async () => {
    const user = await newUser();
    const order = await newOrder(user.id);
    expect(await fulfilOrder(order, "r1")).toBe("granted");
    expect(await fulfilOrder(order, "r1")).toBe("already");
    expect(await fulfilOrder("missing", null)).toBe("missing");
    const d = await db();
    const subs = (await d.select().from(schema.subscriptions)).filter((s) => s.userId === user.id);
    expect(subs).toHaveLength(1);
  });

  it("extends an active subscription instead of adding another", async () => {
    const user = await newUser();
    await fulfilOrder(await newOrder(user.id, "month"), null);
    await fulfilOrder(await newOrder(user.id, "year"), null);
    const d = await db();
    const subs = (await d.select().from(schema.subscriptions)).filter((s) => s.userId === user.id);
    expect(subs).toHaveLength(1);
    const days = (subs[0].currentPeriodEnd.getTime() - Date.now()) / 86400_000;
    expect(days).toBeGreaterThan(390);
  });

  it("mirrors Stripe subscription state", async () => {
    const user = await newUser();
    const end = Math.floor(Date.now() / 1000) + 30 * 86400;
    const sub = (status: string, type: string) =>
      ({ type, data: { object: { id: "sub_1", status, metadata: { userId: user.id }, items: { data: [{ current_period_end: end }] } } } }) as unknown as Stripe.Event;
    await applyStripeEvent(sub("active", "customer.subscription.updated"));
    expect(await hasPro(user.id)).toBe(true);
    await applyStripeEvent(sub("canceled", "customer.subscription.deleted"));
    expect(await hasPro(user.id)).toBe(false);
    await upsertProviderSubscription({ userId: user.id, provider: "stripe", providerRef: "sub_1", status: "active", currentPeriodEnd: new Date(Date.now() - 1000) });
    expect(await hasPro(user.id)).toBe(false);
  });

  it("grants Pro when a Stripe checkout is paid", async () => {
    const user = await newUser();
    const order = await newOrder(user.id);
    await applyStripeEvent({ type: "checkout.session.completed", data: { object: { metadata: { orderId: order }, payment_status: "paid", subscription: "sub_2" } } } as unknown as Stripe.Event);
    expect(await hasPro(user.id)).toBe(true);
  });
});
