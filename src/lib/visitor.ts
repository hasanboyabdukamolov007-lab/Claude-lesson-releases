import { hmacHex, randomToken, safeEqual } from "./security";

/**
 * The visitor cookie: a random id and its HMAC ("<id>.<mac>"), set by proxy.ts on the first page a browser loads
 * on the website. It is not a login and carries nothing about the person; it only gives each browser its own
 * rate-limit bucket when no trusted proxy reports client addresses.
 */
export const VISITOR_COOKIE = "mh_vid";
export const SHARED_VISITOR_KEY = "nocookie";

export function newVisitorCookie(): string {
  const id = randomToken(16);
  return `${id}.${hmacHex(`visitor:v1:${id}`).slice(0, 32)}`;
}

/** The visitor id in a cookie value, or null when it is missing or its HMAC does not match (a made-up value). */
export function visitorId(value: string | undefined | null): string | null {
  if (!value) return null;
  const [id, mac, extra] = value.split(".");
  if (!id || !mac || extra !== undefined || !/^[\w-]{16,64}$/.test(id)) return null;
  return safeEqual(mac, hmacHex(`visitor:v1:${id}`).slice(0, 32)) ? id : null;
}

