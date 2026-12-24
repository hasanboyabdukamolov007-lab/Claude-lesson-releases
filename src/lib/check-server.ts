import type { Check, Lesson } from "./content-schema";
import { DEFAULT_LOCALE, FALLBACK_LOCALE } from "./i18n";
import { localize } from "./content";
import { failedChecks, feedback, permutation, shuffled, type CheckFeedback } from "./checks";
import type { CheckView } from "./check-view";
import { hmacHex } from "./security";
import { labClaudeVerdict } from "./lab-claude";
import { countAttempt } from "./progress";
import { translator, type Locale } from "./i18n";

/**
 * Server side of lesson checks: builds the question-only views the browser gets, and maps the learner's answers
 * (positions in their own shuffled view) back to the lesson file's order before grading.
 *
 * The shuffle is per learner and per check, seeded with an HMAC under APP_SECRET, so it is stable across visits
 * but nobody can work out the stored order (and so any bias in where the right answers sit) from it.
 */

/** Who the view is for: the signed-in learner, or everyone who is not signed in. */
export const viewerOf = (userId: string | undefined) => userId ?? "anon";

const seedFor = (viewer: string, lessonId: string, index: number) => hmacHex(`checks:v1:${viewer}:${lessonId}:${index}`);

/** A short public id of the learner's view, so saved drafts in the browser never mix two different shuffles. */
export const viewId = (viewer: string) => hmacHex(`checks-view:v1:${viewer}`).slice(0, 12);

/**
 * The checks the learner answers in this language. A translation without its own checks uses the English, then
 * the Uzbek ones, so a lesson can never be finished with no checks just because the language has none.
 */
export function lessonChecks(lesson: Lesson, locale: string): Check[] {
  const own = localize(lesson, locale).checks;
  if (own?.length) return own;
  return lesson.locales[FALLBACK_LOCALE]?.checks ?? lesson.locales[DEFAULT_LOCALE]?.checks ?? own ?? [];
}

export function checkView(check: Check, viewer: string, lessonId: string, index: number): CheckView {
  const seed = seedFor(viewer, lessonId, index);
  switch (check.kind) {
    case "choice":
    case "multi":
      return { kind: check.kind, q: check.q, options: permutation(check.options.length, seed).map((i) => check.options[i]) };
    case "order":
      return { kind: "order", q: check.q, items: shuffled(check.items, seed) };
    case "fill":
      return { kind: "fill", q: check.q, ...(check.hint ? { hint: check.hint } : {}) };
    case "lab":
      return {
        kind: "lab",
        q: check.q,
        steps: check.steps,
        expect: check.expect.map((e) => e.label),
        patterns: (check.patterns ?? []).map((p) => p.label),
        minChars: check.minChars,
        ...(check.minWords ? { minWords: check.minWords } : {}),
        who: check.who ?? "claude",
      };
  }
}

export function checkViews(checks: Check[], viewer: string, lessonId: string): CheckView[] {
  return checks.map((c, i) => checkView(c, viewer, lessonId, i));
}

/** Maps an answer from the learner's view to the lesson file's order. Anything malformed stays malformed (and wrong). */
export function toStored(check: Check, answer: unknown, viewer: string, lessonId: string, index: number): unknown {
  if (!answer || typeof answer !== "object") return answer;
  const a = answer as Record<string, unknown>;
  if (a.kind !== check.kind || (check.kind !== "choice" && check.kind !== "multi")) return answer;
  const perm = permutation(check.options.length, seedFor(viewer, lessonId, index));
  const back = (x: unknown) => (typeof x === "number" && Number.isInteger(x) && x >= 0 && x < perm.length ? perm[x] : -1);
  if (check.kind === "choice") return { kind: "choice", pick: back(a.pick) };
  return { kind: "multi", picks: Array.isArray(a.picks) ? a.picks.map(back) : a.picks };
}

/** Grades one answer from the learner's view and says what went wrong, without giving the answer away. */
export function gradeFromView(check: Check, answer: unknown, viewer: string, lessonId: string, index: number, attempt = 1): CheckFeedback {
  return feedback(check, toStored(check, answer, viewer, lessonId, index), attempt);
}

/** Indexes of the checks a whole set of answers (from the learner's view) gets wrong. */
export function failedFromView(checks: Check[], answers: unknown, viewer: string, lessonId: string): number[] {
  const list = Array.isArray(answers) ? answers : [];
  const stored = checks.map((c, i) => toStored(c, list[i], viewer, lessonId, i));
  return failedChecks(checks, stored);
}

/**
 * The full answer to one submit (POST /api/check): grades the answer, counting the try on the server (signed-in
 * learners; a visitor always gets first-try feedback), and for a lab that passed the structural checks:
 *  - with `claudeCheck` and a learner key, Claude's verdict decides; a failing verdict fails the lab, with Claude's
 *    short feedback;
 *  - when Claude did not check, the pass says only that every required part is there (never that the content is
 *    good), and `claude` says why it did not check;
 *  - `exemplar` comes only after a pass.
 */
export async function answerCheck(args: {
  check: Check;
  answer: unknown;
  viewer: string;
  lessonId: string;
  index: number;
  userId: string | undefined;
  locale: Locale;
  pro?: boolean;
  signal?: AbortSignal;
}): Promise<CheckFeedback> {
  const { check, answer, viewer, lessonId, index, userId } = args;
  const attempt = userId ? await countAttempt(userId, lessonId, index) : 1;
  const out = gradeFromView(check, answer, viewer, lessonId, index, attempt);
  if (check.kind !== "lab" || !out.ok) return out;
  const text = (answer as { text: string }).text;
  const verdict = await labClaudeVerdict({ userId, lessonId, index, check, text, locale: args.locale, pro: args.pro, signal: args.signal });
  if (verdict?.checked) {
    out.claude = { checked: true, score: verdict.score, feedback: verdict.feedback };
    if (!verdict.passed) {
      out.ok = false;
      delete out.why;
      return out;
    }
  } else {
    if (verdict) out.claude = { checked: false, reason: verdict.reason };
    out.why = translator(args.locale)("ch_lab_struct_ok");
  }
  if (check.exemplar) out.exemplar = check.exemplar;
  return out;
}

/**
 * Labs that pass the structural checks but that Claude has judged below their minScore (for finishing a lesson).
 * Uses the stored verdict when there is one, otherwise asks Claude now; when Claude cannot check, the structural
 * pass stands.
 */
export async function claudeFailedLabs(args: {
  checks: Check[];
  answers: unknown;
  lessonId: string;
  userId: string;
  locale: Locale;
  pro?: boolean;
  signal?: AbortSignal;
}): Promise<number[]> {
  const list = Array.isArray(args.answers) ? args.answers : [];
  const failed: number[] = [];
  for (const [i, check] of args.checks.entries()) {
    if (check.kind !== "lab" || !check.claudeCheck) continue;
    const a = list[i] as { text?: unknown } | undefined;
    if (!a || typeof a.text !== "string") continue;
    const v = await labClaudeVerdict({ userId: args.userId, lessonId: args.lessonId, index: i, check, text: a.text, locale: args.locale, pro: args.pro, signal: args.signal });
    if (v?.checked && !v.passed) failed.push(i);
  }
  return failed;
}
