import Link from "next/link";
import { pageContext } from "@/lib/page";
import { Chat } from "@/components/Chat";
import { UstozMark } from "@/components/Ustoz";
import { claudeReady } from "@/components/key-state";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("as_t") };
}

export default async function AssistantPage() {
  const { user, t } = await pageContext();
  const keys = <K extends string>(...k: K[]) => Object.fromEntries(k.map((x) => [x, t(x)])) as Record<K, string>;
  const ready = await claudeReady(user?.id);
  return (
    <section className="assist">
      <div className="page-h">
        <UstozMark size="sm" />
        <div>
          <h1>{t("as_t")}</h1>
          <p>{t("as_s")}</p>
        </div>
      </div>
      {user ? (
        <Chat
          keyReady={ready}
          starters={[t("as_q1"), t("as_q2"), t("as_q3"), t("as_q4")]}
          s={keys("as_hi", "ask_ph", "send", "clear", "err", "limit", "a_needs_key", "a_daily_limit", "a_not_configured", "a_refused", "to_account", "as_key_t", "as_key_s", "key_add", "as_try")}
        />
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
