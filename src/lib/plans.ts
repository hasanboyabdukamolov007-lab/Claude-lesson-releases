import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

export const PriceSchema = z.object({
  period: z.enum(["month", "year"]),
  currency: z.enum(["UZS", "USD"]),
  amount: z.number().int().positive(),
});
export type Price = z.infer<typeof PriceSchema>;

const PlansSchema = z.object({
  plans: z.array(z.object({ id: z.enum(["free", "pro"]), levels: z.array(z.number().int()), prices: z.array(PriceSchema) })),
});
export type Plan = z.infer<typeof PlansSchema>["plans"][number];

export function plans(): Plan[] {
  return PlansSchema.parse(JSON.parse(fs.readFileSync(path.join(process.cwd(), "content", "plans.json"), "utf8"))).plans;
}

export function findPrice(period: string, currency: string): Price | undefined {
  return plans().find((p) => p.id === "pro")?.prices.find((x) => x.period === period && x.currency === currency);
}

/** "99 000 soʻm" / "$9": both currencies are stored in minor units. */
export function formatPrice(p: Price, locale: string): string {
  const major = p.amount / 100;
  if (p.currency === "UZS") {
    const n = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 }).format(major).replace(/\s/g, "\u00a0");
    return `${n}\u00a0${locale === "uz" ? "soʻm" : "UZS"}`;
  }
  return new Intl.NumberFormat(locale === "uz" ? "en-US" : locale, {
    style: "currency",
    currency: p.currency,
    maximumFractionDigits: Number.isInteger(major) ? 0 : 2,
    minimumFractionDigits: Number.isInteger(major) ? 0 : 2,
  }).format(major);
}

/** Uzbek readers see soʻm; everyone else sees dollars. */
export function currencyFor(locale: string): Price["currency"] {
  return locale === "uz" ? "UZS" : "USD";
}

export function periodEnd(start: Date, period: "month" | "year"): Date {
  const d = new Date(start);
  if (period === "month") d.setUTCMonth(d.getUTCMonth() + 1);
  else d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d;
}
