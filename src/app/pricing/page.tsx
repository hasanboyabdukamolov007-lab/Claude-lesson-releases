import Link from "next/link";
import { courseCounts, FREE_LEVELS } from "@/lib/content";
import { pageContext } from "@/lib/page";
import { activeSubscription } from "@/lib/billing";
import { currencyFor, formatPrice, plans } from "@/lib/plans";
import { enabledProviders } from "@/lib/payments";
import { Icon } from "@/components/Icon";
import { redirect } from "next/navigation";
import { isDesktop } from "@/lib/desktop";
import { checkoutAction } from "./actions";
import { longDate } from "@/components/format";
import { store } from "@/components/store";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("pr_t") };
}

const PROVIDER_NAMES: Record<string, string> = { stripe: "Card (Stripe)", payme: "Payme", click: "Click", dev: "Test payment" };

export default async function PricingPage({ searchParams }: { searchParams: Promise<{ paid?: string; canceled?: string }> }) {
  // The Windows app is unlocked with a license on the Account page, not paid for inside the app.
  if (isDesktop()) redirect("/account#license");
  const { paid, canceled } = await searchParams;
  const { user, locale, t } = await pageContext();
  const sub = user ? await activeSubscription(user.id) : null;
  const pro = plans().find((p) => p.id === "pro")!;
  const providers = enabledProviders();
  const date = (d: Date) => longDate(d, locale);
  const cfg = store();
  const counts = courseCounts();
  const showPrices = cfg.pricesConfirmed;
  const oneTime = cfg.pricing === "one-time";
  const once = cfg.oneTime.find((p) => p.currency === currencyFor(locale)) ?? cfg.oneTime[0];
  const currency = currencyFor(locale);
  const prices = (["month", "year"] as const)
    .map((period) => pro.prices.find((p) => p.period === period && p.currency === currency) ?? pro.prices.find((p) => p.period === period))
    .filter((p) => p !== undefined);
  // "N months free" follows from the two prices, so it can never promise more than they give
  const [pm, py] = [prices.find((p) => p.period === "month"), prices.find((p) => p.period === "year")];
  const freeMonths = pm && py && pm.amount > 0 ? Math.floor(12 - py.amount / pm.amount + 1e-9) : 0;

  const feature = (text: string) => (
    <li key={text}>
      <Icon name="check" size={18} />
      <span>{text}</span>
    </li>
  );

  return (
    <section className="pricing">
      <div className="price-head">
        <h1>{t("pr_t")}</h1>
        <p className="lead">{t("pr_s", { l: counts.l, p: counts.l - FREE_LEVELS.size, from: FREE_LEVELS.size + 1 })}</p>
        {paid && <p className="ok" role="status">{t("pr_paid")}</p>}
        {canceled && <p className="err" role="status">{t("pr_canceled")}</p>}
        {showPrices && !oneTime && (
        <fieldset className="period" style={{ border: 0 }}>
          <legend className="sr">{t("pr_period")}</legend>
          <label>
            <input type="radio" name="per" id="per-m" defaultChecked />
            {t("pr_per_m")}
          </label>
          <label>
            <input type="radio" name="per" id="per-y" />
            {t("pr_per_y")}
            {freeMonths >= 1 && <span className="save">{t("pr_save", { n: freeMonths })}</span>}
          </label>
        </fieldset>
        )}
      </div>
      <div className="plans">
        <div className="plan">
          <h2>{t("pr_free_t")}</h2>
          <p className="price">
            {formatPrice({ period: "month", currency, amount: 0 }, locale)}
            <small>{t("pr_forever")}</small>
          </p>
          <ul>{[t("pr_free_1"), t("pr_free_2"), t("pr_free_3")].map(feature)}</ul>
          <div className="pay">
            {user ? (
              <Link className="btn" href="/learn">
                {t("cont")}
              </Link>
            ) : (
              <Link className="btn" href="/signup">
                {t("pr_free_cta")}
              </Link>
            )}
          </div>
        </div>
        <div className="plan hi">
          <h2>{t("pr_pro_t")}</h2>
          {showPrices && oneTime && once && (
            <p className="price">
              {formatPrice({ ...once, period: "year" }, locale)}
              <small>{t("pro_once")}</small>
            </p>
          )}
          {showPrices &&
            !oneTime &&
            prices.map((price) => (
              <p key={price.period} className={`price price-${price.period === "month" ? "m" : "y"}`}>
                {formatPrice(price, locale)}
                <small>{t(price.period === "month" ? "pr_month" : "pr_year")}</small>
              </p>
            ))}
          {showPrices && oneTime && cfg.updatesMonths > 0 && <p className="muted">{t("pro_updates", { n: cfg.updatesMonths })}</p>}
          <ul>{[t("pr_pro_1", counts), t("pr_pro_2"), t("pr_pro_3"), t("pr_pro_4")].map(feature)}</ul>
          {showPrices && <p className="muted pro-api">{t("pro_api_cost")}</p>}
          {sub && <p className="ok">{t("pr_current", { date: date(sub.currentPeriodEnd) })}</p>}
          {!sub && user && cfg.purchaseUrl && (
            <div className="pay">
              <a className="btn pri" href={cfg.purchaseUrl} target="_blank" rel="noopener noreferrer">
                {t("pro_buy")}
                <Icon name="out" size={16} />
              </a>
            </div>
          )}
          {!sub && user && !cfg.purchaseUrl && (providers.length === 0 || !showPrices || oneTime) && <p className="muted">{t("pr_none")}</p>}
          {!sub &&
            user &&
            showPrices &&
            !oneTime &&
            !cfg.purchaseUrl &&
            prices.map((price) => {
              const usable = providers.filter((p) => p.currencies.includes(price.currency));
              return (
                <div key={price.period} className={`pay pay-${price.period === "month" ? "m" : "y"}`}>
                  {usable.map((p) => (
                    <form key={p.id} action={checkoutAction}>
                      <input type="hidden" name="provider" value={p.id} />
                      <input type="hidden" name="period" value={price.period} />
                      <input type="hidden" name="currency" value={price.currency} />
                      <button className="btn pri" style={{ width: "100%" }}>
                        {t("pr_pay_with", { p: PROVIDER_NAMES[p.id] })}
                      </button>
                    </form>
                  ))}
                </div>
              );
            })}
          {!user && (
            <div className="pay">
              <Link className="btn pri" href="/login?next=/pricing">
                {t("pr_pro_cta")}
              </Link>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
