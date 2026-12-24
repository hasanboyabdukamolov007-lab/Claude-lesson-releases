import type { Check } from "./content-schema";

/**
 * Grading of lesson checks. Pure functions with no secrets: the server runs them (see lib/check-server.ts,
 * which also maps the learner's shuffled view back to the stored order). The browser gets questions only
 * (lib/check-view.ts), never the answers.
 */

/** What a learner can answer, per kind of check, in the lesson file's own order of options. */
export type Answer =
  | { kind: "choice"; pick: number }
  | { kind: "multi"; picks: number[] }
  | { kind: "order"; items: string[] }
  | { kind: "fill"; text: string }
  | { kind: "lab"; text: string };

type Lab = Extract<Check, { kind: "lab" }>;

/** Longest pasted lab text that is graded. */
export const LAB_MAX_CHARS = 20000;

/** Lower case, no accents, apostrophes or punctuation, single spaces: "O‘zbek tili!" and "ozbek tili" compare equal. */
export function normalize(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[‘’ʻʼ`'´]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

function words(text: string): string[] {
  const n = normalize(text);
  return n ? n.split(" ") : [];
}

/**
 * Does one keyword hint appear in the text? Hints match from the start of a word, so Uzbek endings still count
 * ("tasdiq" matches "tasdiqlang") but "hi" does not match inside "this". A hint written with a trailing space
 * ("hi ") must be the whole word. A hint made only of symbols ("%", "$", "{") is matched literally.
 */
export function hintFound(hint: string, text: string, normalizedText = normalize(text)): boolean {
  const needle = normalize(hint);
  if (!needle) return hint.trim() !== "" && text.includes(hint.trim());
  const hay = ` ${normalizedText} `;
  return /\s$/.test(hint) ? hay.includes(` ${needle} `) : hay.includes(` ${needle}`);
}

/** Words that are only there to fill space. A lab text containing them is not a real result. */
const FILLER = new Set(["lorem", "ipsum", "dolor", "asdf", "asdfgh", "qwerty", "blah", "bla", "blabla", "xyz", "test123"]);

/**
 * Short, common words that a keyword hint may contain ("used by", "for the", "dan ") but that say nothing about
 * the work, so the anti-stuffing rule never counts them as keywords.
 */
const COMMON = new Set([
  "the", "and", "for", "you", "are", "from", "not", "with", "this", "that", "your", "our", "its", "has", "have", "was",
  "va", "bu", "ham", "bilan", "dan", "uchun", "esa", "yoki", "har", "bir", "siz", "sen", "men",
]);

/**
 * The anti-stuffing rule, applied to every lab:
 *  - "filler": the text contains filler words such as "lorem ipsum" or "asdf";
 *  - "stuffed": more than half of the words are the lab's own keywords, or fewer than 10 different words are left
 *    once the keywords are taken out, or (in texts of 30+ words) fewer than 1 word in 5 is different from the rest
 *    (the same sentence pasted over and over), or more than half of its 6-word runs occur
 *    more than once (a block of hints pasted several times).
 * A keyword is a word of 3+ letters from the lab's hints (not a common word such as "the" or "bilan"); words of
 * 4+ letters also match with an ending ("tasdiq" in "tasdiqlang"). A real prompt, spec or answer easily passes all
 * three; a list of the checklist's keywords does not, and the learner is told so (issue "stuffed").
 */
export const STUFFING = { maxKeywordShare: 0.5, minOtherDistinct: 10, minDistinctRatio: 0.2, ratioFromWords: 30, maxRepeatShare: 0.5 } as const;

/** Share of the text's 6-word runs that appear more than once: high when a block is pasted several times. */
function repeatShare(tokens: string[]): number {
  const n = 6;
  if (tokens.length < n * 3) return 0;
  const seen = new Map<string, number>();
  for (let i = 0; i + n <= tokens.length; i++) {
    const k = tokens.slice(i, i + n).join(" ");
    seen.set(k, (seen.get(k) ?? 0) + 1);
  }
  let total = 0;
  let repeated = 0;
  for (const c of seen.values()) {
    total += c;
    if (c > 1) repeated += c;
  }
  return repeated / total;
}

export type LabIssue = "short" | "long" | "words" | "filler" | "stuffed" | "missing";

export type LabResult = {
  ok: boolean;
  /** The first problem to tell the learner about, in this order: short, long, words, filler, stuffed, missing. */
  issue?: LabIssue;
  tooShort: boolean;
  tooFewWords: boolean;
  stuffed: boolean;
  /** One per expect group: did the text show enough of its words? */
  found: boolean[];
  /** One per pattern: did the text match it often enough? */
  matched: boolean[];
  words: number;
  needWords: number;
};

/** Patterns come from lesson files, but are still compiled defensively: a broken one never matches. */
function patternMatches(p: { re: string; flags?: string; min?: number }, text: string): boolean {
  let re: RegExp;
  try {
    re = new RegExp(p.re, `${(p.flags ?? "").replace(/g/g, "")}g`);
  } catch {
    return false;
  }
  const need = p.min ?? 1;
  let n = 0;
  for (const m of text.matchAll(re)) {
    if (m[0] === "") continue; // an empty match is no evidence
    if (++n >= need) return true;
  }
  return false;
}

/** The words of a lab's hints that count as keywords for the anti-stuffing rule. */
export function keywordTokens(check: Pick<Lab, "expect">): string[] {
  const out = new Set<string>();
  for (const e of check.expect) for (const w of e.any) for (const t of words(w)) if (t.length >= 3 && !COMMON.has(t)) out.add(t);
  return [...out];
}

const isKeyword = (t: string, kw: string[]) => kw.some((k) => t === k || (k.length >= 4 && t.startsWith(k)));

export function gradeLab(check: Lab, text: string): LabResult {
  const tooLong = text.length > LAB_MAX_CHARS;
  const body = tooLong ? text.slice(0, LAB_MAX_CHARS) : text;
  const norm = normalize(body);
  const tokens = norm ? norm.split(" ") : [];
  const found = check.expect.map((e) => {
    const hits = new Set(e.any.filter((w) => hintFound(w, body, norm)).map((w) => normalize(w) || w.trim()));
    return hits.size >= Math.min(e.min ?? 1, e.any.length);
  });
  const matched = (check.patterns ?? []).map((p) => patternMatches(p, body));

  const tooShort = body.trim().length < check.minChars;
  const needWords = check.minWords ?? 0;
  const tooFewWords = tokens.length < needWords;

  const filler = tokens.some((t) => FILLER.has(t));
  const kw = keywordTokens(check);
  const kwCount = tokens.filter((t) => isKeyword(t, kw)).length;
  const otherDistinct = new Set(tokens.filter((t) => !isKeyword(t, kw))).size;
  const distinctRatio = tokens.length ? new Set(tokens).size / tokens.length : 0;
  const stuffed =
    tokens.length > 0 &&
    (kwCount / tokens.length > STUFFING.maxKeywordShare ||
      otherDistinct < STUFFING.minOtherDistinct ||
      (tokens.length >= STUFFING.ratioFromWords && distinctRatio < STUFFING.minDistinctRatio) ||
      repeatShare(tokens) > STUFFING.maxRepeatShare);

  const missing = !found.every(Boolean) || !matched.every(Boolean);
  const issue: LabIssue | undefined = tooShort
    ? "short"
    : tooLong
      ? "long"
      : tooFewWords
        ? "words"
        : filler
          ? "filler"
          : stuffed
            ? "stuffed"
            : missing
              ? "missing"
              : undefined;
  return { ok: !issue, issue, tooShort, tooFewWords, stuffed: stuffed || filler, found, matched, words: tokens.length, needWords };
}

/** True when the answer is right. Unknown or mismatched answers are simply wrong. */
export function grade(check: Check, answer: unknown): boolean {
  if (!answer || typeof answer !== "object") return false;
  const a = answer as Partial<Answer> & Record<string, unknown>;
  if (a.kind !== check.kind) return false;
  switch (check.kind) {
    case "choice":
      return a.pick === check.answer;
    case "multi": {
      if (!Array.isArray(a.picks)) return false;
      const picks = new Set(a.picks as unknown[]);
      return picks.size === a.picks.length && picks.size === check.answers.length && check.answers.every((x) => picks.has(x));
    }
    case "order": {
      const items: unknown = a.items;
      return Array.isArray(items) && items.length === check.items.length && check.items.every((x, i) => items[i] === x);
    }
    case "fill": {
      if (typeof a.text !== "string") return false;
      const given = normalize(a.text);
      return given.length > 0 && check.accept.some((x) => normalize(x) === given);
    }
    case "lab":
      return typeof a.text === "string" && gradeLab(check, a.text).ok;
  }
}

/**
 * What the learner sees after a submit. Never contains the right answer: `why` comes only once the answer is right,
 * and the notes explain the learner's own mistakes.
 */
export type CheckFeedback = {
  ok: boolean;
  why?: string;
  /** optionWhy notes for the options the learner got wrong (multi: missed right options from the second try on). */
  notes?: string[];
  /** multi: how many ticked options are wrong, and how many right ones are not ticked. */
  wrong?: number;
  missed?: number;
  /** order: the 1-based position of the first step that is out of place (from the ORDER_HINT_FROM-th try on). */
  firstWrong?: number;
  lab?: Pick<LabResult, "issue" | "found" | "matched" | "words" | "needWords">;
  /** lab: a strong sample answer, only once the learner's own text has passed. */
  exemplar?: string;
  /**
   * lab with claudeCheck: whether Claude checked the content. checked with score (0–100) and feedback in the
   * learner's language; or not checked, with the reason (no key, the daily limit, an error), when the structural
   * checks alone decided.
   */
  claude?: { checked: boolean; score?: number; feedback?: string; reason?: "no_key" | "error" | "limit" };
};

/**
 * From which try an order check says where the first wrong step is. Before that it says only "wrong", so the
 * steps cannot be solved by moving one at a time and reading the hint.
 */
export const ORDER_HINT_FROM = 3;

/** Grades one answer (in the lesson file's order) and explains the result. attempt counts from 1, on the server. */
export function feedback(check: Check, answer: unknown, attempt = 1): CheckFeedback {
  const ok = grade(check, answer);
  const a = (answer && typeof answer === "object" ? answer : {}) as Record<string, unknown>;
  const out: CheckFeedback = { ok };
  if (ok) out.why = check.why;
  switch (check.kind) {
    case "choice": {
      const note = typeof a.pick === "number" ? check.optionWhy?.[a.pick] : undefined;
      if (!ok && note) out.notes = [note];
      break;
    }
    case "multi": {
      if (ok) break;
      const picks = Array.isArray(a.picks) ? [...new Set(a.picks.filter((x): x is number => typeof x === "number"))] : [];
      const wrongPicks = picks.filter((x) => !check.answers.includes(x));
      const missedRight = check.answers.filter((x) => !picks.includes(x));
      out.wrong = wrongPicks.length;
      out.missed = missedRight.length;
      const notes = [...wrongPicks, ...(attempt >= 2 ? missedRight : [])].map((x) => check.optionWhy?.[x]).filter((x): x is string => Boolean(x));
      if (notes.length) out.notes = notes;
      break;
    }
    case "order": {
      if (ok || !Array.isArray(a.items) || attempt < ORDER_HINT_FROM) break;
      const items = a.items as unknown[];
      const i = check.items.findIndex((x, j) => items[j] !== x);
      if (i >= 0) out.firstWrong = i + 1;
      break;
    }
    case "lab": {
      const text = typeof a.text === "string" ? a.text : "";
      const r = gradeLab(check, text);
      out.lab = { issue: r.issue, found: r.found, matched: r.matched, words: r.words, needWords: r.needWords };
      break;
    }
  }
  return out;
}

/** Indexes of the checks that are not answered right. */
export function failedChecks(checks: Check[] | undefined, answers: unknown): number[] {
  if (!checks?.length) return [];
  const list = Array.isArray(answers) ? answers : [];
  return checks.flatMap((c, i) => (grade(c, list[i]) ? [] : [i]));
}

/** Every check is answered and right. A lesson without checks passes. */
export function allPassed(checks: Check[] | undefined, answers: unknown): boolean {
  if (checks?.length && (!Array.isArray(answers) || answers.length !== checks.length)) return false;
  return failedChecks(checks, answers).length === 0;
}

/** Mistakes in a lesson file that the schema alone cannot see. */
export function checkProblems(checks: Check[]): string[] {
  const out: string[] = [];
  checks.forEach((c, i) => {
    if (c.kind === "choice" && c.answer >= c.options.length) out.push(`check ${i}: answer out of range`);
    if (c.kind === "multi") {
      if (c.answers.some((x) => x >= c.options.length)) out.push(`check ${i}: answer out of range`);
      if (new Set(c.answers).size !== c.answers.length) out.push(`check ${i}: repeated answer`);
    }
    if ((c.kind === "choice" || c.kind === "multi") && new Set(c.options).size !== c.options.length) out.push(`check ${i}: repeated option`);
    if ((c.kind === "choice" || c.kind === "multi") && c.optionWhy && c.optionWhy.length !== c.options.length) out.push(`check ${i}: optionWhy must have one entry per option`);
    if (c.kind === "order" && new Set(c.items).size !== c.items.length) out.push(`check ${i}: repeated item`);
    if (c.kind === "fill" && c.accept.some((x) => !normalize(x))) out.push(`check ${i}: empty accepted answer`);
    if (c.kind === "lab") {
      c.expect.forEach((e, j) => {
        if ((e.min ?? 1) > e.any.length) out.push(`check ${i}: expect ${j} needs more words than it lists`);
      });
      (c.patterns ?? []).forEach((p, j) => {
        try {
          if (new RegExp(p.re, p.flags).test("")) out.push(`check ${i}: pattern ${j} matches an empty text`);
        } catch {
          out.push(`check ${i}: pattern ${j} is not a valid regular expression`);
        }
      });
    }
  });
  return out;
}

/**
 * Weaknesses a lesson file can have that do not break it, for authors (content tests may choose to enforce them):
 * a multi-select where every option is right teaches nothing, and an option note that is the same as the `why`.
 */
export function checkWarnings(checks: Check[]): string[] {
  const out: string[] = [];
  checks.forEach((c, i) => {
    if (c.kind === "multi" && c.answers.length === c.options.length) out.push(`check ${i}: every option is right`);
    if ((c.kind === "choice" || c.kind === "multi") && c.optionWhy?.some((w) => w === c.why)) out.push(`check ${i}: an optionWhy repeats why`);
    if (c.kind === "lab" && !c.patterns?.length && !c.minWords) out.push(`check ${i}: lab has keywords only (add patterns or minWords)`);
  });
  return out;
}

/**
 * Where the right answers sit in the stored order, over many checks: share[k] is the fraction of single-choice
 * checks whose answer is option k. Learners see options shuffled, but a lesson file with most answers at one
 * position still reads as careless, so content tests can keep the largest share low.
 */
export function answerPositions(checks: Check[]): { count: number; share: number[] } {
  const choice = checks.filter((c): c is Extract<Check, { kind: "choice" }> => c.kind === "choice");
  const counts: number[] = [];
  for (const c of choice) counts[c.answer] = (counts[c.answer] ?? 0) + 1;
  return { count: choice.length, share: Array.from(counts, (n) => (n ?? 0) / Math.max(1, choice.length)) };
}

function seededHash(seed: string): () => number {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0;
    return (h ^= h >>> 16) >>> 0;
  };
}

/** A stable Fisher–Yates shuffle: the same seed gives the same order. */
function seededShuffle<T>(items: T[], seed: string): T[] {
  const next = seededHash(seed);
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = next() % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Steps to put in order: shuffled the same way every time, and never shown already in order. */
export function shuffled<T>(items: T[], seed: string): T[] {
  const out = seededShuffle(items, seed);
  if (out.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift() as T);
  return out;
}

/** perm[j] is the stored index of the option shown at position j. Any order is possible, including the stored one. */
export function permutation(n: number, seed: string): number[] {
  return seededShuffle(
    Array.from({ length: n }, (_, i) => i),
    seed,
  );
}
