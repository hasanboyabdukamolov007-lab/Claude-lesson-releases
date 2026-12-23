import * as desktop from "@/lib/desktop";

/** What the Account page shows about the active license: who it was issued to and when it ends. */
export type LicenseView = { name?: string; expires: Date | null };

/**
 * Reads the license holder's name and expiry through lib/desktop's licenseInfo() once that helper exists
 * (it is added by the desktop/licensing fixer). Until then, and whenever it gives nothing, it falls back to
 * the subscription's end date, which the license activation already stores, and shows no name.
 */
export async function licenseView(userId: string, fallbackEnd: Date | null): Promise<LicenseView> {
  const fn = (desktop as unknown as Record<string, unknown>).licenseInfo;
  if (typeof fn === "function") {
    try {
      const r = (await (fn as (id: string) => unknown)(userId)) as Record<string, unknown> | null | undefined;
      if (r && typeof r === "object") {
        const payload = (r.payload && typeof r.payload === "object" ? r.payload : r) as Record<string, unknown>;
        const name = typeof payload.name === "string" && payload.name.trim() ? payload.name.trim() : undefined;
        const rawExp = payload.exp ?? payload.expires ?? payload.expiresAt;
        const exp = rawExp instanceof Date ? rawExp : typeof rawExp === "string" ? new Date(rawExp) : null;
        return { name, expires: exp && !Number.isNaN(exp.getTime()) ? exp : rawExp === undefined ? fallbackEnd : null };
      }
    } catch {
      /* fall back below */
    }
  }
  return { expires: fallbackEnd };
}
