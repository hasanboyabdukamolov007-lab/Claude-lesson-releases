"use client";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { Check } from "@/lib/content-schema";
import { grade, gradeLab, shuffled, type Answer } from "@/lib/checks";
import { Icon } from "./Icon";

export type CheckStrings = Record<
  | "ch_title" | "ch_sub" | "ch_check" | "ch_right" | "ch_wrong" | "ch_retry" | "ch_why" | "ch_up" | "ch_down"
  | "ch_fill_ph" | "ch_lab_paste" | "ch_lab_steps" | "ch_lab_missing" | "ch_lab_short" | "ch_multi" | "ch_order"
  | "ch_finish" | "ch_need" | "ch_login" | "ch_saved" | "done" | "done_btn" | "err" | "ch_lab_found",
  string
>;

type State = { answer?: Answer; tries: number; ok: boolean };

function emptyAnswer(c: Check, seed: string): Answer {
  switch (c.kind) {
    case "choice":
      return { kind: "choice", pick: -1 };
    case "multi":
      return { kind: "multi", picks: [] };
    case "order":
      return { kind: "order", items: shuffled(c.items, seed) };
    case "fill":
      return { kind: "fill", text: "" };
    case "lab":
      return { kind: "lab", text: "" };
  }
}

export function Checks({
  lessonId,
  locale,
  checks,
  signedIn,
  done,
  s,
}: {
  lessonId: string;
  locale: string;
  checks: Check[];
  signedIn: boolean;
  done: boolean;
  s: CheckStrings;
}) {
  const key = `mh_checks:${lessonId}:${locale}`;
  const initial = useMemo(() => checks.map((c, i) => ({ answer: emptyAnswer(c, `${lessonId}:${i}`), tries: 0, ok: false }) as State), [checks, lessonId]);
  const [state, setState] = useState<State[]>(initial);
  const [finished, setFinished] = useState(done);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  // pick up where the learner left off on this device
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as State[] | null;
      if (Array.isArray(saved) && saved.length === checks.length)
        setState(saved.map((x, i) => ({ answer: x.answer?.kind === checks[i].kind ? x.answer : initial[i].answer, tries: x.tries ?? 0, ok: Boolean(x.ok && grade(checks[i], x.answer)) })));
    } catch {
      /* a broken save is ignored */
    }
  }, [key, checks, initial]);

  const save = (next: State[]) => {
    setState(next);
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* private mode: progress lives only on the page */
    }
  };

  const set = (i: number, answer: Answer) => save(state.map((x, j) => (j === i ? { ...x, answer, ok: false } : x)));
  const submit = (i: number) => {
    const ok = grade(checks[i], state[i].answer);
    save(state.map((x, j) => (j === i ? { ...x, ok, tries: x.tries + 1 } : x)));
  };

  const passed = state.filter((x) => x.ok).length;
  const all = passed === checks.length;

  const finish = async () => {
    setBusy(true);
    setError("");
    const res = await fetch("/api/progress", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId, locale, answers: state.map((x) => x.answer) }),
    }).catch(() => null);
    setBusy(false);
    if (res?.ok) {
      setFinished(true);
      router.refresh();
    } else setError(s.err);
  };

  return (
    <section className="checks" id="checks" aria-labelledby="checks-t">
      <div className="prac-h">
        <span className="goal-ic">
          <Icon name="check" />
        </span>
        <div>
          <h2 id="checks-t">{s.ch_title}</h2>
          <p className="muted">{s.ch_sub}</p>
        </div>
      </div>
      <div className="ch-bar" role="progressbar" aria-valuemin={0} aria-valuemax={checks.length} aria-valuenow={passed} aria-label={s.ch_title}>
        <i style={{ width: `${(passed / checks.length) * 100}%` }} />
        <span>
          {passed} / {checks.length}
        </span>
      </div>
      <ol className="ch-list">
        {checks.map((c, i) => (
          <li key={i} className={`ch${state[i].ok ? " ok" : state[i].tries ? " no" : ""}`}>
            <CheckItem c={c} i={i} st={state[i]} s={s} onChange={(a) => set(i, a)} onSubmit={() => submit(i)} />
          </li>
        ))}
      </ol>
      <div className="ch-end">
        {finished ? (
          <span className="badge free big">
            <Icon name="check" size={18} />
            {s.done}
          </span>
        ) : signedIn ? (
          <button className="btn pri" disabled={!all || busy} onClick={finish}>
            {s.ch_finish}
          </button>
        ) : (
          <Link className="btn pri" href={`/login?next=/learn/${lessonId}`}>
            {s.ch_login}
          </Link>
        )}
        {!finished && !all && <span className="muted">{s.ch_need}</span>}
        {error && (
          <span className="err" role="alert">
            {error}
          </span>
        )}
      </div>
    </section>
  );
}

function Feedback({ st, why, s, extra }: { st: State; why: string; s: CheckStrings; extra?: React.ReactNode }) {
  if (!st.tries) return null;
  return (
    <div className={`ch-fb ${st.ok ? "ok" : "no"}`} role="status">
      <b>
        <Icon name={st.ok ? "check" : "x"} size={18} />
        {st.ok ? s.ch_right : s.ch_wrong}
      </b>
      {extra}
      {/* the explanation shows once it is right, or after two tries so nobody is stuck */}
      {(st.ok || st.tries >= 2) && (
        <p>
          <em>{s.ch_why}: </em>
          {why}
        </p>
      )}
    </div>
  );
}

