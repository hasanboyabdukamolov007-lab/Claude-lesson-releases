import * as desktop from "@/lib/desktop";
import { isOpenEnded } from "@/components/format";

/** What the Account page shows about the active license: who it was issued to, when it ends and its id. */
export type LicenseView = { holder: string | null; expires: Date | null; id: string; daysLeft: number | null };

type Info = { holder?: unknown; expires?: unknown; id?: unknown; daysLeft?: unknown };

/** Whole days from `now` until `end`, rounded up; null when there is no end. */
export function daysUntil(end: Date | null, now = new Date()): number | null {
  if (isOpenEnded(end)) return null;
  return Math.max(0, Math.ceil((end!.getTime() - now.getTime()) / 86400_000));
}

/** Show the renewal reminder this many days before a license ends. */
export const RENEW_DAYS = 14;

/**
 * Reads the license through lib/desktop's licenseInfo(userId) → { holder, expires, id, daysLeft }, added by the
 * licensing fix. While a copy of the code lacks that helper, or it gives nothing, the page falls back to the
 * subscription's end date (which license activation already stores) and shows no holder name.
 * Once licenseInfo is in lib/desktop on main, this whole file can become a direct call to it.
 */
export async function licenseView(userId: string, fallbackEnd: Date | null, now = new Date()): Promise<LicenseView> {
  const fn = (desktop as unknown as Record<string, unknown>).licenseInfo;
  if (typeof fn === "function") {
    try {
      const r = ((await (fn as (id: string) => Promise<Info | null>)(userId)) ?? null) as Info | null;
      if (r && typeof r === "object") {
        const expires = r.expires instanceof Date && !Number.isNaN(r.expires.getTime()) ? r.expires : null;
        return {
          holder: typeof r.holder === "string" && r.holder.trim() ? r.holder.trim() : null,
          expires,
          id: typeof r.id === "string" ? r.id : "",
          daysLeft: typeof r.daysLeft === "number" ? r.daysLeft : daysUntil(expires, now),
        };
      }
    } catch {
      /* fall back below */
    }
  }
  return { holder: null, expires: fallbackEnd, id: "", daysLeft: daysUntil(fallbackEnd, now) };
}
