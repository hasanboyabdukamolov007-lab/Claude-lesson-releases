import { describe, expect, it } from "vitest";
import { sentences } from "@/lib/speech";

describe("sentences", () => {
  it("splits at sentence ends and keeps offsets", () => {
    const text = "Salom. Bu Opus 5.6 haqida! claude.ai va .env fayli? Tamom…";
    const s = sentences(text);
    expect(s.map((x) => x.text)).toEqual(["Salom.", "Bu Opus 5.6 haqida!", "claude.ai va .env fayli?", "Tamom…"]);
    for (const x of s) expect(text.slice(x.at, x.at + x.text.length)).toBe(x.text);
  });
  it("keeps text without an end mark", () => {
    expect(sentences("bir ikki")).toEqual([{ text: "bir ikki", at: 0 }]);
  });
});
