import { spawnSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import { NextRequest } from "next/server";
import { afterEach, describe, expect, it } from "vitest";
import {
  activateLicense,
  consumeLaunchToken,
  desktopUser,
  enforceLicenseRevocations,
  isRevoked,
  launchTokenOk,
  licenseInfo,
  licensePublicKey,
  resetLaunchTokenForTests,
  signLicense,
  verifyLicense,
} from "@/lib/desktop";
import { desktopHostOk, desktopRedirect } from "@/lib/desktop-host";
import { LICENSE_PUBLIC_KEY_PEM } from "@/lib/license-public-key";
import { proxy } from "@/proxy";
import { signIn, signUp } from "@/lib/auth";
import { csvField } from "../scripts/license";
import { hasPro } from "@/lib/billing";
import { billingMode } from "@/lib/claude";

const owner = crypto.generateKeyPairSync("ed25519");
const stranger = crypto.generateKeyPairSync("ed25519");
const pubPem = owner.publicKey.export({ type: "spki", format: "pem" }).toString();

afterEach(() => {
  delete process.env.MAHORAT_DESKTOP;
  delete process.env.MAHORAT_LAUNCH_TOKEN;
  delete process.env.MAHORAT_LICENSE_PUBLIC_KEY;
});

describe("desktop launch", () => {
  it("accepts only the launcher's own token, and only in the desktop app", () => {
    const token = crypto.randomBytes(32).toString("base64url");
    process.env.MAHORAT_LAUNCH_TOKEN = token;
    expect(launchTokenOk(token)).toBe(false); // not the desktop app
    process.env.MAHORAT_DESKTOP = "1";
    expect(launchTokenOk(token)).toBe(true);
    expect(launchTokenOk(token + "x")).toBe(false);
    expect(launchTokenOk(null)).toBe(false);
    process.env.MAHORAT_LAUNCH_TOKEN = "short";
    expect(launchTokenOk("short")).toBe(false);
  });

  it("makes one local learner and reuses it", async () => {
    const a = await desktopUser("uz");
    const b = await desktopUser("en");
    expect(a).toBe(b);
  });

  it("uses the learner's own key in the desktop app", () => {
    process.env.MAHORAT_DESKTOP = "1";
    process.env.CLAUDE_BILLING_MODE = "platform";
    expect(billingMode()).toBe("byok");
    delete process.env.CLAUDE_BILLING_MODE;
  });
});

describe("licenses", () => {
  const good = () => signLicense({ id: "lic_test_0001", name: "Test", plan: "pro" }, owner.privateKey);

  it("accepts a license signed by the owner's key", () => {
    const r = verifyLicense(good(), owner.publicKey);
    expect(r.ok).toBe(true);
  });

  it("rejects other keys, edits, junk and expiry", () => {
    expect(verifyLicense(signLicense({ id: "lic_test_0002", plan: "pro" }, stranger.privateKey), owner.publicKey)).toEqual({ ok: false, reason: "invalid" });
    const [p, body, sig] = good().split(".");
    const forged = Buffer.from(JSON.stringify({ id: "lic_test_0001", plan: "pro", exp: "2999-01-01T00:00:00Z" })).toString("base64url");
    expect(verifyLicense(`${p}.${forged}.${sig}`, owner.publicKey).ok).toBe(false);
    expect(verifyLicense(`${p}.${body}`, owner.publicKey).ok).toBe(false);
    expect(verifyLicense("hello", owner.publicKey).ok).toBe(false);
    const old = signLicense({ id: "lic_test_0003", plan: "pro", exp: "2020-01-01T00:00:00Z" }, owner.privateKey);
    expect(verifyLicense(old, owner.publicKey)).toEqual({ ok: false, reason: "expired" });
  });

  it("says so when no public key is set up", () => {
    expect(verifyLicense(good(), null)).toEqual({ ok: false, reason: "not_configured" });
  });

  it("opens Pro when activated, and tolerates line breaks from copying", async () => {
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = pubPem;
    const userId = await desktopUser("uz");
    const lic = good();
    const wrapped = lic.slice(0, 40) + "\n " + lic.slice(40);
    const r = await activateLicense(userId, wrapped);
    expect(r.ok).toBe(true);
    expect(await hasPro(userId)).toBe(true);
    expect((await activateLicense(userId, lic)).ok).toBe(true); // twice is fine
  });
});

describe("one-time launch token", () => {
  it("opens a session once, then is spent", () => {
    process.env.MAHORAT_DESKTOP = "1";
    const token = crypto.randomBytes(32).toString("base64url");
    process.env.MAHORAT_LAUNCH_TOKEN = token;
    resetLaunchTokenForTests();
    expect(consumeLaunchToken("wrong")).toBe(false);
    expect(consumeLaunchToken(token)).toBe(true);
    expect(consumeLaunchToken(token)).toBe(false);
    expect(launchTokenOk(token)).toBe(true); // still the right token, for a reload that already has a session
    resetLaunchTokenForTests();
  });
});

describe("Host check and pages the app does not have", () => {
  it("allows only the app's own host and port", () => {
    expect(desktopHostOk("127.0.0.1:4123", "4123")).toBe(true);
    expect(desktopHostOk("localhost:4123", "4123")).toBe(true);
    expect(desktopHostOk("evil.example:4123", "4123")).toBe(false);
    expect(desktopHostOk("127.0.0.1:80", "4123")).toBe(false);
    expect(desktopHostOk(null, "4123")).toBe(false);
    expect(desktopHostOk("127.0.0.1:4123", undefined)).toBe(false);
  });

  it("sends sign-in and sign-up to the lessons", () => {
    expect(desktopRedirect("/login")).toBe("/learn");
    expect(desktopRedirect("/signup/x")).toBe("/learn");
    expect(desktopRedirect("/learn/basics")).toBeNull();
    expect(desktopRedirect("/loginx")).toBeNull();
  });

  it("is enforced by the proxy in desktop mode only", () => {
    const req = (url: string, host: string) => new NextRequest(url, { headers: { host } });
    expect(proxy(req("http://evil.example:4123/learn", "evil.example:4123")).status).toBe(200); // website: untouched
    process.env.MAHORAT_DESKTOP = "1";
    process.env.PORT = "4123";
    expect(proxy(req("http://evil.example:4123/learn", "evil.example:4123")).status).toBe(403);
    expect(proxy(req("http://127.0.0.1:4123/learn", "127.0.0.1:4123")).status).toBe(200);
    const r = proxy(req("http://127.0.0.1:4123/signup", "127.0.0.1:4123"));
    expect(r.status).toBe(307);
    expect(r.headers.get("location")).toBe("http://127.0.0.1:4123/learn");
    delete process.env.PORT;
  });

  it("makes no accounts and signs no one in", async () => {
    process.env.MAHORAT_DESKTOP = "1";
    expect(await signUp({ name: "X", email: "x@example.com", password: "long enough pw" }, "uz", "k")).toEqual({ ok: false, error: "invalid_input" });
    expect(await signIn("x@example.com", "long enough pw", "k")).toEqual({ ok: false, error: "invalid_input" });
  });
});

describe("license key in the build", () => {
  it("ships no key in the repository: the build compiles it in", () => {
    expect(LICENSE_PUBLIC_KEY_PEM).toBeNull();
  });

  it("only the test runner may set another key", () => {
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = pubPem;
    expect(licensePublicKey()?.asymmetricKeyType).toBe("ed25519");
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = stranger.publicKey.export({ type: "spki", format: "pem" }).toString().replace("PUBLIC", "BROKEN");
    expect(licensePublicKey()).toBeNull();
    const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 1024 }).publicKey.export({ type: "spki", format: "pem" }).toString();
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = rsa;
    expect(licensePublicKey()).toBeNull();
  });

  const run = (env: Record<string, string>) =>
    spawnSync(process.execPath, ["desktop/build-standalone.mjs", "--check-license-key"], {
      env: { PATH: process.env.PATH ?? "", ...env } as unknown as NodeJS.ProcessEnv,
      encoding: "utf8",
    });

  it("fails a release build that has no key, and any build with a wrong key", () => {
    const pemPresent = fs.existsSync("content/license-public.pem");
    if (!pemPresent) {
      const r = run({ MAHORAT_REQUIRE_LICENSE_KEY: "1" });
      expect(r.status).toBe(1);
      expect(r.stderr).toMatch(/no public key/);
      expect(run({}).status).toBe(0);
    }
    expect(run({ MAHORAT_LICENSE_PUBLIC_KEY: "junk" }).status).toBe(1);
    const rsa = crypto.generateKeyPairSync("rsa", { modulusLength: 1024 }).publicKey.export({ type: "spki", format: "pem" }).toString();
    expect(run({ MAHORAT_LICENSE_PUBLIC_KEY: rsa }).stderr).toMatch(/not Ed25519/);
    const ok = run({ MAHORAT_LICENSE_PUBLIC_KEY: pubPem, MAHORAT_REQUIRE_LICENSE_KEY: "1" });
    expect(ok.status).toBe(0);
    expect(ok.stdout).toMatch(/Ed25519 public key found/);
  });
});

