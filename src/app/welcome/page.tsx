import type { Metadata } from "next";
import { courseCounts } from "@/lib/content";
import { pageContext } from "@/lib/page";
import { requireUser } from "@/lib/session";
import { UstozMark } from "@/components/Ustoz";
import { Icon } from "@/components/Icon";
import { hasOwnName } from "@/components/welcome-state";
import { finishWelcomeAction } from "./actions";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await pageContext();
  return { title: t("wl_title") };
}

/** First run of the Windows app: what Mahorat is, what is free, what a Claude API key is for, how Pro opens. */
export default async function Welcome() {
  const user = await requireUser("/welcome");
  const { t } = await pageContext();
  const cards = [
    { icon: "check", t: "wl_free_t", s: "wl_free_s" },
    { icon: "key", t: "wl_key_t", s: "wl_key_s" },
    { icon: "lock", t: "wl_pro_t", s: "wl_pro_s" },
  ];
  return (
    <section className="welcome">
      <div className="wl-head">
        <UstozMark size="md" />
        <span className="kicker">{t("home_kicker")}</span>
        <h1>{t("wl_title")}</h1>
        <p className="lead">{t("wl_lead", courseCounts())}</p>
      </div>
      <ol className="wl-cards">
        {cards.map((c, i) => (
          <li key={c.t}>
            <span className="wl-n" aria-hidden="true">
              <Icon name={c.icon} size={20} />
            </span>
            <span className="sr">{i + 1}. </span>
            <b>{t(c.t)}</b>
            <p>{t(c.s)}</p>
          </li>
        ))}
      </ol>
      <form action={finishWelcomeAction} className="wl-form">
        <label className="field">
          <span>{t("wl_name")}</span>
          <input name="name" autoComplete="name" maxLength={60} defaultValue={hasOwnName(user.name) ? user.name : ""} placeholder={t("wl_name_ph")} />
          <small>{t("wl_name_s")}</small>
        </label>
        <div className="row">
          <button className="btn pri lg">
            <Icon name="play" size={18} />
            {t("wl_go")}
          </button>
          <button className="btn ghost" name="next" value="/account#api-key">
            <Icon name="key" size={18} />
            {t("wl_key_now")}
          </button>
        </div>
      </form>
      <p className="wl-disc">{t("disc")}</p>
    </section>
  );
}
