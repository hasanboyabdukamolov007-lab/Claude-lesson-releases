import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { certNumber, isOpenEnded, longDate } from "@/components/format";
import { MAX_BULLETS, sentences, toDeck, WALL_CHARS } from "@/components/deck";
import { cleanName, hasOwnName } from "@/components/welcome-state";
import { legalLinks, legalText, proPriceLabel, seller, store } from "@/components/store";
import { daysUntil, licenseView } from "@/app/account/license-info";
import type { Block } from "@/lib/content-schema";

describe("dates", () => {
  it("writes Uzbek dates so that 'gacha' attaches: 2027-yil 17-yanvargacha", () => {
    const d = new Date("2027-01-17T10:00:00Z");
    expect(longDate(d, "uz")).toBe("2027-yil 17-yanvar");
    expect(`${longDate(d, "uz")}gacha`).toBe("2027-yil 17-yanvargacha");
    expect(longDate(d, "en")).toBe("January 17, 2027");
  });

  it("uses Tashkent time, so a late-evening UTC time is already the next day", () => {
    expect(longDate(new Date("2027-03-31T20:30:00Z"), "uz")).toBe("2027-yil 1-aprel");
  });

  it("treats a missing or far-future end as no end", () => {
    expect(isOpenEnded(null)).toBe(true);
    expect(isOpenEnded(new Date("2099-12-31"))).toBe(true);
    expect(isOpenEnded(new Date("2027-01-17"))).toBe(false);
  });

  it("counts whole days left on a license", () => {
    const now = new Date("2027-01-01T00:00:00Z");
    expect(daysUntil(new Date("2027-01-15T00:00:00Z"), now)).toBe(14);
    expect(daysUntil(new Date("2027-01-14T12:00:00Z"), now)).toBe(14);
    expect(daysUntil(new Date("2026-12-01T00:00:00Z"), now)).toBe(0);
    expect(daysUntil(null, now)).toBeNull();
    expect(daysUntil(new Date("2099-01-01"), now)).toBeNull();
  });

  it("falls back to the stored end date when no license details are available", async () => {
    const end = new Date("2027-01-17T00:00:00Z");
    const v = await licenseView("no-such-user", end, new Date("2027-01-10T00:00:00Z"));
    expect(v).toEqual({ holder: null, expires: end, id: "", daysLeft: 7 });
  });
});

describe("certificate", () => {
  it("gives a stable reference number per learner and day", () => {
    const a = certNumber("user-1", new Date("2027-02-01T08:00:00Z"));
    expect(a).toMatch(/^MH-[0-9A-F]{4}-[0-9A-F]{4}$/);
    expect(certNumber("user-1", new Date("2027-02-01T20:00:00Z"))).toBe(a);
    expect(certNumber("user-2", new Date("2027-02-01T08:00:00Z"))).not.toBe(a);
  });

  it("keeps only the characters a printed name needs", () => {
    expect(cleanName("  Gʻayrat   Oʻrinboyev <script>  ")).toBe("Gʻayrat Oʻrinboyev script");
    expect(cleanName("Anna-Maria O'Neil")).toBe("Anna-Maria O'Neil");
    expect(cleanName("x".repeat(100))).toHaveLength(60);
    expect(hasOwnName("Oʻquvchi")).toBe(false);
    expect(hasOwnName("Learner")).toBe(false);
    expect(hasOwnName("Dilnoza")).toBe(true);
  });
});

