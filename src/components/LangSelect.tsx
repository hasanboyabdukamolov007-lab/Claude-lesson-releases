"use client";
import { useRouter } from "next/navigation";
import { useRef, useTransition } from "react";
import { Icon } from "./Icon";

/** Compact language menu: a disclosure with one button per language. */
export function LangSelect({ value, label, options }: { value: string; label: string; options: { code: string; name: string }[] }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const ref = useRef<HTMLDetailsElement>(null);
  const current = options.find((o) => o.code === value);
  return (
    <details className="pop" ref={ref}>
      <summary className="btn sm ghost" aria-label={`${label}: ${current?.name ?? value}`} aria-busy={pending}>
        <Icon name="globe" size={18} />
        <span className="lang-code">{value.split("-")[0]}</span>
      </summary>
      <div className="pop-body">
        <ul className="lang-list" aria-label={label}>
          {options.map((o) => (
            <li key={o.code}>
              <button
                type="button"
                aria-current={o.code === value ? "true" : undefined}
                disabled={pending}
                onClick={() => {
                  if (ref.current) ref.current.open = false;
                  if (o.code === value) return;
                  start(async () => {
                    await fetch("/api/lang", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lang: o.code }) });
                    router.refresh();
                  });
                }}
              >
                <span>{o.name}</span>
                <small>{o.code}</small>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
