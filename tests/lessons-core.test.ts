import { describe, expect, it } from "vitest";
import fs from "node:fs";

// Content rules for the level 1-4 lessons, checked on the raw JSON (the schema may strip fields it doesn't know yet).
const IDS = ["basics", "files", "verify", "formula", "examples", "iterate", "projects", "memory", "artifacts", "research", "extend", "own-skill", "connect"];
const read = (id: string) => JSON.parse(fs.readFileSync(`content/lessons/${id}.json`, "utf8"));

/* eslint-disable @typescript-eslint/no-explicit-any */
function strings(o: any, skip = new Set(["re", "flags"])): string[] {
  if (typeof o === "string") return [o];
  if (Array.isArray(o)) return o.flatMap((x) => strings(x, skip));
  if (o && typeof o === "object") return Object.entries(o).flatMap(([k, v]) => (skip.has(k) ? [] : strings(v, skip)));
  return [];
}
const words = (s: string) => s.split(/\s+/).filter(Boolean).length;
function blockWords(blocks: any[]): number {
  return blocks.reduce((n, b) => {
    for (const k of ["text", "weak", "strong"]) if (typeof b[k] === "string") n += words(b[k]);
    for (const x of b.items ?? []) n += words(typeof x === "string" ? x : `${x.title} ${x.note}`);
    return n;
  }, 0);
}

describe("level 1-4 lessons", () => {
  it("write Uzbek apostrophes as ʻ (U+02BB) and ʼ (U+02BC)", () => {
    for (const id of IDS) {
      const bad = strings(read(id).locales.uz).filter((s) => /[‘’'`]/.test(s));
      expect(bad, id).toEqual([]);
    }
  });

  it("explain every option of every choice and multi question, in both languages", () => {
    for (const id of IDS)
      for (const loc of ["uz", "en"])
        for (const c of read(id).locales[loc].checks ?? [])
          if (c.kind === "choice" || c.kind === "multi") {
            expect(c.optionWhy, `${id}.${loc}: ${c.q}`).toBeDefined();
            expect(c.optionWhy.length, `${id}.${loc}: ${c.q}`).toBe(c.options.length);
          }
  });

  it("grade the learner's own work in every lab with evidence patterns that compile", () => {
    for (const id of IDS)
      for (const loc of ["uz", "en"]) {
        const labs = (read(id).locales[loc].checks ?? []).filter((c: any) => c.kind === "lab");
        expect(labs.length, `${id}.${loc}`).toBeGreaterThan(0);
        for (const lab of labs) {
          expect(lab.who, `${id}.${loc}`).toBe("learner");
          expect(lab.minWords, `${id}.${loc}`).toBeGreaterThanOrEqual(25);
          expect(lab.patterns?.length, `${id}.${loc}`).toBeGreaterThan(0);
          for (const p of lab.patterns) {
            const re = new RegExp(p.re, p.flags ?? "");
            expect(re.test(""), `${id}.${loc}: ${p.label}`).toBe(false);
          }
        }
      }
  });

  it("spread correct answers across positions and avoid 'the first N options' in multi questions", () => {
    const pos = [0, 0, 0, 0, 0, 0];
    let total = 0;
    for (const id of IDS)
      for (const c of read(id).locales.uz.checks ?? []) {
        if (c.kind === "choice") {
          pos[c.answer]++;
          total++;
        }
        if (c.kind === "multi") expect(c.answers.every((a: number, i: number) => a === i), `${id}: ${c.q}`).toBe(false);
      }
    for (const n of pos) expect(n / total).toBeLessThanOrEqual(0.4);
  });

  it("keep Uzbek and English in step and Ustoz shorter than the lesson, with a moment to think", () => {
    for (const id of IDS) {
      const { uz, en } = read(id).locales;
      expect(uz.blocks.map((b: any) => b.type), id).toEqual(en.blocks.map((b: any) => b.type));
      expect(uz.teach.map((t: any) => t.focus), id).toEqual(en.teach.map((t: any) => t.focus));
      expect(uz.checks.map((c: any) => c.kind), id).toEqual(en.checks.map((c: any) => c.kind));
      uz.checks.forEach((c: any, i: number) => {
        if (c.kind === "choice") expect(c.answer, `${id} check ${i}`).toBe(en.checks[i].answer);
        if (c.kind === "multi") expect(c.answers, `${id} check ${i}`).toEqual(en.checks[i].answers);
      });
      for (const L of [uz, en]) {
        const said = L.teach.reduce((n: number, t: any) => n + words(t.say), 0);
        expect(said, id).toBeLessThan(blockWords(L.blocks) * 0.75);
        expect(L.teach.some((t: any) => t.say.includes("?")), id).toBe(true);
      }
    }
  });
});
