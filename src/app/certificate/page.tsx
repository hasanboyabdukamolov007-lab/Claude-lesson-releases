import type { Metadata } from "next";
import Link from "next/link";
import { and, eq, isNotNull, max } from "drizzle-orm";
import { db, schema } from "@/db";
import { allLessons, courseCounts, courseProgress, isTrack } from "@/lib/content";
import { pageContext } from "@/lib/page";
import { progressFor } from "@/lib/progress";
import { requireUser } from "@/lib/session";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/Icon";
import { PrintButton } from "@/components/PrintButton";
import { certNumber, longDate } from "@/components/format";
import { hasOwnName } from "@/components/welcome-state";
import { setNameAction } from "../welcome/actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await pageContext();
  return { title: t("cert_t") };
}

/** The completion certificate: printable once the course is finished (every lesson, and at least one field track). */
export default async function Certificate() {
  const user = await requireUser("/certificate");
  const { locale, t } = await pageContext();
  const lessons = allLessons();
  const done = await progressFor(user.id);
  const { finished, total, complete } = courseProgress(done);
  const counts = courseCounts();

  if (!complete) {
    const trackDone = lessons.some((l) => isTrack(l) && done.get(l.id)?.done);
    const next = lessons.find((l) => !done.get(l.id)?.done && !(trackDone && isTrack(l)));
    return (
      <section className="narrow cert-wait">
        <Icon name="award" size={36} />
        <h1>{t("cert_t")}</h1>
        <p>{t("cert_wait", { n: finished, m: total })}</p>
        <span className="bar">
          <i style={{ width: `${Math.round((finished / total) * 100)}%` }} />
        </span>
        {next && (
          <Link className="btn pri" href={`/learn/${next.id}`}>
            {t("cont")}
            <Icon name="right" size={18} />
          </Link>
        )}
      </section>
    );
  }

  if (!hasOwnName(user.name)) {
    return (
      <section className="narrow">
        <h1>{t("cert_t")}</h1>
        <p>{t("cert_name_s")}</p>
        <form action={setNameAction}>
          <label className="field">
            <span>{t("wl_name")}</span>
            <input name="name" autoComplete="name" required minLength={2} maxLength={60} placeholder={t("wl_name_ph")} />
          </label>
          <button className="btn pri">{t("cert_make")}</button>
        </form>
      </section>
    );
  }

  const d = await db();
  const [row] = await d
    .select({ at: max(schema.progress.completedAt) })
    .from(schema.progress)
    .where(and(eq(schema.progress.userId, user.id), isNotNull(schema.progress.completedAt)));
  const when = row?.at ? new Date(row.at) : new Date();
  const number = certNumber(user.id, when);

  return (
    <section className="cert-page">
      <div className="cert-tools no-print">
        <Link className="btn ghost" href="/account">
          <Icon name="left" size={18} />
          {t("acc_t")}
        </Link>
        <span className="sp" />
        <PrintButton label={t("cert_print")} />
      </div>
      <article className="cert" aria-label={t("cert_t")}>
        <div className="cert-in">
          <div className="cert-brand">
            <BrandMark />
            <b>Mahorat</b>
          </div>
          <span className="cert-k">{t("cert_k")}</span>
          <p className="cert-to">{t("cert_to")}</p>
          <h1 className="cert-name">{user.name}</h1>
          <p className="cert-what">{t("cert_what", counts)}</p>
          <ul className="cert-levels">
            {[...new Set(lessons.map((l) => l.level))].map((lv) => (
              <li key={lv}>{t(`lv${lv}`)}</li>
            ))}
          </ul>
          <div className="cert-foot">
            <div>
              <span>{t("cert_date")}</span>
              <b>{longDate(when, locale)}</b>
            </div>
            <div>
              <span>{t("cert_course")}</span>
              <b>{t("cert_course_v")}</b>
            </div>
            <div>
              <span>{t("cert_no")}</span>
              <b className="cert-no">{number}</b>
            </div>
          </div>
          <p className="cert-disc">{t("disc")}</p>
        </div>
      </article>
    </section>
  );
}

