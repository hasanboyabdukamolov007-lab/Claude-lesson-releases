import Link from "next/link";
import { pageContext } from "@/lib/page";

export default async function NotFound() {
  const { t } = await pageContext();
  return (
    <section className="narrow">
      <h1>404</h1>
      <p>{t("notfound")}</p>
      <Link className="btn" href="/">
        Mahorat
      </Link>
    </section>
  );
}
