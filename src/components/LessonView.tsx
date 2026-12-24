"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Block } from "@/lib/content-schema";
import { createSpeaker, wordStarts, type Speaker } from "@/lib/speech";
import { BlockView, Rich, type L } from "./Blocks";
import { UstozMark } from "./Ustoz";
import { toDeck, type Aside, type Slide } from "./deck";
import { Icon } from "./Icon";
import { useFit } from "./fit";

export type TeachStep = { say: string; focus?: number };

type Keys =
  | "cl_with" | "txt" | "sl" | "goal" | "bad" | "good" | "tip" | "prev" | "next"
  | "cl_start_t" | "cl_start_s" | "cl_play" | "cl_pause" | "cl_resume" | "cl_prev" | "cl_next" | "cl_replay"
  | "cl_end" | "cl_silent" | "cl_ask_ph" | "cl_ask" | "cl_thinking" | "cl_continue" | "cl_ask_login" | "cl_tutor"
  | "cl_label" | "cl_sound_on" | "cl_sound_off" | "cl_on_screen" | "cl_modes" | "cl_steps"
  | "err" | "limit" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "to_account";
/** Strings added later; each has an English fallback so an older page still renders. */
type NewKeys =
  | "cl_speaking" | "cl_ready" | "sl_keys" | "sl_end_t" | "sl_end_s" | "sl_to_checks" | "sl_full" | "sl_slide"
  | "key_need_t" | "key_need_s" | "key_need_tag" | "key_add"
  | "toc_t" | "toc_n" | "cl_read_text" | "copy" | "copied" | "code_lbl";
type S = Record<Keys, string> & Partial<Record<NewKeys, string>>;

const FALLBACK: Record<NewKeys, string> = {
  cl_speaking: "Speaking",
  cl_ready: "Ready",
  sl_keys: "Use ← and → to move between slides",
  sl_end_t: "Now check yourself",
  sl_end_s: "Answer the questions below the deck to finish the lesson.",
  sl_to_checks: "Go to the questions",
  sl_full: "Full screen",
  sl_slide: "Slide",
  key_need_t: "Questions need a Claude API key",
  key_need_s: "The lesson, Ustoz’s explanation and the checks work without one. To ask Ustoz your own questions, add your key on the Account page.",
  key_need_tag: "API key needed",
  key_add: "Add a key",
  toc_t: "In this lesson",
  toc_n: "{n} sections",
  cl_read_text: "Read the lesson text",
  copy: "Copy",
  copied: "Copied",
  code_lbl: "Code",
};
const str = (s: S, k: NewKeys) => s[k] || FALLBACK[k];

type Mode = "teach" | "txt" | "sl";
type QA = { q: string; a: string; error?: string; done: boolean };
const MODES: Mode[] = ["teach", "txt", "sl"];