describe("license holder, expiry and revocation", () => {
  it("shows who the license is for and when it ends", async () => {
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = pubPem;
    const userId = await desktopUser("uz");
    const now = new Date("2027-01-01T00:00:00Z");
    expect(await licenseInfo(userId, now)).toBeNull();
    const lic = signLicense({ id: "lic_test_0010", name: "Ali Valiyev", plan: "pro", exp: "2027-01-15T00:00:00Z" }, owner.privateKey);
    expect((await activateLicense(userId, lic)).ok).toBe(true);
    expect(await licenseInfo(userId, now)).toEqual({ name: "Ali Valiyev", holder: "Ali Valiyev", expires: new Date("2027-01-15T00:00:00Z"), id: "lic_test_0010", daysLeft: 14 });
  });

  it("has no end date for a license without one", async () => {
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = pubPem;
    const userId = await desktopUser("en");
    await activateLicense(userId, signLicense({ id: "lic_test_0011", plan: "pro" }, owner.privateKey));
    expect(await licenseInfo(userId)).toMatchObject({ name: undefined, expires: null, daysLeft: null });
  });

  it("refuses a revoked license and ends Pro from one already activated", async () => {
    process.env.MAHORAT_LICENSE_PUBLIC_KEY = pubPem;
    const lic = signLicense({ id: "lic_test_0012", name: "Shared", plan: "pro" }, owner.privateKey);
    expect(verifyLicense(lic, owner.publicKey, new Date(), new Set(["lic_test_0012"]))).toEqual({ ok: false, reason: "revoked" });
    const userId = await desktopUser("uz");
    await activateLicense(userId, lic);
    expect(await hasPro(userId)).toBe(true);
    expect(await enforceLicenseRevocations(userId, new Set(["lic_test_0012"]))).toBe(1);
    expect(await hasPro(userId)).toBe(false);
  });

  it("ships a revocation list the app can read", () => {
    const file = JSON.parse(fs.readFileSync("content/license-revoked.json", "utf8"));
    expect(Array.isArray(file.revoked)).toBe(true);
    expect(isRevoked("lic_not_revoked")).toBe(false);
  });

  it("writes spreadsheet-safe lines in the issued-keys log", () => {
    expect(csvField('Ali "Ace" Valiyev')).toBe('"Ali ""Ace"" Valiyev"');
    expect(csvField("=HYPERLINK(1)")).toBe(`"'=HYPERLINK(1)"`);
  });
});
