import { describe, expect, it } from "vitest";
import type { Check } from "@/lib/content-schema";
import { allPassed, checkProblems, grade, gradeLab, normalize, shuffled } from "@/lib/checks";
import { allLessons } from "@/lib/content";

const choice: Check = { kind: "choice", q: "q", options: ["a", "b", "c"], answer: 1, why: "w" };
const multi: Check = { kind: "multi", q: "q", options: ["a", "b", "c", "d"], answers: [0, 2], why: "w" };
const order: Check = { kind: "order", q: "q", items: ["one", "two", "three"], why: "w" };
const fill: Check = { kind: "fill", q: "q", accept: ["CLAUDE.md", "claude md"], why: "w" };
const lab: Check = {
  kind: "lab",
  q: "q",
  steps: ["do it"],
  expect: [
    { label: "a role", any: ["role", "you are"] },
    { label: "a format", any: ["table", "jadval"] },
  ],
  minChars: 20,
  why: "w",
};

describe("grading checks", () => {
  it("grades a single choice", () => {
    expect(grade(choice, { kind: "choice", pick: 1 })).toBe(true);
    expect(grade(choice, { kind: "choice", pick: 0 })).toBe(false);
    expect(grade(choice, { kind: "multi", picks: [1] })).toBe(false);
    expect(grade(choice, null)).toBe(false);
  });

  it("needs every right option and no wrong one", () => {
    expect(grade(multi, { kind: "multi", picks: [2, 0] })).toBe(true);
    expect(grade(multi, { kind: "multi", picks: [0] })).toBe(false);
    expect(grade(multi, { kind: "multi", picks: [0, 2, 3] })).toBe(false);
    expect(grade(multi, { kind: "multi", picks: [0, 0] })).toBe(false);
  });

  it("checks the order exactly", () => {
    expect(grade(order, { kind: "order", items: ["one", "two", "three"] })).toBe(true);
    expect(grade(order, { kind: "order", items: ["two", "one", "three"] })).toBe(false);
  });

  it("accepts typed answers without case, apostrophes or punctuation", () => {
    expect(grade(fill, { kind: "fill", text: " claude.MD " })).toBe(true);
    expect(grade(fill, { kind: "fill", text: "readme" })).toBe(false);
    expect(normalize("O‘zbek tili!")).toBe(normalize("ozbek  tili"));
  });

  it("checks a pasted lab result for each required part", () => {
    expect(gradeLab(lab, "You are a teacher. Here is a table of results.").ok).toBe(true);
    const r = gradeLab(lab, "You are a teacher and nothing else here");
    expect(r.ok).toBe(false);
    expect(r.found).toEqual([true, false]);
    expect(gradeLab(lab, "role table").tooShort).toBe(true);
  });

  it("passes a lesson only when every answer is right", () => {
    const checks = [choice, order];
    expect(allPassed(checks, [{ kind: "choice", pick: 1 }, { kind: "order", items: ["one", "two", "three"] }])).toBe(true);
    expect(allPassed(checks, [{ kind: "choice", pick: 1 }])).toBe(false);
    expect(allPassed(undefined, [])).toBe(true);
  });

  it("shuffles the same way every time and never shows the answer in order", () => {
    const a = shuffled(order.kind === "order" ? order.items : [], "seed");
    expect(shuffled(order.kind === "order" ? order.items : [], "seed")).toEqual(a);
    expect(a).not.toEqual(["one", "two", "three"]);
    expect([...a].sort()).toEqual(["one", "three", "two"]);
  });
});

describe("lesson checks", () => {
  it("gives every lesson 3 or more checks in Uzbek and English, with no mistakes", () => {
    for (const l of allLessons()) {
      for (const loc of ["uz", "en"]) {
        const checks = l.locales[loc]?.checks ?? [];
        expect(checks.length, `${l.id}.${loc}`).toBeGreaterThanOrEqual(3);
        expect(checkProblems(checks), `${l.id}.${loc}`).toEqual([]);
      }
      // both languages ask the same kinds of question, so the course is the same in each
      expect(l.locales.uz.checks?.map((c) => c.kind), l.id).toEqual(l.locales.en.checks?.map((c) => c.kind));
    }
  });
});

describe("lab hints", () => {
  const lab = {
    kind: "lab",
    q: "q",
    steps: ["s"],
    expect: [{ label: "Cost", any: ["$", "%", "cost"] }],
    minChars: 1,
    why: "w",
  } as unknown as Extract<Check, { kind: "lab" }>;
  it("does not tick a symbol-only hint on an empty answer", () => {
    expect(gradeLab(lab, "").found).toEqual([false]);
    expect(gradeLab(lab, "nothing about money").found).toEqual([false]);
  });
  it("matches a symbol-only hint literally", () => {
    expect(gradeLab(lab, "about $40 a month").found).toEqual([true]);
    expect(gradeLab(lab, "95% of cases").found).toEqual([true]);
  });
  it("no lesson's empty lab answer starts with a hint already ticked", () => {
    for (const l of allLessons())
      for (const loc of [l.locales.uz, l.locales.en])
        for (const c of loc.checks ?? [])
          if (c.kind === "lab") expect(gradeLab(c, "").found.some(Boolean), l.id).toBe(false);
  });
});
