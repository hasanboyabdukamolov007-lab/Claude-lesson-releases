import Link from "next/link";
import { pageContext } from "@/lib/page";
import { Chat } from "@/components/Chat";
import { TutorPoster } from "@/components/tutor/TutorPoster";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("as_t") };
}

export default async function AssistantPage() {
  const { user, t } = await pageContext();
  const keys = <K extends string>(...k: K[]) => Object.fromEntries(k.map((x) => [x, t(x)])) as Record<K, string>;
  return (
    <section style={{ maxWidth: 880 }}>
      <div className="page-h">
        <div className="mini tutor3d">
          <TutorPoster />
        </div>
        <div>
          <h1>{t("as_t")}</h1>
          <p>{t("as_s")}</p>
        </div>
      </div>
      {user ? (
        <Chat s={keys("as_hi", "ask_ph", "send", "clear", "err", "limit", "a_needs_key", "a_daily_limit", "a_not_configured", "a_refused", "to_account")} />
      ) : (
        <div className="panel">
          <p>{t("a_login")}</p>
          <Link className="btn pri" href="/login?next=/assistant">
            {t("login")}
          </Link>
        </div>
      )}
    </section>
  );
}
