import { z } from "zod";
import { canOpen, hasPro } from "@/lib/billing";
import { claudeFailedLabs, failedFromView, lessonChecks, viewerOf } from "@/lib/check-server";
import { LAB_MAX_CHARS } from "@/lib/checks";
import { getLesson } from "@/lib/content";
import { BODY_LIMITS, fail, json, readJson, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n";
import { markDone } from "@/lib/progress";
import { hit } from "@/lib/rate-limit";
import { currentLocale, currentUser } from "@/lib/session";

/**
 * One answer as the browser sends it, of any shape (a malformed answer is simply wrong), but never larger than the
 * longest lab text plus a little: finishing a lesson can never mean grading megabytes.
 */
function answerFits(a: unknown): boolean {
  if (a && typeof a === "object" && typeof (a as { text?: unknown }).text === "string") return ((a as { text: string }).text.length) <= LAB_MAX_CHARS;
  return (JSON.stringify(a ?? null)?.length ?? 0) <= 8000;
}
const AnswerShape = z.unknown().refine(answerFits, "answer too long");

const Body = z.object({ lessonId: z.string().max(60), locale: z.string().max(10).optional(), answers: z.array(AnswerShape).max(10).optional() });

/**
 * Marks a lesson done, but only once every check in it is answered right: the answers (positions in the learner's
 * own shuffled view) are graded again here against the lesson file. The checks are those of the language the
 * learner reads in; a translation without checks uses the English ones, so no language skips them. A lab with a
 * Claude check also needs Claude's passing verdict when Claude can check (lib/check-server.ts claudeFailedLabs).
 * Errors: { error } with 401 login, 403 forbidden/locked, 400 invalid or checks (with `failed`), 413 too_large, 429 rate.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  const user = await currentUser();
  if (!user) return fail("login", 401);
  const body = await readJson(req, BODY_LIMITS.progress);
  if (!body.ok) return body.response;
  const parsed = Body.safeParse(body.data);
  const lesson = parsed.success ? getLesson(parsed.data.lessonId) : undefined;
  if (!parsed.success || !lesson) return fail("invalid", 400);
  if (!(await canOpen(lesson, user.id))) return fail("locked", 403);
  if (!(await hit(`progress:${user.id}`, 30, 600))) return fail("rate", 429);
  const viewer = viewerOf(user.id);
  const answers = parsed.data.answers ?? [];
  // The language on screen when the learner answered, or the current one if they switched since.
  const current = await currentLocale();
  const locales = isLocale(parsed.data.locale) && parsed.data.locale !== current ? [parsed.data.locale, current] : [current];
  let failed: number[] = [];
  let passedIn: (typeof locales)[number] | null = null;
  for (const [i, locale] of locales.entries()) {
    const checks = lessonChecks(lesson, locale);
    const f = checks.length && answers.length !== checks.length ? checks.map((_, j) => j) : failedFromView(checks, answers, viewer, lesson.id);
    if (!f.length) {
      failed = [];
      passedIn = locale;
      break;
    }
    if (i === 0) failed = f;
  }
  if (failed.length || !passedIn) return json({ error: "checks", failed }, 400);
  const byClaude = await claudeFailedLabs({ checks: lessonChecks(lesson, passedIn), answers, lessonId: lesson.id, userId: user.id, locale: passedIn, pro: await hasPro(user.id), signal: req.signal });
  if (byClaude.length) return json({ error: "checks", failed: byClaude, claude: true }, 400);
  await markDone(user.id, lesson.id);
  return json({ ok: true });
}
