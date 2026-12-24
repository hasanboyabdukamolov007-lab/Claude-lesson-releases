"use client";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import type { CheckFeedback, CheckView, ViewAnswer } from "@/lib/check-view";
import { Icon } from "./Icon";

export const CHECK_STRING_KEYS = [
  "ch_title", "ch_sub", "ch_check", "ch_right", "ch_wrong", "ch_retry", "ch_why", "ch_up", "ch_down",
  "ch_fill_ph", "ch_lab_paste", "ch_lab_steps", "ch_lab_missing", "ch_lab_short", "ch_multi", "ch_order",
  "ch_finish", "ch_need", "ch_login", "ch_saved", "done", "done_btn", "err", "ch_lab_found", "limit",
  "ch_lab_paste_own", "ch_lab_short_own", "ch_lab_missing_own", "ch_lab_words", "ch_lab_filler", "ch_lab_stuffed",
  "ch_lab_after", "ch_lab_long", "ch_multi_count", "ch_order_first", "ch_reread", "ch_checking", "ch_recheck",
] as const;
export type CheckStrings = Record<(typeof CHECK_STRING_KEYS)[number], string>;

type State = { answer: ViewAnswer; tries: number; ok: boolean; fb?: CheckFeedback };

const fill = (template: string, vars: Record<string, string | number>) => template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));

function emptyAnswer(c: CheckView): ViewAnswer {
  switch (c.kind) {
    case "choice":
      return { kind: "choice", pick: -1 };
    case "multi":
      return { kind: "multi", picks: [] };
    case "order":
      return { kind: "order", items: c.items };
    case "fill":
      return { kind: "fill", text: "" };
    case "lab":
      return { kind: "lab", text: "" };
  }
}

/** A saved answer still fits this view (same kind, same options): otherwise it is dropped. */
function fits(c: CheckView, a: unknown): a is ViewAnswer {
  if (!a || typeof a !== "object" || (a as ViewAnswer).kind !== c.kind) return false;
  const x = a as Record<string, unknown>;
  if (c.kind === "choice") return typeof x.pick === "number" && x.pick < c.options.length;
  if (c.kind === "multi") return Array.isArray(x.picks) && x.picks.every((p) => typeof p === "number" && p < c.options.length);
  if (c.kind === "order") return Array.isArray(x.items) && x.items.length === c.items.length && c.items.every((i) => (x.items as unknown[]).includes(i));
  return typeof x.text === "string";
}

/**
 * The checks at the end of a lesson. The page sends questions only; each answer is graded by POST /api/check,
 * and finishing the lesson grades every answer again on the server.
 */
