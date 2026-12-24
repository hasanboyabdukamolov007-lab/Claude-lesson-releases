/**
 * What the browser gets for each lesson check: the question, never the answer. Safe to import from client code
 * (types only). The server builds these views in lib/check-server.ts.
 *
 * - choice / multi: options in a per-learner shuffled order; answers are positions in that order.
 * - order: the steps shuffled; the answer is the learner's arrangement of the same strings.
 * - fill: the question and an optional hint, never the accepted answers.
 * - lab: the task, its steps and the checklist labels, never the keywords or patterns behind them.
 * Explanations (`why`, `optionWhy`) come only from POST /api/check, after the learner submits.
 *
 * Plain values live here, not in components/Checks.tsx: a server page that imports a value from a "use client"
 * module gets a reference, not the value.
 */
export type CheckView =
  | { kind: "choice"; q: string; options: string[] }
  | { kind: "multi"; q: string; options: string[] }
  | { kind: "order"; q: string; items: string[] }
  | { kind: "fill"; q: string; hint?: string }
  | { kind: "lab"; q: string; steps: string[]; expect: string[]; patterns: string[]; minChars: number; minWords?: number; who: "learner" | "claude" };

/** An answer as the browser sends it: positions refer to the shuffled view. */
export type ViewAnswer =
  | { kind: "choice"; pick: number }
  | { kind: "multi"; picks: number[] }
  | { kind: "order"; items: string[] }
  | { kind: "fill"; text: string }
  | { kind: "lab"; text: string };

export type { CheckFeedback, LabIssue } from "./checks";

/** The interface strings the checks need, passed from the server page to components/Checks.tsx. */
export const CHECK_STRING_KEYS = [
  "ch_title", "ch_sub", "ch_check", "ch_right", "ch_wrong", "ch_retry", "ch_why", "ch_up", "ch_down",
  "ch_fill_ph", "ch_lab_paste", "ch_lab_steps", "ch_lab_missing", "ch_lab_short", "ch_multi", "ch_order",
  "ch_finish", "ch_need", "ch_login", "ch_saved", "done", "done_btn", "err", "ch_lab_found", "limit",
  "ch_lab_paste_own", "ch_lab_short_own", "ch_lab_missing_own", "ch_lab_words", "ch_lab_filler", "ch_lab_stuffed",
  "ch_lab_after", "ch_lab_long", "ch_multi_count", "ch_order_first", "ch_reread", "ch_checking", "ch_recheck",
] as const;
export type CheckStrings = Record<(typeof CHECK_STRING_KEYS)[number], string>;
