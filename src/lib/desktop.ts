import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { upsertProviderSubscription } from "./billing";
import { hashPassword, newId, randomToken } from "./security";
import type { Locale } from "./i18n";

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
 * owner's Ed25519 private key (scripts/license.ts), which never ships. The app holds only the public key.
 */
const Payload = z.object({
  id: z.string().min(6).max(64),
  name: z.string().max(120).optional(),
  plan: z.literal("pro"),
  exp: z.string().datetime().optional(),
});
export type LicensePayload = z.infer<typeof Payload>;

export function licensePublicKey(): crypto.KeyObject | null {
  const pem = process.env.MAHORAT_LICENSE_PUBLIC_KEY || readIfExists(path.join(process.cwd(), "content", "license-public.pem"));
  if (!pem) return null;
  try {
    const key = crypto.createPublicKey(pem);
    return key.asymmetricKeyType === "ed25519" ? key : null;
  } catch {
    return null;
  }
}

function readIfExists(file: string): string | null {
  return fs.existsSync(file) ? fs.readFileSync(file, "utf8") : null;
}

export type LicenseCheck = { ok: true; payload: LicensePayload } | { ok: false; reason: "not_configured" | "invalid" | "expired" };

export function verifyLicense(raw: string, key = licensePublicKey(), now = new Date()): LicenseCheck {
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
  await upsertProviderSubscription({
    userId,
    provider: "license",
    providerRef: check.payload.id,
    status: "active",
    currentPeriodEnd: check.payload.exp ? new Date(check.payload.exp) : NO_END,
  });
  return check;
}
