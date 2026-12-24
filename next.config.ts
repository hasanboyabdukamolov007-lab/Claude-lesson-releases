import type { NextConfig } from "next";

const dev = process.env.NODE_ENV === "development";

/**
 * Content-Security-Policy for every page. Everything loads from the app itself: scripts, styles, fonts (bundled
 * with @fontsource), images (plus data: URLs used by the stylesheet's patterns) and every fetch (connect-src 'self',
 * so nothing on a page can send data elsewhere; Claude is called by the server, never by the browser). Lesson
 * videos and their caption tracks may come from https hosts (<video>, never an iframe, so frames stay blocked).
 * 'unsafe-inline' for scripts is needed for Next's inline bootstrap scripts without per-request nonces; external
 * scripts, plugins (object-src), <base> tricks and framing stay blocked. Development also needs 'unsafe-eval'.
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? " ws: wss:" : ""}`,
  "media-src 'self' blob: https:",
  "worker-src 'self'",
  "frame-src 'none'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https:",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
];

const config: NextConfig = {
  // The Windows app ships a self-contained server (see desktop/). The website build is unchanged.
  output: process.env.MAHORAT_STANDALONE === "1" ? "standalone" : undefined,
  serverExternalPackages: ["@electric-sql/pglite"],
  poweredByHeader: false,
  // No next/image in the app: skip the image optimizer, so sharp/libvips need not ship in the Windows app.
  images: { unoptimized: true },
  outputFileTracingExcludes: { "*": ["node_modules/@img/**", "node_modules/sharp/**", "**/*.map"] },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default config;
