import { closeDb } from "@/db";

const INSTALLED = Symbol.for("mahorat.shutdown");
/** Longest wait for the database to close before the process exits anyway. */
export const CLOSE_TIMEOUT_MS = 4000;

type Exit = (code: number) => void;

/**
 * Registers SIGTERM and SIGINT handlers that close the database, then exit with code 0
 * (1 when closing failed or took longer than CLOSE_TIMEOUT_MS). Installs once per process.
 */
export function installShutdown(exit: Exit = (code) => process.exit(code), close: () => Promise<void> = closeDb): boolean {
  const g = globalThis as Record<symbol, unknown>;
  if (g[INSTALLED]) return false;
  g[INSTALLED] = true;
  let closing = false;
  const onSignal = (signal: NodeJS.Signals) => {
    if (closing) return;
    closing = true;
    const timer = setTimeout(() => {
      console.error(`shutdown: the database did not close within ${CLOSE_TIMEOUT_MS} ms`);
      exit(1);
    }, CLOSE_TIMEOUT_MS);
    timer.unref?.();
    close()
      .then(() => {
        clearTimeout(timer);
        console.log(`shutdown: database closed (${signal})`);
        exit(0);
      })
      .catch((e) => {
        clearTimeout(timer);
        console.error("shutdown: closing the database failed", e);
        exit(1);
      });
  };
  process.on("SIGTERM", onSignal);
  process.on("SIGINT", onSignal);
  return true;
}

/** Tests only. */
export function uninstallShutdownForTests() {
  delete (globalThis as Record<symbol, unknown>)[INSTALLED];
}
