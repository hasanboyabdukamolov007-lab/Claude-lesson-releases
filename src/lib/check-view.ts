/**
 * What the browser gets for each lesson check: the question, never the answer. Safe to import from client code
 * (types only). The server builds these views in lib/check-server.ts.
 *
 * - choice / multi: options in a per-learner shuffled order; answers are positions in that order.
 * - order: the steps shuffled; the answer is the learner's arrangement of the same strings.
 * - fill: the question and an optional hint, never the accepted answers.
 * - lab: the task, its steps and the checklist labels, never the keywords or patterns behind them.
 * Explanations (`why`, `optionWhy`) come only from POST /api/check, after the learner submits.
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
