import { NextResponse, type NextRequest } from "next/server";
import { createSession, SESSION_COOKIE, SESSION_DAYS } from "@/lib/auth";
import { desktopUser, isDesktop, launchTokenOk } from "@/lib/desktop";
import { currentLocale } from "@/lib/session";

export const dynamic = "force-dynamic";

/** The Windows app's first page: opens the local learner's session, then shows the lessons. */
export async function GET(req: NextRequest) {
  if (!isDesktop() || !launchTokenOk(req.nextUrl.searchParams.get("t"))) {
    return new NextResponse("Not found", { status: 404 });
  }
  const userId = await desktopUser(await currentLocale());
  const token = await createSession(userId);
  // A relative Location keeps the browser on the exact host it used (127.0.0.1), where the cookie lives.
  const res = new NextResponse(null, { status: 303, headers: { Location: "/learn" } });
  res.headers.set("Cache-Control", "no-store");
  res.cookies.set(SESSION_COOKIE, token, { httpOnly: true, secure: false, sameSite: "lax", path: "/", maxAge: SESSION_DAYS * 86400 });
  return res;
}
