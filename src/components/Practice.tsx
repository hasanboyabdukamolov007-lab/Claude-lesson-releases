"use client";
import { useState } from "react";
import Link from "next/link";
import type { Grade } from "@/lib/claude";
import { Icon } from "./Icon";

type S = Record<"practice" | "prac_s" | "your" | "check" | "checking" | "score" | "strong" | "fix" | "better" | "copy" | "copied" | "err" | "to_account" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "limit", string> &
  Partial<Record<"prac_key_t" | "prac_key_s" | "key_add" | "prac_short", string>>;

/** Practice graded by Claude. Without an API key it says so calmly up front instead of failing after the click. */
export function Practice({ lessonId, task, s, keyReady = true }: { lessonId: string; task: string; s: S; keyReady?: boolean }) {
  const [answer, setAnswer] = useState("");
  const [busy, setBusy] = useState(false);
  const [grade, setGrade] = useState<Grade | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function check() {
    setBusy(true);
    setProblem(null);
    try {
      const res = await fetch("/api/grade", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ lessonId, answer }) });
      const data = (await res.json()) as { grade?: Grade; error?: string };
      if (data.grade) setGrade(data.grade);
      else setProblem(data.error ?? "err");
    } catch {
      setProblem("err");
    } finally {
      setBusy(false);
    }
  }

  const noKey = !keyReady || problem === "needs_key";
  const msg = (code: string) => (code in s ? s[code as keyof S] : s.err);

  return (
    <section className="prac">
      <div className="prac-h">
        <span className="goal-ic">
          <Icon name="target" />
        </span>
        <div>
          <h2>{s.practice}</h2>
          <p className="muted" style={{ margin: 0 }}>{s.prac_s}</p>
        </div>
      </div>
      <p>{task}</p>
      <label htmlFor="ans">{s.your}</label>
      <textarea id="ans" rows={8} value={answer} onChange={(e) => setAnswer(e.target.value)} maxLength={6000} />
      {noKey ? (
        <div className="info-card">
          <span className="info-ic">
            <Icon name="key" size={18} />
          </span>
          <div>
            <b>{s.prac_key_t ?? s.a_needs_key}</b>
            {s.prac_key_s && <p>{s.prac_key_s}</p>}
            <Link className="btn sm" href="/account#api-key">
              {s.key_add ?? s.to_account}
              <Icon name="right" size={16} />
            </Link>
          </div>
        </div>
      ) : (
        <div className="row">
          <button className="btn pri" onClick={check} disabled={busy || answer.trim().length < 10}>
            {busy ? s.checking : s.check}
          </button>
          <span role="status">{busy ? s.checking : answer.trim().length < 10 && s.prac_short ? <span className="muted">{s.prac_short}</span> : ""}</span>
        </div>
      )}
      {problem && problem !== "needs_key" && (
        <div className="err">
          <p>{msg(problem === "daily_limit" ? "a_daily_limit" : problem === "needs_key" ? "a_needs_key" : problem === "not_configured" ? "a_not_configured" : problem === "refused" ? "a_refused" : problem === "rate" ? "limit" : "err")}</p>
        </div>
      )}
      {grade && (
        <div className="res">
          <div className="sc">
            <b>{grade.score}</b>
            <span>{s.score} / 100</span>
            <span className="bar">
              <i style={{ width: `${grade.score}%` }} />
            </span>
          </div>
          <div className="two">
            <div>
              <h4>{s.strong}</h4>
              <ul>
                {grade.strengths.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
            <div>
              <h4>{s.fix}</h4>
              <ul>
                {grade.fixes.map((x, i) => (
                  <li key={i}>{x}</li>
                ))}
              </ul>
            </div>
          </div>
          <div className="imp">
            <div className="ih">
              <h4>{s.better}</h4>
              <button
                className="btn sm"
                onClick={async () => {
                  await navigator.clipboard.writeText(grade.improved);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1500);
                }}
              >
                {copied ? s.copied : s.copy}
              </button>
            </div>
            <pre>{grade.improved}</pre>
          </div>
        </div>
      )}
    </section>
  );
}
