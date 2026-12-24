import type { NextConfig } from "next";

/**
 * Security headers for every response. The Content-Security-Policy is not here: it carries a fresh nonce per request,
 * so src/proxy.ts sets it (see src/lib/csp.ts). HSTS only on the website in production: the Windows app serves plain
 * http on 127.0.0.1.
 */
const website = process.env.MAHORAT_STANDALONE !== "1" && process.env.MAHORAT_DESKTOP !== "1" && process.env.NODE_ENV === "production";
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(website ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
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
