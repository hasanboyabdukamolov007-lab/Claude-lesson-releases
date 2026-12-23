// electron-builder skips node_modules in extraResources, but the server needs its own.
// So the standalone server is copied in here, after packing and before the installer is made.
// Files the running app never reads are left out to keep the installer small.
"use strict";
const fs = require("node:fs");
const path = require("node:path");

/** True when the built pages use Next's image optimizer (/_next/image); then sharp must ship. */
function usesImageOptimizer(standalone) {
  const roots = [path.join(standalone, ".next", "static"), path.join(standalone, ".next", "server")];
  const stack = roots.filter((r) => fs.existsSync(r));
  while (stack.length) {
    const dir = stack.pop();
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      const p = path.join(dir, e.name);
      if (e.isDirectory()) stack.push(p);
      else if (/\.(js|html|rsc|body)$/.test(e.name) && fs.readFileSync(p, "utf8").includes("/_next/image?url=")) return true;
    }
  }
  return false;
}

function skipRules(keepSharp) {
  const rules = [
    /\.map$/, // source maps: only for debugging
    /\.d\.c?ts$/, // TypeScript type files
    // PGlite extensions (pgcrypto, hstore, …): the app's database uses none of them.
    /^node_modules\/@electric-sql\/pglite\/dist\/[^/]+\.tar\.gz$/,
  ];
  // sharp and its libvips builds serve only next/image, which the site does not use.
  if (!keepSharp) rules.push(/^node_modules\/(@img|sharp)(\/|$)/);
  return rules;
}

exports.default = async function afterPack(context) {
  const from = path.resolve(__dirname, "..", ".next", "standalone");
  if (!fs.existsSync(path.join(from, "server.js"))) throw new Error("Run `npm run build:standalone` in the project root first.");
  const resources = context.electronPlatformName === "darwin"
    ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
    : path.join(context.appOutDir, "resources");
  const to = path.join(resources, "server");

  const keepSharp = usesImageOptimizer(from);
  const rules = skipRules(keepSharp);
  let skipped = 0;
  let skippedBytes = 0;
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, {
    recursive: true,
    dereference: true,
    filter: (src) => {
      const rel = path.relative(from, src).split(path.sep).join("/");
      if (!rel || !rules.some((r) => r.test(rel))) return true;
      try {
        const st = fs.statSync(src);
        skipped += 1;
        if (st.isFile()) skippedBytes += st.size;
      } catch {
        /* counted or not, it is skipped */
      }
      return false;
    },
  });

  // The server cannot start without these; fail the build here instead of on a learner's computer.
  const required = [
    "server.js",
    "package.json",
    ".next/BUILD_ID",
    ".next/static",
    "node_modules/next/package.json",
    "node_modules/@electric-sql/pglite/dist/pglite.wasm",
    "node_modules/@electric-sql/pglite/dist/pglite.data",
    "node_modules/@electric-sql/pglite/dist/initdb.wasm",
    "content",
    "drizzle",
  ];
  const missing = required.filter((rel) => !fs.existsSync(path.join(to, rel)));
  if (missing.length) throw new Error(`The packaged server is missing: ${missing.join(", ")}`);

  const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
  console.log(`  • copied server  files=${count(to)} left out=${skipped} (${(skippedBytes / 1e6).toFixed(1)} MB) sharp=${keepSharp ? "kept" : "left out"} to=${path.relative(process.cwd(), to)}`);
};

exports.skipRules = skipRules;
exports.usesImageOptimizer = usesImageOptimizer;
