import { NextResponse, type NextRequest } from "next/server";
import { desktopHostOk, desktopRedirect } from "@/lib/desktop-host";

/**
 * Runs before every request. In the Windows app (MAHORAT_DESKTOP=1) it:
 *  - refuses any Host other than the app's own 127.0.0.1:<port> (or localhost:<port>), so a web page that rebinds
 *    its DNS name to 127.0.0.1 cannot talk to the local server;
 *  - sends /login and /signup to the lessons: the app has one local learner and no accounts
 *    (lib/auth.ts also refuses sign-up and sign-in there, whatever page an action is posted to).
 * On the website it does nothing.
 */
export function proxy(req: NextRequest) {
  if (process.env.MAHORAT_DESKTOP !== "1") return NextResponse.next();
  if (!desktopHostOk(req.headers.get("host"))) {
    return new NextResponse("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  const to = desktopRedirect(req.nextUrl.pathname);
  if (to) {
    // An absolute URL is required here; the Host it is built from was checked just above.
    const url = req.nextUrl.clone();
    url.pathname = to;
    url.search = "";
    const res = NextResponse.redirect(url, 307);
    res.headers.set("Cache-Control", "no-store");
    return res;
  }
  return NextResponse.next();
}
