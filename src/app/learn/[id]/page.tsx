import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { pageContext } from "@/lib/page";
import { getLesson, isFree, localize, neighbours, teachSteps } from "@/lib/content";
import { canOpen } from "@/lib/billing";
import { isDone } from "@/lib/progress";
import { LessonView } from "@/components/LessonView";
import { Practice } from "@/components/Practice";
import { DoneButton } from "@/components/DoneButton";
import { Checks } from "@/components/Checks";
import { CHECK_STRING_KEYS } from "@/lib/check-view";
import { checkViews, lessonChecks, viewerOf, viewId } from "@/lib/check-server";
import { Icon } from "@/components/Icon";
import { ProOffer } from "@/components/ProOffer";
import { claudeReady } from "@/components/key-state";

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const lesson = getLesson(id);
  if (!lesson) return {};
  const { locale } = await pageContext();
  return { title: localize(lesson, locale).title };
}

export default async function LessonPage({ params }: Props) {
  const { id } = await params;
  const lesson = getLesson(id);
  if (!lesson) notFound();
  const { user, locale, t } = await pageContext();
  const loc = localize(lesson, locale);
  const { prev, next } = neighbours(id);
  const open = await canOpen(lesson, user?.id);
  const done = user ? await isDone(user.id, id) : false;
  const keys = <K extends string>(...k: K[]) => Object.fromEntries(k.map((x) => [x, t(x)])) as Record<K, string>;
  const steps = teachSteps(loc);
  // The browser gets the questions only, shuffled for this learner; answers are graded on the server (/api/check).
  const checks = lessonChecks(lesson, locale);
  const viewer = viewerOf(user?.id);
  const keyReady = open ? await claudeReady(user?.id) : true;

  return (
    <article className="lesson">
      <header className="lesson-head">
        <nav className="crumbs" aria-label={t("path")}>
          <Link href="/learn">
            <Icon name="left" size={16} />
            {t("back")}
          </Link>
        </nav>
        <div className="meta">
          <span className="badge">{t("lv_n", { n: lesson.level })} · {t(`lv${lesson.level}`)}</span>
          <span className="badge">
            <Icon name="clock" size={14} />
            {t("min", { n: lesson.minutes })}
          </span>
          {isFree(lesson) ? <span className="badge free">{t("free_badge")}</span> : <span className="badge pro">{t("lock_pro")}</span>}
          {done && (
            <span className="badge free">
              <Icon name="check" size={14} />
              {t("done")}
            </span>
          )}
        </div>
        <h1>{loc.title}</h1>
        {loc.fallback && (
          <div className="note">
            <Icon name="globe" size={18} />
            <p>{t("fb_note")}</p>
          </div>
        )}
        {!loc.fallback && loc.status === "machine" && (
          <div className="note">
            <Icon name="globe" size={18} />
            <p>{t("tr_note")}</p>
          </div>
        )}
      </header>
      {open ? (
        <>
          <LessonView
            lessonId={lesson.id}
            title={loc.title}
            goal={loc.goal}
            blocks={loc.blocks}
            steps={steps}
            locale={loc.locale}
            signedIn={Boolean(user)}
            keyReady={keyReady}
            s={{
              ...keys(
                "cl_with", "txt", "sl", "goal", "bad", "good", "tip", "prev", "next",
                "cl_start_t", "cl_play", "cl_pause", "cl_resume", "cl_prev", "cl_next", "cl_replay",
                "cl_end", "cl_silent", "cl_ask_ph", "cl_ask", "cl_thinking", "cl_continue", "cl_ask_login", "cl_tutor",
                "cl_label", "cl_sound_on", "cl_sound_off", "cl_on_screen", "cl_modes", "cl_steps",
                "err", "limit", "a_needs_key", "a_daily_limit", "a_not_configured", "a_refused", "to_account",
                "cl_speaking", "cl_ready", "sl_keys", "sl_end_t", "sl_end_s", "sl_to_checks", "sl_full", "sl_slide",
                "key_need_t", "key_need_s", "key_need_tag", "key_add",
              ),
              cl_start_s: t("cl_start_s", { n: steps.length }),
            }}
          />
          {checks.length ? (
            <Checks
              lessonId={lesson.id}
              locale={loc.locale}
              viewId={viewId(viewer)}
              checks={checkViews(checks, viewer, lesson.id)}
              signedIn={Boolean(user)}
              done={done}
              s={keys(...CHECK_STRING_KEYS)}
            />
          ) : null}
          {user ? (
            <Practice
              lessonId={lesson.id}
              task={loc.practice}
              keyReady={keyReady}
              s={{
                ...keys("practice", "prac_s", "your", "check", "checking", "score", "strong", "fix", "better", "copy", "copied", "err", "to_account", "a_needs_key", "a_daily_limit", "a_not_configured", "a_refused", "limit"),
                ...keys("prac_key_t", "prac_key_s", "key_add", "prac_short"),
              }}
            />
          ) : (
            <section className="prac">
              <div className="prac-h">
                <span className="goal-ic">
                  <Icon name="target" />
                </span>
                <div>
                  <h2>{t("practice")}</h2>
                </div>
              </div>
              <p>{loc.practice}</p>
              <Link className="btn pri" href={`/login?next=/learn/${lesson.id}`}>
                {t("practice_login")}
              </Link>
            </section>
          )}
          <nav className="pager" aria-label={t("path")}>
            {user && !checks.length && <DoneButton lessonId={lesson.id} done={done} label={t("done_btn")} doneLabel={t("done")} />}
            <span className="sp" />
            {prev && (
              <Link className="btn ghost" href={`/learn/${prev.id}`}>
                <Icon name="left" size={18} />
                {t("prev")}
              </Link>
            )}
            {next && (
              <Link className="btn" href={`/learn/${next.id}`}>
                {t("next")}
                <Icon name="right" size={18} />
              </Link>
            )}
          </nav>
        </>
      ) : (
        <div className="lock">
          <div className="goal">
            <span className="goal-ic">
              <Icon name="target" />
            </span>
            <div>
              <em>{t("goal")}</em>
              <p>{loc.goal}</p>
            </div>
          </div>
          {loc.blocks.some((b) => b.type === "heading") && (
            <div className="lock-preview">
              <em>{t("lock_inside")}</em>
              <ol>
                {loc.blocks
                  .filter((b): b is Extract<typeof b, { type: "heading" }> => b.type === "heading")
                  .slice(0, 6)
                  .map((b, i) => (
                    <li key={i}>{b.text}</li>
                  ))}
              </ol>
            </div>
          )}
          <div className="lock-h">
            <span className="goal-ic">
              <Icon name="lock" />
            </span>
            <div>
              <h2>{t("lock_t")}</h2>
              <p>{process.env.MAHORAT_DESKTOP === "1" ? t("lock_s_desk") : t("lock_s")}</p>
            </div>
          </div>
          <ProOffer t={t} locale={locale} desktop={process.env.MAHORAT_DESKTOP === "1"} compact />
          {!user && (
            <p className="muted">
              <Link href={`/login?next=/learn/${lesson.id}`}>{t("lock_login")}</Link>
            </p>
          )}
        </div>
      )}
    </article>
  );
}
