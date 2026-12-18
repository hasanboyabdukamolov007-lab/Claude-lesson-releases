import type { Check } from "./content-schema";

/** What a learner can answer, per kind of check. */
export type Answer =
  | { kind: "choice"; pick: number }
  | { kind: "multi"; picks: number[] }
  | { kind: "order"; items: string[] }
  | { kind: "fill"; text: string }
  | { kind: "lab"; text: string };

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

export type LabResult = { ok: boolean; tooShort: boolean; found: boolean[] };

export function gradeLab(check: Extract<Check, { kind: "lab" }>, text: string): LabResult {
  const hay = normalize(text);
  const found = check.expect.map((e) =>
    e.any.some((w) => {
      const needle = normalize(w);
      // A symbol-only hint such as "%" or "$" normalizes to "", which every text "includes": match it literally instead.
      if (!needle) return w.trim() !== "" && text.includes(w.trim());
      return hay.includes(needle);
    }),
  );
  const tooShort = text.trim().length < check.minChars;
  return { ok: !tooShort && found.every(Boolean), tooShort, found };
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
      return picks.size === check.answers.length && check.answers.every((x) => picks.has(x));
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
      return typeof a.text === "string" && a.text.length <= 20000 && gradeLab(check, a.text).ok;
  }
}

/** Every check is answered and right. A lesson without checks passes. */
export function allPassed(checks: Check[] | undefined, answers: unknown): boolean {
  if (!checks?.length) return true;
  if (!Array.isArray(answers) || answers.length !== checks.length) return false;
  return checks.every((c, i) => grade(c, answers[i]));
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
    if (c.kind === "order" && new Set(c.items).size !== c.items.length) out.push(`check ${i}: repeated item`);
    if (c.kind === "fill" && c.accept.some((x) => !normalize(x))) out.push(`check ${i}: empty accepted answer`);
  });
  return out;
}

/** A stable shuffle, so the server-rendered and client-rendered order match and a reload does not reshuffle. */
export function shuffled<T>(items: T[], seed: string): T[] {
  let h = 2166136261;
  for (const ch of seed) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  // never show the answer already in order
  if (out.length > 1 && out.every((x, i) => x === items[i])) out.push(out.shift() as T);
  return out;
}
