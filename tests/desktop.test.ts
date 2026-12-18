import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { activateLicense, desktopUser, launchTokenOk, signLicense, verifyLicense } from "@/lib/desktop";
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
