"use client";
import { useState } from "react";
import Link from "next/link";
import type { Grade } from "@/lib/claude";
import { Icon } from "./Icon";

type S = Record<"practice" | "prac_s" | "your" | "check" | "checking" | "score" | "strong" | "fix" | "better" | "copy" | "copied" | "err" | "to_account" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "limit", string>;

export function Practice({ lessonId, task, s }: { lessonId: string; task: string; s: S }) {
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
      <div className="row">
        <button className="btn pri" onClick={check} disabled={busy || answer.trim().length < 10}>
          {busy ? s.checking : s.check}
        </button>
        <span role="status">{busy ? s.checking : ""}</span>
      </div>
      {problem && (
        <div className="err">
          <p>{msg(problem === "daily_limit" ? "a_daily_limit" : problem === "needs_key" ? "a_needs_key" : problem === "not_configured" ? "a_not_configured" : problem === "refused" ? "a_refused" : problem === "rate" ? "limit" : "err")}</p>
          {problem === "needs_key" && <Link href="/account">{s.to_account}</Link>}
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
