import Link from "next/link";
import { courseCounts } from "@/lib/content";
import { pageContext } from "@/lib/page";
import { activeSubscription } from "@/lib/billing";
import { currencyFor, formatPrice, plans } from "@/lib/plans";
import { enabledProviders } from "@/lib/payments";
import { Icon } from "@/components/Icon";
import { redirect } from "next/navigation";
import { isDesktop } from "@/lib/desktop";
import { checkoutAction } from "./actions";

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
  const date = (d: Date) => new Intl.DateTimeFormat(locale, { dateStyle: "long" }).format(d);
  const currency = currencyFor(locale);
  const prices = (["month", "year"] as const)
    .map((period) => pro.prices.find((p) => p.period === period && p.currency === currency) ?? pro.prices.find((p) => p.period === period))
    .filter((p) => p !== undefined);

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
        <p className="lead">{t("pr_s")}</p>
        {paid && <p className="ok" role="status">{t("pr_paid")}</p>}
        {canceled && <p className="err" role="status">{t("pr_canceled")}</p>}
        <fieldset className="period" style={{ border: 0 }}>
          <legend className="sr">{t("pr_period")}</legend>
          <label>
            <input type="radio" name="per" id="per-m" defaultChecked />
            {t("pr_per_m")}
          </label>
          <label>
            <input type="radio" name="per" id="per-y" />
            {t("pr_per_y")}
            <span className="save">{t("pr_save")}</span>
          </label>
        </fieldset>
      </div>
      <div className="plans">
        <div className="plan">
          <h2>{t("pr_free_t")}</h2>
          <p className="price">
            {formatPrice({ ...prices[0], amount: 0 }, locale)}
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
          {prices.map((price) => (
            <p key={price.period} className={`price price-${price.period === "month" ? "m" : "y"}`}>
              {formatPrice(price, locale)}
              <small>{t(price.period === "month" ? "pr_month" : "pr_year")}</small>
            </p>
          ))}
          <ul>{[t("pr_pro_1", courseCounts()), t("pr_pro_2"), t("pr_pro_3"), t("pr_pro_4")].map(feature)}</ul>
          {sub && <p className="ok">{t("pr_current", { date: date(sub.currentPeriodEnd) })}</p>}
          {!sub && user && providers.length === 0 && <p className="muted">{t("pr_none")}</p>}
          {!sub &&
            user &&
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
      <p className="muted" style={{ textAlign: "center", fontSize: 14, margin: "22px auto 0" }}>
        {t("pr_note")}
      </p>
    </section>
  );
}
