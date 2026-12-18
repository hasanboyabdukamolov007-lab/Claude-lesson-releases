import { ChatInput, claudeFor, recordUsage, teacherSystem, tutorStream, tutorSystem } from "@/lib/claude";
import { getLesson, lessonText, localize } from "@/lib/content";
import { canOpen } from "@/lib/billing";
import { json, sameOrigin } from "@/lib/http";
import { hit } from "@/lib/rate-limit";
import { currentLocale, currentUser } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "login" }, 401);
  const parsed = ChatInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  if (!(await hit(`ai:${user.id}`, 10, 60))) return json({ error: "rate" }, 429);
  const access = await claudeFor(user.id);
  if (!access.ok) return json({ error: access.reason }, access.reason === "daily_limit" ? 429 : 400);

  const locale = await currentLocale();
  const lesson = parsed.data.lessonId ? getLesson(parsed.data.lessonId) : undefined;
  // Inside a lesson the learner may open, Ustoz answers from that lesson; elsewhere the general assistant answers.
  const loc = lesson && (await canOpen(lesson, user.id)) ? localize(lesson, locale) : undefined;
  const system = loc ? teacherSystem(locale, { title: loc.title, goal: loc.goal, text: lessonText(loc) }) : tutorSystem(locale);
  const enc = new TextEncoder();
  let refusedFlag = false;
  const gen = tutorStream(access.client, parsed.data, system, async (usage, refused) => {
    if (access.source === "platform") await recordUsage(user.id, usage);
    if (refused) refusedFlag = true;
  });

  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = await gen.next();
        if (done) {
          // A refusal arrives after any partial text; the client shows its own note for this marker.
          if (refusedFlag) controller.enqueue(enc.encode("\u0000refused"));
          controller.close();
        } else controller.enqueue(enc.encode(value));
      } catch (e) {
        console.error("assistant failed", e instanceof Error ? e.message : e);
        controller.enqueue(enc.encode("\u0000err"));
        controller.close();
      }
    },
    async cancel() {
      await gen.return(undefined);
    },
  });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
