import { z } from "zod";

/** Languages a code block or snippet can be shown in (monospace, with a Copy button). */
export const CODE_LANGS = ["bash", "powershell", "json", "js", "ts", "py", "http", "yaml", "md", "text"] as const;
export const SnippetSchema = z.object({ lang: z.enum(CODE_LANGS), code: z.string().min(1).max(12000) });
export type Snippet = z.infer<typeof SnippetSchema>;

export const BlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("heading"), text: z.string().min(1) }),
  z.object({ type: z.literal("paragraph"), text: z.string().min(1) }),
  z.object({ type: z.literal("list"), items: z.array(z.string().min(1)).min(1) }),
  z.object({ type: z.literal("compare"), weak: z.string().min(1), strong: z.string().min(1) }),
  z.object({ type: z.literal("tip"), text: z.string().min(1) }),
  z.object({
    type: z.literal("diagram"),
    layout: z.enum(["flow", "grid"]),
    items: z.array(z.object({ title: z.string().min(1), note: z.string() })).min(2),
  }),
  // Code, a command or a payload, shown in monospace with a Copy button. file names a whole reference file
  // ("agent.ts"); caption says what to notice. Use it for every command, code sample and JSON in a lesson.
  z.object({ type: z.literal("code"), lang: z.enum(CODE_LANGS), code: z.string().min(1).max(12000), file: z.string().min(1).max(80).optional(), caption: z.string().min(1).optional() }),
  z.object({
    type: z.literal("video"),
    // A hosted video file or an embeddable player address, added once the video format is decided.
    src: z.string().url(),
    captions: z.string().url().optional(),
    title: z.string().min(1),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

const why = z.string().min(1); // shown once the learner's answer is right: why the right answer is right
// One short note per option, same order as options, shown when a learner picks that option wrongly
// (for multi: also when they miss a right one). Never shown before an answer is submitted.
const optionWhy = z.array(z.string().min(1)).optional();

/** A regular expression the learner's pasted text must match, for evidence keywords cannot prove. */
export const LabPatternSchema = z.object({
  label: z.string().min(1), // shown to the learner as one line of the checklist, so it must not give the answer away
  re: z.string().min(1),
  flags: z.string().regex(/^[imsu]*$/).optional(), // "g" is added by the grader to count matches
  min: z.number().int().min(1).max(500).optional(), // how many matches are needed (default 1)
});
export type LabPattern = z.infer<typeof LabPatternSchema>;

/**
 * Interactive checks at the end of a lesson. The browser only ever gets the questions (see lib/check-view.ts):
 * every answer is graded on the server, per check and again when the learner finishes the lesson,
 * so a lesson counts as done only once every check is passed.
 */
export const CheckSchema = z.discriminatedUnion("kind", [
  // one right option; options are shuffled per learner on screen
  z.object({ kind: z.literal("choice"), q: z.string().min(1), snippet: SnippetSchema.optional(), options: z.array(z.string().min(1)).min(2).max(6), answer: z.number().int().min(0), why, optionWhy }),
  // tick every right option; options are shuffled per learner on screen
  z.object({
    kind: z.literal("multi"),
    q: z.string().min(1),
    snippet: SnippetSchema.optional(), // code the question is about ("which line is the bug?")
    options: z.array(z.string().min(1)).min(3).max(7),
    answers: z.array(z.number().int().min(0)).min(1),
    why,
    optionWhy,
  }),
  // put the steps in order; items are stored in the right order and shuffled on screen
  z.object({ kind: z.literal("order"), q: z.string().min(1), items: z.array(z.string().min(1)).min(3).max(7), why }),
  // type a short answer; any of accept counts, compared without case, spaces or punctuation
  z.object({ kind: z.literal("fill"), q: z.string().min(1), snippet: SnippetSchema.optional(), accept: z.array(z.string().min(1)).min(1), hint: z.string().optional(), why }),
  // do it for real, paste the result. Graded in lib/checks.ts gradeLab: length, word count, keyword groups
  // (each word matched from the start of a word, `min` of them per group), regex evidence, and a guard
  // against texts that are mostly the expected keywords.
  z.object({
    kind: z.literal("lab"),
    q: z.string().min(1),
    steps: z.array(z.string().min(1)).min(1).max(8),
    expect: z
      .array(z.object({ label: z.string().min(1), any: z.array(z.string().min(1)).min(1), min: z.number().int().min(1).max(20).optional() }))
      .min(1)
      .max(8),
    patterns: z.array(LabPatternSchema).max(8).optional(),
    minChars: z.number().int().min(0).default(80),
    minWords: z.number().int().min(1).max(5000).optional(),
    // whose text is pasted: the learner's own work (a prompt, a spec, a log) or Claude's answer
    who: z.enum(["learner", "claude"]).optional(),
    // A strong sample answer, shown to the learner only after their own attempt has passed the structural checks.
    exemplar: z.string().min(1).max(6000).optional(),
    // When the learner has a Claude API key, Claude also grades the pasted text against these criteria (0–10 each,
    // averaged); below minScore the lab is not passed and the learner gets Claude's feedback. Without a key the
    // structural checks decide and the learner is told that Claude did not check the content.
    claudeCheck: z.object({ criteria: z.array(z.string().min(1)).min(1).max(6), minScore: z.number().min(1).max(10) }).optional(),
    why,
  }),
]);
export type Check = z.infer<typeof CheckSchema>;

export const LessonLocaleSchema = z.object({
  title: z.string().min(1),
  goal: z.string().min(1),
  blocks: z.array(BlockSchema).min(1),
  practice: z.string().min(1),
  // "reviewed": checked by a person. "machine": translated by Claude and not yet checked; the site says so.
  status: z.enum(["reviewed", "machine"]),
  sourceHash: z.string().optional(),
  checks: z.array(CheckSchema).max(10).optional(),
  // What Ustoz, the 3D teacher, says step by step. focus is the index of the block shown while it speaks (-1: the goal).
  teach: z
    .array(z.object({ say: z.string().min(1).max(700), focus: z.number().int().min(-1).optional() }))
    .max(12)
    .optional(),
});
export type LessonLocale = z.infer<typeof LessonLocaleSchema>;

export const LessonSchema = z.object({
  id: z.string().regex(/^[a-z0-9-]+$/),
  level: z.number().int().min(1).max(8),
  order: z.number().int().min(0),
  minutes: z.number().int().min(1),
  // English grading guide used by the Claude checker for the practice task.
  rubric: z.string().min(20),
  locales: z.record(z.string(), LessonLocaleSchema),
});
export type Lesson = z.infer<typeof LessonSchema>;

export const SourceMapSchema = z.record(z.string(), z.array(z.string().url()));
