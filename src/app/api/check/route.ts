import { z } from "zod";
import { canOpen } from "@/lib/billing";
import { gradeFromView, lessonChecks, viewerOf } from "@/lib/check-server";
import { LAB_MAX_CHARS } from "@/lib/checks";
import { getLesson } from "@/lib/content";
import { json, sameOrigin } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { clientKey, currentLocale, currentUser } from "@/lib/session";

const Body = z.object({
  lessonId: z.string().max(60),
  index: z.number().int().min(0).max(9),
  answer: z.unknown(),
  attempt: z.number().int().min(1).max(1000).optional(),
});

/**
 * Grades one lesson check on the server. The browser has only the question (lib/check-view.ts); this returns
 * whether the answer is right and, for a wrong one, what is wrong, never the right answer itself.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const lesson = parsed.success ? getLesson(parsed.data.lessonId) : undefined;
  if (!parsed.success || !lesson) return json({ error: "invalid" }, 400);
  const user = await currentUser();
  if (!(await canOpen(lesson, user?.id))) return json({ error: "locked" }, 403);
  // Grading is cheap and local, so the limit only stops scripted guessing. Visitors who are not signed in may share
  // one key (no trusted proxy configured), so theirs is wider.
  const limited = user ? await hit(`check:${user.id}`, 120, 600) : await hit(`check:anon:${await clientKey()}`, 1200, 600);
  if (!limited) return json({ error: "rate" }, 429);
  const checks = lessonChecks(lesson, await currentLocale());
  const { index, answer, attempt } = parsed.data;
  const check = checks[index];
  if (!check) return json({ error: "invalid" }, 400);
  const text = answer && typeof answer === "object" ? (answer as { text?: unknown }).text : undefined;
  if (typeof text === "string" && text.length > LAB_MAX_CHARS) return json({ error: "invalid" }, 400);
  return json(gradeFromView(check, answer, viewerOf(user?.id), lesson.id, index, attempt ?? 1));
}
