import Link from "next/link";
import { proPriceLabel, seller, store } from "./store";
import { Icon } from "./Icon";

type T = (key: string, vars?: Record<string, string | number>) => string;

/**
 * What Pro gives and how to get it. Used on the lesson lock card and on the Account page.
 * "Buy Pro" appears only when the owner has set store.purchaseUrl; otherwise the learner sees the license-key path only.
 */
export function ProOffer({ t, locale, desktop, compact = false }: { t: T; locale: string; desktop: boolean; compact?: boolean }) {
  const s = store();
  const price = proPriceLabel(locale);
  const support = seller().supportUrl;
  const levels = [3, 4, 5, 6, 7, 8];
  return (
    <div className={`pro-offer${compact ? " compact" : ""}`}>
      <ul className="pro-levels">
        {levels.map((lv) => (
          <li key={lv}>
            <span className="pl-n">{lv}</span>
            <span>{t(`lv${lv}`)}</span>
          </li>
        ))}
      </ul>
      {price && (
        <p className="pro-price">
          <b>{price.amount}</b>
          <span>{price.per === "once" ? t("pro_once") : price.per === "month" ? t("pr_month") : t("pr_year")}</span>
          {price.alt && <small>{t("pro_or_year", { p: price.alt })}</small>}
          {price.per === "once" && s.updatesMonths > 0 && <small>{t("pro_updates", { n: s.updatesMonths })}</small>}
        </p>
      )}
      {price && <p className="pro-api">{t("pro_api_cost")}</p>}
      <div className="row">
        {desktop ? (
          <>
            {s.purchaseUrl && (
              <a className="btn pri" href={s.purchaseUrl} target="_blank" rel="noopener noreferrer">
                <Icon name="card" size={18} />
                {t("pro_buy")}
                <Icon name="out" size={16} />
              </a>
            )}
            <Link className={`btn${s.purchaseUrl ? "" : " pri"}`} href="/account#license">
              <Icon name="key" size={18} />
              {s.purchaseUrl ? t("pro_have_key") : t("lock_lic")}
            </Link>
          </>
        ) : (
          <Link className="btn pri" href="/pricing">
            {t("acc_upgrade")}
          </Link>
        )}
      </div>
      {desktop && !s.purchaseUrl && <p className="muted pro-how">{support ? t("pro_how_support") : t("pro_how")}</p>}
      {desktop && !s.purchaseUrl && support && (
        <a className="pro-support" href={support} target="_blank" rel="noopener noreferrer">
          {t("support")}
          <Icon name="out" size={14} />
        </a>
      )}
    </div>
  );
}
