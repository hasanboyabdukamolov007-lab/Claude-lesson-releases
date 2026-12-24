import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageContext } from "@/lib/page";
import { LEGAL_DOCS, legalText, seller, type LegalDoc } from "@/components/store";

type Props = { params: Promise<{ doc: string }> };
const isDoc = (d: string): d is LegalDoc => (LEGAL_DOCS as readonly string[]).includes(d);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { doc } = await params;
  const { t } = await pageContext();
  return isDoc(doc) ? { title: t(`legal_${doc}`) } : {};
}

/** Public offer, privacy policy and refund terms, written by the owner in content/seller.json. Empty means no page. */
export default async function LegalPage({ params }: Props) {
  const { doc } = await params;
  if (!isDoc(doc)) notFound();
  const { locale, t } = await pageContext();
  const text = legalText(doc, locale);
  if (!text) notFound();
  const s = seller();
  const facts = [
    [t("seller_name"), [s.legalForm, s.sellerName].filter(Boolean).join(" ")],
    [t("seller_tax"), s.taxId],
    [t("seller_address"), s.address],
    [t("seller_email"), s.email],
    [t("seller_phone"), s.phone],
  ].filter(([, v]) => v);
  return (
    <article className="legal">
      <h1>{t(`legal_${doc}`)}</h1>
      {text.split(/\n\s*\n/).map((para, i) =>
        para.startsWith("## ") ? <h2 key={i}>{para.slice(3).trim()}</h2> : <p key={i}>{para.trim()}</p>,
      )}
      {facts.length > 0 && (
        <dl className="seller">
          {facts.map(([k, v]) => (
            <div key={k}>
              <dt>{k}</dt>
              <dd>{v}</dd>
            </div>
          ))}
        </dl>
      )}
    </article>
  );
}
