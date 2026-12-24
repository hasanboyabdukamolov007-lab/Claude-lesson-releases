import { describe, expect, it } from "vitest";
import { CheckSchema, type Check } from "@/lib/content-schema";
import { allPassed, answerPositions, checkProblems, checkWarnings, feedback, grade, gradeLab, keywordTokens, LAB_MAX_CHARS, normalize, shuffled } from "@/lib/checks";
import { allLessons } from "@/lib/content";
import labSamples from "./fixtures/lab-samples.json";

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
    expect(gradeLab(lab, "You are a maths teacher for adults. Explain fractions with a short table of three examples and one practice question.").ok).toBe(true);
    const r = gradeLab(lab, "You are a maths teacher for adults. Explain fractions with three short examples and one practice question.");
    expect(r.ok).toBe(false);
    expect(r.issue).toBe("missing");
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

describe("lab grading: evidence, length and keyword stuffing", () => {
  const spec = CheckSchema.parse({
    kind: "lab",
    q: "Write an agent spec",
    steps: ["Write it yourself"],
    expect: [
      { label: "A goal and a done criterion", any: ["goal", "done", "maqsad"], min: 2 },
      { label: "An approval step", any: ["approval", "approve", "tasdiq"] },
    ],
    patterns: [{ label: "A cost limit in dollars", re: "\\$\\s?\\d+" }, { label: "Three numbered steps", re: "^\\s*\\d+[.)]", flags: "m", min: 3 }],
    minChars: 120,
    minWords: 30,
    who: "learner",
    why: "w",
  }) as Extract<Check, { kind: "lab" }>;

  const real = [
    "Goal: sort the incoming supplier invoices each morning and file them in the right folder.",
    "Done means every invoice from yesterday has a folder and a line in the register sheet.",
    "1. Read the new mail with attachments.",
    "2. Extract supplier, amount and due date.",
    "3. Ask me for approval before moving anything that is over the usual amount.",
    "Stop after 20 steps or when the run has cost $2, and write a short report of what was left.",
  ].join("\n");

  it("accepts a real piece of work that shows every part", () => {
    const r = gradeLab(spec, real);
    expect(r).toMatchObject({ ok: true, issue: undefined, found: [true, true], matched: [true, true] });
  });

  it("needs `min` different words from a group", () => {
    const r = gradeLab(spec, real.replace("Done means", "Finished means"));
    expect(r.found[0]).toBe(false);
    expect(r.issue).toBe("missing");
  });

  it("needs each pattern, the given number of times", () => {
    expect(gradeLab(spec, real.replace("$2", "two dollars")).matched).toEqual([false, true]);
    expect(gradeLab(spec, real.replace("3. Ask", "Then ask")).matched).toEqual([true, false]);
  });

  it("needs minWords words", () => {
    const short = "Goal: file invoices. Done when filed. Ask approval first.\n1. Read\n2. Sort\n3. File\nBudget $2 per run, no more than that please.";
    const r = gradeLab(spec, short);
    expect(r.issue).toBe("words");
    expect(r.needWords).toBe(30);
  });

  it("rejects a list of the expected keywords", () => {
    const stuffed = "goal done approval approve goal done tasdiq maqsad goal done approval $5\n1. goal\n2. done\n3. approval goal done approval approve goal done approval approve goal done tasdiq maqsad approval approve goal done approval";
    const r = gradeLab(spec, stuffed);
    expect(r.ok).toBe(false);
    expect(r.issue).toBe("stuffed");
    expect(r.stuffed).toBe(true);
  });

  it("rejects filler text and one sentence pasted many times", () => {
    expect(gradeLab(spec, `${real}\nlorem ipsum dolor sit amet`).issue).toBe("filler");
    const same = Array(12).fill("Goal done approval $3 for 1. 2. 3. steps of the work.").join("\n1. 2. 3. ");
    expect(gradeLab(spec, same).ok).toBe(false);
  });

  it("does not count common words inside hints as keywords", () => {
    const l = CheckSchema.parse({ kind: "lab", q: "q", steps: ["s"], expect: [{ label: "x", any: ["for the", "used by"] }], minChars: 10, why: "w" });
    expect(keywordTokens(l as Extract<Check, { kind: "lab" }>)).toEqual(["used"]);
  });

  it("rejects the junk that passed the old capstone check", () => {
    for (const loc of ["uz", "en"]) {
      const cap = allLessons().find((l) => l.id === "capstone")?.locales[loc].checks?.find((c) => c.kind === "lab");
      if (!cap || cap.kind !== "lab") continue;
      const junk = "metric tool approval cost eval lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor incididunt ut labore et dolore magna aliqua ut enim ad minim veniam quis nostrud exercitation ullamco laboris nisi";
      expect(gradeLab(cap, junk).ok, loc).toBe(false);
      expect(gradeLab(cap, "metric minute tool mcp api approval approve cost $ cent eval example test misol ".repeat(4)).ok, loc).toBe(false);
    }
  });

  it("says when the text is too long", () => {
    const r = gradeLab(spec, real + " x".repeat(LAB_MAX_CHARS));
    expect(r.issue).toBe("long");
    expect(grade(spec, { kind: "lab", text: real + " x".repeat(LAB_MAX_CHARS) })).toBe(false);
  });
});

