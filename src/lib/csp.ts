import crypto from "node:crypto";

/** A fresh, unguessable nonce for one response. */
export const newNonce = () => crypto.randomBytes(16).toString("base64");

/**
 * Content-Security-Policy for every page, built per request by proxy.ts.
 *  - Scripts: only those carrying this response's nonce, and what they load ('strict-dynamic'). No 'unsafe-inline':
 *    an injected inline script cannot run. 'self' stays for old browsers that do not know 'strict-dynamic'.
 *    Development also needs 'unsafe-eval' (React's dev tools).
 *  - Everything else loads from the app itself: styles, fonts (bundled), images (plus data:/blob: used by the
 *    stylesheet and the 3D teacher), and every fetch (connect-src 'self': Claude is called by the server, never by
 *    the browser). Lesson videos and their caption tracks may come from https hosts (<video>, never an iframe).
 *  - Forms post only to the app itself or to Stripe Checkout; frames, plugins and <base> tricks stay blocked.
 *  - upgrade-insecure-requests and HSTS (next.config.ts) on the website only: the Windows app is plain http on
 *    127.0.0.1.
 */
export function contentSecurityPolicy(nonce: string, opts: { dev?: boolean; desktop?: boolean } = {}): string {
  const dev = opts.dev ?? false;
  const desktop = opts.desktop ?? process.env.MAHORAT_DESKTOP === "1";
  return [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "font-src 'self' data:",
    `connect-src 'self'${dev ? " ws: wss:" : ""}`,
    "media-src 'self' blob: https:",
    "worker-src 'self'",
    "frame-src 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https://checkout.stripe.com",
    "frame-ancestors 'none'",
    ...(dev || desktop ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");
}
