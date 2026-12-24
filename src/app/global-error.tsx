"use client";
import { useEffect, useState } from "react";
import { DESKTOP_LOG_PATH, ERROR_TEXT, inDesktopApp } from "@/lib/error-text";

/**
 * Shown when even the root layout fails (for example the database cannot open at all). It replaces the whole page,
 * so it brings its own <html> and plain inline styles, and shows both languages.
 */
export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const [desktop, setDesktop] = useState(false);
  useEffect(() => {
    setDesktop(inDesktopApp());
    console.error(error);
  }, [error]);
  const box = { maxWidth: 640, margin: "64px auto", padding: 24, fontFamily: "system-ui, sans-serif", lineHeight: 1.5 } as const;
  const btn = { padding: "10px 18px", borderRadius: 10, border: "1px solid #3b4a8c", background: "#3b4a8c", color: "#fff", fontSize: 16, cursor: "pointer" } as const;
  return (
    <html lang="uz">
      <body style={{ background: "#F6F7FB", color: "#121833", margin: 0 }}>
        <main style={box} role="alert">
          {(["uz", "en"] as const).map((l) => (
            <div key={l} lang={l} style={{ marginBottom: 20 }}>
              <h1 style={{ fontSize: 24, margin: "0 0 8px" }}>{ERROR_TEXT[l].title}</h1>
              <p style={{ margin: 0 }}>{ERROR_TEXT[l].body}</p>
            </div>
          ))}
          <button style={btn} onClick={() => reset()}>
            {ERROR_TEXT.uz.retry} / {ERROR_TEXT.en.retry}
          </button>
          {desktop && (
            <p style={{ color: "#555b74" }}>
              {ERROR_TEXT.uz.log} <code>{DESKTOP_LOG_PATH}</code>
            </p>
          )}
          {error.digest && (
            <p style={{ color: "#555b74" }}>
              {ERROR_TEXT.uz.code} / {ERROR_TEXT.en.code}: <code>{error.digest}</code>
            </p>
          )}
        </main>
      </body>
    </html>
  );
}
