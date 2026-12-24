import fs from "node:fs";
import path from "node:path";
import { LessonSchema, SourceMapSchema, type Block, type Lesson, type LessonLocale } from "./content-schema";
import { DEFAULT_LOCALE, FALLBACK_LOCALE } from "./i18n";

const root = path.join(process.cwd(), "content");

let cache: Lesson[] | null = null;

/** All lessons in course order. Lesson files are the source of truth; changes to them go through review. */
export function allLessons(): Lesson[] {
  if (cache && process.env.NODE_ENV === "production") return cache;
  const dir = path.join(root, "lessons");
  const lessons = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .map((f) => LessonSchema.parse(JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"))))
    .sort((a, b) => a.order - b.order);
  cache = lessons;
  return lessons;
}

export function getLesson(id: string): Lesson | undefined {
  return allLessons().find((l) => l.id === id);
}

/** Levels 1 and 2 are open to everyone; the rest need a paid plan. */
export const FREE_LEVELS = new Set([1, 2]);
export function isFree(lesson: Lesson): boolean {
  return FREE_LEVELS.has(lesson.level);
}

export type LocalizedLesson = LessonLocale & { locale: string; fallback: boolean };

/** The lesson in the reader's language, or in English with fallback=true when no translation exists yet. */
export function localize(lesson: Lesson, locale: string): LocalizedLesson {
  const exact = lesson.locales[locale];
  if (exact) return { ...exact, locale, fallback: false };
  const base = lesson.locales[FALLBACK_LOCALE] ?? lesson.locales[DEFAULT_LOCALE];
  return { ...base, locale: lesson.locales[FALLBACK_LOCALE] ? FALLBACK_LOCALE : DEFAULT_LOCALE, fallback: true };
}

export function neighbours(id: string): { prev?: Lesson; next?: Lesson } {
  const list = allLessons();
  const i = list.findIndex((l) => l.id === id);
  return { prev: i > 0 ? list[i - 1] : undefined, next: i >= 0 && i < list.length - 1 ? list[i + 1] : undefined };
}

export function lessonSources(): Record<string, string[]> {
  const file = path.join(root, "sources.json");
  return SourceMapSchema.parse(JSON.parse(fs.readFileSync(file, "utf8")));
}

export type TeachStep = { say: string; focus?: number };

function blockSpeech(b: Block): string {
  switch (b.type) {
    case "paragraph":
    case "tip":
      return b.text;
    case "list":
      return b.items.join(". ");
    case "compare":
      return b.strong;
    case "diagram":
      return b.items.map((i) => (i.note ? `${i.title}: ${i.note}` : i.title)).join(". ");
    default:
      return "";
  }
}

/**
 * What Ustoz says in this lesson: the hand-written script when there is one, otherwise steps built from the
 * lesson itself (the goal, then each block), so every lesson and every translation can be taught.
 */
export function teachSteps(loc: LessonLocale): TeachStep[] {
  if (loc.teach?.length) return loc.teach.filter((s) => s.focus === undefined || s.focus < loc.blocks.length);
  const steps: TeachStep[] = [{ say: loc.goal, focus: -1 }];
  loc.blocks.forEach((b, i) => {
    const say = blockSpeech(b).trim();
    if (say) steps.push({ say: say.length > 600 ? say.slice(0, 600).replace(/\s\S*$/, "") + "…" : say, focus: i });
  });
  return steps;
}

/** The lesson as plain text, for grounding Ustoz's answers. */
export function lessonText(loc: LessonLocale): string {
  return loc.blocks
    .map((b) => {
      if (b.type === "heading") return `\n## ${b.text}`;
      if (b.type === "compare") return `Weak: ${b.weak}\nStrong: ${b.strong}`;
      if (b.type === "video") return "";
      return blockSpeech(b);
    })
    .filter(Boolean)
    .join("\n");
}

/** Counts for headings, so the numbers never go stale when lessons are added. */
export function courseCounts(): { n: number; l: number } {
  const all = allLessons();
  return { n: all.length, l: new Set(all.map((x) => x.level)).size };
}

/** The level 6 field tracks (t-biz, t-dev, …) are optional: the course asks for at least one of them. */
export const TRACK_LEVEL = 6;
export function isTrack(lesson: Lesson): boolean {
  return lesson.level === TRACK_LEVEL && lesson.id.startsWith("t-");
}

/**
 * How far the learner is through the course: every lesson that is not a field track, plus one field track.
 * `complete` is what unlocks the certificate.
 */
export function courseProgress(done: Map<string, { done: boolean }>): { finished: number; total: number; complete: boolean } {
  const all = allLessons();
  const required = all.filter((l) => !isTrack(l));
  const hasTracks = all.some(isTrack);
  const total = required.length + (hasTracks ? 1 : 0);
  const finished =
    required.filter((l) => done.get(l.id)?.done).length + (hasTracks && all.some((l) => isTrack(l) && done.get(l.id)?.done) ? 1 : 0);
  return { finished, total, complete: total > 0 && finished === total };
}
