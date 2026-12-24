import { beforeEach, describe, expect, it, vi } from "vitest";
import type { PublicUser } from "@/lib/auth";

// Route handlers read the session from cookies; here the test says who is signed in.
const who: { user: PublicUser | null; locale: "uz" | "en" } = { user: null, locale: "uz" };
vi.mock("@/lib/session", async (orig) => ({
  ...(await orig<typeof import("@/lib/session")>()),
  currentUser: async () => who.user,
  currentLocale: async () => who.locale,
  clientKey: async () => "test-client",
}));

import { checkView, checkViews, failedFromView, gradeFromView, lessonChecks, toStored, viewerOf, viewId } from "@/lib/check-server";
import type { Check } from "@/lib/content-schema";
import { allLessons, getLesson } from "@/lib/content";
import { signUp } from "@/lib/auth";
import { newId } from "@/lib/security";
import { isDone } from "@/lib/progress";
import { POST as checkPOST } from "@/app/api/check/route";
import { POST as progressPOST } from "@/app/api/progress/route";
import labSamples from "./fixtures/lab-samples.json";

const ORIGIN = "http://localhost:3000";
const post = (body: unknown, origin: string | null = ORIGIN) =>
  new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { host: "localhost:3000", "content-type": "application/json", ...(origin ? { origin } : {}) }, body: JSON.stringify(body) });

async function newUser(): Promise<PublicUser> {
  const r = await signUp({ name: "U", email: `${newId()}@example.com`, password: "long enough pw" }, "uz", newId());
  if (!r.ok) throw new Error("signup failed");
  return r.user;
}

/** The answer a learner who knows the lesson gives, in their own shuffled view. */
function rightAnswer(c: Check, viewer: string, lessonId: string, i: number): unknown {
  const v = checkView(c, viewer, lessonId, i);
  switch (c.kind) {
    case "choice":
      return { kind: "choice", pick: (v as { options: string[] }).options.indexOf(c.options[c.answer]) };
    case "multi":
      return { kind: "multi", picks: c.answers.map((a) => (v as { options: string[] }).options.indexOf(c.options[a])) };
    case "order":
      return { kind: "order", items: c.items };
    case "fill":
      return { kind: "fill", text: c.accept[0] };
    case "lab":
      // A realistic learner answer for this lab, written when the lab was (tests/fixtures/lab-samples.json).
      return { kind: "lab", text: (labSamples as Record<string, string>)[`${lessonId}.uz.${i}`] ?? "not used here" };
  }
}

beforeEach(() => {
  who.user = null;
  who.locale = "uz";
});

describe("what the browser gets", () => {
  it("has no answers in any lesson's views", () => {
    for (const l of allLessons())
      for (const loc of ["uz", "en"]) {
        const checks = lessonChecks(l, loc);
        const views = checkViews(checks, "learner-1", l.id);
        const json = JSON.stringify(views);
        expect(json).not.toMatch(/"(answer|answers|accept|why|optionWhy|any|re)"\s*:/);
        checks.forEach((c, i) => {
          const v = JSON.stringify(views[i]);
          if (c.kind === "fill") for (const a of c.accept) expect(v.toLowerCase(), `${l.id} ${i}`).not.toContain(`"${a.toLowerCase()}"`);
          if (c.kind === "order") expect((views[i] as { items: string[] }).items, `${l.id} ${i}`).not.toEqual(c.items);
          if (c.kind === "lab") {
            expect(Object.keys(views[i]).sort(), `${l.id} ${i}`).toEqual(["expect", "kind", "minChars", "patterns", "q", "steps", "who"].concat(c.minWords ? ["minWords"] : []).sort());
            expect((views[i] as { expect: string[] }).expect).toEqual(c.expect.map((e) => e.label));
          }
        });
      }
  });

  it("shuffles options per learner, the same way on every visit", () => {
    const lesson = getLesson("files")!;
    const checks = lessonChecks(lesson, "uz");
    const a = JSON.stringify(checkViews(checks, "learner-a", lesson.id));
    expect(JSON.stringify(checkViews(checks, "learner-a", lesson.id))).toBe(a);
    const others = Array.from({ length: 8 }, (_, k) => JSON.stringify(checkViews(checks, `learner-${k}`, lesson.id)));
    expect(new Set([a, ...others]).size).toBeGreaterThan(1);
    expect(viewId("learner-a")).toBe(viewId("learner-a"));
    expect(viewId("learner-a")).not.toBe(viewId("learner-b"));
  });

  it("spreads the right answer over every position across learners", () => {
    const c: Check = { kind: "choice", q: "q", options: ["a", "b", "c", "d"], answer: 1, why: "w" };
    const seen = new Set<number>();
    for (let k = 0; k < 60; k++) seen.add(checkView(c, `l${k}`, "x", 0).kind === "choice" ? (checkView(c, `l${k}`, "x", 0) as { options: string[] }).options.indexOf("b") : -1);
    expect([...seen].sort()).toEqual([0, 1, 2, 3]);
  });

  it("shows the lab checklist labels only, and says whose text to paste", () => {
    const lab = CheckLab();
    const v = checkView(lab, "l", "x", 0);
    expect(v).toEqual({ kind: "lab", q: "q", steps: ["s"], expect: ["A role"], patterns: ["A table"], minChars: 20, who: "learner" });
  });
});

function CheckLab(): Check {
  return { kind: "lab", q: "q", steps: ["s"], expect: [{ label: "A role", any: ["you are"] }], patterns: [{ label: "A table", re: "\\|" }], minChars: 20, who: "learner", why: "w" };
}

