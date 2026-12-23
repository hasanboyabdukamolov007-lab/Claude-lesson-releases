"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { allLessons } from "@/lib/content";
import { requireUser, safeNext } from "@/lib/session";
import { cleanName, WELCOME_COOKIE } from "@/components/welcome-state";

async function saveName(userId: string, raw: unknown) {
  const name = cleanName(raw);
  if (name.length < 2) return;
  const d = await db();
  await d.update(schema.users).set({ name }).where(eq(schema.users.id, userId));
}

/** First run: remember the welcome was seen, keep the learner's name, then open the first lesson (or the key setup). */
export async function finishWelcomeAction(form: FormData) {
  const user = await requireUser("/welcome");
  await saveName(user.id, form.get("name"));
  const jar = await cookies();
  jar.set(WELCOME_COOKIE, "1", { httpOnly: true, sameSite: "lax", path: "/", maxAge: 5 * 365 * 86400 });
  const first = allLessons()[0];
  redirect(safeNext(form.get("next"), first ? `/learn/${first.id}` : "/learn"));
}

/** Used on the certificate page: the learner's name as it should be printed. */
export async function setNameAction(form: FormData) {
  const user = await requireUser("/certificate");
  await saveName(user.id, form.get("name"));
  redirect("/certificate");
}
