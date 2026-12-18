"use server";
import { redirect } from "next/navigation";
import { findPrice } from "@/lib/plans";
import { provider } from "@/lib/payments";
import { requireUser } from "@/lib/session";
import { newId } from "@/lib/security";
import { db, schema } from "@/db";

export async function checkoutAction(form: FormData) {
  const user = await requireUser("/pricing");
  const p = provider(String(form.get("provider")));
  const price = findPrice(String(form.get("period")), String(form.get("currency")));
  if (!p || !price || !p.currencies.includes(price.currency)) redirect("/pricing?canceled=1");
  const orderId = newId();
  const d = await db();
  await d.insert(schema.orders).values({ id: orderId, userId: user.id, plan: "pro", period: price.period, amount: price.amount, currency: price.currency, provider: p.id });
  const base = process.env.APP_URL ?? "http://localhost:3000";
  const res = await p.checkout({ orderId, userId: user.id, email: user.email, price, returnUrl: `${base}/pricing` });
  if (res.kind !== "redirect") redirect("/pricing?canceled=1");
  redirect(res.url);
}
