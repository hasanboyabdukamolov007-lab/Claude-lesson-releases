import Link from "next/link";
import { allLessons, FREE_LEVELS, isFree, localize, TRACK_LEVEL } from "@/lib/content";
import type { PublicUser } from "@/lib/auth";
import { Icon } from "./Icon";

type T = (key: string, vars?: Record<string, string | number>) => string;

export function Catalog({ locale, t, done, pro, levels }: { locale: string; t: T; done: Map<string, { done: boolean }>; pro: boolean; user: PublicUser | null; levels?: number[] }) {
  const all = allLessons();
  levels ??= [...new Set(all.map((l) => l.level))].sort((a, b) => a - b);
  const lessons = allLessons();
  return (
    <>
      {levels.map((lv) => {
        const list = lessons.filter((l) => l.level === lv);
        return (
          <section className="lv" key={lv} id={`lv${lv}`} aria-labelledby={`lv${lv}-t`}>
            <div className="lv-h">
              <span className="lv-n" aria-hidden="true">
                {lv}
              </span>
              <h2 id={`lv${lv}-t`}>
                <span className="sr">{t("lv_n", { n: lv })}: </span>
                {t(`lv${lv}`)}
              </h2>
              {FREE_LEVELS.has(lv) ? <span className="badge free">{t("free_badge")}</span> : <span className="badge pro">{t("lock_pro")}</span>}
              <span className="muted" style={{ fontSize: 14 }}>
                {t("lessons_n", { n: list.length })}
              </span>
            </div>
            {lv === TRACK_LEVEL && <p className="lv-note">{t("lv_tracks_note")}</p>}
            <div className="cards">
              {list.map((l) => {
                const loc = localize(l, locale);
                const isDone = done.get(l.id)?.done;
                const locked = !isFree(l) && !pro;
                return (
                  <Link key={l.id} href={`/learn/${l.id}`} className={`card${isDone ? " dn" : ""}`}>
                    <b>{loc.title}</b>
                    <span className="card-m">
                      <Icon name="clock" size={16} />
                      {t("min", { n: l.minutes })}
                      {isDone && (
                        <span className="st-done">
                          <Icon name="check" size={16} />
                          {t("done")}
                        </span>
                      )}
                      {locked && (
                        <span className="st-lock">
                          <Icon name="lock" size={16} />
                          {t("lock_pro")}
                        </span>
                      )}
                    </span>
                  </Link>
                );
              })}
            </div>
          </section>
        );
      })}
    </>
  );
}
