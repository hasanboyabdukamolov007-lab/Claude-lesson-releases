"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import type { Block } from "@/lib/content-schema";
import { createSpeaker, wordStarts, type Speaker } from "@/lib/speech";
import { BlockView } from "./Blocks";
import { Tutor3D } from "./tutor/Tutor3D";
import { createTutorControl, pulse } from "./tutor/control";
import { Icon } from "./Icon";

export type TeachStep = { say: string; focus?: number };

type Keys =
  | "cl_with" | "txt" | "sl" | "goal" | "bad" | "good" | "tip" | "prev" | "next"
  | "cl_start_t" | "cl_start_s" | "cl_play" | "cl_pause" | "cl_resume" | "cl_prev" | "cl_next" | "cl_replay"
  | "cl_end" | "cl_silent" | "cl_ask_ph" | "cl_ask" | "cl_thinking" | "cl_continue" | "cl_ask_login" | "cl_tutor"
  | "cl_label" | "cl_sound_on" | "cl_sound_off" | "cl_on_screen" | "cl_modes" | "cl_steps"
  | "err" | "limit" | "a_needs_key" | "a_daily_limit" | "a_not_configured" | "a_refused" | "to_account";
type S = Record<Keys, string>;

/** Turns a lesson into slides: a cover, then one slide per heading. */
function toSlides(title: string, goal: string, blocks: Block[]) {
  const slides: { title: string; blocks: Block[]; cover?: boolean }[] = [{ title, blocks: [{ type: "paragraph", text: goal }], cover: true }];
  for (const b of blocks) {
    if (b.type === "heading") slides.push({ title: b.text, blocks: [] });
    else if (slides.length === 1) slides.push({ title, blocks: [b] });
    else slides[slides.length - 1].blocks.push(b);
  }
  return slides;
}

type Mode = "teach" | "txt" | "sl";
type QA = { q: string; a: string; error?: string; done: boolean };

export function LessonView(props: {
  lessonId: string;
  title: string;
  goal: string;
  blocks: Block[];
  steps: TeachStep[];
  locale: string;
  signedIn: boolean;
  s: S;
}) {
  const { lessonId, title, goal, blocks, steps, locale, signedIn, s } = props;
  const [mode, setMode] = useState<Mode>("teach");
  const l = { bad: s.bad, good: s.good, tip: s.tip };

  return (
    <>
      <div className="modes" role="tablist" aria-label={s.cl_modes}>
        {(
          [
            ["teach", s.cl_with, "tutor"],
            ["txt", s.txt, "text"],
            ["sl", s.sl, "slides"],
          ] as const
        ).map(([m, label, icon]) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => setMode(m)}>
            <Icon name={icon} />
            {label}
          </button>
        ))}
      </div>
      {mode === "teach" && <Classroom {...{ lessonId, goal, blocks, steps, locale, signedIn, s, l }} />}
      {mode === "txt" && <Reading goal={goal} blocks={blocks} s={s} l={l} />}
      {mode === "sl" && <Slides title={title} goal={goal} blocks={blocks} s={s} l={l} />}
    </>
  );
}

function Reading({ goal, blocks, s, l, focus }: { goal: string; blocks: Block[]; s: S; l: { bad: string; good: string; tip: string }; focus?: number }) {
  return (
    <div className="lbody">
      <div className={`goal blk${focus === -1 ? " on" : ""}`} data-b={-1}>
        <span className="goal-ic">
          <Icon name="target" />
        </span>
        <div>
          <em>{s.goal}</em>
          <p>{goal}</p>
        </div>
      </div>
      {blocks.map((b, i) => (
        <div key={i} className={`blk${focus === i ? " on" : ""}`} data-b={i}>
          <BlockView b={b} l={l} />
        </div>
      ))}
    </div>
  );
}

