import type Anthropic from "@anthropic-ai/sdk";
import { and, eq } from "drizzle-orm";
import { db, schema } from "@/db";
import type { Check } from "./content-schema";
import { claudeErrorCode, claudeFor, ownKeyClient, recordUsage, reviewLab } from "./claude";
import { hit } from "./rate-limit";
import { sha256 } from "./security";

/**
 * Claude checks for labs (a lab's optional `claudeCheck`). After a pasted text passes the structural checks, Claude
 * scores it against the lab's criteria; below minScore the lab is not passed. The learner's own key pays, so:
 *  - a verdict is stored by the SHA-256 of the text and the criteria: the same text is never sent twice, and
 *    finishing the lesson (/api/progress) reuses the verdict the learner already saw;
 *  - LAB_CHECK_DAILY_LIMIT (default 30) new checks a learner a day, and the per-minute AI limit shared with Ustoz;
 *  - each call has a short timeout, one retry, a small output budget and the request's cancel signal.
 * On the website the platform's key is used for this only when LAB_CHECK_PLATFORM=1 (then the platform's daily
 * fair-use limits apply as well). When Claude cannot check (no key, the limit, an error), the structural checks
 * decide and the answer says Claude did not check: { checked: false, reason }.
 */

type Lab = Extract<Check, { kind: "lab" }>;

export type ClaudeCheckInfo =
  | { checked: true; score: number; passed: boolean; feedback: string }
  | { checked: false; reason: "no_key" | "error" | "limit" };

export const LAB_CHECK_DAILY_LIMIT = () => {
  const n = Number(process.env.LAB_CHECK_DAILY_LIMIT || 30);
  return Number.isFinite(n) && n >= 0 ? n : 30;
};

const today = () => new Date().toISOString().slice(0, 10);

/** The cache key of a verdict: the text and everything the verdict depends on. */
export function reviewHash(check: Lab, text: string): string {
  return sha256(JSON.stringify({ c: check.claudeCheck?.criteria ?? [], m: check.claudeCheck?.minScore ?? 0, q: check.q, t: text }));
}

async function storedVerdict(userId: string, lessonId: string, idx: number, hash: string): Promise<ClaudeCheckInfo | null> {
  const d = await db();
  const [row] = await d
    .select()
    .from(schema.labReviews)
    .where(and(eq(schema.labReviews.userId, userId), eq(schema.labReviews.lessonId, lessonId), eq(schema.labReviews.idx, idx), eq(schema.labReviews.textHash, hash)));
  return row ? { checked: true, score: row.score, passed: row.passed === 1, feedback: row.feedback } : null;
}

async function clientFor(userId: string, pro: boolean): Promise<{ client: Anthropic; platform: boolean } | null> {
  const own = await ownKeyClient(userId);
  if (own) return { client: own, platform: false };
  if (process.env.LAB_CHECK_PLATFORM !== "1") return null;
  const access = await claudeFor(userId, { pro });
  return access.ok && access.source === "platform" ? { client: access.client, platform: true } : null;
}

/**
 * Claude's verdict on a lab text that already passed the structural checks, or why there is none. Returns null for a
 * lab without `claudeCheck`, or for a visitor who is not signed in (then reason "no_key").
 */
export async function labClaudeVerdict(args: {
  userId: string | undefined;
  lessonId: string;
  index: number;
  check: Lab;
  text: string;
  locale: string;
  pro?: boolean;
  signal?: AbortSignal;
}): Promise<ClaudeCheckInfo | null> {
  const { userId, lessonId, index, check, text } = args;
  const cc = check.claudeCheck;
  if (!cc) return null;
  if (!userId) return { checked: false, reason: "no_key" };
  const hash = reviewHash(check, text);
  const cached = await storedVerdict(userId, lessonId, index, hash);
  if (cached) return cached;
  const access = await clientFor(userId, args.pro ?? false);
  if (!access) return { checked: false, reason: "no_key" };
  if (!(await hit(`ai:${userId}`, 10, 60)) || !(await hit(`labcheck:${userId}:${today()}`, LAB_CHECK_DAILY_LIMIT(), 86400))) {
    return { checked: false, reason: "limit" };
  }
  try {
    const res = await reviewLab(
      access.client,
      { task: check.q, steps: check.steps, criteria: cc.criteria, minScore: cc.minScore, text, locale: args.locale, who: check.who ?? "claude" },
      args.signal,
    );
    if (access.platform) await recordUsage(userId, res.ok ? res.usage : null);
    if (!res.ok) return { checked: false, reason: "error" };
    const d = await db();
    await d
      .insert(schema.labReviews)
      .values({ userId, lessonId, idx: index, textHash: hash, score: res.score, passed: res.passed ? 1 : 0, feedback: res.feedback })
      .onConflictDoNothing();
    return { checked: true, score: res.score, passed: res.passed, feedback: res.feedback };
  } catch (e) {
    console.error("lab check failed:", claudeErrorCode(e), e instanceof Error ? e.message : e);
    return { checked: false, reason: "error" };
  }
}