export function Checks({
  lessonId,
  locale,
  viewId,
  checks,
  signedIn,
  done,
  s,
}: {
  lessonId: string;
  locale: string;
  viewId: string;
  checks: CheckView[];
  signedIn: boolean;
  done: boolean;
  s: CheckStrings;
}) {
  const key = `mh_checks2:${lessonId}:${locale}:${viewId}`;
  const [state, setState] = useState<State[]>(() => checks.map((c) => ({ answer: emptyAnswer(c), tries: 0, ok: false })));
  const [pending, setPending] = useState<number | null>(null);
  const [finished, setFinished] = useState(done);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();

  // pick up where the learner left off on this device
  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(key) ?? "null") as Partial<State>[] | null;
      if (Array.isArray(saved) && saved.length === checks.length)
        setState(
          checks.map((c, i) => {
            const x = saved[i] ?? {};
            if (!fits(c, x.answer)) return { answer: emptyAnswer(c), tries: 0, ok: false };
            return { answer: x.answer, tries: Number(x.tries) || 0, ok: Boolean(x.ok), fb: x.fb };
          }),
        );
    } catch {
      /* a broken save is ignored */
    }
  }, [key, checks]);

  const store = (next: State[]) => {
    try {
      localStorage.setItem(key, JSON.stringify(next));
    } catch {
      /* private mode: progress lives only on the page */
    }
    return next;
  };

  const set = (i: number, answer: ViewAnswer) => setState((cur) => store(cur.map((x, j) => (j === i ? { ...x, answer, ok: false } : x))));

  const submit = async (i: number) => {
    setPending(i);
    setError("");
    const attempt = state[i].tries + 1;
    const res = await fetch("/api/check", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ lessonId, index: i, answer: state[i].answer, attempt }),
    }).catch(() => null);
    const fb = res?.ok ? ((await res.json().catch(() => null)) as CheckFeedback | null) : null;
    setPending(null);
    if (!fb || typeof fb.ok !== "boolean") {
      setError(res?.status === 429 ? s.limit : s.err);
      return;
    }
    setState((cur) => store(cur.map((x, j) => (j === i ? { ...x, ok: fb.ok, tries: attempt, fb } : x))));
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
      return;
    }
    const data = ((await res?.json().catch(() => null)) ?? {}) as { error?: string; failed?: number[] };
    if (data.error === "checks" && Array.isArray(data.failed)) {
      // The server's grading is the one that counts: reopen the checks it did not accept.
      const failed = data.failed;
      setState((cur) => store(cur.map((x, j) => (failed.includes(j) ? { ...x, ok: false, fb: undefined } : x))));
      setError(s.ch_recheck);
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
            <CheckItem c={c} i={i} st={state[i]} s={s} busy={pending === i} onChange={(a) => set(i, a)} onSubmit={() => submit(i)} />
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

function labMessage(c: Extract<CheckView, { kind: "lab" }>, fb: CheckFeedback, s: CheckStrings): string {
  const own = c.who === "learner";
  switch (fb.lab?.issue) {
    case "short":
      return own ? s.ch_lab_short_own : s.ch_lab_short;
    case "long":
      return s.ch_lab_long;
    case "words":
      return fill(s.ch_lab_words, { n: fb.lab.needWords, have: fb.lab.words });
    case "filler":
      return s.ch_lab_filler;
    case "stuffed":
      return s.ch_lab_stuffed;
    default:
      return own ? s.ch_lab_missing_own : s.ch_lab_missing;
  }
}

function Feedback({ st, s, detail }: { st: State; s: CheckStrings; detail?: React.ReactNode }) {
  const fb = st.fb;
  if (!st.tries || !fb) return null;
  return (
    <div className={`ch-fb ${fb.ok ? "ok" : "no"}`} role="status">
      <b>
        <Icon name={fb.ok ? "check" : "x"} size={18} />
        {fb.ok ? s.ch_right : s.ch_wrong}
      </b>
      {!fb.ok && detail}
      {!fb.ok && fb.wrong !== undefined && <p>{fill(s.ch_multi_count, { w: fb.wrong, m: fb.missed ?? 0 })}</p>}
      {!fb.ok && fb.firstWrong !== undefined && <p>{fill(s.ch_order_first, { n: fb.firstWrong })}</p>}
      {!fb.ok && fb.notes?.map((n, j) => <p key={j}>{n}</p>)}
      {!fb.ok && st.tries >= 3 && <p className="muted">{s.ch_reread}</p>}
      {fb.ok && fb.why && (
        <p>
          <em>{s.ch_why}: </em>
          {fb.why}
        </p>
      )}
    </div>
  );
}

function CheckItem({
  c,
  i,
  st,
  s,
  busy,
  onChange,
  onSubmit,
}: {
  c: CheckView;
  i: number;
  st: State;
  s: CheckStrings;
  busy: boolean;
  onChange: (a: ViewAnswer) => void;
  onSubmit: () => void;
}) {
  const a = st.answer;
  const id = `ch${i}`;
  const button = (ready: boolean) =>
    !st.ok && (
      <button className="btn sm" disabled={!ready || busy} onClick={onSubmit} aria-busy={busy}>
        {busy ? s.ch_checking : st.tries ? s.ch_retry : s.ch_check}
      </button>
    );

  if (c.kind === "choice" && a.kind === "choice")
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
        <Feedback st={st} s={s} />
      </fieldset>
    );

  if (c.kind === "multi" && a.kind === "multi")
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
                <input
                  type="checkbox"
                  checked={on}
                  onChange={() => onChange({ kind: "multi", picks: on ? a.picks.filter((x) => x !== j) : [...a.picks, j].sort((x, y) => x - y) })}
                />
                <span>{o}</span>
              </label>
            );
          })}
        </div>
        {button(a.picks.length > 0)}
        <Feedback st={st} s={s} />
      </fieldset>
    );

  if (c.kind === "order" && a.kind === "order") {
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
        <Feedback st={st} s={s} />
      </fieldset>
    );
  }

  if (c.kind === "fill" && a.kind === "fill")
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
            onKeyDown={(e) => e.key === "Enter" && a.text.trim() && !st.ok && !busy && onSubmit()}
          />
          {button(a.text.trim().length > 0)}
        </div>
        <Feedback st={st} s={s} />
      </fieldset>
    );

  if (c.kind === "lab" && a.kind === "lab") {
    const lab = st.fb?.lab;
    const labels = [
      ...c.expect.map((label, j) => ({ label, ok: Boolean(lab?.found[j]) })),
      ...c.patterns.map((label, j) => ({ label, ok: Boolean(lab?.matched[j]) })),
    ];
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
          {c.who === "learner" ? s.ch_lab_paste_own : s.ch_lab_paste}
        </label>
        <textarea id={id} rows={6} maxLength={20000} value={a.text} onChange={(e) => onChange({ kind: "lab", text: e.target.value })} />
        {/* The checklist appears only after the first check, so it cannot be ticked off by typing its words. */}
        {st.tries > 0 && lab ? (
          <ul className="ch-expect" aria-label={s.ch_lab_found}>
            {labels.map((l, j) => (
              <li key={j} className={l.ok ? "ok" : ""}>
                <Icon name={l.ok ? "check" : "dot"} size={16} />
                {l.label}
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">{s.ch_lab_after}</p>
        )}
        {button(a.text.trim().length > 0)}
        <Feedback st={st} s={s} detail={st.fb && <p>{labMessage(c, st.fb, s)}</p>} />
      </fieldset>
    );
  }
  return null;
}
