import { describe, expect, it } from "vitest";
import { eq } from "drizzle-orm";
import { checkSources, pageText, summariseDiff, type Fetcher } from "@/lib/sources";
import { db, schema } from "@/db";
import { hit } from "@/lib/rate-limit";

const page = (body: string) => `<html><head><script>var x=1</script><style>p{}</style></head><body><nav>menu</nav><p>${body}</p></body></html>`;
const long = (s: string) => `${s} `.repeat(40);

describe("official source checks", () => {
  it("strips markup", () => {
    expect(pageText(page("Hello &amp; welcome"))).toBe("Hello & welcome");
  });

  it("records, then detects a change, then a missing page, without duplicate items", async () => {
    let body = long("Memory keeps facts across chats.");
    let status = 200;
    const fetcher: Fetcher = async () => ({ ok: status === 200, status, text: page(body) });
    const first = await checkSources(fetcher);
    expect(first.every((r) => r.result === "new")).toBe(true);
    expect((await checkSources(fetcher)).every((r) => r.result === "same")).toBe(true);

    body = long("Memory keeps facts across chats.") + " Memory is now available on the free plan too.";
    const changed = await checkSources(fetcher);
    expect(changed.every((r) => r.result === "changed")).toBe(true);
    const d = await db();
    const items = await d.select().from(schema.reviewItems).where(eq(schema.reviewItems.kind, "source_changed"));
    expect(items.length).toBeGreaterThan(0);
    expect(items[0].detail).toContain("free plan");

    status = 404;
    await checkSources(fetcher);
    await checkSources(fetcher);
    const down = await d.select().from(schema.reviewItems).where(eq(schema.reviewItems.kind, "source_unreachable"));
    const lessonsWithSources = new Set(first.flatMap((r) => r.lessons.map((l) => `${l}|${r.url}`)));
    expect(down.length).toBe(lessonsWithSources.size);
  });

  it("summarises added sentences", () => {
    expect(summariseDiff("Old sentence that is long enough.", "Old sentence that is long enough. A brand new sentence appears here.")).toContain("brand new");
  });
});

describe("rate limit", () => {
  it("counts within the window", async () => {
    const key = `k-${Math.random()}`;
    expect(await hit(key, 2, 60)).toBe(true);
    expect(await hit(key, 2, 60)).toBe(true);
    expect(await hit(key, 2, 60)).toBe(false);
  });
});
