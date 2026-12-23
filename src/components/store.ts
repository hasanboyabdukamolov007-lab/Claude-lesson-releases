import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { currencyFor, formatPrice, plans, PriceSchema, type Price } from "@/lib/plans";

/**
 * Shop and seller settings the owner fills in (content/plans.json "store", content/seller.json).
 * Everything is empty by default, and every screen hides what is empty: nothing about the seller is invented.
 */
const httpsUrl = z.string().refine((u) => u === "" || /^https:\/\/[^\s/$.?#][^\s]*$/i.test(u), "must be an https address");

const StoreSchema = z.object({
  purchaseUrl: httpsUrl.default(""),
  pricing: z.enum(["subscription", "one-time"]).default("subscription"),
  pricesConfirmed: z.boolean().default(false),
  oneTime: z.array(PriceSchema.omit({ period: true })).default([]),
  updatesMonths: z.number().int().min(0).max(120).default(0),
});
export type Store = z.infer<typeof StoreSchema>;

const Text = z.object({ uz: z.string().default(""), en: z.string().default("") });
const SellerSchema = z.object({
  sellerName: z.string().default(""),
  legalForm: z.string().default(""),
  taxId: z.string().default(""),
  address: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  supportUrl: httpsUrl.default(""),
  docs: z
    .object({ offer: Text.default({ uz: "", en: "" }), privacy: Text.default({ uz: "", en: "" }), refund: Text.default({ uz: "", en: "" }) })
    .default({ offer: { uz: "", en: "" }, privacy: { uz: "", en: "" }, refund: { uz: "", en: "" } }),
});
export type Seller = z.infer<typeof SellerSchema>;
export const LEGAL_DOCS = ["offer", "privacy", "refund"] as const;
export type LegalDoc = (typeof LEGAL_DOCS)[number];

const read = (file: string) => {
  const p = path.join(process.cwd(), "content", file);
  return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, "utf8")) as Record<string, unknown>) : {};
};

export function store(): Store {
  const parsed = StoreSchema.safeParse(read("plans.json").store ?? {});
  return parsed.success ? parsed.data : StoreSchema.parse({});
}

export function seller(): Seller {
  const parsed = SellerSchema.safeParse(read("seller.json"));
  return parsed.success ? parsed.data : SellerSchema.parse({});
}

/** A legal text in the reader's language, falling back to Uzbek, then English; "" when the owner has not written it. */
export function legalText(doc: LegalDoc, locale: string): string {
  const t = seller().docs[doc];
  return (locale === "en" ? t.en || t.uz : t.uz || t.en).trim();
}

export function legalLinks(locale: string): LegalDoc[] {
  return LEGAL_DOCS.filter((d) => legalText(d, locale));
}

/** The Pro price to show, or null while the owner has not confirmed prices. */
export function proPriceLabel(locale: string): { amount: string; per: "month" | "year" | "once"; alt?: string } | null {
  const s = store();
  if (!s.pricesConfirmed) return null;
  const cur = currencyFor(locale);
  if (s.pricing === "one-time") {
    const p = s.oneTime.find((x) => x.currency === cur) ?? s.oneTime[0];
    return p ? { amount: formatPrice({ ...p, period: "year" } as Price, locale), per: "once" } : null;
  }
  const pro = plans().find((x) => x.id === "pro");
  const pick = (period: "month" | "year") => pro?.prices.find((x) => x.period === period && x.currency === cur) ?? pro?.prices.find((x) => x.period === period);
  const m = pick("month");
  const y = pick("year");
  if (m) return { amount: formatPrice(m, locale), per: "month", alt: y ? formatPrice(y, locale) : undefined };
  if (y) return { amount: formatPrice(y, locale), per: "year" };
  return null;
}
