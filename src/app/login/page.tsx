import Link from "next/link";
import { redirect } from "next/navigation";
import { pageContext } from "@/lib/page";
import { safeNext } from "@/lib/session";
import { loginAction } from "../actions";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("login") };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ e?: string; next?: string }> }) {
  const { e, next } = await searchParams;
  const { user, t } = await pageContext();
  const to = safeNext(next);
  if (user) redirect(to);
  return (
    <section className="narrow">
      <div className="panel">
        <h1>{t("login_t")}</h1>
        {e && <p className="err" role="alert">{t(`e_${e}`)}</p>}
        <form action={loginAction}>
          <input type="hidden" name="next" value={to} />
          <label className="field">
            <span>{t("f_email")}</span>
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            <span>{t("f_password")}</span>
            <input name="password" type="password" autoComplete="current-password" required />
          </label>
          <button className="btn pri">{t("login")}</button>
        </form>
        <p className="muted" style={{ marginTop: 16 }}>
          {t("no_account")} <Link href={`/signup?next=${encodeURIComponent(to)}`}>{t("signup")}</Link>
        </p>
      </div>
    </section>
  );
}
