import crypto from "node:crypto";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { hashPassword, newId, randomToken } from "./security";
import type { Locale } from "./i18n";
import { LICENSE_PUBLIC_KEY_PEM } from "./license-public-key";
import revokedFile from "../../content/license-revoked.json";

/**
 * The Windows app runs this same site on 127.0.0.1 for one learner.
 * Its launcher sets MAHORAT_DESKTOP=1 and a fresh MAHORAT_LAUNCH_TOKEN on every start.
 */
export const isDesktop = () => process.env.MAHORAT_DESKTOP === "1";

const DESKTOP_EMAIL = "learner@desktop.mahorat";

/** Constant-time check of the token the launcher passed to its own window. */
export function launchTokenOk(given: string | null): boolean {
  const expected = process.env.MAHORAT_LAUNCH_TOKEN;
  if (!isDesktop() || !expected || expected.length < 32 || !given) return false;
  const a = crypto.createHash("sha256").update(given).digest();
  const b = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(a, b);
}

const launch = globalThis as unknown as { __mahoratLaunchUsed?: string };

/**
 * The launch token opens one session, once: after the first success it is spent for the life of this server
 * process, so a token seen in a log or a URL is worthless. MAHORAT_LAUNCH_TOKEN_REUSE=1 keeps it reusable, for
 * development and test harnesses only; the Windows app never sets it.
 */
export function consumeLaunchToken(given: string | null): boolean {
  if (!launchTokenOk(given)) return false;
  if (process.env.MAHORAT_LAUNCH_TOKEN_REUSE === "1") return true;
  const expected = process.env.MAHORAT_LAUNCH_TOKEN as string;
  if (launch.__mahoratLaunchUsed === expected) return false;
  launch.__mahoratLaunchUsed = expected;
  return true;
}

/** Tests only: forget that the launch token was used. */
export function resetLaunchTokenForTests() {
  launch.__mahoratLaunchUsed = undefined;
}


/** The one local learner of this install, made on first start. */
export async function desktopUser(locale: Locale): Promise<string> {
  const d = await db();
  const [found] = await d.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, DESKTOP_EMAIL));
  if (found) return found.id;
  const id = newId();
  // Nobody signs in with this password: the launcher opens the session itself.
  await d.insert(schema.users).values({ id, email: DESKTOP_EMAIL, name: locale === "uz" ? "O‘quvchi" : "Learner", passwordHash: hashPassword(randomToken()), locale, createdAt: new Date() });
  return id;
}

/* ---------- Licenses ----------
 * A license is "MH1.<payload>.<signature>", both base64url. The payload is JSON signed with the
 * owner's Ed25519 private key (scripts/license.ts), which never ships. The app holds only the public key, built into
 * the code at build time (src/lib/license-public-key.ts, written by desktop/build-standalone.mjs), so it cannot be
 * swapped by editing a file in the install folder. Revoked license ids ship in content/license-revoked.json,
 * which is also bundled at build time.
 */
const Payload = z.object({
  id: z.string().min(6).max(64),
  name: z.string().max(120).optional(),
  plan: z.literal("pro"),
  exp: z.string().datetime().optional(),
});
export type LicensePayload = z.infer<typeof Payload>;

function parseKey(pem: string | null | undefined): crypto.KeyObject | null {
  if (!pem) return null;
  try {
    const key = crypto.createPublicKey(pem);
    return key.asymmetricKeyType === "ed25519" ? key : null;
  } catch {
    return null;
  }
}

/**
 * The owner's public key, as built into this copy. Only the test runner may set another one
 * (MAHORAT_LICENSE_PUBLIC_KEY under vitest), so a learner cannot point the app at a key of their own.
 */
export function licensePublicKey(): crypto.KeyObject | null {
  if (process.env.VITEST && process.env.MAHORAT_LICENSE_PUBLIC_KEY !== undefined) return parseKey(process.env.MAHORAT_LICENSE_PUBLIC_KEY);
  return parseKey(LICENSE_PUBLIC_KEY_PEM);
}

const RevokedFile = z.object({ revoked: z.array(z.string()) });
const revokedIds = new Set(RevokedFile.safeParse(revokedFile).data?.revoked ?? []);

/** True when the owner has revoked this license id (content/license-revoked.json, shipped with each update). */
export function isRevoked(id: string, list: ReadonlySet<string> = revokedIds): boolean {
  return list.has(id);
}

export type LicenseCheck = { ok: true; payload: LicensePayload } | { ok: false; reason: "not_configured" | "invalid" | "expired" | "revoked" };