function CheckItem({ c, i, st, s, onChange, onSubmit }: { c: Check; i: number; st: State; s: CheckStrings; onChange: (a: Answer) => void; onSubmit: () => void }) {
  const a = st.answer;
  const id = `ch${i}`;
  const button = (ready: boolean) =>
    !st.ok && (
      <button className="btn sm" disabled={!ready} onClick={onSubmit}>
        {st.tries ? s.ch_retry : s.ch_check}
      </button>
    );

  if (c.kind === "choice" && a?.kind === "choice")
    return (
      <fieldset disabled={st.ok}>
        <legend>{c.q}</legend>
        <div className="ch-opts">
          {c.options.map((o, j) => (
            <label key={j} className={`opt${a.pick === j ? " on" : ""}`}>
              <input type="radio" name={id} checked={a.pick === j} onChange={() => onChange({ kind: "choice", pick: j })} />
              <span>{o}</span>
            </label>
          ))}
        </div>
        {button(a.pick >= 0)}
        <Feedback st={st} why={c.why} s={s} />
      </fieldset>
    );

  if (c.kind === "multi" && a?.kind === "multi")
    return (
      <fieldset disabled={st.ok}>
        <legend>
          {c.q} <span className="muted">({s.ch_multi})</span>
        </legend>
        <div className="ch-opts">
          {c.options.map((o, j) => {
            const on = a.picks.includes(j);
            return (
              <label key={j} className={`opt${on ? " on" : ""}`}>
                <input type="checkbox" checked={on} onChange={() => onChange({ kind: "multi", picks: on ? a.picks.filter((x) => x !== j) : [...a.picks, j].sort() })} />
                <span>{o}</span>
              </label>
            );
          })}
        </div>
        {button(a.picks.length > 0)}
        <Feedback st={st} why={c.why} s={s} />
      </fieldset>
    );

  if (c.kind === "order" && a?.kind === "order") {
    const move = (j: number, d: number) => {
      const items = a.items.slice();
      [items[j], items[j + d]] = [items[j + d], items[j]];
      onChange({ kind: "order", items });
    };
    return (
      <fieldset disabled={st.ok}>
        <legend>
          {c.q} <span className="muted">({s.ch_order})</span>
        </legend>
        <ol className="ch-order">
          {a.items.map((it, j) => (
            <li key={it}>
              <span className="n" aria-hidden="true">
                {j + 1}
              </span>
              <span className="t">{it}</span>
              <button className="btn sm ghost icon" onClick={() => move(j, -1)} disabled={j === 0} aria-label={`${s.ch_up}: ${it}`}>
                <Icon name="up" size={16} />
              </button>
              <button className="btn sm ghost icon" onClick={() => move(j, 1)} disabled={j === a.items.length - 1} aria-label={`${s.ch_down}: ${it}`}>
                <Icon name="down" size={16} />
              </button>
            </li>
          ))}
        </ol>
        {button(true)}
        <Feedback st={st} why={c.why} s={s} />
      </fieldset>
    );
  }

  if (c.kind === "fill" && a?.kind === "fill")
    return (
      <fieldset disabled={st.ok}>
        <legend>
          <label htmlFor={id}>{c.q}</label>
        </legend>
        <div className="ch-fill">
          <input
            id={id}
            value={a.text}
            maxLength={200}
            autoComplete="off"
            placeholder={c.hint ?? s.ch_fill_ph}
            onChange={(e) => onChange({ kind: "fill", text: e.target.value })}
            onKeyDown={(e) => e.key === "Enter" && a.text.trim() && !st.ok && onSubmit()}
          />
          {button(a.text.trim().length > 0)}
        </div>
        <Feedback st={st} why={c.why} s={s} />
      </fieldset>
    );

  if (c.kind === "lab" && a?.kind === "lab") {
    const r = gradeLab(c, a.text);
    return (
      <fieldset disabled={st.ok}>
        <legend>{c.q}</legend>
        <p className="muted">{s.ch_lab_steps}</p>
        <ol className="ch-steps">
          {c.steps.map((x, j) => (
            <li key={j}>{x}</li>
          ))}
        </ol>
        <label htmlFor={id} className="muted">
          {s.ch_lab_paste}
        </label>
        <textarea id={id} rows={6} maxLength={20000} value={a.text} onChange={(e) => onChange({ kind: "lab", text: e.target.value })} />
        <ul className="ch-expect" aria-label={s.ch_lab_found}>
          {c.expect.map((e, j) => (
            <li key={j} className={r.found[j] ? "ok" : ""}>
              <Icon name={r.found[j] ? "check" : "dot"} size={16} />
              {e.label}
            </li>
          ))}
        </ul>
        {button(a.text.trim().length > 0)}
        <Feedback
          st={st}
          why={c.why}
          s={s}
          extra={!st.ok && <p>{r.tooShort ? s.ch_lab_short : s.ch_lab_missing}</p>}
        />
      </fieldset>
    );
  }
  return null;
}
