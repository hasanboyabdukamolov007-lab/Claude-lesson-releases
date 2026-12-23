import Link from "next/link";
import { redirect } from "next/navigation";
import { pageContext } from "@/lib/page";
import { safeNext } from "@/lib/session";
import { signupAction } from "../actions";

export async function generateMetadata() {
  const { t } = await pageContext();
  return { title: t("signup") };
}

export default async function SignupPage({ searchParams }: { searchParams: Promise<{ e?: string; next?: string }> }) {
  const { e, next } = await searchParams;
  const { user, t } = await pageContext();
  const to = safeNext(next);
  if (user) redirect(to);
  return (
    <section className="narrow">
      <div className="panel">
        <h1>{t("signup_t")}</h1>
        <p className="muted">{t("signup_s")}</p>
        {e && <p className="err" role="alert">{t(`e_${e}`)}</p>}
        <form action={signupAction}>
          <input type="hidden" name="next" value={to} />
          <label className="field">
            <span>{t("f_name")}</span>
            <input name="name" autoComplete="name" required maxLength={80} />
          </label>
          <label className="field">
            <span>{t("f_email")}</span>
            <input name="email" type="email" autoComplete="email" required />
          </label>
          <label className="field">
            <span>{t("f_password")}</span>
            <input name="password" type="password" autoComplete="new-password" minLength={10} required />
            <small>{t("f_password_hint")}</small>
          </label>
          <button className="btn pri">{t("signup")}</button>
        </form>
        <p className="muted" style={{ marginTop: 16 }}>
          {t("have_account")} <Link href={`/login?next=${encodeURIComponent(to)}`}>{t("login")}</Link>
        </p>
      </div>
    </section>
  );
}
