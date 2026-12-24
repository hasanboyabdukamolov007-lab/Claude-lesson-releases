import { describe, expect, it } from "vitest";
import fs from "node:fs";

/**
 * Checks on the raw lesson files of levels 5-8 (read as JSON, so fields newer than the schema in this
 * branch are still seen): quiz feedback per option, balanced answer positions, evidence-based labs and
 * clean Uzbek apostrophes.
 */
const PRO = [
  "toolkit", "code", "cowork", "control", "integrate", "t-biz", "t-mkt", "t-edu", "t-dev", "t-fin",
  "api", "agents", "mcp", "ship", "automate", "reliable", "capstone",
];
type Raw = { id: string; level: number; order: number; locales: Record<string, { blocks: unknown[]; teach?: { say: string; focus?: number }[]; checks?: RawCheck[] }> };
type RawCheck = {
  kind: string;
  options?: string[];
  optionWhy?: string[];
  answer?: number;
  answers?: number[];
  who?: string;
  patterns?: { label: string; re: string; flags?: string; min?: number }[];
};
const lessons: Raw[] = PRO.map((id) => JSON.parse(fs.readFileSync(`content/lessons/${id}.json`, "utf8")));

describe("pro lessons", () => {
  it("explain every option of every choice and multi question", () => {
    for (const l of lessons)
      for (const [loc, L] of Object.entries(l.locales))
        (L.checks ?? []).forEach((c, i) => {
          if (c.kind !== "choice" && c.kind !== "multi") return;
          expect(c.optionWhy?.length, `${l.id}.${loc} check ${i}`).toBe(c.options?.length);
        });
  });

  it("spread right answers across positions", () => {
    const pos: number[] = [];
    let firstN = 0;
    let multis = 0;
    for (const l of lessons)
      for (const c of l.locales.en.checks ?? []) {
        if (c.kind === "choice") pos.push(c.answer!);
        if (c.kind === "multi") {
          multis++;
          if (c.answers!.every((x, i) => x === i)) firstN++;
        }
      }
    const most = Math.max(...[0, 1, 2, 3].map((p) => pos.filter((x) => x === p).length));
    expect(most / pos.length).toBeLessThanOrEqual(0.4);
    expect(firstN / multis).toBeLessThanOrEqual(0.4);
  });

  it("grade labs on the learner's own work, with valid evidence patterns", () => {
    for (const l of lessons)
      for (const [loc, L] of Object.entries(l.locales))
        (L.checks ?? []).forEach((c, i) => {
          if (c.kind !== "lab") return;
          expect(c.who, `${l.id}.${loc} check ${i}`).toBe("learner");
          for (const p of c.patterns ?? []) {
            const re = new RegExp(p.re, p.flags);
            expect(re.test(""), `${l.id}.${loc} check ${i}: ${p.label}`).toBe(false);
          }
        });
  });

  it("make every level 7-8 lesson end in a lab with pasted evidence", () => {
    for (const l of lessons.filter((x) => x.level >= 7)) {
      const labs = (l.locales.en.checks ?? []).filter((c) => c.kind === "lab");
      expect(labs.length, l.id).toBeGreaterThan(0);
      expect(labs.some((c) => (c.patterns ?? []).length > 0), l.id).toBe(true);
    }
    const capstone = lessons.find((l) => l.id === "capstone")!;
    expect(capstone.locales.en.checks!.filter((c) => c.kind === "lab").length).toBe(5);
  });

  it("keep the same checks in Uzbek and English, and teaching steps that point at real blocks", () => {
    for (const l of lessons) {
      const kinds = (loc: string) => (l.locales[loc].checks ?? []).map((c) => `${c.kind}:${c.answer ?? ""}:${(c.answers ?? []).join(",")}`);
      expect(kinds("uz"), l.id).toEqual(kinds("en"));
      for (const L of Object.values(l.locales)) for (const t of L.teach ?? []) expect(t.focus ?? -1, l.id).toBeLessThan(L.blocks.length);
    }
  });

  it("write Uzbek with ʻ and ʼ, not quote marks", () => {
    for (const l of lessons) {
      const text = JSON.stringify(l.locales.uz);
      expect(text.match(/[\u2018\u2019]/g) ?? [], l.id).toEqual([]);
    }
  });
});