describe("grading from the learner's view", () => {
  it("maps positions back to the lesson file's order", () => {
    for (const l of allLessons().slice(0, 10)) {
      const checks = lessonChecks(l, "en");
      checks.forEach((c, i) => {
        if (c.kind === "lab") return;
        expect(gradeFromView(c, rightAnswer(c, "v1", l.id, i), "v1", l.id, i).ok, `${l.id} ${i}`).toBe(true);
      });
    }
  });

  it("does not accept the stored position when the view moved it", () => {
    const c: Check = { kind: "choice", q: "q", options: ["a", "b", "c", "d", "e"], answer: 1, why: "w" };
    let viewer = "";
    for (let k = 0; k < 50 && !viewer; k++) if ((checkView(c, `m${k}`, "x", 0) as { options: string[] }).options[1] !== "b") viewer = `m${k}`;
    expect(gradeFromView(c, { kind: "choice", pick: 1 }, viewer, "x", 0).ok).toBe(false);
  });

  it("keeps malformed answers wrong", () => {
    const c: Check = { kind: "multi", q: "q", options: ["a", "b", "c"], answers: [0], why: "w" };
    expect(toStored(c, { kind: "multi", picks: [99, -1, "x"] }, "v", "x", 0)).toEqual({ kind: "multi", picks: [-1, -1, -1] });
    expect(gradeFromView(c, { kind: "multi", picks: [99] }, "v", "x", 0).ok).toBe(false);
    expect(failedFromView([c], "nope", "v", "x")).toEqual([0]);
  });

  it("uses English checks for a language that has none", () => {
    const l = getLesson("files")!;
    expect(lessonChecks(l, "kk")).toEqual(l.locales.en.checks);
  });
});

describe("POST /api/check", () => {
  const lesson = getLesson("files")!;

  it("refuses requests from other sites", async () => {
    expect((await checkPOST(post({ lessonId: "files", index: 0, answer: {} }, "https://evil.example"))).status).toBe(403);
    expect((await checkPOST(post({ lessonId: "files", index: 0, answer: {} }, null))).status).toBe(403);
  });

  it("grades one check and explains only a right answer", async () => {
    const checks = lessonChecks(lesson, "uz");
    const viewer = viewerOf(undefined);
    const right = await (await checkPOST(post({ lessonId: "files", index: 0, answer: rightAnswer(checks[0], viewer, lesson.id, 0) }))).json();
    expect(right).toMatchObject({ ok: true, why: checks[0].why });
    const wrongPick = right && checks[0].kind === "choice" ? ((rightAnswer(checks[0], viewer, lesson.id, 0) as { pick: number }).pick + 1) % checks[0].options.length : 0;
    const wrong = await (await checkPOST(post({ lessonId: "files", index: 0, answer: { kind: "choice", pick: wrongPick } }))).json();
    expect(wrong.ok).toBe(false);
    expect(wrong.why).toBeUndefined();
  });

  it("rejects bad input and locked lessons", async () => {
    expect((await checkPOST(post({ lessonId: "files", index: 9, answer: {} }))).status).toBe(400);
    expect((await checkPOST(post({ lessonId: "nope", index: 0, answer: {} }))).status).toBe(400);
    expect((await checkPOST(post({ lessonId: "api", index: 0, answer: {} }))).status).toBe(403);
    expect((await checkPOST(post({ lessonId: "files", index: 0, answer: { kind: "lab", text: "x".repeat(20001) } }))).status).toBe(400);
  });
});

describe("POST /api/progress", () => {
  it("needs a signed-in learner", async () => {
    expect((await progressPOST(post({ lessonId: "files", answers: [] }))).status).toBe(401);
  });

  it("finishes a lesson only when every answer is right on the server", async () => {
    const user = await newUser();
    who.user = user;
    const lesson = getLesson("files")!;
    const checks = lessonChecks(lesson, "uz");
    const viewer = viewerOf(user.id);
    const answers = checks.map((c, i) => rightAnswer(c, viewer, lesson.id, i));

    const missing = await progressPOST(post({ lessonId: "files", locale: "uz", answers: answers.slice(0, -1) }));
    expect(missing.status).toBe(400);
    expect((await missing.json()).failed).toEqual(checks.map((_, i) => i));

    const wrong = [...answers];
    wrong[checks.length - 1] = { kind: "fill", text: "definitely not it" };
    const r = await progressPOST(post({ lessonId: "files", locale: "uz", answers: wrong }));
    expect(await r.json()).toEqual({ error: "checks", failed: [checks.length - 1] });
    expect(await isDone(user.id, "files")).toBe(false);

    expect((await progressPOST(post({ lessonId: "files", locale: "uz", answers }))).status).toBe(200);
    expect(await isDone(user.id, "files")).toBe(true);
  });

  it("accepts answers given in the language the learner switched from", async () => {
    const user = await newUser();
    who.user = user;
    who.locale = "en";
    const lesson = getLesson("files")!;
    const answers = lessonChecks(lesson, "uz").map((c, i) => rightAnswer(c, viewerOf(user.id), lesson.id, i));
    expect((await progressPOST(post({ lessonId: "files", locale: "uz", answers }))).status).toBe(200);
  });

  it("keeps Pro lessons locked", async () => {
    who.user = await newUser();
    expect((await progressPOST(post({ lessonId: "api", answers: [] }))).status).toBe(403);
  });
});
