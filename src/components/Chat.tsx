"use client";
import { useRef, useState } from "react";
import Link from "next/link";
import { Icon } from "./Icon";

type Msg = { role: "user" | "assistant"; content: string; error?: boolean };
type S = Record<"as_hi" | "ask_ph" | "send" | "clear" | "err" | "limit" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "to_account", string> &
  Partial<Record<"as_key_t" | "as_key_s" | "key_add" | "as_try", string>>;

export function Chat({ s, keyReady = true, starters = [] }: { s: S; keyReady?: boolean; starters?: string[] }) {
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [needsKey, setNeedsKey] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const scroll = () => requestAnimationFrame(() => box.current?.scrollTo({ top: box.current.scrollHeight }));

  const errorText: Record<string, string> = { needs_key: s.a_needs_key, daily_limit: s.a_daily_limit, not_configured: s.a_not_configured, rate: s.limit, refused: s.a_refused };

  async function send(given?: string) {
    const q = (given ?? text).trim();
    if (!q || busy) return;
    const history = [...msgs.filter((m) => !m.error), { role: "user" as const, content: q }].slice(-20);
    setMsgs((m) => [...m, { role: "user", content: q }, { role: "assistant", content: "" }]);
    setText("");
    setBusy(true);
    scroll();
    const fail = (code: string) => {
      if (code === "needs_key") {
        setNeedsKey(true);
        setMsgs((m) => m.slice(0, -1));
        return;
      }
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

  const noKey = !keyReady || needsKey;
  return (
    <div className="chat">
      <div className="msgs" ref={box} aria-live="polite">
        <p className="m a">{s.as_hi}</p>
        {msgs.map((m, i) => (
          <p key={i} className={`m ${m.role === "user" ? "u" : "a"}${m.error ? " er" : ""}`}>
            {m.content || "…"}
          </p>
        ))}
        {msgs.length === 0 && !noKey && starters.length > 0 && (
          <div className="starters">
            {s.as_try && <span className="muted">{s.as_try}</span>}
            {starters.map((q) => (
              <button key={q} type="button" className="chip" onClick={() => void send(q)} disabled={busy}>
                {q}
              </button>
            ))}
          </div>
        )}
        {noKey && (
          <div className="info-card">
            <span className="info-ic">
              <Icon name="key" size={18} />
            </span>
            <div>
              <b>{s.as_key_t ?? s.a_needs_key}</b>
              {s.as_key_s && <p>{s.as_key_s}</p>}
              <Link className="btn sm" href="/account#api-key">
                {s.key_add ?? s.to_account}
                <Icon name="right" size={16} />
              </Link>
            </div>
          </div>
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
          disabled={noKey}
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
        <button className="btn pri icon" disabled={noKey || busy || !text.trim()} aria-label={s.send}>
          <Icon name="send" size={20} />
        </button>
        {msgs.length > 0 && (
          <button type="button" className="btn ghost" onClick={() => setMsgs([])} disabled={busy}>
            {s.clear}
          </button>
        )}
      </form>
    </div>
  );
}
