import Link from "next/link";
import { pageContext } from "@/lib/page";
import { requireUser } from "@/lib/session";
import { activeSubscription } from "@/lib/billing";
import { apiKeyInfo, billingMode, DAILY_LIMIT, platformConfigured } from "@/lib/claude";
import { progressFor } from "@/lib/progress";
import { allLessons } from "@/lib/content";
import { isDesktop } from "@/lib/desktop";
import { ProOffer } from "@/components/ProOffer";
import { Icon } from "@/components/Icon";
import { isOpenEnded, longDate } from "@/components/format";
import { hasOwnName } from "@/components/welcome-state";
import { activateLicenseAction, removeKeyAction, saveKeyAction } from "./actions";
import { licenseView } from "./license-info";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("acc_t") };
}

/** Where learners create a Claude API key (Claude Console). Checked against platform.claude.com/docs/en/get-api-key, 2026-12-23. */
const KEYS_URL = "https://platform.claude.com/keys/api-keys";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ k?: string; l?: string }> }) {
  const { k, l } = await searchParams;
  const desktop = isDesktop();
  const user = await requireUser("/account");
  const { locale, t } = await pageContext();
  const [sub, key, done] = await Promise.all([activeSubscription(user.id), apiKeyInfo(user.id), progressFor(user.id)]);
  const total = allLessons().length;
  const finished = [...done.values()].filter((p) => p.done).length;
  const mode = billingMode();
  const lic = sub && desktop ? await licenseView(user.id, sub.currentPeriodEnd) : null;
  const note: Record<string, [string, string]> = {
    saved: ["ok", "acc_key_saved"],
    removed: ["ok", "acc_key_removed"],
    invalid: ["err", "acc_key_invalid"],
    unreachable: ["err", "acc_key_unreachable"],
  };
  const date = (d: Date) => longDate(d, locale);
  const end = lic ? lic.expires : (sub?.currentPeriodEnd ?? null);
  const licMsg = l === "ok" || l === "invalid" || l === "expired" || l === "not_configured" ? l : l ? "invalid" : null;
  const keyWorks = [t("key_free_1"), t("key_free_2"), t("key_free_3")];
  const keyNeeds = [t("key_need_1"), t("key_need_2"), t("key_need_3")];

  return (
    <section className="acct">
      <header className="acct-h">
        <h1>{t("acc_t")}</h1>
        <p>{hasOwnName(user.name) ? t("acc_hi", { name: user.name }) : t("acc_hi_anon")}</p>
        <div className="acct-prog">
          <span>{t("acc_progress", { n: finished, m: total })}</span>
          <span className="bar">
            <i style={{ width: `${Math.round((finished / total) * 100)}%` }} />
          </span>
        </div>
        {finished === total && total > 0 && (
          <Link className="btn" href="/certificate">
            <Icon name="award" size={18} />
            {t("cert_open")}
          </Link>
        )}
      </header>

      <div className="panel" id="plan">
        <h2>{t("acc_plan_t")}</h2>
        {sub ? (
          <>
            <p className="plan-state">
              <span className="badge pro">{t("lock_pro")}</span>
              {isOpenEnded(end) ? t("acc_plan_pro_open") : t("acc_plan_pro", { date: date(end!) })}
            </p>
            {lic?.name && <p className="lic-owner">{t("lic_owner", { name: lic.name })}</p>}
          </>
        ) : (
          <>
            <p className="plan-state">
              <span className="badge free">{t("free_badge")}</span>
              {t("acc_plan_free")}
            </p>
            <h3 className="sub-h">{t("pro_gives")}</h3>
            <ProOffer t={t} locale={locale} desktop={desktop} />
          </>
        )}
      </div>

      {desktop && (
        <div className="panel" id="license">
          <h2>{t("lic_t")}</h2>
          {licMsg && (
            <p className={licMsg === "ok" ? "ok" : "err"} role="status">
              {t(`lic_${licMsg}`)}
            </p>
          )}
          {sub ? (
            <>
              <p className="muted">{isOpenEnded(end) ? t("lic_no_end") : t("lic_until", { date: date(end!) })}</p>
              <details className="more">
                <summary>{t("lic_other")}</summary>
                <LicenseForm t={t} />
              </details>
            </>
          ) : (
            <>
              <p>{t("lic_s")}</p>
              <LicenseForm t={t} />
            </>
          )}
        </div>
      )}

      <div className="panel" id="api-key">
        <h2>{t("acc_key_t")}</h2>
        <p>
          {mode === "platform"
            ? t("acc_key_platform", { n: DAILY_LIMIT() })
            : mode === "both" && platformConfigured()
              ? t("acc_key_both", { n: DAILY_LIMIT() })
              : t("key_what")}
        </p>
        {k && note[k] && (
          <p className={note[k][0]} role="status">
            {t(note[k][1])}
          </p>
        )}
        {mode !== "platform" &&
          (key ? (
            <form action={removeKeyAction} className="row key-set">
              <span className="badge free">
                <Icon name="check" size={14} />
                {t("acc_key_set", { last4: key.last4 })}
              </span>
              <button className="btn sm ghost">{t("acc_key_remove")}</button>
            </form>
          ) : (
            <form action={saveKeyAction} className="key-form">
              <label className="field">
                <span>{t("key_label")}</span>
                <input name="key" type="password" autoComplete="off" spellCheck={false} placeholder={t("acc_key_ph")} required />
                <small>{desktop ? t("key_safe_desk") : t("key_safe")}</small>
              </label>
              <button className="btn pri">{t("acc_key_save")}</button>
            </form>
          ))}

        {mode !== "platform" && (
          <details className="more" open={!key}>
            <summary>{t("key_how_t")}</summary>
            <ol className="key-steps">
              <li>
                {t("key_step_1")}{" "}
                <a href={KEYS_URL} target="_blank" rel="noopener noreferrer">
                  platform.claude.com
                  <Icon name="out" size={14} />
                </a>
              </li>
              <li>{t("key_step_2")}</li>
              <li>{t("key_step_3")}</li>
              <li>{t("key_step_4")}</li>
            </ol>
            <div className="key-facts">
              <p>
                <Icon name="card" size={18} />
                <span>{t("key_pay")}</span>
              </p>
              <p>
                <Icon name="shield" size={18} />
                <span>{t("key_keep")}</span>
              </p>
            </div>
            <div className="key-split">
              <div>
                <h3>{t("key_free_t")}</h3>
                <ul>
                  {keyWorks.map((x) => (
                    <li key={x}>
                      <Icon name="check" size={16} />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3>{t("key_need_h")}</h3>
                <ul>
                  {keyNeeds.map((x) => (
                    <li key={x}>
                      <Icon name="key" size={16} />
                      {x}
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </details>
        )}
      </div>

      {desktop && (
        <p className="acct-foot">
          <Icon name="shield" size={16} />
          <span>
            {t("privacy_line")}
            {process.env.MAHORAT_VERSION && ` · ${t("desk_version", { v: process.env.MAHORAT_VERSION })} · ${t("upd_auto")}`}
          </span>
        </p>
      )}
    </section>
  );
}

function LicenseForm({ t }: { t: (k: string) => string }) {
  return (
    <form action={activateLicenseAction}>
      <label className="field">
        <span className="sr">{t("lic_t")}</span>
        <textarea name="license" rows={3} autoComplete="off" spellCheck={false} placeholder={t("lic_ph")} required maxLength={4000} />
      </label>
      <button className="btn pri">{t("lic_save")}</button>
    </form>
  );
}
