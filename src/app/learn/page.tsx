import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { courseCounts } from "@/lib/content";
import { pageContext } from "@/lib/page";
import { progressFor } from "@/lib/progress";
import { hasPro } from "@/lib/billing";
import { Catalog } from "@/components/Catalog";
import { needsWelcome } from "@/components/welcome-state";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await pageContext();
  return { title: t("cat_all") };
}

export default async function Learn() {
  const { user, locale, t } = await pageContext();
  const [done, pro] = await Promise.all([progressFor(user?.id), hasPro(user?.id)]);
  // The Windows app opens here on every start; the very first time, the learner sees the welcome screen first.
  if (await needsWelcome(user, done.size)) redirect("/welcome");
  return (
    <>
      <div className="page-h">
        <div>
          <h1>{t("cat_all")}</h1>
          <p>{t("learn_s", courseCounts())}</p>
        </div>
      </div>
      <Catalog locale={locale} t={t} done={done} pro={pro} user={user} />
    </>
  );
}
