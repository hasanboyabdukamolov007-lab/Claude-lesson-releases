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
