// Builds the self-contained server the Windows app runs, into .next/standalone.
// Cross-platform (no shell features), so it runs the same on Windows CI and here.
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, ".next", "standalone");

const build = spawnSync(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "build"], {
  cwd: root,
  stdio: "inherit",
  env: { ...process.env, MAHORAT_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" },
});
if (build.status !== 0) process.exit(build.status ?? 1);

const copy = (from, to) => fs.cpSync(path.join(root, from), path.join(out, to ?? from), { recursive: true, dereference: true });

// Next leaves static assets and data files for us to place.
copy(".next/static", ".next/static");
if (fs.existsSync(path.join(root, "public"))) copy("public");
for (const dir of ["content", "drizzle"]) {
  fs.rmSync(path.join(out, dir), { recursive: true, force: true });
  copy(dir);
}
// PGlite loads its .wasm and .data files at run time, which file tracing can miss.
fs.rmSync(path.join(out, "node_modules", "@electric-sql", "pglite"), { recursive: true, force: true });
copy("node_modules/@electric-sql/pglite");

// Nothing private or local may ship: env files, the dev database, test notes.
for (const name of fs.readdirSync(out)) {
  if (name.startsWith(".env") || name === ".data" || name === "tests" || name === ".task-notes") {
    fs.rmSync(path.join(out, name), { recursive: true, force: true });
  }
}
const leaked = [];
(function walk(dir) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (/^\.env/.test(e.name) || /license-private/.test(e.name)) leaked.push(path.relative(out, p));
  }
})(out);
if (leaked.length) {
  console.error("Refusing to ship private files:", leaked);
  process.exit(1);
}
console.log(`Standalone server ready in ${path.relative(root, out)}`);
