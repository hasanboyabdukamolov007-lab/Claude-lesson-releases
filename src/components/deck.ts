import type { Block } from "@/lib/content-schema";

export type Slide =
  | { kind: "cover"; title: string; text: string }
  | { kind: "body"; title: string; lead?: string; blocks: Block[]; part?: [number, number] }
  | { kind: "end"; title: string };

/** Bullets per slide: more than this and the list continues on the next slide. */
export const MAX_BULLETS = 4;
/** A paragraph this short reads as the lead line of the list that follows it. */
const LEAD_CHARS = 220;
/** A paragraph longer than this is a wall of text on a slide: it is shown as one bullet per sentence. */
export const WALL_CHARS = 240;

/** Splits text into sentences at ". ", "! ", "? " or "… " before a capital letter, so "claude.ai" or "Opus 5.5" stay whole. */
export function sentences(text: string): string[] {
  return text
    .split(/(?<=[.!?…])\s+(?=[\p{Lu}“"«(])/u)
    .map((x) => x.trim())
    .filter(Boolean);
}

/**
 * Turns a lesson into a real slide deck: a cover with the goal, then one idea per slide
 * (a paragraph, a short list, a comparison, a diagram or a tip, each under its section heading),
 * and a closing slide that sends the learner to the checks.
 */
export function toDeck(title: string, goal: string, blocks: Block[], endTitle: string): Slide[] {
  const deck: Slide[] = [{ kind: "cover", title, text: goal }];
  let section = title;
  for (let i = 0; i < blocks.length; i++) {
    const b = blocks[i];
    if (b.type === "heading") {
      section = b.text;
      continue;
    }
    if (b.type === "paragraph" && b.text.length <= LEAD_CHARS && blocks[i + 1]?.type === "list") {
      const list = blocks[i + 1] as Extract<Block, { type: "list" }>;
      pushList(deck, section, list.items, b.text);
      i++;
      continue;
    }
    if (b.type === "list") {
      pushList(deck, section, b.items);
      continue;
    }
    if (b.type === "paragraph" && b.text.length > WALL_CHARS) {
      const parts = sentences(b.text);
      if (parts.length > 1) {
        pushList(deck, section, parts);
        continue;
      }
    }
    deck.push({ kind: "body", title: section, blocks: [b] });
  }
  deck.push({ kind: "end", title: endTitle });
  return deck;
}

function pushList(deck: Slide[], title: string, items: string[], lead?: string) {
  const parts = Math.ceil(items.length / MAX_BULLETS);
  // spread the items evenly, so a list of 5 becomes 3 + 2, not 4 + 1
  const per = Math.ceil(items.length / parts);
  for (let p = 0; p < parts; p++) {
    deck.push({
      kind: "body",
      title,
      lead: p === 0 ? lead : undefined,
      blocks: [{ type: "list", items: items.slice(p * per, (p + 1) * per) }],
      part: parts > 1 ? [p + 1, parts] : undefined,
    });
  }
}
