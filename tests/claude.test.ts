import { describe, expect, it, vi } from "vitest";
import { ChatInput, claudeFor, recordUsage, storeApiKey, apiKeyInfo, removeApiKey, validateApiKey, tutorSystem } from "@/lib/claude";
import { signUp } from "@/lib/auth";
import { newId } from "@/lib/security";
import { db, schema } from "@/db";

async function newUser() {
  const r = await signUp({ name: "U", email: `${newId()}@example.com`, password: "long enough pw" }, "uz", newId());
  if (!r.ok) throw new Error("signup failed");
  return r.user;
}

describe("access to Claude", () => {
  it("needs the learner's own key in byok mode", async () => {
    vi.stubEnv("CLAUDE_BILLING_MODE", "byok");
    const u = await newUser();
    expect(await claudeFor(u.id)).toEqual({ ok: false, reason: "needs_key" });
    await storeApiKey(u.id, "sk-ant-api03-abcdefghijklmnopqrstuvwxyz-WXYZ");
    expect(await apiKeyInfo(u.id)).toEqual({ last4: "WXYZ" });
    const d = await db();
    const [row] = await d.select().from(schema.apiKeys);
    expect(row.ciphertext).not.toContain("abcdefgh");
    const access = await claudeFor(u.id);
    expect(access.ok && access.source).toBe("own");
    await removeApiKey(u.id);
    expect(await apiKeyInfo(u.id)).toBeNull();
    vi.unstubAllEnvs();
  });

  it("applies the daily limit on the platform key", async () => {
    vi.stubEnv("CLAUDE_BILLING_MODE", "platform");
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
    vi.stubEnv("DAILY_LIMIT", "2");
    const u = await newUser();
    expect((await claudeFor(u.id)).ok).toBe(true);
    await recordUsage(u.id, { input_tokens: 10, output_tokens: 5 });
    await recordUsage(u.id, { input_tokens: 10, output_tokens: 5 });
    expect(await claudeFor(u.id)).toEqual({ ok: false, reason: "daily_limit" });
    vi.unstubAllEnvs();
  });

  it("says when the platform key is missing", async () => {
    vi.stubEnv("CLAUDE_BILLING_MODE", "platform");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const u = await newUser();
    expect(await claudeFor(u.id)).toEqual({ ok: false, reason: "not_configured" });
    vi.unstubAllEnvs();
  });

  it("uses the learner's key first and the platform key otherwise in both mode", async () => {
    vi.stubEnv("CLAUDE_BILLING_MODE", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "sk-ant-test");
    vi.stubEnv("DAILY_LIMIT", "1");
    const u = await newUser();
    const first = await claudeFor(u.id);
    expect(first.ok && first.source).toBe("platform");
    await recordUsage(u.id, { input_tokens: 10, output_tokens: 5 });
    expect(await claudeFor(u.id)).toEqual({ ok: false, reason: "daily_limit" });
    await storeApiKey(u.id, "sk-ant-api03-abcdefghijklmnopqrstuvwxyz-WXYZ");
    const own = await claudeFor(u.id);
    expect(own.ok && own.source).toBe("own");
    vi.unstubAllEnvs();
  });

  it("asks for the learner's own key in both mode when the site has no key", async () => {
    vi.stubEnv("CLAUDE_BILLING_MODE", "both");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    const u = await newUser();
    expect(await claudeFor(u.id)).toEqual({ ok: false, reason: "needs_key" });
    vi.unstubAllEnvs();
  });

  it("rejects malformed keys without calling the API", async () => {
    expect(await validateApiKey("hello")).toBe("invalid");
  });

  it("validates chat input", () => {
    expect(ChatInput.safeParse({ messages: [{ role: "user", content: "hi" }] }).success).toBe(true);
    expect(ChatInput.safeParse({ messages: [{ role: "assistant", content: "hi" }] }).success).toBe(false);
    expect(ChatInput.safeParse({ messages: [] }).success).toBe(false);
  });

  it("asks for the learner's language", () => {
    expect(tutorSystem("ru", "Basics")).toContain('"ru"');
  });
});
