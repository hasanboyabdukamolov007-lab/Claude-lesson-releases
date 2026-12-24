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
