"use client";
import { useEffect, useRef, useState } from "react";
import { highlight, isShell, LANG_LABEL, type CodeLang } from "./highlight";
import { Icon } from "./Icon";

export type CodeStrings = { copy?: string; copied?: string; code?: string };

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // older webviews: a hidden textarea and execCommand
    try {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.setAttribute("readonly", "");
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand("copy");
      ta.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

/**
 * A command, code sample or payload: monospace on a dark porcelain-night panel in both themes, light syntax
 * colouring, a file name or language label, a Copy button with feedback, and horizontal scrolling (lines never wrap,
 * so a command is copied and read exactly as written). The scroll area is focusable, so it scrolls from the keyboard.
 */
export function CodeBlock({
  code,
  lang,
  file,
  caption,
  s = {},
  compact = false,
}: {
  code: string;
  lang: CodeLang;
  file?: string;
  caption?: string;
  s?: CodeStrings;
  /** a smaller panel, for a question's snippet */
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  const text = code.replace(/\s+$/, "");
  const label = file || LANG_LABEL[lang] || s.code || "Code";
  const copyLabel = s.copy || "Copy";
  const copiedLabel = s.copied || "Copied";
  const onCopy = async () => {
    if (!(await copyText(text))) return;
    setCopied(true);
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), 1800);
  };
  const lines = text.split("\n").length;
  return (
    <figure className={`code${compact ? " compact" : ""}`} role="group" aria-label={`${s.code || "Code"}: ${label}`}>
      <div className="code-h">
        <span className="code-name">
          <Icon name={file ? "file" : isShell(lang) ? "terminal" : "code"} size={15} />
          <span>{label}</span>
          {file && LANG_LABEL[lang] && <small>{LANG_LABEL[lang]}</small>}
        </span>
        <button type="button" className={`code-copy${copied ? " done" : ""}`} onClick={onCopy} aria-label={copied ? copiedLabel : `${copyLabel}: ${label}`}>
          <Icon name={copied ? "check" : "copy"} size={15} />
          <span>{copied ? copiedLabel : copyLabel}</span>
        </button>
        <span className="sr" aria-live="polite">
          {copied ? copiedLabel : ""}
        </span>
      </div>
      <pre tabIndex={0} aria-label={label} data-lines={lines > 1 ? lines : undefined}>
        <code className={`lang-${lang}`}>
          {highlight(text, lang).map(([t, v], i) =>
            t ? (
              <span key={i} className={`tk-${t}`}>
                {v}
              </span>
            ) : (
              v
            ),
          )}
        </code>
      </pre>
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}
