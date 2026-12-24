import { describe, expect, it } from "vitest";
import { allLessons } from "@/lib/content";
import { LAB_MAX_CHARS } from "@/lib/checks";

/**
 * Lab patterns run on the server against text a learner pastes (up to LAB_MAX_CHARS). A pattern with nested or
 * overlapping quantifiers (for example `^\s*[-*]?\s*word` with the m flag) can take seconds on a block of blank
 * lines and freeze the whole app. Every pattern must stay fast on hostile input of the maximum size.
 */
const HOSTILE = [
  "\n".repeat(LAB_MAX_CHARS),
  " ".repeat(LAB_MAX_CHARS),
  " \n".repeat(LAB_MAX_CHARS / 2),
  "\t \n".repeat(LAB_MAX_CHARS / 3),
  "- ".repeat(LAB_MAX_CHARS / 2),
  "a".repeat(LAB_MAX_CHARS),
  "a ".repeat(LAB_MAX_CHARS / 2),
  "1 ".repeat(LAB_MAX_CHARS / 2),
  ": ".repeat(LAB_MAX_CHARS / 2),
  "| ".repeat(LAB_MAX_CHARS / 2),
  "|a".repeat(LAB_MAX_CHARS / 2),
  "aa\n".repeat(LAB_MAX_CHARS / 3),
  "{\"a\":".repeat(LAB_MAX_CHARS / 5),
  "http://".repeat(LAB_MAX_CHARS / 7),
  "oʻ".repeat(LAB_MAX_CHARS / 2),
].map((s) => s.slice(0, LAB_MAX_CHARS));

describe("lab patterns", () => {
  const patterns = allLessons().flatMap((l) =>
    ["uz", "en"].flatMap((loc) =>
      (l.locales[loc]?.checks ?? []).flatMap((c, i) =>
        c.kind === "lab" ? (c.patterns ?? []).map((p, j) => ({ key: `${l.id}.${loc}.${i}.p${j}`, p })) : [],
      ),
    ),
  );
  it("exist", () => expect(patterns.length).toBeGreaterThan(0));
  for (const { key, p } of patterns)
    it(`${key} stays fast on hostile input`, () => {
      const re = new RegExp(p.re, `${(p.flags ?? "").replace(/g/g, "")}g`);
      let worst = 0;
      for (const text of HOSTILE) {
        const t0 = performance.now();
        for (const m of text.matchAll(re)) if (m.index > LAB_MAX_CHARS) break;
        worst = Math.max(worst, performance.now() - t0);
      }
      expect(worst, `${p.re} took ${Math.round(worst)} ms`).toBeLessThan(150);
    });
});
