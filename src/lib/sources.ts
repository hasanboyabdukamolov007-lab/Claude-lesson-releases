import { eq } from "drizzle-orm";
import { db, schema } from "@/db";
import { lessonSources } from "./content";
import { newId, sha256 } from "./security";

/** Visible text of a page, with scripts, styles and markup removed and whitespace collapsed. */
export function pageText(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<noscript[\s\S]*?<\/noscript>/gi, " ")
    .replace(/<(nav|header|footer)[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim();
}

export type Fetcher = (url: string) => Promise<{ ok: boolean; status: number; text: string }>;

export const httpFetcher: Fetcher = async (url) => {
  const res = await fetch(url, { headers: { "user-agent": "MahoratSourceCheck/1.0" }, redirect: "follow", signal: AbortSignal.timeout(30_000) });
  return { ok: res.ok, status: res.status, text: await res.text() };
};

export type CheckReport = { url: string; result: "new" | "same" | "changed" | "unreachable"; lessons: string[] }[];

/**
 * Fetches every official page that a lesson rests on and compares its text with the last check.
 * A change, or a page that cannot be read, becomes an open review item for each lesson that uses it.
 * The first check of a page only records it.
 */
export async function checkSources(fetcher: Fetcher = httpFetcher): Promise<CheckReport> {
  const d = await db();
  const byUrl = new Map<string, string[]>();
  for (const [lesson, urls] of Object.entries(lessonSources())) for (const u of urls) byUrl.set(u, [...(byUrl.get(u) ?? []), lesson]);

  const report: CheckReport = [];
  for (const [url, lessons] of byUrl) {
    const [prev] = await d.select().from(schema.sourceSnapshots).where(eq(schema.sourceSnapshots.url, url));
    let text: string | null = null;
    let status = 0;
    try {
      const r = await fetcher(url);
      status = r.status;
      if (r.ok) text = pageText(r.text);
    } catch {
      text = null;
    }
    const now = new Date();
    if (!text || text.length < 200) {
      await openItems(lessons, url, "source_unreachable", `The page could not be read (HTTP ${status || "no response"}). Check that it still exists and find its new address if it moved.`);
      report.push({ url, result: "unreachable", lessons });
      continue;
    }
    const hash = sha256(text);
    const excerpt = text.slice(0, 20_000);
    if (!prev) {
      await d.insert(schema.sourceSnapshots).values({ url, hash, excerpt, checkedAt: now, changedAt: now });
      report.push({ url, result: "new", lessons });
    } else if (prev.hash === hash) {
      await d.update(schema.sourceSnapshots).set({ checkedAt: now }).where(eq(schema.sourceSnapshots.url, url));
      report.push({ url, result: "same", lessons });
    } else {
      await d.update(schema.sourceSnapshots).set({ hash, excerpt, checkedAt: now, changedAt: now }).where(eq(schema.sourceSnapshots.url, url));
      await openItems(lessons, url, "source_changed", summariseDiff(prev.excerpt, excerpt));
      report.push({ url, result: "changed", lessons });
    }
  }
  return report;
}

/** Sentences that appear in the new text and not in the old one, as a hint for the editor. */
export function summariseDiff(before: string, after: string): string {
  const split = (s: string) => s.split(/(?<=[.!?])\s+/).map((x) => x.trim()).filter((x) => x.length > 20);
  const old = new Set(split(before));
  const added = split(after).filter((x) => !old.has(x));
  if (!added.length) return "The page changed, but no new sentences were found in the first part of it. Read the page.";
  return `New or changed sentences (${added.length}):\n` + added.slice(0, 12).map((x) => `- ${x.slice(0, 300)}`).join("\n");
}

async function openItems(lessons: string[], url: string, kind: string, detail: string) {
  const d = await db();
  const open = await d.select().from(schema.reviewItems).where(eq(schema.reviewItems.status, "open"));
  for (const lessonId of lessons) {
    // One open item per lesson, page and kind: a page that stays down is not reported every day.
    if (open.some((i) => i.lessonId === lessonId && i.url === url && i.kind === kind)) continue;
    await d.insert(schema.reviewItems).values({ id: newId(), lessonId, url, kind, detail });
  }
}
