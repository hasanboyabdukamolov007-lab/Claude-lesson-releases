import fs from "node:fs";
import path from "node:path";

/** The languages Anthropic officially supports for Claude's interface, plus Uzbek, the home language. */
export const LOCALES = ["uz", "en", "ru", "fr", "de", "es-419", "es-ES", "it", "pt-BR", "hi", "id", "ja", "ko"] as const;
export type Locale = (typeof LOCALES)[number];
export const DEFAULT_LOCALE: Locale = "uz";
export const FALLBACK_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "mh_lang";

export function isLocale(x: unknown): x is Locale {
  return typeof x === "string" && (LOCALES as readonly string[]).includes(x);
}

export type Dict = Record<string, string>;
const dicts = new Map<string, Dict>();

function readJson(file: string): Dict {
  return fs.existsSync(file) ? (JSON.parse(fs.readFileSync(file, "utf8")) as Dict) : {};
}

/** UI strings: the prototype's strings plus the site's own, each falling back to English, then Uzbek. */
export function dictionary(locale: Locale): Dict {
  const hit = dicts.get(locale);
  if (hit && process.env.NODE_ENV === "production") return hit;
  const dir = path.join(process.cwd(), "content");
  const layer = (code: string) => ({ ...readJson(path.join(dir, "ui", `${code}.json`)), ...readJson(path.join(dir, "ui-site", `${code}.json`)) });
  const merged = { ...layer(DEFAULT_LOCALE), ...layer(FALLBACK_LOCALE), ...layer(locale) };
  dicts.set(locale, merged);
  return merged;
}

export function format(template: string, vars?: Record<string, string | number>): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

export function translator(locale: Locale) {
  const d = dictionary(locale);
  return (key: string, vars?: Record<string, string | number>) => format(d[key] ?? key, vars);
}

export type Language = { code: Locale; name: string; english: string };
export function languages(): Language[] {
  return JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "languages.json"), "utf8")) as Language[];
}

/** Picks a locale from the cookie, then the browser's Accept-Language header. */
export function negotiate(cookie: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(cookie)) return cookie;
  for (const part of (acceptLanguage ?? "").split(",")) {
    const tag = part.split(";")[0]?.trim();
    if (!tag) continue;
    if (isLocale(tag)) return tag;
    const base = tag.split("-")[0].toLowerCase();
    if (base === "es") return tag.toLowerCase() === "es-es" ? "es-ES" : "es-419";
    if (base === "pt") return "pt-BR";
    if (isLocale(base)) return base;
  }
  return DEFAULT_LOCALE;
}
