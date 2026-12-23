import { describe, expect, it } from "vitest";
import { endSession, signIn, signUp, userForToken, isAdmin } from "@/lib/auth";
import { safeNext } from "@/lib/session";

const ip = () => `test-${Math.random()}`;

describe("accounts", () => {
  it("signs up, reads the session, signs out", async () => {
    const res = await signUp({ name: "Aziz", email: "Aziz@Example.com ", password: "long enough pw" }, "uz", ip());
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.user.email).toBe("aziz@example.com");
    expect((await userForToken(res.token))?.id).toBe(res.user.id);
    await endSession(res.token);
    expect(await userForToken(res.token)).toBeNull();
  });

  it("refuses a duplicate email and a short password", async () => {
    await signUp({ name: "A", email: "dup@example.com", password: "long enough pw" }, "en", ip());
    expect(await signUp({ name: "B", email: "dup@example.com", password: "long enough pw" }, "en", ip())).toEqual({ ok: false, error: "email_taken" });
    expect(await signUp({ name: "C", email: "c@example.com", password: "short" }, "en", ip())).toEqual({ ok: false, error: "invalid_input" });
  });

  it("logs in with the right password only", async () => {
    await signUp({ name: "D", email: "d@example.com", password: "long enough pw" }, "en", ip());
    expect((await signIn("d@example.com", "wrong password!", ip())).ok).toBe(false);
    expect((await signIn("nobody@example.com", "long enough pw", ip())).ok).toBe(false);
    expect((await signIn("D@example.com", "long enough pw", ip())).ok).toBe(true);
  });

  it("locks an email after repeated failures", async () => {
    await signUp({ name: "E", email: "e@example.com", password: "long enough pw" }, "en", ip());
    for (let i = 0; i < 8; i++) await signIn("e@example.com", "wrong password!", ip());
    expect(await signIn("e@example.com", "long enough pw", ip())).toEqual({ ok: false, error: "too_many_attempts" });
  });

  it("ignores unknown tokens", async () => {
    expect(await userForToken("nope")).toBeNull();
    expect(await userForToken(undefined)).toBeNull();
  });

  it("only redirects within the site", () => {
    expect(safeNext("/learn/basics")).toBe("/learn/basics");
    expect(safeNext("//evil.example")).toBe("/learn");
    expect(safeNext("https://evil.example")).toBe("/learn");
    expect(safeNext("/\\evil.example")).toBe("/learn");
  });

  it("knows admins from ADMIN_EMAILS", () => {
    process.env.ADMIN_EMAILS = "boss@example.com, other@example.com";
    expect(isAdmin({ id: "1", email: "boss@example.com", name: "B", locale: "uz" })).toBe(true);
    expect(isAdmin({ id: "2", email: "x@example.com", name: "X", locale: "uz" })).toBe(false);
    expect(isAdmin(null)).toBe(false);
  });
});
