"use client";

/** BCP-47 tags for the site's locales, used to pick a browser voice. */
export const VOICE_LANG: Record<string, string> = {
  uz: "uz-UZ",
  en: "en-US",
  ru: "ru-RU",
  fr: "fr-FR",
  de: "de-DE",
  "es-419": "es-MX",
  "es-ES": "es-ES",
  it: "it-IT",
  "pt-BR": "pt-BR",
  hi: "hi-IN",
  id: "id-ID",
  ja: "ja-JP",
  ko: "ko-KR",
};

export type SpeakHandlers = {
  /** Called as each word starts: its character offset in the whole text. */
  onWord?: (charIndex: number) => void;
  onEnd?: () => void;
};

export type Speaker = {
  mode: "voice" | "silent";
  voiceName?: string;
  speak: (text: string, h: SpeakHandlers) => void;
  /** Stops now. resume() starts again from the sentence that was playing. */
  pause: () => void;
  resume: () => void;
  cancel: () => void;
  /** Muted: no browser voice, the same timing drives subtitles. */
  setMuted: (m: boolean) => void;
};

/**
 * Splits text into sentences, keeping each sentence's offset in the original. A sentence ends at . ! ? or …
 * followed by a space or the end, so "Opus 5.6", "claude.ai" and ".env" stay inside their sentence.
 */
export function sentences(text: string): { text: string; at: number }[] {
  const out: { text: string; at: number }[] = [];
  const end = /[.!?…]+["»”’)]*(?=\s|$)/g;
  let start = 0;
  const push = (from: number, to: number) => {
    const raw = text.slice(from, to);
    const lead = raw.length - raw.trimStart().length;
    const body = raw.trim();
    if (body) out.push({ text: body, at: from + lead });
  };
  let m: RegExpExecArray | null;
  while ((m = end.exec(text))) {
    push(start, m.index + m[0].length);
    start = m.index + m[0].length;
  }
  push(start, text.length);
  return out.length ? out : [{ text, at: 0 }];
}

/** Word start offsets, for silent mode and for word highlighting. */
export function wordStarts(text: string): number[] {
  const out: number[] = [];
  const re = /\S+/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) out.push(m.index);
  return out;
}

function waitForVoices(synth: SpeechSynthesis): Promise<SpeechSynthesisVoice[]> {
  const now = synth.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(synth.getVoices());
    synth.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

/** The best installed voice for a locale: an exact match first, natural-sounding voices preferred. */
export function pickVoice(voices: SpeechSynthesisVoice[], locale: string): SpeechSynthesisVoice | undefined {
  const tag = (VOICE_LANG[locale] ?? locale).toLowerCase();
  const base = tag.split("-")[0];
  const score = (v: SpeechSynthesisVoice) => {
    const l = v.lang.toLowerCase().replace("_", "-");
    let s = l === tag ? 4 : l.split("-")[0] === base ? 2 : 0;
    if (!s) return 0;
    if (/natural|online|neural|premium|enhanced/i.test(v.name)) s += 2;
    if (/google/i.test(v.name)) s += 1;
    return s;
  };
  return voices
    .map((v) => [v, score(v)] as const)
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1])[0]?.[0];
}

const MS_PER_WORD = 385; // about 2.6 words a second, a calm teaching pace
const SENTENCE_PAUSE = 380;

/**
 * Reads lesson text aloud with the browser's own voices. Where no voice exists for the language
 * (often the case for Uzbek), it runs "silently": the same timing drives subtitles and the tutor's mouth.
 */
export async function createSpeaker(locale: string): Promise<Speaker> {
  const synth = typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : undefined;
  const voice = synth ? pickVoice(await waitForVoices(synth), locale) : undefined;
  const lang = VOICE_LANG[locale] ?? locale;

  let text = "";
  let parts: { text: string; at: number }[] = [];
  let index = 0;
  let handlers: SpeakHandlers = {};
  let token = 0; // bumps on every stop, so late callbacks from an old run are ignored
  let timers: ReturnType<typeof setTimeout>[] = [];
  let muted = false;

  const clearTimers = () => {
    timers.forEach(clearTimeout);
    timers = [];
  };

  const playFrom = (i: number) => {
    const run = ++token;
    index = i;
    if (i >= parts.length) {
      handlers.onEnd?.();
      return;
    }
    const part = parts[i];
    const next = () => {
      if (run === token) playFrom(i + 1);
    };
    if (synth && voice && !muted) {
      const u = new SpeechSynthesisUtterance(part.text);
      u.lang = voice.lang || lang;
      u.voice = voice;
      u.rate = 0.98;
      handlers.onWord?.(part.at);
      u.onboundary = (e) => {
        if (run === token && e.name !== "sentence") handlers.onWord?.(part.at + e.charIndex);
      };
      u.onend = next;
      u.onerror = (e) => {
        if (e.error !== "interrupted" && e.error !== "canceled") next();
      };
      synth.speak(u);
    } else {
      const starts = wordStarts(part.text);
      starts.forEach((w, k) => {
        timers.push(
          setTimeout(() => {
            if (run === token) handlers.onWord?.(part.at + w);
          }, k * MS_PER_WORD),
        );
      });
      timers.push(setTimeout(next, starts.length * MS_PER_WORD + SENTENCE_PAUSE));
    }
  };

  const stop = () => {
    token++;
    clearTimers();
    synth?.cancel();
  };

  return {
    mode: voice ? "voice" : "silent",
    voiceName: voice?.name,
    speak(t, h) {
      stop();
      text = t;
      parts = sentences(text);
      handlers = h;
      playFrom(0);
    },
    pause: stop,
    resume() {
      if (!parts.length) return;
      playFrom(index);
    },
    cancel() {
      stop();
      parts = [];
    },
    setMuted(m) {
      muted = m;
    },
  };
}