export function verifyLicense(raw: string, key = licensePublicKey(), now = new Date(), revoked: ReadonlySet<string> = revokedIds): LicenseCheck {
  if (!key) return { ok: false, reason: "not_configured" };
  const parts = raw.replace(/\s+/g, "").split(".");
  if (parts.length !== 3 || parts[0] !== "MH1") return { ok: false, reason: "invalid" };
  const [, body, sig] = parts;
  let good = false;
  try {
    good = crypto.verify(null, Buffer.from(`MH1.${body}`), key, Buffer.from(sig, "base64url"));
  } catch {
    good = false;
  }
  if (!good) return { ok: false, reason: "invalid" };
  let payload: LicensePayload;
  try {
    const parsed = Payload.safeParse(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
    if (!parsed.success) return { ok: false, reason: "invalid" };
    payload = parsed.data;
  } catch {
    return { ok: false, reason: "invalid" };
  }
  if (isRevoked(payload.id, revoked)) return { ok: false, reason: "revoked" };
  if (payload.exp && new Date(payload.exp) <= now) return { ok: false, reason: "expired" };
  return { ok: true, payload };
}

/** Signs a payload. Used only by the owner's script and by tests. */
export function signLicense(payload: LicensePayload, privateKey: crypto.KeyObject): string {
  const body = Buffer.from(JSON.stringify(Payload.parse(payload))).toString("base64url");
  const sig = crypto.sign(null, Buffer.from(`MH1.${body}`), privateKey).toString("base64url");
  return `MH1.${body}.${sig}`;
}

const NO_END = new Date("2099-12-31T00:00:00Z");

export async function activateLicense(userId: string, raw: string): Promise<LicenseCheck> {
  const check = verifyLicense(raw);
  if (!check.ok) return check;
  const d = await db();
  const now = new Date();
  const row = {
    userId,
    provider: "license",
    providerRef: check.payload.id,
    holder: check.payload.name ?? null,
    status: "active",
    currentPeriodEnd: check.payload.exp ? new Date(check.payload.exp) : NO_END,
  };
  await d
    .insert(schema.subscriptions)
    .values({ id: newId(), plan: "pro", ...row })
    .onConflictDoUpdate({
      target: [schema.subscriptions.provider, schema.subscriptions.providerRef],
      set: { userId, holder: row.holder, status: "active", currentPeriodEnd: row.currentPeriodEnd, updatedAt: now },
    });
  return check;
}

/**
 * Ends Pro from any activated license the owner has since revoked. Runs on every launch of the Windows app
 * (/desktop/start) and before the Account page shows the license.
 */
export async function enforceLicenseRevocations(userId: string, revoked: ReadonlySet<string> = revokedIds): Promise<number> {
  if (!revoked.size) return 0;
  const d = await db();
  const rows = await d
    .update(schema.subscriptions)
    .set({ status: "canceled", updatedAt: new Date() })
    .where(
      and(
        eq(schema.subscriptions.userId, userId),
        eq(schema.subscriptions.provider, "license"),
        eq(schema.subscriptions.status, "active"),
        inArray(schema.subscriptions.providerRef, [...revoked]),
      ),
    )
    .returning({ id: schema.subscriptions.id });
  return rows.length;
}

export type LicenseInfo = {
  /** The buyer's name from the signed license, if it has one. `holder` is the same value. */
  name: string | undefined;
  holder: string | null;
  /** When the license ends; null for a license with no end date. */
  expires: Date | null;
  /** The license id (lic_…), to quote to the seller for support. */
  id: string;
  /** Days left before it ends (null without an end date), for a renewal reminder. */
  daysLeft: number | null;
};

/**
 * The learner's active license, for the Account page ("Litsenziya egasi: {name}", "{date}gacha").
 * Call it as `await licenseInfo(userId)`; it returns null when no license is active (none activated, expired or
 * revoked). It also ends Pro from any license on the shipped revocation list before answering.
 */
export async function licenseInfo(userId: string, now = new Date()): Promise<LicenseInfo | null> {
  await enforceLicenseRevocations(userId);
  const d = await db();
  const rows = await d
    .select()
    .from(schema.subscriptions)
    .where(and(eq(schema.subscriptions.userId, userId), eq(schema.subscriptions.provider, "license"), eq(schema.subscriptions.status, "active")))
    .orderBy(desc(schema.subscriptions.currentPeriodEnd));
  const row = rows.find((r) => r.currentPeriodEnd > now);
  if (!row) return null;
  const forever = row.currentPeriodEnd.getTime() >= NO_END.getTime();
  return {
    name: row.holder ?? undefined,
    holder: row.holder,
    expires: forever ? null : row.currentPeriodEnd,
    id: row.providerRef ?? "",
    daysLeft: forever ? null : Math.max(0, Math.ceil((row.currentPeriodEnd.getTime() - now.getTime()) / 86400_000)),
  };
}