describe("schema contract", () => {
  it("keeps every existing lesson valid", () => {
    expect(allLessons().length).toBeGreaterThan(20);
  });

  it("takes optionWhy, lab patterns, minWords, expect.min and who", () => {
    expect(CheckSchema.safeParse({ ...choice, optionWhy: ["a is not", "b is", "c is not"] }).success).toBe(true);
    expect(CheckSchema.safeParse({ kind: "lab", q: "q", steps: ["s"], expect: [{ label: "l", any: ["a"], min: 1 }], patterns: [{ label: "p", re: "x", flags: "i", min: 2 }], minWords: 10, who: "claude", why: "w" }).success).toBe(true);
    expect(CheckSchema.safeParse({ kind: "lab", q: "q", steps: ["s"], expect: [{ label: "l", any: ["a"] }], patterns: [{ label: "p", re: "x", flags: "g" }], why: "w" }).success).toBe(false);
    expect(CheckSchema.safeParse({ kind: "lab", q: "q", steps: ["s"], expect: [{ label: "l", any: ["a"] }], who: "teacher", why: "w" }).success).toBe(false);
  });

  it("finds mistakes the schema cannot see", () => {
    expect(checkProblems([{ ...choice, optionWhy: ["only one"] }])).toEqual(["check 0: optionWhy must have one entry per option"]);
    const badLab = CheckSchema.parse({ kind: "lab", q: "q", steps: ["s"], expect: [{ label: "l", any: ["a"], min: 3 }], patterns: [{ label: "p", re: "(" }, { label: "e", re: "x*" }], why: "w" });
    expect(checkProblems([badLab])).toEqual([
      "check 0: expect 0 needs more words than it lists",
      "check 0: pattern 0 is not a valid regular expression",
      "check 0: pattern 1 matches an empty text",
    ]);
  });

  it("warns about weak checks without failing the lesson", () => {
    const allRight: Check = { kind: "multi", q: "q", options: ["a", "b", "c"], answers: [0, 1, 2], why: "w" };
    expect(checkProblems([allRight])).toEqual([]);
    expect(checkWarnings([allRight])).toContain("check 0: every option is right");
  });

  it("measures where the right answers sit", () => {
    const at = (n: number): Check => ({ ...choice, answer: n });
    expect(answerPositions([at(1), at(1), at(0), at(2)])).toEqual({ count: 4, share: [0.25, 0.5, 0.25] });
  });
});

describe("feedback after a submit", () => {
  const c: Check = { ...choice, optionWhy: ["a is a trap", "b is right", "c is a trap too"] };
  const m: Check = { ...multi, optionWhy: ["a is right", "b is wrong", "c is right", "d is wrong"] };

  it("explains why only once the answer is right", () => {
    expect(feedback(c, { kind: "choice", pick: 1 })).toEqual({ ok: true, why: "w" });
    expect(feedback(c, { kind: "choice", pick: 2 })).toEqual({ ok: false, notes: ["c is a trap too"] });
  });

  it("counts wrong and missed options, and names the missed ones only from the second try", () => {
    expect(feedback(m, { kind: "multi", picks: [0, 1] }, 1)).toEqual({ ok: false, wrong: 1, missed: 1, notes: ["b is wrong"] });
    expect(feedback(m, { kind: "multi", picks: [0, 1] }, 2)).toEqual({ ok: false, wrong: 1, missed: 1, notes: ["b is wrong", "c is right"] });
  });

  it("points to the first step out of place", () => {
    // The position of the first wrong step comes only from the third try on, so the hint cannot solve the order.
    expect(feedback(order, { kind: "order", items: ["one", "three", "two"] })).toEqual({ ok: false });
    expect(feedback(order, { kind: "order", items: ["one", "three", "two"] }, 2)).toEqual({ ok: false });
    expect(feedback(order, { kind: "order", items: ["one", "three", "two"] }, 3)).toEqual({ ok: false, firstWrong: 2 });
  });

  it("never gives a fill answer away", () => {
    expect(JSON.stringify(feedback(fill, { kind: "fill", text: "nope" }))).not.toMatch(/claude/i);
  });
});

describe("every lab in the course", () => {
  const labs = allLessons().flatMap((l) =>
    ["uz", "en"].flatMap((loc) =>
      (l.locales[loc]?.checks ?? []).flatMap((c, i) => (c.kind === "lab" ? [{ key: `${l.id}.${loc}.${i}`, c }] : [])),
    ),
  );
  it("has a realistic sample answer that passes", () => {
    const missing = labs.filter((x) => !(x.key in (labSamples as Record<string, string>))).map((x) => x.key);
    expect(missing).toEqual([]);
  });
  for (const { key, c } of labs)
    it(`${key} fails for keyword junk`, () => {
      const junk = c.expect.flatMap((e) => e.any).join(" ") + " " + (c.patterns ?? []).map((p) => p.label).join(" ");
      expect(gradeLab(c, `${junk} ${junk} ${junk}`).ok).toBe(false);
    });
});

describe("real answers to the course's labs still pass", () => {
  // Realistic learner answers, one per lab, written with the labs (tests/fixtures/lab-samples.json).
  for (const [key, text] of Object.entries(labSamples as Record<string, string>)) {
    const [id, loc, idx] = key.split(".");
    it(key, () => {
      const c = allLessons().find((l) => l.id === id)?.locales[loc]?.checks?.[Number(idx)];
      if (!c || c.kind !== "lab") throw new Error(`no lab at ${key}`);
      const r = gradeLab(c, text);
      expect(r.issue, JSON.stringify(r)).toBeUndefined();
    });
  }
});
