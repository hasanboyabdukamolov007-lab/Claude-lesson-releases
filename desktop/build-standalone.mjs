// Builds the self-contained server the Windows app runs, into .next/standalone.
// Cross-platform (no shell features), so it runs the same on Windows CI and here.
import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(import.meta.dirname, "..");
const out = path.join(root, ".next", "standalone");

/* ---------- License public key ----------
 * The app checks license keys against the owner's Ed25519 public key. It is compiled into the server code
 * (src/lib/license-public-key.ts) for this build only, so no file in the install folder can swap it.
 * Source: MAHORAT_LICENSE_PUBLIC_KEY (PEM text) or content/license-public.pem (from `npm run license:keygen`).
 * MAHORAT_REQUIRE_LICENSE_KEY=1 (set for release builds) makes a missing key an error; a key that is present but
 * not Ed25519 is always an error. `node desktop/build-standalone.mjs --check-license-key` runs only this check.
 */
const keyModule = path.join(root, "src", "lib", "license-public-key.ts");
const fail = (msg) => {
  console.error(`License key: ${msg}`);
  process.exit(1);
};

function licensePublicKeyPem() {
  const file = path.join(root, "content", "license-public.pem");
  const raw = process.env.MAHORAT_LICENSE_PUBLIC_KEY?.trim() || (fs.existsSync(file) ? fs.readFileSync(file, "utf8").trim() : "");
  if (!raw) {
    if (process.env.MAHORAT_REQUIRE_LICENSE_KEY === "1") {
      fail("no public key. Run `npm run license:keygen` once and commit content/license-public.pem, or set MAHORAT_LICENSE_PUBLIC_KEY. Without it no buyer could unlock Pro.");
    }
    console.warn("License key: none found. This build cannot unlock Pro (fine for development; release builds set MAHORAT_REQUIRE_LICENSE_KEY=1).");
    return null;
  }
  let key;
  try {
    key = crypto.createPublicKey(raw);
  } catch {
    fail("content/license-public.pem (or MAHORAT_LICENSE_PUBLIC_KEY) is not a valid PEM public key.");
  }
  if (key.asymmetricKeyType !== "ed25519") fail(`the public key is ${key.asymmetricKeyType}, not Ed25519.`);
  return key.export({ type: "spki", format: "pem" }).toString();
}

const pem = licensePublicKeyPem();
if (process.argv.includes("--check-license-key")) {
  console.log(pem ? `License key: Ed25519 public key found (${crypto.createHash("sha256").update(pem).digest("hex").slice(0, 16)}).` : "License key: none.");
  process.exit(0);
}

const originalKeyModule = fs.readFileSync(keyModule, "utf8");
if (pem) {
  fs.writeFileSync(
    keyModule,
    [
      "// Written by desktop/build-standalone.mjs for one build and restored after it. Do not commit this version.",
      `export const LICENSE_PUBLIC_KEY_PEM: string | null = ${JSON.stringify(pem)};`,
      "",
    ].join("\n"),
  );
}
let build;
try {
  build = spawnSync(process.execPath, [path.join(root, "node_modules", "next", "dist", "bin", "next"), "build"], {
    cwd: root,
    stdio: "inherit",
    env: { ...process.env, MAHORAT_STANDALONE: "1", NEXT_TELEMETRY_DISABLED: "1" },
  });
} finally {
  fs.writeFileSync(keyModule, originalKeyModule);
}
if (build.status !== 0) process.exit(build.status ?? 1);

// The key must have made it into the compiled server code.
if (pem) {
  const needle = pem.split("\n").find((l) => l && !l.startsWith("-----"));
  let found = false;
  (function walk(dir) {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (found) return;
      const p = path.join(dir, e.name);
      if (e.isDirectory()) walk(p);
      else if (e.name.endsWith(".js") && fs.readFileSync(p, "utf8").includes(needle)) found = true;
    }
  })(path.join(root, ".next", "server"));
  if (!found) fail("the public key is not in the compiled server code; the build would not unlock Pro.");
}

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
