import { z } from "zod";
import { canOpen } from "@/lib/billing";
import { failedFromView, lessonChecks, viewerOf } from "@/lib/check-server";
import { getLesson } from "@/lib/content";
import { json, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n";
import { markDone } from "@/lib/progress";
import { currentLocale, currentUser } from "@/lib/session";

const Body = z.object({ lessonId: z.string().max(60), locale: z.string().max(10).optional(), answers: z.array(z.unknown()).max(10).optional() });

/**
 * Marks a lesson done, but only once every check in it is answered right: the answers (positions in the learner's
 * own shuffled view) are graded again here against the lesson file. The checks are those of the language the
 * learner reads in; a translation without checks uses the English ones, so no language skips them.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "login" }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const lesson = parsed.success ? getLesson(parsed.data.lessonId) : undefined;
  if (!parsed.success || !lesson) return json({ error: "invalid" }, 400);
  if (!(await canOpen(lesson, user.id))) return json({ error: "locked" }, 403);
  const viewer = viewerOf(user.id);
  const answers = parsed.data.answers ?? [];
  // The language on screen when the learner answered, or the current one if they switched since.
  const current: string = await currentLocale();
  const locales = isLocale(parsed.data.locale) && parsed.data.locale !== current ? [parsed.data.locale as string, current] : [current];
  let failed: number[] = [];
  for (const [i, locale] of locales.entries()) {
    const checks = lessonChecks(lesson, locale);
    const f = checks.length && answers.length !== checks.length ? checks.map((_, j) => j) : failedFromView(checks, answers, viewer, lesson.id);
    if (!f.length) {
      failed = [];
      break;
    }
    if (i === 0) failed = f;
  }
  if (failed.length) return json({ error: "checks", failed }, 400);
  await markDone(user.id, lesson.id);
  return json({ ok: true });
}
