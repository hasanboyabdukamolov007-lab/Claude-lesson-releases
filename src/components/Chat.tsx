"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";

type Msg = { role: "user" | "assistant"; content: string; error?: boolean };
type S = Record<"as_hi" | "ask_ph" | "send" | "clear" | "err" | "limit" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "to_account", string>;

export function Chat({ s }: { s: S }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const scroll = () => requestAnimationFrame(() => box.current?.scrollTo({ top: box.current.scrollHeight }));

  const errorText: Record<string, string> = { needs_key: s.a_needs_key, daily_limit: s.a_daily_limit, not_configured: s.a_not_configured, rate: s.limit, refused: s.a_refused };

  async function send() {
    const q = text.trim();
    if (!q || busy) return;
    const history = [...msgs.filter((m) => !m.error), { role: "user" as const, content: q }].slice(-20);
    setMsgs((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setText("");
    setBusy(true);
    scroll();
    const fail = (code: string) => {
      setNeedsKey(code === "needs_key");
      setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: errorText[code] ?? s.err, error: true }]);
    };
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages: history }) });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        return fail(data.error ?? "err");
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let acc = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        acc += dec.decode(value, { stream: true });
        const marker = acc.indexOf("\u0000");
        if (marker >= 0) {
          const code = acc.slice(marker + 1);
          acc = acc.slice(0, marker);
          if (!acc) return fail(code);
          setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: acc }, { role: "assistant", content: errorText[code] ?? s.err, error: true }]);
          return;
        }
        setMsgs((m) => [...m.slice(0, -1), { role: "assistant", content: acc }]);
        scroll();
      }
    } catch {
      fail("err");
    } finally {
      setBusy(false);
      scroll();
    }
  }

  return (
    <div className="chat">
      <div className="msgs" ref={box} aria-live="polite">
        <p className="m a">{s.as_hi}</p>
        {msgs.map((m, i) => (
          <p key={i} className={`m ${m.role === "user" ? "u" : "a"}${m.error ? " er" : ""}`}>
            {m.content || "…"}
          </p>
        ))}
        {needsKey && (
          <Link className="btn sm" href="/account">
            {s.to_account}
          </Link>
        )}
      </div>
      <form
        className="ain"
        onSubmit={(e) => {
          e.preventDefault();
          void send();
        }}
      >
        <textarea
          aria-label={s.ask_ph}
          placeholder={s.ask_ph}
          value={text}
          maxLength={8000}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void send();
            }
          }}
        />
        <button className="btn pri icon" disabled={busy || !text.trim()} aria-label={s.send}>
          <Icon name="send" size={20} />
        </button>
        <button type="button" className="btn ghost" onClick={() => setMsgs([])} disabled={busy}>
          {s.clear}
        </button>
      </form>
    </div>
  );
}
