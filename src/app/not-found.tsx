import Link from "next/link";
import { pageContext } from "@/lib/page";
import { Icon } from "@/components/Icon";

export default async function NotFound() {
  const { t } = await pageContext();
  return (
    <section className="narrow">
      <h1>404</h1>
      <p>{t("notfound")}</p>
      <Link className="btn" href="/">
        <Icon name="left" size={18} />
        {t("to_home")}
      </Link>
    </section>
  );
}
