import { z } from "zod";
import { canOpen, hasPro } from "@/lib/billing";
import { answerCheck, lessonChecks, viewerOf } from "@/lib/check-server";
import { LAB_MAX_CHARS } from "@/lib/checks";
import { getLesson } from "@/lib/content";
import { BODY_LIMITS, fail, json, readJson, sameOrigin } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { clientKey, currentLocale, currentUser } from "@/lib/session";
import { SHARED_VISITOR_KEY } from "@/lib/visitor";

const Body = z.object({
  lessonId: z.string().max(60),
  index: z.number().int().min(0).max(9),
  answer: z.unknown(),
  // Older pages still send the try number; it is ignored: the server counts tries itself.
  attempt: z.number().optional(),
});

/**
 * Grades one lesson check on the server. The browser has only the question (lib/check-view.ts); this returns
 * whether the answer is right and, for a wrong one, what is wrong, never the right answer itself. For labs it may
 * also return Claude's verdict (`claude`) and, after a pass, a sample answer (`exemplar`): see answerCheck.
 * Errors: { error } with 403 forbidden/locked, 400 invalid, 413 too_large, 429 rate.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  const body = await readJson(req, BODY_LIMITS.check);
  if (!body.ok) return body.response;
  const parsed = Body.safeParse(body.data);
  const lesson = parsed.success ? getLesson(parsed.data.lessonId) : undefined;
  if (!parsed.success || !lesson) return fail("invalid", 400);
  const user = await currentUser();
  if (!(await canOpen(lesson, user?.id))) return fail("locked", 403);
  // Grading is cheap and local, so the limit only stops scripted guessing. Visitors who are not signed in have a key
  // per browser (lib/session.ts clientKey); scripts without the visitor cookie share one, so theirs is wider.
  const key = user ? null : await clientKey();
  const limited = user ? await hit(`check:${user.id}`, 120, 600) : await hit(`check:anon:${key}`, key === SHARED_VISITOR_KEY ? 1200 : 300, 600);
  if (!limited) return fail("rate", 429);
  const locale = await currentLocale();
  const checks = lessonChecks(lesson, locale);
  const { index, answer } = parsed.data;
  const check = checks[index];
  if (!check) return fail("invalid", 400);
  const text = answer && typeof answer === "object" ? (answer as { text?: unknown }).text : undefined;
  if (typeof text === "string" && text.length > LAB_MAX_CHARS) return fail("invalid", 400);
  return json(
    await answerCheck({
      check,
      answer,
      viewer: viewerOf(user?.id),
      lessonId: lesson.id,
      index,
      userId: user?.id,
      locale,
      pro: user ? await hasPro(user.id) : false,
      signal: req.signal,
    }),
  );
}
