import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { describe, expect, it } from "vitest";

// The Windows launcher's own files (desktop/). They run in Electron, so only their plain-Node parts are tested here;
// the launcher itself is started for real by the smoke tests in .github/workflows/desktop.yml.
const root = path.resolve(__dirname, "..");
const req = createRequire(__filename);
const afterPack = req(path.join(root, "desktop", "after-pack.cjs"));
const TEXT = req(path.join(root, "desktop", "text.cjs")) as Record<"uz" | "en", Record<string, string>>;
const pkg = JSON.parse(fs.readFileSync(path.join(root, "desktop", "package.json"), "utf8"));
const workflow = fs.readFileSync(path.join(root, ".github", "workflows", "desktop.yml"), "utf8");
const mainSrc = fs.readFileSync(path.join(root, "desktop", "main.cjs"), "utf8");

describe("launcher words", () => {
  it("has every key in Uzbek and English", () => {
    expect(Object.keys(TEXT.uz).sort()).toEqual(Object.keys(TEXT.en).sort());
    for (const lang of ["uz", "en"] as const) for (const [k, v] of Object.entries(TEXT[lang])) expect(v.trim(), `${lang}.${k}`).not.toBe("");
  });
  it("keeps the same placeholders in both languages", () => {
    const vars = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort();
    for (const k of Object.keys(TEXT.uz)) expect(vars(TEXT.en[k]), k).toEqual(vars(TEXT.uz[k]));
  });
  it("writes Uzbek oʻ, gʻ and the tutuq belgisi with the modifier letters", () => {
    for (const [k, v] of Object.entries(TEXT.uz)) {
      expect(v, k).not.toMatch(/[A-Za-z]['‘’`][A-Za-z]/);
      expect(v, k).not.toMatch(/[oOgG]\u02bc/); // oʻ and gʻ take U+02BB, not U+02BC
    }
    expect(TEXT.uz.mData).toContain("Ma\u02bclumotlar");
  });
  it("says Mahorat is not affiliated with Anthropic", () => {
    expect(TEXT.uz.aboutDetail).toMatch(/Anthropic bilan bogʻliq emas/);
    expect(TEXT.en.aboutDetail).toMatch(/not affiliated with or endorsed by Anthropic/);
  });
});

describe("packaging the server (after-pack)", () => {
  it("leaves out what the running app never reads", () => {
    const rules: RegExp[] = afterPack.skipRules(false);
    const skipped = (rel: string) => rules.some((r) => r.test(rel));
    expect(skipped(".next/server/app/page.js.map")).toBe(true);
    expect(skipped("node_modules/next/dist/server/next.d.ts")).toBe(true);
    expect(skipped("node_modules/@img/sharp-linux-x64/lib/libvips.so")).toBe(true);
    expect(skipped("node_modules/sharp/package.json")).toBe(true);
    expect(skipped("node_modules/@electric-sql/pglite/dist/pgcrypto.tar.gz")).toBe(true);
    for (const kept of ["server.js", "node_modules/@electric-sql/pglite/dist/pglite.wasm", "node_modules/@electric-sql/pglite/dist/pglite.data", "content/lessons/basics.json"]) {
      expect(skipped(kept), kept).toBe(false);
    }
    expect(afterPack.skipRules(true).some((r: RegExp) => r.test("node_modules/sharp/package.json"))).toBe(false);
  });

  it("keeps sharp only when the pages use the image optimizer", () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mh-pack-"));
    try {
      fs.mkdirSync(path.join(dir, ".next", "server"), { recursive: true });
      fs.writeFileSync(path.join(dir, ".next", "server", "page.js"), "export default 1");
      expect(afterPack.usesImageOptimizer(dir)).toBe(false);
      fs.writeFileSync(path.join(dir, ".next", "server", "img.html"), '<img src="/_next/image?url=%2Fa.png&w=64">');
      expect(afterPack.usesImageOptimizer(dir)).toBe(true);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it("turns a traced package link into a small package that loads the real one", async () => {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "mh-alias-"));
    try {
      const from = path.join(tmp, "standalone");
      const to = path.join(tmp, "server");
      const real = path.join(from, "node_modules", "@x", "db");
      fs.mkdirSync(path.join(real, "dist"), { recursive: true });
      fs.writeFileSync(
        path.join(real, "package.json"),
        JSON.stringify({ name: "@x/db", version: "1.2.3", exports: { ".": { import: { default: "./dist/index.js" }, require: { default: "./dist/index.cjs" } } } }),
      );
      fs.writeFileSync(path.join(real, "dist", "index.js"), "export const where = import.meta.url;\n");
      fs.writeFileSync(path.join(real, "dist", "index.cjs"), "exports.where = __filename;\n");
      const linkDir = path.join(from, ".next", "node_modules", "@x");
      fs.mkdirSync(linkDir, { recursive: true });
      fs.symlinkSync(path.join("..", "..", "..", "node_modules", "@x", "db"), path.join(linkDir, "db-abc123"), "dir");
      fs.cpSync(path.join(from, "node_modules"), path.join(to, "node_modules"), { recursive: true });

      const rel = ".next/node_modules/@x/db-abc123";
      const inside = afterPack.writeAliasPackage(path.join(from, rel), path.join(to, rel), from, to);
      expect(inside).toBe("node_modules/@x/db");
      const stub = path.join(to, rel);
      expect(fs.lstatSync(stub).isSymbolicLink()).toBe(false);
      expect(JSON.parse(fs.readFileSync(path.join(stub, "package.json"), "utf8"))).toMatchObject({ name: "@x/db-abc123", version: "1.2.3" });

      const copied = fs.realpathSync(path.join(to, "node_modules", "@x", "db", "dist"));
      const esm = await import(pathToFileURL(path.join(stub, "index.mjs")).href);
      expect(fs.realpathSync(new URL(esm.where).pathname)).toBe(path.join(copied, "index.js"));
      expect(fs.realpathSync(req(path.join(stub, "index.cjs")).where)).toBe(path.join(copied, "index.cjs"));
    } finally {
      fs.rmSync(tmp, { recursive: true, force: true });
    }
  });
});

describe("installer settings", () => {
  const nsis = pkg.build.nsis;
  it("installs per user with no admin prompt and no install-mode page", () => {
    expect(nsis.oneClick).toBe(true);
    expect(nsis.perMachine).toBe(false);
    expect(nsis.allowToChangeInstallationDirectory).toBeUndefined();
  });
  it("speaks Uzbek first, then Russian and English", () => {
    expect(nsis.installerLanguages).toEqual(["uz_UZ", "ru_RU", "en_US"]);
  });
  it("keeps the learner's data on uninstall unless they choose otherwise", () => {
    expect(nsis.deleteAppDataOnUninstall).toBe(false);
    const nsh = fs.readFileSync(path.join(root, "desktop", nsis.include), "utf8");
    expect(nsh).toMatch(/MB_DEFBUTTON2/); // "No" is the default answer
    expect(nsh).toMatch(/\$\{ifNot\} \$\{isUpdated\}/); // updates never ask and never delete
  });
  it("ships every file the launcher loads", () => {
    for (const f of ["main.cjs", "text.cjs", "loading.html"]) {
      expect(pkg.build.files).toContain(f);
      expect(fs.existsSync(path.join(root, "desktop", f)), f).toBe(true);
    }
    for (const m of mainSrc.matchAll(/require\("\.\/([^"]+)"\)/g)) expect(pkg.build.files).toContain(m[1]);
  });
  it("locks the executable down but keeps Node mode for the bundled server", () => {
    const fuses = pkg.build.electronFuses;
    expect(fuses.runAsNode).toBe(true); // the server runs as Mahorat.exe with ELECTRON_RUN_AS_NODE
    expect(fuses.enableNodeCliInspectArguments).toBe(false);
    expect(fuses.enableNodeOptionsEnvironmentVariable).toBe(false);
    expect(fuses.onlyLoadAppFromAsar).toBe(true);
    // Turning this fuse off stops loading.html from loading out of app.asar (seen in a Linux test).
    expect(fuses.grantFileProtocolExtraPrivileges).not.toBe(false);
  });
});

describe("launcher", () => {
  it("never starts the server detached, so it cannot outlive the app", () => {
    expect(mainSrc).not.toMatch(/detached:\s*true/);
    expect(mainSrc).toMatch(/process\.stdin\.on\("end", stop\)/);
  });
  it("opens only https and mailto links outside the app", () => {
    expect(mainSrc).toMatch(/u\.protocol === "https:" \|\| u\.protocol === "http:" \|\| u\.protocol === "mailto:"/);
    expect(mainSrc).toMatch(/return u\.protocol === "https:" \? u\.toString\(\) : null/);
  });
});

describe("desktop workflow", () => {
  it("requires the license key on tag builds only", () => {
    expect(workflow).toContain("MAHORAT_REQUIRE_LICENSE_KEY: ${{ startsWith(github.ref, 'refs/tags/v') && '1' || '' }}");
  });
  it("starts the packaged server and the packaged app on Windows", () => {
    expect(workflow).toContain('$env:ELECTRON_RUN_AS_NODE = "1"');
    expect(workflow).toContain("resources\\server");
    expect(workflow).toMatch(/http:\/\/127\.0\.0\.1:\$port\/learn/);
    expect(workflow).toContain('$env:MAHORAT_SMOKE = "1"');
    expect(workflow).toMatch(/Stop-Process -Id \$p\.Id -Force/);
  });
  it("gives write access only to the tag-only release job", () => {
    expect(workflow).toMatch(/^permissions:\n {2}contents: read$/m);
    expect(workflow.match(/contents: write/g)).toHaveLength(1);
    const release = workflow.slice(workflow.indexOf("\n  release:"));
    expect(release).toContain("if: startsWith(github.ref, 'refs/tags/v')");
    expect(release).toContain("contents: write");
    expect(workflow).not.toContain("--publish always");
  });
  it("uses no tabs (YAML forbids them)", () => {
    expect(workflow).not.toMatch(/\t/);
  });
});
