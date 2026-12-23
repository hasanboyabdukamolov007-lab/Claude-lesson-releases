/**
 * Hosts the Windows app's own window uses: 127.0.0.1 or localhost on the port the launcher picked. Any other Host
 * header (a page that rebinds its DNS name to 127.0.0.1, for example) is refused in desktop mode by src/proxy.ts.
 * Kept free of other imports, because the proxy bundle must stay small.
 */
export function desktopHostOk(host: string | null, port: string | undefined = process.env.PORT): boolean {
  if (!host || !port) return false;
  return host === `127.0.0.1:${port}` || host === `localhost:${port}`;
}

/** Pages the Windows app does not have: it opens its one local learner itself. */
export function desktopRedirect(pathname: string): string | null {
  return /^\/(login|signup)(\/|$)/.test(pathname) ? "/learn" : null;
}
