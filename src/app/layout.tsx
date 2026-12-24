import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "@fontsource/golos-text/400.css";
import "@fontsource/golos-text/500.css";
import "@fontsource/golos-text/600.css";
import "@fontsource/unbounded/600.css";
import "./globals.css";
import { pageContext } from "@/lib/page";
import { languages } from "@/lib/i18n";
import { LangSelect } from "@/components/LangSelect";
import { BrandMark } from "@/components/BrandMark";
import { Icon } from "@/components/Icon";
import { logoutAction } from "./actions";
import { isDesktop } from "@/lib/desktop";
import { NavLinks } from "@/components/NavLinks";
import { legalLinks, seller } from "@/components/store";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await pageContext();
  return { title: { default: `Mahorat — ${t("brand_desc")}`, template: "%s | Mahorat" }, description: t("meta_desc") };
}

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#F6F7FB" },
    { media: "(prefers-color-scheme: dark)", color: "#0F1529" },
  ],
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { user, locale, t } = await pageContext();
  // In the Windows app there is one learner and no signing out.
  const desktop = isDesktop();
  const docs = legalLinks(locale);
  const support = seller().supportUrl;
  const nav = [
    { href: "/learn", label: t("nav_learn") },
    { href: "/assistant", label: t("nav_assistant") },
    ...(desktop ? [] : [{ href: "/pricing", label: t("nav_pricing") }]),
  ];
  return (
    <html lang={locale}>
      <body>
        <a className="skip" href="#main">
          {t("skip")}
        </a>
        <header className="top">
          <div className="hd">
            <Link className="brand" href="/" aria-label="Mahorat">
              <BrandMark />
              <b>Mahorat</b>
            </Link>
            <nav className="main" aria-label={t("nav_main")}>
              <NavLinks items={nav} />
            </nav>
            <div className="hd-end">
              <LangSelect value={locale} label={t("lang")} options={languages()} />
              {user ? (
                <span className="hdr-user row" style={{ marginTop: 0, gap: 6 }}>
                  <Link className="btn sm ghost" href="/account">
                    <Icon name="user" size={18} />
                    {t("nav_account")}
                  </Link>
                  {!desktop && (
                    <form action={logoutAction} className="inline">
                      <button className="btn sm ghost">{t("logout")}</button>
                    </form>
                  )}
                </span>
              ) : (
                <span className="hdr-user row" style={{ marginTop: 0, gap: 6 }}>
                  <Link className="btn sm ghost" href="/login">
                    {t("login")}
                  </Link>
                  <Link className="btn sm pri" href="/signup">
                    {t("signup")}
                  </Link>
                </span>
              )}
              <details className="pop menu-btn">
                <summary className="btn sm ghost icon" aria-label={t("menu")}>
                  <Icon name="menu" size={22} />
                </summary>
                <div className="pop-body menu-body">
                  <NavLinks items={nav} />
                  <hr />
                  {user ? (
                    <>
                      <Link href="/account">{t("nav_account")}</Link>
                      {!desktop && (
                        <form action={logoutAction}>
                          <button className="btn sm ghost">{t("logout")}</button>
                        </form>
                      )}
                    </>
                  ) : (
                    <>
                      <Link href="/login">{t("login")}</Link>
                      <Link className="btn sm pri" href="/signup">
                        {t("signup")}
                      </Link>
                    </>
                  )}
                </div>
              </details>
            </div>
          </div>
        </header>
        <main id="main">{children}</main>
        <footer className="foot">
          <Link className="brand" href="/">
            <BrandMark />
            <b>Mahorat</b>
          </Link>
          <div className="foot-text">
            <p>{t("disc")}</p>
            <p>{t("foot_trade")}</p>
          </div>
          {(docs.length > 0 || support) && (
            <nav className="foot-links" aria-label={t("foot_links")}>
              {docs.map((d) => (
                <Link key={d} href={`/legal/${d}`}>
                  {t(`legal_${d}`)}
                </Link>
              ))}
              {support && (
                <a href={support} target="_blank" rel="noopener noreferrer">
                  {t("support")}
                </a>
              )}
            </nav>
          )}
        </footer>
      </body>
    </html>
  );
}
