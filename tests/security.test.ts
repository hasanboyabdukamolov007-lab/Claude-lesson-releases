import { describe, expect, it } from "vitest";
import { decrypt, encrypt, hashPassword, sha256, verifyPassword } from "@/lib/security";

describe("passwords", () => {
  it("verifies the right password and rejects others", () => {
    const h = hashPassword("correct horse battery");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(verifyPassword("correct horse battery", h)).toBe(true);
    expect(verifyPassword("correct horse batterY", h)).toBe(false);
    expect(verifyPassword("x", "garbage")).toBe(false);
  });
  it("salts each hash", () => {
    expect(hashPassword("same password")).not.toBe(hashPassword("same password"));
  });
});

describe("encryption of API keys", () => {
  it("round-trips and hides the key", () => {
    const sealed = encrypt("sk-ant-secret-value");
    expect(sealed).not.toContain("secret");
    expect(decrypt(sealed)).toBe("sk-ant-secret-value");
  });
  it("rejects tampered data", () => {
    const sealed = encrypt("sk-ant-secret-value");
    const parts = sealed.split(".");
    parts[3] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(parts.join("."))).toThrow();
  });
  it("hashes deterministically", () => {
    expect(sha256("a")).toBe(sha256("a"));
  });
});
