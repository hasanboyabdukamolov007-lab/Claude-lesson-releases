import { cookies } from "next/headers";
import { setUserLocale } from "@/lib/auth";
import { isLocale, LOCALE_COOKIE } from "@/lib/i18n";
import { json, sameOrigin } from "@/lib/http";
import { currentUser } from "@/lib/session";

export async function POST(req: Request) {
  if (!sameOrigin(req)) return json({ error: "forbidden" }, 403);
  const body = (await req.json().catch(() => null)) as { lang?: unknown } | null;
  if (!isLocale(body?.lang)) return json({ error: "invalid" }, 400);
  const jar = await cookies();
  jar.set(LOCALE_COOKIE, body.lang, { path: "/", maxAge: 365 * 86400, sameSite: "lax" });
  const user = await currentUser();
  if (user) await setUserLocale(user.id, body.lang);
  return json({ ok: true });
}
