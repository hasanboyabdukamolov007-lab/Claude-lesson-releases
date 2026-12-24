import { ChatInput, claudeErrorCode, claudeFor, recordUsage, teacherSystem, tutorStream, tutorSystem } from "@/lib/claude";
import { getLesson, lessonText, localize } from "@/lib/content";
import { canOpen, hasPro } from "@/lib/billing";
import { isDesktop } from "@/lib/desktop";
import { aiError, json, sameOrigin } from "@/lib/http";
import { translator } from "@/lib/i18n";
import { hit } from "@/lib/rate-limit";
import { currentLocale, currentUser } from "@/lib/session";

/**
 * Ustoz (inside a lesson) and the general assistant, streamed as plain text.
 * Errors before the first word come back as JSON ({error, message}); an error mid-answer ends the stream with
 * "\u0000" and the error code.
 */
export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const user = await currentUser();
  if (!user) return json({ error: "login" }, 401);
  const locale = await currentLocale();
  const t = translator(locale);
  const parsed = ChatInput.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return json({ error: "invalid" }, 400);
  if (!(await hit(`ai:${user.id}`, 10, 60))) return aiError("rate", t);

  const pro = await hasPro(user.id);
  const lesson = parsed.data.lessonId ? getLesson(parsed.data.lessonId) : undefined;
  // Inside a lesson the learner may open, Ustoz answers from that lesson; elsewhere the general assistant answers.
  const loc = lesson && (await canOpen(lesson, user.id)) ? localize(lesson, locale) : undefined;
  const access = await claudeFor(user.id, { pro });
  if (!access.ok) return aiError(access.reason, t);
  // On the website, the platform's key pays: the general assistant is a Pro feature there (Ustoz in free lessons is not).
  if (!isDesktop() && access.source === "platform" && !loc && !pro) return aiError("pro_only", t);

  const system = loc ? teacherSystem(locale, { title: loc.title, goal: loc.goal, text: lessonText(loc) }) : tutorSystem(locale);
  const enc = new TextEncoder();
  let refusedFlag = false;
  const gen = tutorStream(access.client, parsed.data, system, async (usage, refused) => {
    if (access.source === "platform") await recordUsage(user.id, usage);
    if (refused) refusedFlag = true;
  });

  // Wait for the first piece, so a bad key, no credit or an overload gets a clear JSON error instead of an empty stream.
  let first: IteratorResult<string>;
  try {
    first = await gen.next();
  } catch (e) {
    const code = claudeErrorCode(e);
    console.error("assistant failed:", code, e instanceof Error ? e.message : e);
    return aiError(code, t);
  }

  let pending: IteratorResult<string> | null = first;
  const body = new ReadableStream<Uint8Array>({
    async pull(controller) {
      try {
        const { value, done } = pending ?? (await gen.next());
        pending = null;
        if (done) {
          // A refusal arrives after any partial text; the client shows its own note for this marker.
          if (refusedFlag) controller.enqueue(enc.encode("\u0000refused"));
          controller.close();
        } else controller.enqueue(enc.encode(value));
      } catch (e) {
        const code = claudeErrorCode(e);
        console.error("assistant failed:", code, e instanceof Error ? e.message : e);
        controller.enqueue(enc.encode(`\u0000${code}`));
        controller.close();
      }
    },
    async cancel() {
      await gen.return(undefined);
    },
  });
  return new Response(body, { headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" } });
}
