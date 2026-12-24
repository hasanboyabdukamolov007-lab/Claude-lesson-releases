import { NextResponse, type NextRequest } from "next/server";
import { desktopHostOk, desktopRedirect } from "@/lib/desktop-host";
import { contentSecurityPolicy, newNonce } from "@/lib/csp";
import { newVisitorCookie, VISITOR_COOKIE, visitorId } from "@/lib/visitor";

/**
 * Runs before every request.
 *
 * Everywhere: a fresh nonce per request and a Content-Security-Policy that allows only scripts carrying it (plus
 * what they load, 'strict-dynamic'), so no inline script without the nonce can run. Next reads the policy from the
 * request headers and puts the nonce on its own scripts (every page is rendered per request).
 *
 * In the Windows app (MAHORAT_DESKTOP=1) it also:
 *  - refuses any Host other than the app's own 127.0.0.1:<port> (or localhost:<port>), so a web page that rebinds
 *    its DNS name to 127.0.0.1 cannot talk to the local server;
 *  - sends /login and /signup to the lessons: the app has one local learner and no accounts
 *    (lib/auth.ts also refuses sign-up and sign-in there, whatever page an action is posted to).
 *
 * On the website it also gives each browser a signed visitor cookie (lib/visitor.ts), used only as a rate-limit key
 * when no trusted proxy reports client addresses.
 */
export function proxy(req: NextRequest) {
  const desktop = process.env.MAHORAT_DESKTOP === "1";
  if (desktop) {
    const host = req.headers.get("host");
    if (!desktopHostOk(host)) {
      return new NextResponse("Forbidden", { status: 403, headers: { "content-type": "text/plain; charset=utf-8" } });
    }
    const to = desktopRedirect(req.nextUrl.pathname);
    if (to) {
      // An absolute URL is required here. It is built from the Host header, checked just above, and not from
      // req.nextUrl, which can rename 127.0.0.1 to localhost: the session cookie lives on the exact host.
      const res = NextResponse.redirect(new URL(to, `http://${host}`), 307);
      res.headers.set("Cache-Control", "no-store");
      return res;
    }
  }

  const nonce = newNonce();
  const csp = contentSecurityPolicy(nonce, { dev: process.env.NODE_ENV === "development", desktop });
  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);

  if (!desktop && !visitorId(req.cookies.get(VISITOR_COOKIE)?.value)) {
    res.cookies.set(VISITOR_COOKIE, newVisitorCookie(), {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 365 * 86400,
    });
  }
  return res;
}
