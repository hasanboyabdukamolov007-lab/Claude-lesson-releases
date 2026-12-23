import Link from "next/link";
import { pageContext } from "@/lib/page";
import { allLessons, courseCounts } from "@/lib/content";
import { progressFor } from "@/lib/progress";
import { hasPro } from "@/lib/billing";
import { Catalog } from "@/components/Catalog";
import { TutorStatic } from "@/components/tutor/TutorStatic";
import { Icon } from "@/components/Icon";

export default async function Home() {
  const { user, locale, t } = await pageContext();
  const [done, pro] = await Promise.all([progressFor(user?.id), hasPro(user?.id)]);
  const lessons = allLessons();
  const finished = lessons.filter((l) => done.get(l.id)?.done).length;
  const nextLesson = lessons.find((l) => !done.get(l.id)?.done) ?? lessons[0];
  const levels = [...new Set(lessons.map((l) => l.level))].sort((a, b) => a - b);
  const currentLevel = nextLesson.level;
  const how = [
    { icon: "tutor", n: 1 },
    { icon: "chat", n: 2 },
    { icon: "target", n: 3 },
  ];
  return (
    <>
      <section className="hero">
        <div>
          <h1>{t("hero_t")}</h1>
          <p className="lead">{t("hero_s", courseCounts())}</p>
          <div className="row">
            <Link className="btn pri" href={`/learn/${nextLesson.id}`}>
              <Icon name="play" size={18} />
              {finished ? t("cont") : t("start")}
            </Link>
            <Link className="btn ghost" href="/learn">
              {t("cat_all")}
            </Link>
          </div>
          {user && (
            <div className="pg">
              <span>{t("prog", { n: finished, m: lessons.length })}</span>
              <span className="bar">
                <i style={{ width: `${Math.round((finished / lessons.length) * 100)}%` }} />
              </span>
            </div>
          )}
        </div>
        <div className="hero-stage">
          <TutorStatic label={t("cl_label")} />
          <p className="bubble">
            <b>{t("home_hello_t")}</b>
            {t("home_hello")}
          </p>
        </div>
      </section>

      <section className="how" aria-labelledby="how-t">
        <div className="sec-h" style={{ marginTop: 16 }}>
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
              <li key={lv} className={user && lv === currentLevel ? "now" : undefined}>
                <a href={`#lv${lv}`}>
                  <span className="lvn">
                    {t("lv_n", { n: lv })}
                    {lv > 2 && !pro && <Icon name="lock" size={14} label={t("lock_pro")} />}
                  </span>
                  <b>{t(`lv${lv}`)}</b>
                  <small>{user ? t("prog", { n, m: list.length }) : t("lessons_n", { n: list.length })}</small>
                  {user && (
                    <span className="bar">
                      <i style={{ width: `${list.length ? Math.round((n / list.length) * 100) : 0}%` }} />
                    </span>
                  )}
                </a>
              </li>
            );
          })}
        </ol>
      </section>

      <Catalog locale={locale} t={t} done={done} pro={pro} user={user} />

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
