import { cookies } from "next/headers";
import { setUserLocale } from "@/lib/auth";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { BODY_LIMITS, fail, json, readJson, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return fail("forbidden", 403);
  const read = await readJson(req, BODY_LIMITS.small);
  if (!read.ok) return read.response;
  const body = read.data as { lang?: unknown } | null;
  if (!isLocale(body?.lang)) return fail("invalid", 400);
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, body.lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  const user = await currentUser();
  if (user) await setUserLocale(user.id, body.lang);
  return json({ ok: true });
}
