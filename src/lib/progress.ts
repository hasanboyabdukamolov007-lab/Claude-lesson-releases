import { and, eq, sql } from "drizzle-orm";
import { db, schema } from "@/db";

export async function progressFor(userId: string | undefined): Promise<Map<string, { done: boolean; best: number | null }>> {
  const out = new Map<string, { done: boolean; best: number | null }>();
  if (!userId) return out;
  const d = await db();
  const rows = await d.select().from(schema.progress).where(eq(schema.progress.userId, userId));
  for (const r of rows) out.set(r.lessonId, { done: r.completedAt !== null, best: r.bestScore });
  return out;
}

export async function markDone(userId: string, lessonId: string) {
  const d = await db();
  const now = new Date();
  await d
    .insert(schema.progress)
    .values({ userId, lessonId, completedAt: now, updatedAt: now })
    .onConflictDoUpdate({ target: [schema.progress.userId, schema.progress.lessonId], set: { completedAt: now, updatedAt: now } });
}

export async function recordScore(userId: string, lessonId: string, score: number) {
  const d = await db();
  await d
    .insert(schema.progress)
    .values({ userId, lessonId, bestScore: score })
    .onConflictDoUpdate({
      target: [schema.progress.userId, schema.progress.lessonId],
      set: { bestScore: sql`greatest(coalesce(${schema.progress.bestScore}, 0), ${score})`, updatedAt: new Date() },
    });
}

export async function isDone(userId: string, lessonId: string): Promise<boolean> {
  const d = await db();
  const [r] = await d.select().from(schema.progress).where(and(eq(schema.progress.userId, userId), eq(schema.progress.lessonId, lessonId)));
  return Boolean(r?.completedAt);
}

/**
 * Counts one more submission of a check and returns the new count (1 for the first try). The count lives on the
 * server: the browser cannot claim a later try to unlock the hints that come with it.
 */
export async function countAttempt(userId: string, lessonId: string, idx: number): Promise<number> {
  const d = await db();
  const now = new Date();
  const [row] = await d
    .insert(schema.checkAttempts)
    .values({ userId, lessonId, idx, count: 1, updatedAt: now })
    .onConflictDoUpdate({
      target: [schema.checkAttempts.userId, schema.checkAttempts.lessonId, schema.checkAttempts.idx],
      set: { count: sql`${schema.checkAttempts.count} + 1`, updatedAt: now },
    })
    .returning({ count: schema.checkAttempts.count });
  return row?.count ?? 1;
}
