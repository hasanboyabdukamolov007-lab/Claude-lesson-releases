# Mahorat

An independent course site that teaches people to use Claude professionally in their own field.
Not affiliated with Anthropic.

## What is here

- 29 lessons in 8 levels (`content/lessons/*.json`), in Uzbek and English. Other languages show English with a note until they are translated. Levels 7 and 8 take a learner from the Claude API and tool use to agents, MCP, automations, deploying sites, reliability, and a capstone project.
- Every lesson ends with checks the learner must pass to finish it: single and multiple choice, putting steps in order, filling a gap, and "labs" where they do the task in Claude and paste the result.
- Each lesson as text, as slides, and read aloud by the browser. Video blocks are supported (`"type": "video"`) once videos exist.
- Accounts (email and password), progress, and a Pro plan that opens levels 3–8.
- A Claude assistant (streaming chat) and Claude grading of each lesson's practice task.
- Payments: a provider layer with Stripe ready, Payme and Click prepared but switched off, and a local test payment.
- Lesson updates: a daily check of the official Anthropic pages each lesson rests on, with changes listed on `/admin`.

## Run it on your computer

Needs Node.js 22 or newer. No database to install: development uses an embedded Postgres in `.data/`.

```bash
npm install
cp .env.example .env.local      # then set APP_SECRET (see below)
npm run dev                     # http://localhost:3000
```

`APP_SECRET` encrypts learners' API keys. Make one with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

To try buying Pro without real money, add `DEV_PAYMENTS=1` to `.env.local` (works only outside production).

## Windows app

The same site runs as an installable Windows app (`desktop/`). The app starts the site's server on the learner's own computer, signs them in as a single local learner, and keeps their progress in its own folder. There is no account, no payment page and no outside server: Pro opens with a license key, and Ustoz and grading use the learner's own Claude API key, stored encrypted on that computer.

Build the installer on Windows:

```bash
npm ci
npm run build:standalone        # the site's server, ready to ship inside the app
cd desktop && npm ci
npm run dist                    # desktop/dist/Mahorat-Setup-<version>.exe
```

GitHub Actions does the same on every pull request (`.github/workflows/desktop.yml`) and keeps the installer as a download on the run.

### Releasing an update

1. Raise `version` in `desktop/package.json`, for example to `0.3.0`, and merge.
2. Push a tag with the same number: `git tag v0.3.0 && git push origin v0.3.0`.
3. The workflow builds the installer and uploads it, with `latest.yml`, to a **draft** release.
4. Publish the draft on GitHub. Installed apps check for updates on start and every 6 hours, download it in the background, and install it when the learner restarts.

Auto-update reads releases from this repository, so the repository's releases must be public.

### License keys

Pro (levels 3–8) in the Windows app opens with a license key: `MH1.<payload>.<signature>`, where the payload (license id, buyer's name, optional end date) is signed with the owner's Ed25519 private key. The private key never goes in the repository; the app only holds the public key.

**Once, before the first release:**

```bash
npm run license:keygen               # private key to ~/.mahorat/license-private.pem, public key to content/license-public.pem
git add content/license-public.pem   # commit the public key
```

Back up `~/.mahorat/` (the private key and the issued-keys log) somewhere safe and offline. Without the private key no new licenses can be issued, and a new key pair makes every old license invalid (`keygen` refuses to overwrite an existing key).

**How the key gets into the app:** `desktop/build-standalone.mjs` reads `content/license-public.pem` (or `MAHORAT_LICENSE_PUBLIC_KEY`), checks that it is Ed25519, and compiles it into the server code for that build (`src/lib/license-public-key.ts`, restored afterwards). Nothing in the install folder can swap it. Release builds set `MAHORAT_REQUIRE_LICENSE_KEY=1`, so a build without a key fails instead of shipping an app where Pro can never be unlocked. Check without building: `node desktop/build-standalone.mjs --check-license-key`.

**Selling a license:**

```bash
npm run license:issue -- --name "Buyer's full name" --days 365 --note "Telegram @buyer, paid 2027-01-12"
```

It prints the key to send to the buyer and adds a line (id, name, issued, expires, note) to `~/.mahorat/issued-licenses.csv`. Leave out `--days` for a license with no end date. The buyer's name is shown on their Account page ("Litsenziya egasi: …").

**Revoking a license** (for example, a key posted in a public group):

```bash
npx tsx scripts/license.ts revoke --id lic_0123456789abcdef   # id from issued-licenses.csv
git add content/license-revoked.json                           # commit, then release an update
```

The revocation list ships inside every update: once a learner's app updates, a revoked key can no longer be activated, and Pro ends on the next start for a copy that already used it. To see what a key says and whether it is valid: `npx tsx scripts/license.ts show MH1....`.

Limits to know: a license is not tied to one computer, revocation reaches only apps that update, and the check uses the computer's clock. Online activation with a seat count would need a server, which Mahorat does not have yet.

The installer is not code-signed yet, so Windows SmartScreen shows a warning on first install. Signing needs a code-signing certificate.

## Who pays for Claude

`CLAUDE_BILLING_MODE` decides:

- `both` (default): a learner's own key if they added one, the site's `ANTHROPIC_API_KEY` otherwise, with `DAILY_LIMIT` requests per learner per day. With no site key set, every learner needs their own.
- `byok`: each learner adds their own Claude API key on the Account page.
- `platform`: the site's key is used for everyone, with the same daily limit.

Model: `CLAUDE_MODEL` (default `claude-opus-5-5`). Depth: `CLAUDE_EFFORT` (default `medium`).

## Scripts

```bash
npm test                        # 54 tests
npm run typecheck
npm run build && npm start      # production build
npm run sources:check           # compare lessons' official sources with the last check
npm run sources:check -- --draft   # also ask Claude to suggest lesson fixes (uses the API)
npm run content:translate -- --dry # list what would be translated, spends nothing
npm run content:translate       # translate lessons and site strings (uses the API)
```

The scripts that call Claude need credentials:

```bash
ant auth login   # or set ANTHROPIC_API_KEY
```

## Production

- `DATABASE_URL`: a Postgres database. Tables are created on first start from `drizzle/`.
- `APP_URL`: the public address, used for payment return links.
- `ADMIN_EMAILS`: comma-separated emails that can open `/admin`.
- Stripe: `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_MONTH`, `STRIPE_PRICE_YEAR`. Webhook address: `/api/billing/webhook/stripe` (events `checkout.session.completed`, `customer.subscription.updated`, `customer.subscription.deleted`).
- Run `npm run sources:check` once a day with your host's scheduler.

## Content

- Lessons: `content/lessons/<id>.json`, checked against `src/lib/content-schema.ts` at start-up.
- Official sources per lesson: `content/sources.json`.
- Prices: `content/plans.json` (placeholders until decided).
- Interface text: `content/ui/` (from the prototype) and `content/ui-site/` (site pages).
