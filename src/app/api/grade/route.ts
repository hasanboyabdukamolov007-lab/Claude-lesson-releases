import { claudeErrorCode, claudeFor, GradeInput, gradePractice, recordUsage } from "@/lib/claude";
import { canOpen, hasPro } from "@/lib/billing";
import { getLesson, localize } from "@/lib/content";
import { aiError, json, sameOrigin } from "@/lib/http";
import { translator } from "@/lib/i18n";
import { hit } from "@/lib/rate-limit";
import { currentLocale, currentUser } from "@/lib/session";
import { recordScore } from "@/lib/progress";
import { db, schema } from "@/db";
import { newId } from "@/lib/security";

/** Claude grades the learner's practice answer against the lesson's rubric. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "login" }, 401);
  const locale = await currentLocale();
  const t = translator(locale);
  const parsed = GradeInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  const lesson = getLesson(parsed.data.lessonId);
  if (!lesson) return json({ error: "invalid" }, 400);
  if (!(await canOpen(lesson, user.id))) return json({ error: "locked" }, 403);
  if (!(await hit(`ai:${user.id}`, 10, 60))) return aiError("rate", t);
  const access = await claudeFor(user.id, { pro: await hasPro(user.id) });
  if (!access.ok) return aiError(access.reason, t);

  const loc = localize(lesson, locale);
  try {
    const res = await gradePractice(access.client, { task: loc.practice, rubric: lesson.rubric, answer: parsed.data.answer, locale });
    if (access.source === "platform") await recordUsage(user.id, res.ok ? res.usage : null);
    if (!res.ok) return aiError(res.reason, t);
    const d = await db();
    await d.insert(schema.attempts).values({ id: newId(), userId: user.id, lessonId: lesson.id, answer: parsed.data.answer, score: res.grade.score, feedback: res.grade });
    // The best score is a hint for the learner, not credit: finishing a lesson depends on its checks only.
    await recordScore(user.id, lesson.id, res.grade.score);
    return json({ grade: res.grade });
  } catch (e) {
    const code = claudeErrorCode(e);
    console.error("grade failed:", code, e instanceof Error ? e.message : e);
    return aiError(code, t);
  }
}
