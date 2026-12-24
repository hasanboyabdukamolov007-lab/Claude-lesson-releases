/**
 * Owner-only license tool for the Windows app.
 *
 *   npm run license:keygen                                   # once: makes the key pair
 *   npm run license:issue -- --name "Ali Valiyev" [--days 365] [--note "Telegram @ali, paid 12.01"]
 *   npx tsx scripts/license.ts revoke --id lic_0123abcd...   # adds the id to content/license-revoked.json
 *   npx tsx scripts/license.ts show MH1....                  # prints what a key says and whether it is valid
 *
 * The private key is written OUTSIDE this repository (default ~/.mahorat/license-private.pem, or
 * MAHORAT_LICENSE_PRIVATE_KEY_FILE). Never commit it: whoever has it can make licenses. Every issued key is logged
 * in issued-licenses.csv next to it (id, name, issued, expires, note), so you can see who got which key and revoke
 * one. The public key goes to content/license-public.pem; desktop/build-standalone.mjs compiles it into the app.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { signLicense, verifyLicense } from "../src/lib/desktop";

const privFile = process.env.MAHORAT_LICENSE_PRIVATE_KEY_FILE || path.join(os.homedir(), ".mahorat", "license-private.pem");
const ledger = path.join(path.dirname(privFile), "issued-licenses.csv");
const repo = process.cwd();
const pubFile = path.join(repo, "content", "license-public.pem");
const revokedFile = path.join(repo, "content", "license-revoked.json");
const [cmd, ...rest] = process.argv.slice(2);
const arg = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};
const stop = (msg: string): never => {
  console.error(msg);
  process.exit(1);
};

/** One CSV field: quoted, with quotes doubled, and no leading = + - @ (so a spreadsheet never runs it as a formula). */
export const csvField = (v: string) => `"${v.replace(/^[=+\-@\t\r]/, "'$&").replace(/"/g, '""')}"`;

function readPrivateKey(): crypto.KeyObject {
  if (!fs.existsSync(privFile)) stop(`No private key at ${privFile}. Run \`npm run license:keygen\` first, or set MAHORAT_LICENSE_PRIVATE_KEY_FILE.`);
  return crypto.createPrivateKey(fs.readFileSync(privFile, "utf8"));
}

function main() {
  if (cmd === "keygen") {
    if (fs.existsSync(privFile)) {
      stop(`A private key already exists at ${privFile}. Making a new one would invalidate every license issued so far, so this stops here.`);
    }
    if (path.resolve(privFile).startsWith(path.resolve(repo) + path.sep)) stop("The private key must be stored outside the repository.");
    const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
    fs.mkdirSync(path.dirname(privFile), { recursive: true, mode: 0o700 });
    fs.writeFileSync(privFile, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
    fs.writeFileSync(pubFile, publicKey.export({ type: "spki", format: "pem" }));
    console.log(`Private key: ${privFile}  (back it up somewhere safe; never commit it)`);
    console.log(`Public key:  ${pubFile}  (commit this file; release builds refuse to run without it)`);
  } else if (cmd === "issue") {
    const name = arg("name")?.trim() ?? "";
    if (!name) stop('Give the buyer\'s name: --name "Ali Valiyev"');
    if (name.length > 120) stop("The name can be at most 120 characters.");
    const daysRaw = arg("days");
    const days = daysRaw === undefined ? undefined : Number(daysRaw);
    if (days !== undefined && (!Number.isInteger(days) || days < 1 || days > 3650)) stop("--days must be a whole number from 1 to 3650.");
    const key = readPrivateKey();
    const id = `lic_${crypto.randomBytes(8).toString("hex")}`;
    const issued = new Date();
    const exp = days ? new Date(issued.getTime() + days * 86400_000).toISOString() : undefined;
    const lic = signLicense({ id, name, plan: "pro", ...(exp ? { exp } : {}) }, key);
    if (!fs.existsSync(ledger)) fs.writeFileSync(ledger, "id,name,issued,expires,note\n", { mode: 0o600 });
    fs.appendFileSync(ledger, [id, name, issued.toISOString(), exp ?? "", arg("note") ?? ""].map(csvField).join(",") + "\n");
    console.log(lic);
    console.error(`Logged as ${id} in ${ledger}`);
  } else if (cmd === "revoke") {
    const id = arg("id")?.trim() ?? "";
    if (!/^lic_[0-9a-f]{16}$/.test(id)) stop("Give the license id: --id lic_0123456789abcdef (see issued-licenses.csv).");
    const data = JSON.parse(fs.readFileSync(revokedFile, "utf8")) as { about?: string; revoked: string[] };
    if (data.revoked.includes(id)) stop(`${id} is already revoked.`);
    data.revoked.push(id);
    fs.writeFileSync(revokedFile, JSON.stringify(data, null, 2) + "\n");
    console.log(`Revoked ${id}. Commit content/license-revoked.json and release an update: the app ends Pro for this key once it updates.`);
  } else if (cmd === "show") {
    const raw = rest.join("");
    if (!raw) stop("Paste the key: npx tsx scripts/license.ts show MH1....");
    const pub = fs.existsSync(pubFile) ? crypto.createPublicKey(fs.readFileSync(pubFile, "utf8")) : null;
    const body = raw.replace(/\s+/g, "").split(".")[1] ?? "";
    try {
      console.log(JSON.parse(Buffer.from(body, "base64url").toString("utf8")));
    } catch {
      console.log("(the key's contents cannot be read)");
    }
    console.log(pub ? verifyLicense(raw, pub) : "No content/license-public.pem here, so the signature cannot be checked.");
  } else {
    stop("Usage: license.ts keygen | issue --name NAME [--days N] [--note TEXT] | revoke --id ID | show KEY");
  }
}

if (cmd) main();
