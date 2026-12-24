import type { Block } from "@/lib/content-schema";

/**
 * What fills the right half of a text slide, so no slide is two-thirds empty:
 * the lesson's own visual that follows the text (a short code sample or diagram), a key number from the text,
 * or, failing both, the section's number on a quiet porcelain motif.
 */
export type Aside = { kind: "block"; block: Block } | { kind: "num"; value: string; label: string } | { kind: "mark"; n: number };

export type Slide =
  | { kind: "cover"; title: string; text: string }
  | { kind: "body"; title: string; lead?: string; blocks: Block[]; part?: [number, number]; aside?: Aside }
  | { kind: "end"; title: string };

/** Bullets per slide: more than this and the list continues on the next slide. */
export const MAX_BULLETS = 5;
/** Words per slide (lead and bullets together): more than this and the text continues on the next slide. */
export const MAX_WORDS = 45;
/** A paragraph this short reads as the lead line of the list that follows it. */
const LEAD_CHARS = 200;
/** A paragraph longer than this is a wall of text on a slide: it is shown as one bullet per sentence. */
export const WALL_CHARS = 240;
/** Code longer than this many lines continues on the next slide. */
export const CODE_LINES = 14;
/** A visual this small fits beside the text instead of taking a slide of its own. */
const ASIDE_CODE_LINES = 10;
const ASIDE_DIAGRAM_ITEMS = 4;

export const wordCount = (s: string) => s.split(/\s+/).filter(Boolean).length;

/** Splits text into sentences at ". ", "! ", "? " or "… " before a capital letter, so "claude.ai" or "Opus 5.5" stay whole. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+(?=[\p{Lu}“"«(])/u)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** Groups bullets so that no slide has more than MAX_BULLETS of them or more than MAX_WORDS words (a longer single bullet stands alone). */
export function chunkBullets(items: string[], leadWords = 0): string[][] {
  const out: string[][] = [];
  let cur: string[] = [];
  let words = leadWords;
  for (const it of items) {
    const w = wordCount(it);
    if (cur.length && (cur.length >= MAX_BULLETS || words + w > MAX_WORDS)) {
      out.push(cur);
      cur = [];
      words = 0;
    }
    cur.push(it);
    words += w;
  }
  if (cur.length) out.push(cur);
  // even out a short last slide: 5 + 1 reads worse than 3 + 3
  if (out.length >= 2) {
    const a = out[out.length - 2];
    const b = out[out.length - 1];
    while (a.length - b.length >= 2) {
      const moved = a[a.length - 1];
      const bw = b.reduce((n, x) => n + wordCount(x), 0);
      if (bw + wordCount(moved) > MAX_WORDS) break;
      b.unshift(a.pop()!);
    }
  }
  return out;
}

/** A dollar amount, a percentage or a multiple: the kind of figure worth showing large. */
const KEY_NUMBER = /\$[ \t]?\d[\d.,]*(?:[ \t]?\/[ \t]?\$[ \t]?\d[\d.,]*)?|\b\d+(?:[.,]\d+)?[ \t]?%|\b\d+(?:[.,]\d+)?[ \t]?×/g;

export function keyNumber(texts: string[]): Aside | undefined {
  const hits: { value: string; raw: string; text: string }[] = [];
  for (const t of texts) for (const m of t.matchAll(KEY_NUMBER)) hits.push({ value: m[0].replace(/[ \t]+/g, ""), raw: m[0], text: t });
  const distinct = [...new Set(hits.map((h) => h.value))];
  // one clear figure only: a slide full of prices is a table, not a key number
  if (distinct.length !== 1) return undefined;
  const sentence = sentences(hits[0].text).find((s) => s.includes(hits[0].raw)) ?? hits[0].text;
  const label = sentence.length > 96 ? `${sentence.slice(0, 94).replace(/\s+\S*$/, "")}…` : sentence;
  return { kind: "num", value: distinct[0], label };
}

