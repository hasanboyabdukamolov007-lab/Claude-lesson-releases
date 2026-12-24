import { createHash } from "node:crypto";

const UZ_MONTHS = ["yanvar", "fevral", "mart", "aprel", "may", "iyun", "iyul", "avgust", "sentabr", "oktabr", "noyabr", "dekabr"];

/**
 * A long date as readers write it: "2027-yil 17-yanvar" in Uzbek (so "{date}gacha" reads
 * "2027-yil 17-yanvargacha"), and the locale's own long form elsewhere.
 */
export function longDate(d: Date, locale: string, timeZone = "Asia/Tashkent"): string {
  if (locale === "uz") {
    const parts = new Intl.DateTimeFormat("en-US", { timeZone, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(d);
    const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
    return `${get("year")}-yil ${get("day")}-${UZ_MONTHS[get("month") - 1]}`;
  }
  return new Intl.DateTimeFormat(locale, { dateStyle: "long", timeZone }).format(d);
}

/** A date far enough ahead that it means "no end" (licenses without an expiry are stored with it). */
export const isOpenEnded = (d: Date | null | undefined) => !d || d.getUTCFullYear() >= 2090;

/** A stable reference number for a learner's completion, e.g. "MH-3F9A-C21B", to quote to the seller. */
export function certNumber(userId: string, when: Date): string {
  const h = createHash("sha256").update(`${userId}|${when.toISOString().slice(0, 10)}`).digest("hex").slice(0, 8).toUpperCase();
  return `MH-${h.slice(0, 4)}-${h.slice(4)}`;
}
