/**
 * Owner-only license tool for the Windows app.
 *
 *   npm run license:keygen                       # once: makes the key pair
 *   npm run license:issue -- --name "Ali Valiyev" [--days 365]
 *
 * The private key is written OUTSIDE this repository (default ~/.mahorat/license-private.pem,
 * or MAHORAT_LICENSE_PRIVATE_KEY_FILE). Never commit it: whoever has it can make licenses.
 * The public key goes to content/license-public.pem, which ships in the app.
 */
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { signLicense } from "../src/lib/desktop";

const privFile = process.env.MAHORAT_LICENSE_PRIVATE_KEY_FILE || path.join(os.homedir(), ".mahorat", "license-private.pem");
const pubFile = path.join(process.cwd(), "content", "license-public.pem");
const [cmd, ...rest] = process.argv.slice(2);
const arg = (name: string) => {
  const i = rest.indexOf(`--${name}`);
  return i >= 0 ? rest[i + 1] : undefined;
};

if (cmd === "keygen") {
  if (fs.existsSync(privFile)) {
    console.error(`A private key already exists at ${privFile}. Making a new one would invalidate every license issued so far, so this stops here.`);
    process.exit(1);
  }
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ed25519");
  fs.mkdirSync(path.dirname(privFile), { recursive: true, mode: 0o700 });
  fs.writeFileSync(privFile, privateKey.export({ type: "pkcs8", format: "pem" }), { mode: 0o600 });
  fs.writeFileSync(pubFile, publicKey.export({ type: "spki", format: "pem" }));
  console.log(`Private key: ${privFile}  (keep it safe and backed up; never commit it)`);
  console.log(`Public key:  ${pubFile}  (commit this file)`);
} else if (cmd === "issue") {
  const name = arg("name");
  if (!name) throw new Error('Give the buyer\'s name: --name "Ali Valiyev"');
  const days = arg("days");
  const key = crypto.createPrivateKey(fs.readFileSync(privFile, "utf8"));
  const lic = signLicense(
    {
      id: `lic_${crypto.randomBytes(8).toString("hex")}`,
      name,
      plan: "pro",
      ...(days ? { exp: new Date(Date.now() + Number(days) * 86400_000).toISOString() } : {}),
    },
    key,
  );
  console.log(lic);
} else {
  console.error("Usage: license.ts keygen | issue --name NAME [--days N]");
  process.exit(1);
}
