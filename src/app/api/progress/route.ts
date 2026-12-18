import { z } from "zod";
import { canOpen } from "@/lib/billing";
import { allPassed } from "@/lib/checks";
import { getLesson, localize } from "@/lib/content";
import { json, sameOrigin } from "@/lib/http";
import { isLocale } from "@/lib/i18n";
import { markDone } from "@/lib/progress";
import { currentUser } from "@/lib/session";

const Body = z.object({ lessonId: z.string().max(60), locale: z.string().max(10).optional(), answers: z.array(z.unknown()).max(10).optional() });

/** Marks a lesson done, but only once every check in it is answered right: the answers are graded again here. */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "login" }, 401);
  const parsed = Body.safeParse(await req.json().catch(() => null));
  const lesson = parsed.success ? getLesson(parsed.data.lessonId) : undefined;
  if (!parsed.success || !lesson) return json({ error: "invalid" }, 400);
  if (!(await canOpen(lesson, user.id))) return json({ error: "locked" }, 403);
  const locale = isLocale(parsed.data.locale) ? parsed.data.locale : "en";
  if (!allPassed(localize(lesson, locale).checks, parsed.data.answers ?? [])) return json({ error: "checks" }, 400);
  await markDone(user.id, lesson.id);
  return json({ ok: true });
}
