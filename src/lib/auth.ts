import { and, eq, gt, lt } from "drizzle-orm";
import { z } from "zod";
import { db, schema } from "@/db";
import { burnPasswordCheck, hashPassword, newId, randomToken, sha256, verifyPassword } from "./security";
import { hit } from "./rate-limit";
import { isLocale, type Locale } from "./i18n";

export const SESSION_COOKIE = "mh_session";
export const SESSION_DAYS = 30;

export const SignupInput = z.object({
  name: z.string().trim().min(1).max(80),
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(10).max(200),
});

export type User = typeof schema.users.$inferSelect;
export type PublicUser = Pick<User, "id" | "email" | "name" | "locale">;

export type AuthError = "invalid_input" | "email_taken" | "bad_credentials" | "too_many_attempts";
export type AuthResult = { ok: true; user: PublicUser; token: string } | { ok: false; error: AuthError };

function publicUser(u: User): PublicUser {
  return { id: u.id, email: u.email, name: u.name, locale: u.locale };
}

export async function createSession(userId: string): Promise<string> {
  const d = await db();
  const token = randomToken();
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 86400_000);
  await d.insert(schema.sessions).values({ id: sha256(token), userId, expiresAt });
  // Opportunistic clean-up of this user's expired sessions.
  await d.delete(schema.sessions).where(and(eq(schema.sessions.userId, userId), lt(schema.sessions.expiresAt, new Date())));
  return token;
}

/** Sign-ups an hour for the whole site when no trusted proxy is configured (SIGNUP_SITE_LIMIT, default 200). */
export const SIGNUP_SITE_LIMIT = () => Number(process.env.SIGNUP_SITE_LIMIT || 200);
const siteWideCeiling = () => !(Number(process.env.TRUST_PROXY_HOPS || 0) > 0);

export async function signUp(input: unknown, locale: Locale, clientKey: string): Promise<AuthResult> {
  // The Windows app has one local learner, opened by its launcher: no accounts are made or signed in to there.
  if (process.env.MAHORAT_DESKTOP === "1") return { ok: false, error: "invalid_input" };
  const parsed = SignupInput.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid_input" };
  if (!(await hit(`signup:${clientKey}`, 10, 3600))) return { ok: false, error: "too_many_attempts" };
  // Without a trusted proxy, per-browser keys come from cookies a script can mint: a site-wide ceiling stops floods.
  if (siteWideCeiling() && !(await hit("signup:site", SIGNUP_SITE_LIMIT(), 3600))) return { ok: false, error: "too_many_attempts" };
  const d = await db();
  const { name, email, password } = parsed.data;
  const existing = await d.select({ id: schema.users.id }).from(schema.users).where(eq(schema.users.email, email));
  if (existing.length) return { ok: false, error: "email_taken" };
  const user: User = { id: newId(), email, name, passwordHash: hashPassword(password), locale, createdAt: new Date() };
  try {
    await d.insert(schema.users).values(user);
  } catch {
    return { ok: false, error: "email_taken" }; // lost a race on the unique index
  }
  return { ok: true, user: publicUser(user), token: await createSession(user.id) };
}

export async function signIn(emailRaw: unknown, password: unknown, clientKey: string): Promise<AuthResult> {
  if (process.env.MAHORAT_DESKTOP === "1") return { ok: false, error: "invalid_input" };
  if (typeof emailRaw !== "string" || typeof password !== "string" || !password) return { ok: false, error: "invalid_input" };
  const email = emailRaw.trim().toLowerCase();
  if (!(await hit(`signin:${clientKey}`, 20, 900)) || !(await hit(`signin:${email}`, 8, 900))) {
    return { ok: false, error: "too_many_attempts" };
  }
  const d = await db();
  const [user] = await d.select().from(schema.users).where(eq(schema.users.email, email));
  if (!user) {
    burnPasswordCheck(password);
    return { ok: false, error: "bad_credentials" };
  }
  if (!verifyPassword(password, user.passwordHash)) return { ok: false, error: "bad_credentials" };
  return { ok: true, user: publicUser(user), token: await createSession(user.id) };
}

export async function userForToken(token: string | undefined): Promise<PublicUser | null> {
  if (!token) return null;
  const d = await db();
  const rows = await d
    .select({ user: schema.users })
    .from(schema.sessions)
    .innerJoin(schema.users, eq(schema.sessions.userId, schema.users.id))
    .where(and(eq(schema.sessions.id, sha256(token)), gt(schema.sessions.expiresAt, new Date())));
  return rows[0] ? publicUser(rows[0].user) : null;
}

export async function endSession(token: string | undefined) {
  if (!token) return;
  const d = await db();
  await d.delete(schema.sessions).where(eq(schema.sessions.id, sha256(token)));
}

export async function setUserLocale(userId: string, locale: string) {
  if (!isLocale(locale)) return;
  const d = await db();
  await d.update(schema.users).set({ locale }).where(eq(schema.users.id, userId));
}

export function isAdmin(user: PublicUser | null): boolean {
  if (!user) return false;
  const list = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim().toLowerCase()).filter(Boolean);
  return list.includes(user.email);
}
