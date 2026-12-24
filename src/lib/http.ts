/** JSON routes accept only same-site requests: a browser always sends Origin on POST. */
export function sameOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) return false;
  try {
    // X-Forwarded-Host counts only behind a configured proxy (TRUST_PROXY_HOPS); anyone can send it otherwise.
    const trust = Number(process.env.TRUST_PROXY_HOPS || 0) > 0;
    const host = (trust ? req.headers.get("x-forwarded-host") : null) ?? req.headers.get("host");
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });

const AI_STATUS: Record<string, number> = {
  needs_key: 400,
  not_configured: 400,
  daily_limit: 429,
  rate: 429,
  key_invalid: 400,
  no_credit: 402,
  model_unavailable: 400,
  retention: 400,
  pro_only: 403,
  busy: 503,
  offline: 502,
  refused: 502,
  unparsed: 502,
  err: 502,
};

/**
 * An error from an AI route: `error` is a stable code the page maps to its own text, and `message` is the same
 * explanation already in the learner's language (from the `a_<code>` strings), for pages that show it directly.
 */
export function aiError(code: string, t: (key: string) => string): Response {
  const key = code === "rate" ? "limit" : `a_${code}`;
  const text = t(key);
  return json({ error: code, message: text === key ? t("err") : text }, AI_STATUS[code] ?? 502);
}

/** Request body limits per route, in bytes. A body above its limit is refused with 413 before it is parsed. */
export const BODY_LIMITS = {
  small: 4 * 1024, // language switch
  check: 64 * 1024, // one answer: a lab text is at most 20,000 characters
  progress: 256 * 1024, // all answers of one lesson (at most 10 checks)
  grade: 32 * 1024, // one practice answer (6,000 characters)
  assistant: 1024 * 1024, // the chat history; the server trims it, so this only stops abuse
} as const;

export type BodyResult = { ok: true; data: unknown } | { ok: false; response: Response };

/** The one shape of a refused request on every JSON route: { error: code }, with a matching status. */
export const fail = (error: "forbidden" | "invalid" | "too_large" | "rate" | "login" | "locked", status: number) => json({ error }, status);

/**
 * Reads a JSON body of at most `limit` bytes. Never buffers more than the limit: a declared Content-Length above it is
 * refused at once, and a streamed body is cut off as soon as it passes the limit. Malformed JSON is "invalid" (400).
 */
export async function readJson(req: Request, limit: number): Promise<BodyResult> {
  const declared = Number(req.headers.get("content-length") ?? "");
  if (Number.isFinite(declared) && declared > limit) return { ok: false, response: fail("too_large", 413) };
  if (!req.body) return { ok: false, response: fail("invalid", 400) };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel().catch(() => undefined);
      return { ok: false, response: fail("too_large", 413) };
    }
    chunks.push(value);
  }
  try {
    return { ok: true, data: JSON.parse(Buffer.concat(chunks).toString("utf8")) };
  } catch {
    return { ok: false, response: fail("invalid", 400) };
  }
}
