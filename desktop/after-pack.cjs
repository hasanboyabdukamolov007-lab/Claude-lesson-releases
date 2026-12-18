// electron-builder skips node_modules in extraResources, but the server needs its own.
// So the standalone server is copied in here, after packing and before the installer is made.
"use strict";
const fs = require("node:fs");
const path = require("node:path");

exports.default = async function afterPack(context) {
  const from = path.resolve(__dirname, "..", ".next", "standalone");
  if (!fs.existsSync(path.join(from, "server.js"))) throw new Error("Run `npm run build:standalone` in the project root first.");
  const resources = context.electronPlatformName === "darwin"
    ? path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.app`, "Contents", "Resources")
    : path.join(context.appOutDir, "resources");
  const to = path.join(resources, "server");
  fs.rmSync(to, { recursive: true, force: true });
  fs.cpSync(from, to, { recursive: true, dereference: true });
  const count = (dir) => fs.readdirSync(dir, { withFileTypes: true }).reduce((n, e) => n + (e.isDirectory() ? count(path.join(dir, e.name)) : 1), 0);
  console.log(`  • copied server  files=${count(to)} to=${path.relative(process.cwd(), to)}`);
};
