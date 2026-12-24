import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { SESSION_COOKIE, SESSION_DAYS, userForToken, type PublicUser } from "./auth";
import { LOCALE_COOKIE, negotiate, type Locale } from "./i18n";
import { SHARED_VISITOR_KEY, VISITOR_COOKIE, visitorId } from "./visitor";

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

/**
 * How many reverse proxies in front of the site add themselves to X-Forwarded-For (TRUST_PROXY_HOPS, default 0).
 * Forwarding headers are trusted only when this is set: anyone can send them, so trusting them by default would let
 * a client pick its own rate-limit key or Host.
 */
export function trustedProxyHops(): number {
  const n = Number(process.env.TRUST_PROXY_HOPS || 0);
  return Number.isInteger(n) && n > 0 && n < 10 ? n : 0;
}

/** The client address as the trusted proxy saw it, from a raw X-Forwarded-For value. */
export function forwardedClient(xff: string | null, hops = trustedProxyHops()): string | null {
  if (!hops || !xff) return null;
  const list = xff.split(",").map((x) => x.trim()).filter(Boolean);
  return list.length >= hops ? list[list.length - hops] : null;
}

let warnedNoProxy = false;

/**
 * A key for rate limits, from the most trustworthy source available:
 *  - behind a configured proxy (TRUST_PROXY_HOPS): the client address the proxy reports;
 *  - in the Windows app: one key, because it has one learner;
 *  - otherwise (a website with no proxy configured): the browser's signed visitor cookie ("vid:<id>"), so one
 *    visitor's attempts never lock everyone else out. A request without a valid cookie (a script that drops
 *    cookies) shares the key "nocookie"; real browsers always have the cookie from the page that holds the form, so
 *    only such scripts share it. Routes that matter (sign-up) also keep a site-wide ceiling in this mode.
 * Production websites should still set TRUST_PROXY_HOPS: a script can mint new cookies, but not new addresses.
 */
export async function clientKey(): Promise<string> {
  const h = await headers();
  if (trustedProxyHops()) {
    const ip = forwardedClient(h.get("x-forwarded-for")) ?? h.get("x-real-ip")?.trim();
    if (ip) return `ip:${ip}`;
  }
  if (process.env.MAHORAT_DESKTOP === "1") return "desktop";
  if (!warnedNoProxy && process.env.NODE_ENV === "production") {
    warnedNoProxy = true;
    console.warn("TRUST_PROXY_HOPS is not set: rate limits fall back to per-browser cookies. Set it to the number of proxies in front of the site.");
  }
  const jar = await cookies();
  const id = visitorId(jar.get(VISITOR_COOKIE)?.value);
  return id ? `vid:${id}` : SHARED_VISITOR_KEY;
}

/** True when rate-limit keys come only from cookies (a website with no trusted proxy configured). */
export const cookieKeyedLimits = () => !trustedProxyHops() && process.env.MAHORAT_DESKTOP !== "1";

/** Only accept a redirect target that stays on this site. */
export function safeNext(next: unknown, fallback = "/learn"): string {
  return typeof next === "string" && next.startsWith("/") && !next.startsWith("//") && !next.startsWith("/\\") ? next : fallback;
}
