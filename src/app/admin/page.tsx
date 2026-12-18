import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { pageContext } from "@/lib/page";
import { isAdmin } from "@/lib/auth";
import { getLesson, localize } from "@/lib/content";
import { db, schema } from "@/db";
import { resolveItemAction } from "./actions";

export const metadata = { title: "Admin" };

export default async function AdminPage() {
  const { user, locale, t } = await pageContext();
  if (!isAdmin(user)) notFound();
  const d = await db();
  const items = await d.select().from(schema.reviewItems).where(eq(schema.reviewItems.status, "open")).orderBy(desc(schema.reviewItems.createdAt));
  return (
    <section>
      <h1 style={{ marginTop: 28 }}>{t("admin_t")}</h1>
      <p className="lead">{t("admin_s")}</p>
      {items.length === 0 && <p className="ok">{t("admin_none")}</p>}
      {items.map((it) => {
        const lesson = getLesson(it.lessonId);
        return (
          <div className="panel" key={it.id}>
            <p className="meta">
              <span className="badge">{it.kind}</span> {it.createdAt.toISOString().slice(0, 10)}
            </p>
            <h2>{lesson ? <Link href={`/learn/${lesson.id}`}>{localize(lesson, locale).title}</Link> : it.lessonId}</h2>
            <p>
              <a href={it.url} rel="noreferrer noopener" target="_blank">
                {it.url}
              </a>
            </p>
            <p>{it.detail}</p>
            {it.draft && (
              <div className="imp">
                <div className="ih">
                  <h4>{t("admin_draft")}</h4>
                </div>
                <pre>{it.draft}</pre>
              </div>
            )}
            <div className="row">
              <form action={resolveItemAction} className="inline">
                <input type="hidden" name="id" value={it.id} />
                <input type="hidden" name="status" value="done" />
                <button className="btn pri sm">{t("admin_done")}</button>
              </form>
              <form action={resolveItemAction} className="inline">
                <input type="hidden" name="id" value={it.id} />
                <input type="hidden" name="status" value="dismissed" />
                <button className="btn ghost sm">{t("admin_dismiss")}</button>
              </form>
            </div>
          </div>
        );
      })}
    </section>
  );
}
