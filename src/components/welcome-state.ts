import { cookies } from "next/headers";
import type { PublicUser } from "@/lib/auth";
import { isDesktop } from "@/lib/desktop";

/** Set once the learner has seen the first-run welcome in the Windows app. */
export const WELCOME_COOKIE = "mh_welcome";

/**
 * The Windows app shows its welcome screen once, before the first lesson.
 * A learner who already has progress (an install from before the welcome existed) never sees it.
 */
export async function needsWelcome(user: PublicUser | null, progressRows: number): Promise<boolean> {
  if (!isDesktop() || !user || progressRows > 0) return false;
  const jar = await cookies();
  return jar.get(WELCOME_COOKIE)?.value !== "1";
}

/** The name the app gives the local learner before they enter their own. */
export const DEFAULT_NAMES = new Set(["O‘quvchi", "Oʻquvchi", "O'quvchi", "Learner"]);
export const hasOwnName = (name: string | undefined) => Boolean(name && !DEFAULT_NAMES.has(name.trim()));

/** Letters, marks, spaces, apostrophes and hyphens only: the name is printed on the certificate. */
export function cleanName(raw: unknown): string {
  return String(raw ?? "")
    .normalize("NFC")
    .replace(/[^\p{L}\p{M}\s'ʻʼ‘’.-]/gu, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 60);
}