export function LessonView(props: {
  lessonId: string;
  title: string;
  goal: string;
  blocks: Block[];
  steps: TeachStep[];
  locale: string;
  signedIn: boolean;
  /** false when Claude calls cannot work yet (no API key saved); questions then show a calm note instead of an error */
  keyReady?: boolean;
  s: S;
}) {
  const { lessonId, title, goal, blocks, steps, locale, signedIn, s } = props;
  const keyReady = props.keyReady ?? true;
  const [mode, setMode] = useState<Mode>("teach");
  // a mouse or touch click on "Slides" hands the keyboard to the deck, so ← and → turn slides right away
  const [deckFocus, setDeckFocus] = useState(false);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const bar = useRef<HTMLDivElement>(null);
  const l: L = { bad: s.bad, good: s.good, tip: s.tip, copy: str(s, "copy"), copied: str(s, "copied"), code: str(s, "code_lbl") };
  const sections = useMemo(() => blocks.flatMap((b, i) => (b.type === "heading" ? [{ i, text: b.text }] : [])), [blocks]);
  const [jump, setJump] = useState<number | null>(null);

  // Opening the slides brings the tabs up under the header, so the whole deck and the tabs stay in view.
  useEffect(() => {
    if (mode !== "sl") return;
    const el = bar.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top > 96 || r.top < 60) el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [mode]);

  // A section picked in the outline: on a narrow screen the text lives in the Text tab, so open it first.
  const goTo = (i: number) => {
    const narrow = window.innerWidth < 1024;
    if (mode === "sl" || (mode === "teach" && narrow)) setMode("txt");
    setJump(i);
  };
  useEffect(() => {
    if (jump === null) return;
    const el = document.getElementById(`sec-${jump}`);
    if (el) {
      el.scrollIntoView({ block: "start", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      el.focus({ preventScroll: true });
    }
    setJump(null);
  }, [jump, mode]);
  const labels: Record<Mode, [string, string]> = { teach: [s.cl_with, "tutor"], txt: [s.txt, "text"], sl: [s.sl, "slides"] };

  // ARIA tabs: only the selected tab is in the Tab order; arrow keys move between tabs.
  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    const n = MODES.length;
    const to = e.key === "ArrowRight" ? (i + 1) % n : e.key === "ArrowLeft" ? (i - 1 + n) % n : e.key === "Home" ? 0 : e.key === "End" ? n - 1 : -1;
    if (to < 0) return;
    e.preventDefault();
    setMode(MODES[to]);
    tabs.current[to]?.focus();
  };

  return (
    <>
      <div className="modes-row" ref={bar}>
      <div className="modes" role="tablist" aria-label={s.cl_modes}>
        {MODES.map((m, i) => (
          <button
            key={m}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            id={`tab-${m}`}
            role="tab"
            aria-selected={mode === m}
            aria-controls={`panel-${m}`}
            tabIndex={mode === m ? 0 : -1}
            onClick={(e) => {
              setMode(m);
              setDeckFocus(m === "sl" && e.detail > 0);
            }}
            onKeyDown={(e) => onTabKey(e, i)}
          >
            <Icon name={labels[m][1]} />
            {labels[m][0]}
          </button>
        ))}
      </div>
        {sections.length >= 3 && <Outline sections={sections} s={s} onPick={goTo} />}
      </div>
      <div role="tabpanel" id={`panel-${mode}`} aria-labelledby={`tab-${mode}`}>
        {mode === "teach" && <Classroom {...{ lessonId, goal, blocks, steps, locale, signedIn, keyReady, s, l }} onReadText={() => setMode("txt")} />}
        {mode === "txt" &&
          (sections.length >= 3 ? (
            <div className="reading">
              <Reading goal={goal} blocks={blocks} s={s} l={l} />
              <Rail sections={sections} s={s} />
            </div>
          ) : (
            <Reading goal={goal} blocks={blocks} s={s} l={l} />
          ))}
        {mode === "sl" && <Slides title={title} goal={goal} blocks={blocks} s={s} l={l} takeFocus={deckFocus} />}
      </div>
    </>
  );
}

type Section = { i: number; text: string };

/** "In this lesson": the lesson's sections as a menu beside the tabs, for long lessons. */
function Outline({ sections, s, onPick }: { sections: Section[]; s: S; onPick: (i: number) => void }) {
  const box = useRef<HTMLDetailsElement>(null);
  return (
    <details className="pop toc-pop" ref={box}>
      <summary className="btn sm ghost">
        <Icon name="toc" size={18} />
        <span>{str(s, "toc_t")}</span>
        <small>{str(s, "toc_n").replace("{n}", String(sections.length))}</small>
      </summary>
      <div className="pop-body toc-body">
        <ol>
          {sections.map((x, k) => (
            <li key={x.i}>
              <button
                type="button"
                onClick={() => {
                  if (box.current) box.current.open = false;
                  onPick(x.i);
                }}
              >
                <span className="toc-n">{k + 1}</span>
                <span>{x.text}</span>
              </button>
            </li>
          ))}
        </ol>
      </div>
    </details>
  );
}

/** The same outline as a sticky rail beside the text on wide screens, marking the section being read. */
function Rail({ sections, s }: { sections: Section[]; s: S }) {
  const [active, setActive] = useState(sections[0]?.i ?? -1);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      // the last section heading that has reached the top third of the window
      let cur = sections[0]?.i ?? -1;
      for (const x of sections) {
        const el = document.getElementById(`sec-${x.i}`);
        if (el && el.getBoundingClientRect().top < window.innerHeight * 0.33) cur = x.i;
      }
      setActive(cur);
    };
    const onScroll = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", onScroll);
    };
  }, [sections]);
  return (
    <nav className="rail" aria-label={str(s, "toc_t")}>
      <b>{str(s, "toc_t")}</b>
      <ol>
        {sections.map((x, k) => (
          <li key={x.i} className={x.i === active ? "on" : undefined}>
            <a href={`#sec-${x.i}`} aria-current={x.i === active ? "location" : undefined}>
              <span className="toc-n">{k + 1}</span>
              <span>{x.text}</span>
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function Reading({ goal, blocks, s, l, focus }: { goal: string; blocks: Block[]; s: S; l: L; focus?: number }) {
  return (
    <div className="lbody">
      <div className={`goal blk${focus === -1 ? " on" : ""}`} data-b={-1}>
        <span className="goal-ic">
          <Icon name="target" />
        </span>
        <div>
          <em>{s.goal}</em>
          <p>
            <Rich text={goal} />
          </p>
        </div>
      </div>
      {blocks.map((b, i) => (
        <div key={i} className={`blk${focus === i ? " on" : ""}`} data-b={i} id={b.type === "heading" ? `sec-${i}` : undefined} tabIndex={b.type === "heading" ? -1 : undefined}>
          <BlockView b={b} l={l} />
        </div>
      ))}
    </div>
  );
}

const editable = (t: EventTarget | null) => t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

function Slides({ title, goal, blocks, s, l, takeFocus }: { title: string; goal: string; blocks: Block[]; s: S; l: L; takeFocus?: boolean }) {
  const deck = useMemo(() => toDeck(title, goal, blocks, str(s, "sl_end_t")), [title, goal, blocks, s]);
  const [i, setI] = useState(0);
  const frame = useRef<HTMLDivElement>(null);
  const last = deck.length - 1;
  const go = useCallback((to: number) => setI(Math.max(0, Math.min(last, to))), [last]);

  // A click on the Slides tab hands the keyboard to the deck (LessonView scrolls the tabs and deck into view).
  useEffect(() => {
    if (takeFocus) frame.current?.focus({ preventScroll: true });
    // only when the deck first opens
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Arrow keys work anywhere on the page while the deck is open, except while typing.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || editable(e.target)) return;
      if ((e.target as HTMLElement | null)?.closest?.('[role="tablist"]')) return;
      const k = e.key;
      if (k === "ArrowRight" || k === "PageDown") setI((x) => Math.min(last, x + 1));
      else if (k === "ArrowLeft" || k === "PageUp") setI((x) => Math.max(0, x - 1));
      else if (k === "Home" && frame.current?.contains(document.activeElement)) setI(0);
      else if (k === "End" && frame.current?.contains(document.activeElement)) setI(last);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [last]);

  const full = () => {
    const el = frame.current;
    if (!el) return;
    if (document.fullscreenElement) void document.exitFullscreen();
    else void el.requestFullscreen?.().catch(() => {});
  };

  const slide = deck[i];
  const label = `${str(s, "sl_slide")} ${i + 1} / ${deck.length}`;
  return (
    <div className="deckw">
      <div className="deck" ref={frame} tabIndex={0} role="group" aria-roledescription="slide deck" aria-label={title}>
        <SlideFrame key={i} slide={slide} label={label} l={l} s={s} />
        <div className="dbar">
          <span className="dcount" aria-hidden="true">
            {i + 1} <span>/ {deck.length}</span>
          </span>
          <span className="dprog" aria-hidden="true">
            <i style={{ width: `${((i + 1) / deck.length) * 100}%` }} />
          </span>
          <button className="dbtn" onClick={full} aria-label={str(s, "sl_full")} title={str(s, "sl_full")}>
            <Icon name="expand" size={18} />
          </button>
          <button className="dbtn" onClick={() => go(i - 1)} disabled={i === 0} aria-label={s.prev} title={s.prev}>
            <Icon name="left" size={20} />
          </button>
          <button className="dbtn pri" onClick={() => go(i + 1)} disabled={i === last} aria-label={s.next} title={s.next}>
            <Icon name="right" size={20} />
          </button>
        </div>
        <span className="sr" aria-live="polite">
          {label}
        </span>
      </div>
      <p className="dhint">
        <Icon name="keys" size={16} />
        {str(s, "sl_keys")}
      </p>
    </div>
  );
}

/** One slide. Its text shrinks to fit (see useFit), so a slide never scrolls. */
function SlideFrame({ slide, label, l, s }: { slide: Slide; label: string; l: L; s: S }) {
  const box = useRef<HTMLElement>(null);
  useFit(box, [slide], 0.6);
  const aside = slide.kind === "body" ? slide.aside : undefined;
  return (
    <section ref={box} className={`slide k-${slide.kind}${aside ? ` has-aside a-${aside.kind}` : ""}`} aria-roledescription="slide" aria-label={label}>
      <SlideBody slide={slide} l={l} s={s} />
    </section>
  );
}

function AsideView({ a, l }: { a: Aside; l: L }) {
  if (a.kind === "block") return <BlockView b={a.block} l={l} />;
  if (a.kind === "num")
    return (
      <div className="s-num">
        <b>{a.value}</b>
        <span>{a.label}</span>
      </div>
    );
  return (
    <div className="s-mark-tile" aria-hidden="true">
      <span>{a.n > 0 ? String(a.n).padStart(2, "0") : ""}</span>
    </div>
  );
}

function SlideBody({ slide, l, s }: { slide: Slide; l: L; s: S }) {
  if (slide.kind === "cover")
    return (
      <>
        <span className="s-kicker">
          <Icon name="target" size={18} />
          {s.goal}
        </span>
        <h2>{slide.title}</h2>
        <p className="s-lead">{slide.text}</p>
        <UstozMark size="sm" className="s-mark" />
      </>
    );
  if (slide.kind === "end")
    return (
      <>
        <span className="s-kicker">
          <Icon name="check" size={18} />
          {s.cl_with}
        </span>
        <h2>{slide.title}</h2>
        <p className="s-lead">{str(s, "sl_end_s")}</p>
        <a className="btn pri" href="#checks">
          {str(s, "sl_to_checks")}
          <Icon name="down" size={18} />
        </a>
      </>
    );
  const body = (
    <div className="s-body">
      {slide.lead && (
        <p className="s-lead">
          <Rich text={slide.lead} />
        </p>
      )}
      {slide.blocks.map((b, j) => (
        <BlockView key={j} b={b} l={l} />
      ))}
    </div>
  );
  return (
    <>
      <h2>
        {slide.title}
        {slide.part && (
          <span className="s-part">
            {slide.part[0]}/{slide.part[1]}
          </span>
        )}
      </h2>
      {slide.aside ? (
        <div className="s-cols">
          {body}
          <div className="s-aside">
            <AsideView a={slide.aside} l={l} />
          </div>
        </div>
      ) : (
        body
      )}
    </>
  );
}

function Classroom({
  lessonId,
  goal,
  blocks,
  steps,
  locale,
  signedIn,
  keyReady,
  s,
  l,
  onReadText,
}: {
  lessonId: string;
  goal: string;
  blocks: Block[];
  steps: TeachStep[];
  locale: string;
  signedIn: boolean;
  keyReady: boolean;
  s: S;
  l: L;
  onReadText: () => void;
}) {
  const speaker = useRef<Speaker | null>(null);
  const [silent, setSilent] = useState(false);
  const [muted, setMuted] = useState(false);
  const [step, setStep] = useState(-1); // -1: not started yet
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [char, setChar] = useState(-1);
  const [beat, setBeat] = useState(0); // one tick per spoken word: Ustoz's mark ripples on each
  const [qa, setQa] = useState<QA[]>([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [answering, setAnswering] = useState(false); // the answer is being read aloud
  const content = useRef<HTMLDivElement>(null);
  const advance = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    let alive = true;
    createSpeaker(locale).then((sp) => {
      if (!alive) return sp.cancel();
      speaker.current = sp;
      setSilent(sp.mode === "silent");
    });
    return () => {
      alive = false;
      speaker.current?.cancel();
      if (advance.current) clearTimeout(advance.current);
    };
  }, [locale]);

  useEffect(() => speaker.current?.setMuted(muted), [muted]);

  const say = useCallback((text: string, onEnd: () => void) => {
    const sp = speaker.current;
    if (!sp) return;
    setChar(0);
    sp.speak(text, {
      onWord: (i) => {
        setChar(i);
        setBeat((b) => b + 1);
      },
      onEnd,
    });
  }, []);

  const playStep = useCallback(
    (i: number) => {
      if (advance.current) clearTimeout(advance.current);
      setStep(i);
      setFinished(false);
      setPlaying(true);
      say(steps[i].say, () => {
        if (i + 1 < steps.length) advance.current = setTimeout(() => playStep(i + 1), 650);
        else {
          setPlaying(false);
          setFinished(true);
        }
      });
    },
    [say, steps],
  );

  const pause = () => {
    if (advance.current) clearTimeout(advance.current);
    speaker.current?.pause();
    setPlaying(false);
  };

  const resume = () => {
    if (step < 0 || finished) return playStep(0);
    setPlaying(true);
    const sp = speaker.current;
    if (!sp) return;
    // carry on from the sentence that was interrupted
    sp.speak(steps[step].say, {
      onWord: (i) => {
        setChar(i);
        setBeat((b) => b + 1);
      },
      onEnd: () => {
        if (step + 1 < steps.length) advance.current = setTimeout(() => playStep(step + 1), 650);
        else {
          setPlaying(false);
          setFinished(true);
        }
      },
    });
  };

  // keep the block being explained in view on wide screens, where the content sits beside the tutor
  const focus = step >= 0 ? steps[step]?.focus : undefined;
  useEffect(() => {
    if (focus === undefined || !playing || window.innerWidth < 1024) return;
    const el = content.current?.querySelector<HTMLElement>(`[data-b="${focus}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.top < 90 || r.bottom > window.innerHeight - 20) {
      el.scrollIntoView({ block: "center", behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    }
  }, [focus, playing]);

  const errorText: Record<string, string> = {
    daily_limit: s.a_daily_limit,
    not_configured: s.a_not_configured,
    rate: s.limit,
    refused: s.a_refused,
  };

  async function ask(e: React.FormEvent) {
    e.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    pause();
    setAsking(true);
    setQuestion("");
    const history = qa
      .filter((x) => x.done && !x.error)
      .slice(-3)
      .flatMap((x) => [
        { role: "user" as const, content: x.q },
        { role: "assistant" as const, content: x.a },
      ]);
    const context = step >= 0 ? `\n\n(${s.cl_tutor}: “${steps[step].say.slice(0, 600)}”)` : "";
    const messages = [...history, { role: "user" as const, content: q + context }];
    const set = (patch: Partial<QA>) => setQa((list) => [...list.slice(0, -1), { ...list[list.length - 1], ...patch }]);
    setQa((list) => [...list.slice(-4), { q, a: "", done: false }]);
    let answer = "";
    try {
      const res = await fetch("/api/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ messages, lessonId }) });
      if (!res.ok || !res.body) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        set({ error: data.error ?? "err", done: true });
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        answer += dec.decode(value, { stream: true });
        const marker = answer.indexOf("\u0000");
        if (marker >= 0) {
          const code = answer.slice(marker + 1);
          answer = answer.slice(0, marker);
          set({ a: answer, error: code, done: true });
          return;
        }
        set({ a: answer });
        setBeat((b) => b + 1);
      }
      set({ a: answer, done: true });
    } catch {
      set({ error: "err", done: true });
      return;
    } finally {
      setAsking(false);
    }
    if (answer.trim()) {
      setAnswering(true);
      say(answer, () => setAnswering(false));
    }
  }

  // What Ustoz's screen shows: the block of this step, or of the last step that named one (the goal to begin with).
  const shown = useMemo(() => {
    if (step < 0) return undefined;
    for (let k = step; k >= 0; k--) if (steps[k]?.focus !== undefined) return steps[k].focus;
    return -1;
  }, [step, steps]);
  const screen = useRef<HTMLDivElement>(null);
  useFit(screen, [shown], 0.58);

  const current = step >= 0 ? steps[step] : null;
  const words = useMemo(() => (current ? wordStarts(current.say) : []), [current]);
  const wordIndex = current ? words.filter((w) => w <= char).length - 1 : -1;
  const last = qa[qa.length - 1];
  const talking = playing || answering || asking;
  const noKey = !keyReady || last?.error === "needs_key";

  return (
    <div className="class">
      <div className="stage-col">
        <section className="stage" aria-label={s.cl_label}>
          <div className={`screen${talking ? " live" : ""}${step < 0 ? " is-intro" : ""}`}>
            <div className="scr-top">
              <span className="who-chip">
                <UstozMark size="xs" talking={talking} beat={beat} />
                <span>
                  <b>{s.cl_tutor}</b>
                  <small>
                    <i aria-hidden="true" />
                    {talking ? str(s, "cl_speaking") : str(s, "cl_ready")}
                  </small>
                </span>
              </span>
              {step >= 0 && (
                <span className="pr-step" aria-hidden="true">
                  {step + 1} / {steps.length}
                </span>
              )}
            </div>
            {step < 0 ? (
              <div className="scr-intro">
                <UstozMark talking={talking} beat={beat} />
              </div>
            ) : (
              <div className="scr-body" ref={screen} role="region" aria-label={s.cl_on_screen}>
                <div key={shown} className="scr-in">
                  {shown === -1 ? (
                    <div className="goal">
                      <span className="goal-ic">
                        <Icon name="target" />
                      </span>
                      <div>
                        <em>{s.goal}</em>
                        <p>
                          <Rich text={goal} />
                        </p>
                      </div>
                    </div>
                  ) : (
                    shown !== undefined && blocks[shown] && <BlockView b={blocks[shown]} l={l} />
                  )}
                </div>
              </div>
            )}
          </div>
          <div className="caption" aria-live="polite">
            {current ? (
              <p className="say">
                {current.say.split(/(\s+)/).reduce<{ nodes: React.ReactNode[]; w: number }>(
                  (acc, part, k) => {
                    if (/^\s+$/.test(part) || !part) acc.nodes.push(part);
                    else {
                      const cls = acc.w < wordIndex ? "said" : acc.w === wordIndex ? "now" : "";
                      acc.nodes.push(
                        <span key={k} className={cls}>
                          {part}
                        </span>,
                      );
                      acc.w++;
                    }
                    return acc;
                  },
                  { nodes: [], w: 0 },
                ).nodes}
              </p>
            ) : (
              <div className="intro">
                <b>{s.cl_start_t}</b>
                <p>{s.cl_start_s}</p>
              </div>
            )}
            {finished && <p className="end-note">{s.cl_end}</p>}
          </div>
          <div className="ctrl">
            <button className="btn sm ghost icon" onClick={() => step > 0 && playStep(step - 1)} disabled={step <= 0} aria-label={s.cl_prev} title={s.cl_prev}>
              <Icon name="left" />
            </button>
            {playing ? (
              <button className="btn pri play" onClick={pause}>
                <Icon name="pause" />
                {s.cl_pause}
              </button>
            ) : (
              <button className="btn pri play" onClick={resume}>
                <Icon name={finished ? "replay" : "play"} />
                {step < 0 ? s.cl_play : finished ? s.cl_replay : s.cl_resume}
              </button>
            )}
            <button className="btn sm ghost icon" onClick={() => step + 1 < steps.length && playStep(step + 1)} disabled={step + 1 >= steps.length} aria-label={s.cl_next} title={s.cl_next}>
              <Icon name="right" />
            </button>
            <span className="sp" />
            <button className="btn sm ghost icon" onClick={() => setMuted((m) => !m)} aria-pressed={muted} aria-label={muted ? s.cl_sound_off : s.cl_sound_on} title={muted ? s.cl_sound_off : s.cl_sound_on} hidden={silent}>
              <Icon name={muted ? "mute" : "sound"} />
            </button>
          </div>
          <ol className="steps" aria-label={s.cl_steps}>
            {steps.map((_, i) => (
              <li key={i} className={i < step || (finished && i <= step) ? "past" : i === step ? "now" : ""}>
                <button onClick={() => playStep(i)} aria-label={`${i + 1} / ${steps.length}`} aria-current={i === step ? "step" : undefined} />
              </li>
            ))}
          </ol>
          {silent && (
            <p className="silent-note">
              <Icon name="cc" size={16} />
              {s.cl_silent}
            </p>
          )}
        </section>

        <button type="button" className="btn read-text" onClick={onReadText}>
          <Icon name="text" size={18} />
          {str(s, "cl_read_text")}
        </button>

        <section className="ask">
          {last && !(last.error === "needs_key" && !last.a) && (
            <div className="qa">
              <p className="q">{last.q}</p>
              {last.error && !last.a ? (
                <p className="a er">{errorText[last.error] ?? s.err}</p>
              ) : (
                <div className="a">
                  <span className="who">{s.cl_tutor}</span>
                  <p>{last.a || s.cl_thinking}</p>
                  {last.error && last.error !== "needs_key" && <p className="er">{errorText[last.error] ?? s.err}</p>}
                </div>
              )}
              {last.done && step >= 0 && !finished && (
                <button
                  className="btn sm"
                  onClick={() => {
                    speaker.current?.pause();
                    setAnswering(false);
                    resume();
                  }}
                  disabled={playing}
                >
                  <Icon name="play" />
                  {s.cl_continue}
                </button>
              )}
              {answering && <span className="sr">{s.cl_tutor}</span>}
            </div>
          )}
          {signedIn && noKey && (
            <div className="info-card">
              <span className="info-ic">
                <Icon name="key" size={18} />
              </span>
              <div>
                <b>{str(s, "key_need_t")}</b>
                <p>{str(s, "key_need_s")}</p>
                <Link className="btn sm" href="/account#api-key">
                  {str(s, "key_add")}
                  <Icon name="right" size={16} />
                </Link>
              </div>
            </div>
          )}
          {signedIn ? (
            !noKey && (
              <form onSubmit={ask} className="ask-form">
                <label className="sr" htmlFor="ask-q">
                  {s.cl_ask_ph}
                </label>
                <textarea
                  id="ask-q"
                  rows={2}
                  placeholder={s.cl_ask_ph}
                  value={question}
                  maxLength={2000}
                  onChange={(e) => setQuestion(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      e.currentTarget.form?.requestSubmit();
                    }
                  }}
                />
                <button className="btn pri" disabled={asking || !question.trim()}>
                  <Icon name="send" />
                  {s.cl_ask}
                </button>
              </form>
            )
          ) : (
            <p className="ask-login">
              <Icon name="chat" />
              <Link href={`/login?next=/learn/${lessonId}`}>{s.cl_ask_login}</Link>
            </p>
          )}
        </section>
      </div>

      <div className="content-col" ref={content}>
        <Reading goal={goal} blocks={blocks} s={s} l={l} focus={focus} />
      </div>
    </div>
  );
}
