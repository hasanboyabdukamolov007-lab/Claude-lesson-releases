import path from "node:path";
import fs from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { drizzle as drizzlePglite } from "drizzle-orm/pglite";
import { migrate as migratePglite } from "drizzle-orm/pglite/migrator";
import { drizzle as drizzlePostgres } from "drizzle-orm/postgres-js";
import { migrate as migratePostgres } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import * as schema from "./schema";

export type DB = ReturnType<typeof drizzlePglite<typeof schema>>;

const migrationsFolder = path.join(process.cwd(), "drizzle");

/**
 * Production: Postgres from DATABASE_URL.
 * Development: an embedded Postgres (PGlite) stored in ./.data, so nothing needs installing.
 * Tests: DATABASE_URL=memory gives a fresh in-memory database.
 */
async function open(): Promise<DB> {
  const url = process.env.DATABASE_URL;
  if (url && url !== "memory") {
    const sql = postgres(url, { max: 10, prepare: false });
    g.__mahoratDbClose = () => sql.end({ timeout: 5 });
    const db = drizzlePostgres(sql, { schema });
    await migratePostgres(db, { migrationsFolder });
    return db as unknown as DB;
  }
  let client: PGlite;
  if (url === "memory") {
    client = new PGlite();
  } else {
    // The Windows app keeps its data in the user's own app-data folder, not next to the program.
    const base = process.env.MAHORAT_DATA_DIR || path.join(process.cwd(), ".data");
    const dir = path.join(base, "pglite");
    fs.mkdirSync(dir, { recursive: true });
    client = new PGlite(dir);
  }
  g.__mahoratDbClose = () => client.close();
  const db = drizzlePglite(client, { schema });
  await migratePglite(db, { migrationsFolder });
  return db;
}

const g = globalThis as unknown as { __mahoratDb?: Promise<DB>; __mahoratDbClose?: () => Promise<void> };

export function db(): Promise<DB> {
  g.__mahoratDb ??= open().catch((e) => {
    g.__mahoratDb = undefined;
    throw e;
  });
  return g.__mahoratDb;
}

/**
 * Closes the database cleanly (PGlite writes its files and removes postmaster.pid), so the next start is not a
 * crash recovery. Called on shutdown (src/instrumentation.ts); a later db() call opens it again.
 */
export async function closeDb(): Promise<void> {
  const pending = g.__mahoratDb;
  if (!pending) return;
  await pending.catch(() => undefined);
  const close = g.__mahoratDbClose;
  g.__mahoratDb = undefined;
  g.__mahoratDbClose = undefined;
  await close?.();
}

/** Tests only: drop the cached connection so the next call opens a fresh database. */
export function resetDbForTests() {
  g.__mahoratDb = undefined;
}

export { schema };
