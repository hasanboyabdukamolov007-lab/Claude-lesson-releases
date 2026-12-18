"use server";
import { eq } from "drizzle-orm";
import { redirect } from "next/navigation";
import { isAdmin } from "@/lib/auth";
import { currentUser } from "@/lib/session";
import { db, schema } from "@/db";

export async function resolveItemAction(form: FormData) {
  if (!isAdmin(await currentUser())) redirect("/");
  const status = form.get("status") === "dismissed" ? "dismissed" : "done";
  const d = await db();
  await d.update(schema.reviewItems).set({ status, resolvedAt: new Date() }).where(eq(schema.reviewItems.id, String(form.get("id"))));
  redirect("/admin");
}
