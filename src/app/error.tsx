"use client";
import { useEffect, useState } from "react";
import { DESKTOP_LOG_PATH, ERROR_TEXT, errorLang, inDesktopApp } from "@/lib/error-text";

/** Shown inside the normal layout when a page fails to render (a locked database, a failed query...). */
export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [lang, setLang] = useState<keyof typeof ERROR_TEXT>("uz");
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    setLang(errorLang());
    setDesktop(inDesktopApp());
    console.error(error);
  }, [error]);
  const t = ERROR_TEXT[lang];
  return (
    <section className="panel" role="alert" style={{ maxWidth: 640, margin: "48px auto" }}>
      <h1>{t.title}</h1>
      <p>{t.body}</p>
      <div className="row">
        <button className="btn pri" onClick={() => reset()}>
          {t.retry}
        </button>
        <a className="btn ghost" href="/learn">
          {t.home}
        </a>
      </div>
      {desktop && (
        <p className="muted">
          {t.log} <code>{DESKTOP_LOG_PATH}</code>
        </p>
      )}
      {error.digest && (
        <p className="muted">
          {t.code}: <code>{error.digest}</code>
        </p>
      )}
    </section>
  );
}
