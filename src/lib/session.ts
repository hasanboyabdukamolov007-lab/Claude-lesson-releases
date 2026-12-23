import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, userForToken, type PublicUser } from "./auth";
import { LOCALE_COOKIE, negotiate, type Locale } from "./i18n";

export async function currentUser(): Promise<PublicUser | null> {
  const jar = await cookies();
  return userForToken(jar.get(SESSION_COOKIE)?.value);
}

export async function requireUser(next: string): Promise<PublicUser> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

export async function setSessionCookie(token: string) {
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    // The Windows app serves plain http on 127.0.0.1, where a Secure cookie would not be sent back.
    secure: process.env.NODE_ENV === "production" && process.env.MAHORAT_DESKTOP !== "1",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

export async function clearSessionCookie() {
  const jar = await cookies();
  jar.delete(SESSION_COOKIE);
}

export async function currentLocale(): Promise<Locale> {
  const jar = await cookies();
  const h = await headers();
  // The Windows app opens in Uzbek until the learner picks another language; Windows itself is often set to Russian or English.
  const accept = process.env.MAHORAT_DESKTOP === "1" ? null : h.get("accept-language");
  return negotiate(jar.get(LOCALE_COOKIE)?.value, accept);
}

/** A key for rate limits: the client address as the proxy reports it. */
export async function clientKey(): Promise<string> {
  const h = await headers();
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "local").trim();
}

/** Only accept a redirect target that stays on this site. */
export function safeNext(next: unknown, fallback = "/learn"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
