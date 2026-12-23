import { NextResponse, type NextRequest } from "next/server";
import { createSession, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { consumeLaunchToken, desktopUser, enforceLicenseRevocations, isDesktop, launchTokenOk } from "@/lib/desktop";
import { currentLocale, currentUser } from "@/lib/session";

export const dynamic = "force-dynamic";

const toLearn = () => {
  // A relative Location keeps the browser on the exact host it used (127.0.0.1), where the cookie lives.
  const res = new NextResponse(null, { status: 303, headers: { Location: "/learn" } });
  res.headers.set("Cache-Control", "no-store");
  return res;
};

/**
 * The Windows app's first page: opens the local learner's session with the one-time launch token, then shows the
 * lessons. A second visit with the spent token only continues an existing session; it never opens a new one.
 */
export async function GET(req: NextRequest) {
  if (!isDesktop()) return new NextResponse("Not found", { status: 404 });
  const given = req.nextUrl.searchParams.get("t");
  if (!consumeLaunchToken(given)) {
    // The same window reloading its start page: keep the session it already has.
    if (launchTokenOk(given) && (await currentUser())) return toLearn();
    return new NextResponse("Not found", { status: 404 });
  }
  const userId = await desktopUser(await currentLocale());
  await enforceLicenseRevocations(userId);
  const token = await createSession(userId);
  const res = toLearn();
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
  return res;
}