const lines = (code: string) => code.split("\n");
const smallVisual = (b: Block | undefined): b is Block =>
  !!b &&
  ((b.type === "code" && lines(b.code).length <= ASIDE_CODE_LINES && !lines(b.code).some((l) => l.length > 56)) ||
    (b.type === "diagram" && b.items.length <= ASIDE_DIAGRAM_ITEMS));

const isText = (s: Slide) => s.kind === "body" && s.blocks.every((x) => x.type === "list" || x.type === "paragraph");

/**
 * Turns a lesson into a real slide deck: a cover with the goal, then one idea per slide
 * (a few bullets, a comparison, a diagram, a code sample or a tip, each under its section heading),
 * and a closing slide that sends the learner to the checks. Every text slide gets a visual for its empty half,
 * and slides that continue a section are numbered (2/3), so no slide has to scroll.
 */
export function toDeck(title: string, goal: string, blocks: Block[], endTitle: string): Slide[] {
  const deck: Slide[] = [{ kind: "cover", title, text: goal }];
  let section = title;
  let sectionNo = 0;
  const textSlides = (items: string[], lead?: string): Slide[] =>
    chunkBullets(items, lead ? wordCount(lead) : 0).map((c, p) => ({ kind: "body", title: section, lead: p === 0 ? lead : undefined, blocks: [{ type: "list", items: c }] }));
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === "heading") {
      section = b.text;
      sectionNo++;
      continue;
    }
    let made: Slide[];
    if (b.type === "paragraph" && b.text.length <= LEAD_CHARS && blocks[i + 1]?.type === "list") {
      made = textSlides((blocks[i + 1] as Extract<Block, { type: "list" }>).items, b.text);
      i++;
    } else if (b.type === "list") {
      made = textSlides(b.items);
    } else if (b.type === "paragraph") {
      const parts = sentences(b.text);
      made = (b.text.length > WALL_CHARS || wordCount(b.text) > MAX_WORDS) && parts.length > 1 ? textSlides(parts) : [{ kind: "body", title: section, blocks: [b] }];
    } else if (b.type === "code" && lines(b.code).length > CODE_LINES) {
      const all = lines(b.code);
      const n = Math.ceil(all.length / CODE_LINES);
      const per = Math.ceil(all.length / n);
      made = Array.from({ length: n }, (_, p) => ({
        kind: "body" as const,
        title: section,
        blocks: [{ ...b, code: all.slice(p * per, (p + 1) * per).join("\n"), caption: p === n - 1 ? b.caption : undefined }],
      }));
    } else {
      made = [{ kind: "body", title: section, blocks: [b] }];
    }
    // the text's empty half: the lesson's own small visual right after it, else a key number, else the section mark
    const last = made[made.length - 1];
    if (last.kind === "body" && isText(last) && smallVisual(blocks[i + 1])) {
      last.aside = { kind: "block", block: blocks[i + 1] };
      i++;
    }
    for (const s of made) {
      if (s.kind !== "body" || s.aside || !isText(s)) continue;
      const texts = [s.lead ?? "", ...s.blocks.flatMap((x) => (x.type === "list" ? x.items : x.type === "paragraph" ? [x.text] : []))];
      s.aside = keyNumber(texts) ?? { kind: "mark", n: sectionNo };
    }
    deck.push(...made);
  }
  // number the slides of a section that spans several, so a repeated title reads as "2/3", not as a repeat
  for (let i = 1; i < deck.length; ) {
    const first = deck[i];
    if (first.kind !== "body") {
      i++;
      continue;
    }
    let j = i;
    while (j + 1 < deck.length && deck[j + 1].kind === "body" && (deck[j + 1] as { title: string }).title === first.title) j++;
    if (j > i) for (let k = i; k <= j; k++) (deck[k] as Extract<Slide, { kind: "body" }>).part = [k - i + 1, j - i + 1];
    i = j + 1;
  }
  deck.push({ kind: "end", title: endTitle });
  return deck;
}