describe("slides", () => {
  const blocks: Block[] = [
    { type: "heading", text: "Section A" },
    { type: "paragraph", text: "Short lead." },
    { type: "list", items: ["1", "2", "3", "4", "5"] },
    { type: "heading", text: "Section B" },
    {
      type: "paragraph",
      text: "Claude runs on claude.ai and in the apps. Opus 5.5 is one model. " + "This sentence makes the paragraph long enough to be a wall of text on a slide. ".repeat(3) + "Last one.",
    },
    { type: "tip", text: "A tip." },
  ];

  it("has a cover with the goal and an end slide", () => {
    const deck = toDeck("Title", "Goal", blocks, "Check yourself");
    expect(deck[0]).toEqual({ kind: "cover", title: "Title", text: "Goal" });
    expect(deck.at(-1)).toEqual({ kind: "end", title: "Check yourself" });
  });

  it("puts at most a few bullets on a slide and splits a long list evenly", () => {
    const deck = toDeck("T", "G", blocks, "E");
    const listSlides = deck.filter((s) => s.kind === "body" && s.title === "Section A");
    expect(listSlides).toHaveLength(2);
    const sizes = listSlides.map((s) => (s.kind === "body" && s.blocks[0].type === "list" ? s.blocks[0].items.length : 0));
    expect(sizes).toEqual([3, 2]);
    expect(Math.max(...sizes)).toBeLessThanOrEqual(MAX_BULLETS);
    expect(listSlides[0].kind === "body" && listSlides[0].lead).toBe("Short lead.");
  });

  it("turns a wall of text into one bullet per sentence, keeping names like claude.ai and 5.5 whole", () => {
    const wall = blocks[4] as Extract<Block, { type: "paragraph" }>;
    expect(wall.text.length).toBeGreaterThan(WALL_CHARS);
    const parts = sentences(wall.text);
    expect(parts[0]).toBe("Claude runs on claude.ai and in the apps.");
    expect(parts[1]).toBe("Opus 5.5 is one model.");
    const deck = toDeck("T", "G", blocks, "E");
    const b = deck.filter((s) => s.kind === "body" && s.title === "Section B");
    expect(b.every((s) => s.kind === "body" && s.blocks.every((x) => x.type !== "paragraph"))).toBe(true);
    expect(b.some((s) => s.kind === "body" && s.blocks[0].type === "tip")).toBe(true);
  });

  it("builds a deck for every real lesson with no slide over the bullet limit", async () => {
    const { allLessons, localize } = await import("@/lib/content");
    for (const l of allLessons()) {
      for (const loc of ["uz", "en"] as const) {
        const x = localize(l, loc);
        const deck = toDeck(x.title, x.goal, x.blocks, "E");
        expect(deck.length).toBeGreaterThan(2);
        for (const s of deck) {
          if (s.kind !== "body") continue;
          for (const bl of s.blocks) if (bl.type === "list") expect(bl.items.length).toBeLessThanOrEqual(MAX_BULLETS);
        }
      }
    }
  });
});

describe("shop and seller settings", () => {
  it("ships with nothing invented: no seller, no buy link, no legal pages, no price", () => {
    const s = seller();
    expect([s.sellerName, s.legalForm, s.taxId, s.address, s.email, s.phone, s.supportUrl].join("")).toBe("");
    expect(legalLinks("uz")).toEqual([]);
    expect(legalText("offer", "en")).toBe("");
    expect(store().purchaseUrl).toBe("");
    expect(store().pricesConfirmed).toBe(false);
    expect(proPriceLabel("uz")).toBeNull();
  });
});

describe("UI strings", () => {
  const root = process.cwd();
  const read = (dir: string, code: string) => {
    const p = path.join(root, "content", dir, `${code}.json`);
    return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, string>) : {};
  };
  const uz = { ...read("ui", "uz"), ...read("ui-site", "uz") };
  const en = { ...read("ui", "en"), ...read("ui-site", "en") };

  it("has every key the pages use, in Uzbek and English", () => {
    const files: string[] = [];
    const walk = (d: string) => {
      for (const f of fs.readdirSync(d)) {
        const p = path.join(d, f);
        if (fs.statSync(p).isDirectory()) walk(p);
        else if (/\.tsx?$/.test(f)) files.push(p);
      }
    };
    walk(path.join(root, "src"));
    const used = new Set<string>();
    for (const f of files) {
      const src = fs.readFileSync(f, "utf8");
      for (const m of src.matchAll(/\bt\(\s*"([a-z0-9_]+)"/gi)) used.add(m[1]);
    }
    const missing = [...used].filter((k) => !(k in uz) || !(k in en));
    expect(missing).toEqual([]);
  });

  it("the two site layers have the same keys", () => {
    expect(Object.keys(read("ui-site", "uz")).sort()).toEqual(Object.keys(read("ui-site", "en")).sort());
  });

  it("writes Uzbek with ʻ (U+02BB) and ʼ (U+02BC), never quote marks or a straight apostrophe", () => {
    for (const dir of ["ui", "ui-site"]) {
      for (const [k, v] of Object.entries(read(dir, "uz"))) {
        expect(/[‘’']/.test(v), `${dir}/uz.json ${k}: ${v}`).toBe(false);
      }
    }
  });

  it("never attaches ʼ to the Uzbek word Mahorat", () => {
    for (const [k, v] of Object.entries(read("ui-site", "uz"))) expect(/Mahorat[ʼ’']/.test(v), k).toBe(false);
  });
});
