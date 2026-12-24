import { describe, expect, it } from "vitest";
import fs from "node:fs";
import { allLessons, getLesson, isFree, lessonSources, localize, neighbours } from "@/lib/content";
import { dictionary, LOCALES, negotiate } from "@/lib/i18n";
import { findPrice, plans } from "@/lib/plans";

describe("lessons", () => {
  it("has 30 valid lessons in Uzbek and English, in order, across 8 levels", () => {
    const list = allLessons();
    expect(list).toHaveLength(30);
    expect(new Set(list.map((l) => l.order)).size).toBe(list.length);
    expect(new Set(list.map((l) => l.level))).toEqual(new Set([1, 2, 3, 4, 5, 6, 7, 8]));
    for (const l of list) {
      expect(l.locales.uz?.blocks.length).toBeGreaterThan(0);
      expect(l.locales.en?.blocks.length).toBeGreaterThan(0);
    }
    const orders = list.map((l) => l.order);
    expect([...orders].sort((a, b) => a - b)).toEqual(orders);
  });

  it("falls back to English for a language without a translation", () => {
    const l = getLesson("basics")!;
    expect(localize(l, "uz").fallback).toBe(false);
    const ja = localize(l, "ja");
    expect(ja.locale).toBe(l.locales.ja ? "ja" : "en");
  });

  it("links neighbours and marks levels 1-2 free", () => {
    const list = allLessons();
    expect(neighbours(list[0].id).prev).toBeUndefined();
    expect(neighbours(list[0].id).next?.id).toBe(list[1].id);
    expect(isFree(list[0])).toBe(true);
    expect(isFree(list.find((l) => l.level === 6)!)).toBe(false);
  });

  it("maps sources only to lessons that exist", () => {
    for (const id of Object.keys(lessonSources())) expect(getLesson(id), id).toBeDefined();
  });
});

describe("languages", () => {
  it("negotiates from cookie, then browser", () => {
    expect(negotiate("ru", "en-US")).toBe("ru");
    expect(negotiate(undefined, "pt-PT,pt;q=0.9")).toBe("pt-BR");
    expect(negotiate(undefined, "es-ES")).toBe("es-ES");
    expect(negotiate(undefined, "es-AR")).toBe("es-419");
    expect(negotiate("xx", "zz")).toBe("uz");
  });

  it("has every site string in Uzbek and English, and a full dictionary for each language", () => {
    const uz = JSON.parse(fs.readFileSync("content/ui-site/uz.json", "utf8"));
    const en = JSON.parse(fs.readFileSync("content/ui-site/en.json", "utf8"));
    expect(Object.keys(uz).sort()).toEqual(Object.keys(en).sort());
    for (const l of LOCALES) {
      const d = dictionary(l);
      for (const k of Object.keys(en)) expect(d[k], `${l}.${k}`).toBeTruthy();
    }
  });
});

describe("plans", () => {
  it("prices Pro in UZS and USD for both periods", () => {
    expect(plans().map((p) => p.id)).toEqual(["free", "pro"]);
    expect(findPrice("month", "UZS")).toBeDefined();
    expect(findPrice("year", "USD")).toBeDefined();
    expect(findPrice("week", "USD")).toBeUndefined();
  });
});
