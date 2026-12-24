import Link from "next/link";
import { redirect } from "next/navigation";
import { pageContext } from "@/lib/page";
import { allLessons, courseCounts, FREE_LEVELS, localize, courseProgress, isTrack } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { hasPro } from "@/lib/billing";
import { UstozMark } from "@/components/Ustoz";
import { Icon } from "@/components/Icon";
import { needsWelcome } from "@/components/welcome-state";

export default async function Home() {
  const { user, locale, t } = await pageContext();
  const [done, pro] = await Promise.all([progressFor(user?.id), hasPro(user?.id)]);
  if (await needsWelcome(user, done.size)) redirect("/welcome");
  const lessons = allLessons();
  const { finished, total, complete } = courseProgress(done);
  // Once one field track is done, the others are optional extras, so "next" skips them.
  const trackDone = lessons.some((l) => isTrack(l) && done.get(l.id)?.done);
  const nextLesson = lessons.find((l) => !done.get(l.id)?.done && !(trackDone && isTrack(l))) ?? lessons[0];
  const next = localize(nextLesson, locale);
  const levels = [...new Set(lessons.map((l) => l.level))].sort((a, b) => a - b);
  const counts = courseCounts();
  const started = finished > 0;
  const how = [
    { icon: "tutor", n: 1 },
    { icon: "chat", n: 2 },
    { icon: "target", n: 3 },
  ];
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <span className="kicker">{t("home_kicker")}</span>
          <h1>{t("hero_t")}</h1>
          <p className="lead">{t("hero_s", counts)}</p>
          <div className="row">
            {complete ? (
              <Link className="btn pri lg" href="/certificate">
                <Icon name="award" size={18} />
                {t("cert_open")}
              </Link>
            ) : (
              <Link className="btn pri lg" href={`/learn/${nextLesson.id}`}>
                <Icon name="play" size={18} />
                {started ? t("cont") : t("home_start")}
              </Link>
            )}
            <Link className="btn ghost" href="/learn">
              {t("cat_all")}
            </Link>
          </div>
          <p className="hero-free">
            <Icon name="check" size={16} />
            {t("home_free")}
          </p>
        </div>
        <div className="hero-visual" aria-hidden="true">
          <div className="hv-plate">
            <UstozMark size="lg" />
          </div>
          <div className="hv-card">
            <span className="hv-who">
              <i />
              {t("cl_tutor")}
            </span>
            <p>
              <b>{t("home_hello_t")}</b> {t("home_hello")}
            </p>
            <span className="hv-steps">
              <i className="past" />
              <i className="past" />
              <i className="now" />
              <i />
              <i />
            </span>
          </div>
        </div>
      </section>

      {complete ? (
        <section className="next-card done" aria-labelledby="next-t">
          <div className="nc-text">
            <span className="kicker">{t("cert_done_k")}</span>
            <h2 id="next-t">{t("home_done_t")}</h2>
            <p>{t("home_done_s", counts)}</p>
          </div>
          <div className="nc-side">
            <Link className="btn pri" href="/certificate">
              <Icon name="award" size={18} />
              {t("cert_open")}
            </Link>
          </div>
        </section>
      ) : (
        <section className="next-card" aria-labelledby="next-t">
          <div className="nc-text">
            <span className="kicker">{started ? t("home_next_k") : t("home_first_k")}</span>
            <h2 id="next-t">{next.title}</h2>
            <p>{next.goal}</p>
            <span className="nc-meta">
              <span className="badge">{t("lv_n", { n: nextLesson.level })}</span>
              <span className="badge">
                <Icon name="clock" size={14} />
                {t("min", { n: nextLesson.minutes })}
              </span>
              {FREE_LEVELS.has(nextLesson.level) && <span className="badge free">{t("free_badge")}</span>}
            </span>
          </div>
          <div className="nc-side">
            {user && (
              <div className="pg">
                <span>{t("prog", { n: finished, m: total })}</span>
                <span className="bar">
                  <i style={{ width: `${Math.round((finished / total) * 100)}%` }} />
                </span>
              </div>
            )}
            <Link className="btn pri" href={`/learn/${nextLesson.id}`}>
              {started ? t("cont") : t("home_start")}
              <Icon name="right" size={18} />
            </Link>
          </div>
        </section>
      )}

      <section className="how" aria-labelledby="how-t">
        <div className="sec-h">
          <h2 id="how-t">{t("how_t")}</h2>
          <p>{t("how_s")}</p>
        </div>
        <ol>
          {how.map((h) => (
            <li key={h.n}>
              <span className="n">
                <Icon name={h.icon} size={22} />
              </span>
              <b>{t(`how${h.n}_t`)}</b>
              <span>{t(`how${h.n}_s`)}</span>
            </li>
          ))}
        </ol>
      </section>

      <section aria-labelledby="path-t">
        <div className="sec-h">
          <h2 id="path-t">{t("path")}</h2>
          <p>{t("path_s")}</p>
        </div>
        <ol className="track">
          {levels.map((lv) => {
            const list = lessons.filter((l) => l.level === lv);
            const n = list.filter((l) => done.get(l.id)?.done).length;
            return (
              <li key={lv} className={user && lv === nextLesson.level ? "now" : undefined}>
                <Link href={`/learn#lv${lv}`}>
                  <span className="lvn">
                    {t("lv_n", { n: lv })}
                    {FREE_LEVELS.has(lv) ? <span className="badge free">{t("free_badge")}</span> : !pro && <Icon name="lock" size={14} label={t("lock_pro")} />}
                  </span>
                  <b>{t(`lv${lv}`)}</b>
                  <small>{user ? t("prog", { n, m: list.length }) : t("lessons_n", { n: list.length })}</small>
                  {user && (
                    <span className="bar">
                      <i style={{ width: `${list.length ? Math.round((n / list.length) * 100) : 0}%` }} />
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
        <p className="track-more">
          <Link href="/learn">
            {t("home_all_lessons", counts)}
            <Icon name="right" size={16} />
          </Link>
        </p>
      </section>

      <section className="band">
        <span className="band-ic">
          <Icon name="spark" size={28} />
        </span>
        <div>
          <h2>{t("as_t")}</h2>
          <p>{t("as_s")}</p>
        </div>
        <Link className="btn" href="/assistant">
          {t("open")}
        </Link>
      </section>
    </>
  );
}
