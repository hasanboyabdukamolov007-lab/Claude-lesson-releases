import { z } from "zod";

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
  z.object({
    type: z.literal("video"),
    // A hosted video file or an embeddable player address, added once the video format is decided.
    src: z.string().url(),
    captions: z.string().url().optional(),
    title: z.string().min(1),
  }),
]);
export type Block = z.infer<typeof BlockSchema>;

const why = z.string().min(1); // shown after an answer: why the right answer is right

/**
 * Interactive checks at the end of a lesson. Each one is graded on the device and again on the server
 * when the learner finishes the lesson, so a lesson counts as done only once every check is passed.
 */
export const CheckSchema = z.discriminatedUnion("kind", [
  // one right option
  z.object({ kind: z.literal("choice"), q: z.string().min(1), options: z.array(z.string().min(1)).min(2).max(6), answer: z.number().int().min(0), why }),
  // tick every right option
  z.object({
    kind: z.literal("multi"),
    q: z.string().min(1),
    options: z.array(z.string().min(1)).min(3).max(7),
    answers: z.array(z.number().int().min(0)).min(1),
    why,
  }),
  // put the steps in order; items are stored in the right order and shuffled on screen
  z.object({ kind: z.literal("order"), q: z.string().min(1), items: z.array(z.string().min(1)).min(3).max(7), why }),
  // type a short answer; any of accept counts, compared without case, spaces or punctuation
  z.object({ kind: z.literal("fill"), q: z.string().min(1), accept: z.array(z.string().min(1)).min(1), hint: z.string().optional(), why }),
  // do it for real in Claude, paste what came back; each part must show at least one of its words
  z.object({
    kind: z.literal("lab"),
    q: z.string().min(1),
    steps: z.array(z.string().min(1)).min(1).max(8),
    expect: z.array(z.object({ label: z.string().min(1), any: z.array(z.string().min(1)).min(1) })).min(1).max(6),
    minChars: z.number().int().min(0).default(80),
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