function Slides({ title, goal, blocks, s, l }: { title: string; goal: string; blocks: Block[]; s: S; l: { bad: string; good: string; tip: string } }) {
  const [slide, setSlide] = useState(0);
  const deck = useRef<HTMLDivElement>(null);
  const slides = useMemo(() => toSlides(title, goal, blocks), [title, goal, blocks]);
  useEffect(() => {
    const el = deck.current;
    if (el) el.scrollTo({ left: el.clientWidth * slide, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }, [slide]);
  return (
    <div className="deckw">
      <div className="deck" ref={deck} aria-live="polite">
        {slides.map((sl, i) => (
          <section key={i} className={`slide${sl.cover ? " cv" : ""}`} aria-hidden={i !== slide} inert={i !== slide} aria-label={`${i + 1} / ${slides.length}`}>
            <h2>{sl.title}</h2>
            {sl.blocks.map((b, j) => (
              <BlockView key={j} b={b} l={l} />
            ))}
          </section>
        ))}
      </div>
      <div className="dnav">
        <button className="btn sm ghost icon" onClick={() => setSlide((x) => Math.max(0, x - 1))} disabled={slide === 0} aria-label={s.prev}>
          <Icon name="left" />
        </button>
        <span className="dots" aria-hidden="true">
          {slides.map((_, i) => (
            <i key={i} className={i === slide ? "on" : ""} />
          ))}
        </span>
        <span className="sr" aria-live="polite">
          {slide + 1} / {slides.length}
        </span>
        <button className="btn sm ghost icon" onClick={() => setSlide((x) => Math.min(slides.length - 1, x + 1))} disabled={slide === slides.length - 1} aria-label={s.next}>
          <Icon name="right" />
        </button>
      </div>
    </div>
  );
}

function Classroom({
  lessonId,
  goal,
  blocks,
  steps,
  locale,
  signedIn,
  s,
  l,
}: {
  lessonId: string;
  goal: string;
  blocks: Block[];
  steps: TeachStep[];
  locale: string;
  signedIn: boolean;
  s: S;
  l: { bad: string; good: string; tip: string };
}) {
  const control = useMemo(createTutorControl, []);
  const speaker = useRef<Speaker | null>(null);
  const [silent, setSilent] = useState(false);
  const [muted, setMuted] = useState(false);
  const [step, setStep] = useState(-1); // -1: not started yet
  const [playing, setPlaying] = useState(false);
  const [finished, setFinished] = useState(false);
  const [char, setChar] = useState(-1);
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

  const say = useCallback(
    (text: string, onEnd: () => void) => {
      const sp = speaker.current;
      if (!sp) return;
      control.talking = true;
      setChar(0);
      sp.speak(text, {
        onWord: (i) => {
          setChar(i);
          pulse(control, 0.55 + Math.random() * 0.45);
        },
        onEnd: () => {
          control.talking = false;
          onEnd();
        },
      });
    },
    [control],
  );

  const playStep = useCallback(
    (i: number) => {
      if (advance.current) clearTimeout(advance.current);
      setStep(i);
      setFinished(false);
      setPlaying(true);
      control.nodAt = performance.now();
      say(steps[i].say, () => {
        if (i + 1 < steps.length) advance.current = setTimeout(() => playStep(i + 1), 650);
        else {
          setPlaying(false);
          setFinished(true);
        }
      });
    },
    [control, say, steps],
  );

  const pause = () => {
    if (advance.current) clearTimeout(advance.current);
    speaker.current?.pause();
    control.talking = false;
    setPlaying(false);
  };

  const resume = () => {
    if (step < 0 || finished) return playStep(0);
    setPlaying(true);
    control.talking = true;
    const sp = speaker.current;
    if (!sp) return;
    // carry on from the sentence that was interrupted
    sp.speak(steps[step].say, {
      onWord: (i) => {
        setChar(i);
        pulse(control, 0.55 + Math.random() * 0.45);
      },
      onEnd: () => {
        control.talking = false;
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
    needs_key: s.a_needs_key,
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
        pulse(control, 0.35);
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

  const current = step >= 0 ? steps[step] : null;
  const words = useMemo(() => (current ? wordStarts(current.say) : []), [current]);
  const wordIndex = current ? words.filter((w) => w <= char).length - 1 : -1;
  const last = qa[qa.length - 1];

  return (
    <div className="class">
      <div className="stage-col">
        <section className="stage" aria-label={s.cl_label}>
          <Tutor3D control={control} label={s.cl_label} />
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
            <button className="btn sm ghost icon" onClick={() => step > 0 && playStep(step - 1)} disabled={step <= 0} aria-label={s.cl_prev}>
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
            <button className="btn sm ghost icon" onClick={() => step + 1 < steps.length && playStep(step + 1)} disabled={step + 1 >= steps.length} aria-label={s.cl_next}>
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
          {silent && <p className="silent-note">{s.cl_silent}</p>}
        </section>

        {focus !== undefined && (
          <div className="focus-inline" aria-hidden="true">
            <span className="fi-label">{s.cl_on_screen}</span>
            {focus === -1 ? (
              <div className="goal">
                <span className="goal-ic">
                  <Icon name="target" />
                </span>
                <div>
                  <em>{s.goal}</em>
                  <p>{goal}</p>
                </div>
              </div>
            ) : (
              blocks[focus] && <BlockView b={blocks[focus]} l={l} />
            )}
          </div>
        )}

        <section className="ask">
          {last && (
            <div className="qa">
              <p className="q">{last.q}</p>
              {last.error && !last.a ? (
                <p className="a er">
                  {errorText[last.error] ?? s.err}{" "}
                  {last.error === "needs_key" && (
                    <Link href="/account">{s.to_account}</Link>
                  )}
                </p>
              ) : (
                <div className="a">
                  <span className="who">{s.cl_tutor}</span>
                  <p>{last.a || s.cl_thinking}</p>
                  {last.error && <p className="er">{errorText[last.error] ?? s.err}</p>}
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
          {signedIn ? (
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
