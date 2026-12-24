import crypto from "node:crypto";

const SCRYPT = { N: 16384, r: 8, p: 1, keylen: 64 };

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, SCRYPT.keylen, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p, maxmem: 64 * 1024 * 1024 });
  return ["scrypt", SCRYPT.N, SCRYPT.r, SCRYPT.p, salt.toString("base64"), hash.toString("base64")].join("$");
}

export function verifyPassword(password: string, stored: string): boolean {
  const [alg, n, r, p, salt, hash] = stored.split("$");
  if (alg !== "scrypt" || !salt || !hash) return false;
  const expected = Buffer.from(hash, "base64");
  const actual = crypto.scryptSync(password, Buffer.from(salt, "base64"), expected.length, {
    N: Number(n), r: Number(r), p: Number(p), maxmem: 64 * 1024 * 1024,
  });
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}

/** Spends the same time as a real check, so a missing account cannot be told apart by timing. */
const DUMMY = hashPassword(crypto.randomBytes(12).toString("hex"));
export function burnPasswordCheck(password: string) {
  verifyPassword(password, DUMMY);
}

export function randomToken(bytes = 32): string {
  return crypto.randomBytes(bytes).toString("base64url");
}

export function sha256(text: string): string {
  return crypto.createHash("sha256").update(text).digest("hex");
}

export function newId(): string {
  return crypto.randomUUID();
}

function secretKey(): Buffer {
  const raw = process.env.APP_SECRET;
  if (!raw) throw new Error("APP_SECRET is not set");
  const key = Buffer.from(raw, "base64");
  if (key.length < 32) throw new Error("APP_SECRET must be at least 32 bytes, base64-encoded");
  return crypto.createHash("sha256").update(key).digest();
}

/** AES-256-GCM. Output: v1.<iv>.<tag>.<ciphertext>, all base64url. */
export function encrypt(plain: string): string {
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv("aes-256-gcm", secretKey(), iv);
  const body = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
  return ["v1", iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), body.toString("base64url")].join(".");
}

export function decrypt(sealed: string): string {
  const [v, iv, tag, body] = sealed.split(".");
  if (v !== "v1" || !iv || !tag || !body) throw new Error("Unknown ciphertext format");
  const decipher = crypto.createDecipheriv("aes-256-gcm", secretKey(), Buffer.from(iv, "base64url"));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(body, "base64url")), decipher.final()]).toString("utf8");
}

let processSecret: Buffer | null = null;
/**
 * HMAC-SHA256 under APP_SECRET, as hex. Used where a value must be stable for a learner but unguessable,
 * such as the order a quiz shows its options in. Without APP_SECRET (local development) a per-process secret is used.
 */
export function hmacHex(text: string): string {
  let key: Buffer;
  try {
    key = secretKey();
  } catch {
    processSecret ??= crypto.randomBytes(32);
    key = processSecret;
  }
  return crypto.createHmac("sha256", key).update(text).digest("hex");
}
