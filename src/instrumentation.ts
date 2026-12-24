/**
 * Clean shutdown for the Windows app's local server.
 *
 * Next's own SIGTERM/SIGINT handler calls process.exit() at once, so the embedded database (PGlite) was never
 * closed: postmaster.pid stayed behind and every start ran Postgres crash recovery. The launcher starts the server
 * with NEXT_MANUAL_SIG_HANDLE=1, which turns Next's handler off; this one closes the database first, then exits.
 * Without NEXT_MANUAL_SIG_HANDLE (the website, `next dev`) nothing changes.
 */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs" && process.env.NEXT_MANUAL_SIG_HANDLE) {
    const { installShutdown } = await import("./lib/shutdown");
    installShutdown();
  }
}
