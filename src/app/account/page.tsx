import Link from "next/link";
import { pageContext } from "@/lib/page";
import { requireUser } from "@/lib/session";
import { activeSubscription } from "@/lib/billing";
import { apiKeyInfo, billingMode, DAILY_LIMIT, platformConfigured } from "@/lib/claude";
import { progressFor } from "@/lib/progress";
import { allLessons } from "@/lib/content";
import { isDesktop } from "@/lib/desktop";
import { activateLicenseAction, removeKeyAction, saveKeyAction } from "./actions";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("acc_t") };
}

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ k?: string; l?: string }> }) {
  const { k, l } = await searchParams;
  const desktop = isDesktop();
  const user = await requireUser("/account");
  const { locale, t } = await pageContext();
  const [sub, key, done] = await Promise.all([activeSubscription(user.id), apiKeyInfo(user.id), progressFor(user.id)]);
  const total = allLessons().length;
  const finished = [...done.values()].filter((p) => p.done).length;
  const mode = billingMode();
  const note: Record<string, [string, string]> = {
    saved: ["ok", "acc_key_saved"],
    removed: ["ok", "acc_key_removed"],
    invalid: ["err", "acc_key_invalid"],
    unreachable: ["err", "acc_key_unreachable"],
  };
  const date = (d: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(d);

  return (
    <section className="narrow" style={{ maxWidth: 720 }}>
      <h1>{t("acc_t")}</h1>
      <p>{t("acc_hi", { name: user.name })}</p>
      <p className="muted" style={{ marginBottom: 4 }}>{t("acc_progress", { n: finished, m: total })}</p>
      <span className="bar" style={{ maxWidth: 360 }}>
        <i style={{ width: `${Math.round((finished / total) * 100)}%` }} />
      </span>

      <div className="panel">
        <h2>{t("acc_plan_t")}</h2>
        <p>{sub ? t("acc_plan_pro", { date: date(sub.currentPeriodEnd) }) : t("acc_plan_free")}</p>
        {!sub && !desktop && (
          <Link className="btn pri" href="/pricing">
            {t("acc_upgrade")}
          </Link>
        )}
      </div>

      {desktop && (
        <div className="panel" id="license">
          <h2>{t("lic_t")}</h2>
          <p>{t("lic_s")}</p>
          {l && <p className={l === "ok" ? "ok" : "err"} role="status">{t(`lic_${l === "ok" || l === "invalid" || l === "expired" || l === "not_configured" ? l : "invalid"}`)}</p>}
          <form action={activateLicenseAction}>
            <label className="field">
              <span className="sr">{t("lic_t")}</span>
              <textarea name="license" rows={3} autoComplete="off" spellCheck={false} placeholder={t("lic_ph")} required maxLength={4000} />
            </label>
            <button className="btn pri">{t("lic_save")}</button>
          </form>
          {process.env.MAHORAT_VERSION && <p className="muted">{t("desk_version", { v: process.env.MAHORAT_VERSION })}</p>}
        </div>
      )}

      <div className="panel">
        <h2>{t("acc_key_t")}</h2>
        <p>
          {desktop
            ? t("desk_key_s")
            : mode === "platform"
            ? t("acc_key_platform", { n: DAILY_LIMIT() })
            : mode === "both" && platformConfigured()
              ? t("acc_key_both", { n: DAILY_LIMIT() })
              : t("acc_key_s")}
        </p>
        {k && note[k] && <p className={note[k][0]} role="status">{t(note[k][1])}</p>}
        {mode !== "platform" &&
          (key ? (
            <form action={removeKeyAction} className="row">
              <span className="badge">{t("acc_key_set", { last4: key.last4 })}</span>
              <button className="btn sm ghost">{t("acc_key_remove")}</button>
            </form>
          ) : (
            <form action={saveKeyAction}>
              <label className="field">
                <span className="sr">{t("acc_key_t")}</span>
                <input name="key" type="password" autoComplete="off" placeholder={t("acc_key_ph")} required />
              </label>
              <button className="btn pri">{t("acc_key_save")}</button>
            </form>
          ))}
      </div>
    </section>
  );
}
