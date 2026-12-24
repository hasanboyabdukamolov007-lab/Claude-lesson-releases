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

The same site runs as an installable Windows app (`desktop/`). The app starts the site's server on the learner's own computer (127.0.0.1 only), signs them in as a single local learner, and keeps their progress in its own folder. There is no account and no outside server: Pro opens with a license key, and Ustoz and grading use the learner's own Claude API key, stored encrypted on that computer (the encryption secret is sealed with Windows data protection, DPAPI).

### Installing (for learners)

**Oʻzbekcha**

1. `Mahorat-Setup-<versiya>.exe` faylini yuklab oling va ishga tushiring. Administrator huquqi kerak emas: Mahorat faqat sizning Windows foydalanuvchingiz uchun oʻrnatiladi.
2. Windows “Windows protected your PC” (“Компьютер защищен”) oynasini koʻrsatsa, **More info → Run anyway** (**Подробнее → Выполнить в любом случае**) ni bosing. Bu ogohlantirish ilova hali raqamli imzo bilan imzolanmagani uchun chiqadi.
3. Oʻrnatish bir necha soniyada tugaydi va Mahorat oʻzi ochiladi. Ish stoli va Start menyusida “Mahorat” yorligʻi paydo boʻladi.
4. Yangi versiya chiqsa, Mahorat yuklab olishdan oldin soʻraydi, yuklanishini vazifalar panelida koʻrsatadi va qayta ishga tushirishni taklif qiladi. Natijalaringiz saqlanib qoladi.
5. Natijalar, sozlamalar va API kaliti `%APPDATA%\Mahorat` papkasida, dastur esa `%LOCALAPPDATA%\Programs\Mahorat` papkasida turadi. Oʻchirish: **Sozlamalar → Ilovalar → Mahorat → Oʻchirish**. Oʻchiruvchi natijalaringizni ham oʻchirish-oʻchirmasligini soʻraydi; “Yoʻq” desangiz, ular qoladi.

**English**

1. Download `Mahorat-Setup-<version>.exe` and run it. No administrator rights are needed: Mahorat installs for your Windows user only.
2. If Windows shows “Windows protected your PC”, click **More info → Run anyway**. The warning appears because the app is not code-signed yet.
3. Installing takes a few seconds and Mahorat opens by itself, with a “Mahorat” shortcut on the desktop and in the Start menu.
4. When a new version is out, Mahorat asks before downloading it, shows the download on the taskbar, and offers to restart. Your progress is kept.
5. Progress, settings and the API key live in `%APPDATA%\Mahorat`; the program lives in `%LOCALAPPDATA%\Programs\Mahorat`. To remove it: **Settings → Apps → Mahorat → Uninstall**. The uninstaller asks whether to delete your progress too; choose “No” to keep it.

### How the app behaves

- One server per install: a second start only brings the open window forward, and `data\server.lock` stops a second server from opening the same database. If the app is killed (Task Manager, a crash), its server stops by itself within a few seconds. If the server stops while the app is open, the app offers to restart it.
- The local address keeps the same port between starts and updates (saved in `desktop-state.json`), so lesson drafts kept by the page survive.
- Before a new version first opens the database, the app copies it to `data\backups` (the newest two are kept); if the app then cannot start, the error dialog offers to restore the backup.
- The Mahorat menu has **License and account**, **Check for updates** and, when the course settings have one, **Buy Pro** (`content/plans.json` → `store.purchaseUrl`). The Help menu has the contact link and email when `content/seller.json` has them (`supportUrl`, `email`), the data and log folders, and **About**. Empty settings hide these items.
- Log file: `%APPDATA%\Mahorat\logs\mahorat.log`.

### Building

Build the installer on Windows:

```bash
npm ci
npm run build:standalone        # the site's server, ready to ship inside the app
cd desktop && npm ci
npm run dist                    # desktop/dist/Mahorat-Setup-<version>.exe
```

GitHub Actions does the same on every pull request (`.github/workflows/desktop.yml`), then starts the packaged app on the Windows runner three ways: the server on its own (`/learn` must answer 200), the whole app without a window (`MAHORAT_SMOKE=1`: start, sign in, stop, and check that the secret is sealed), and a normal start killed like Task Manager does (its server must stop by itself). The installer is kept as a download on the run.

To try the app on Linux: `npm run build:standalone`, then `cd desktop && npm run pack:linux` and run `dist/linux-unpacked/mahorat-desktop` (auto-update is Windows only).

### Releasing an update

1. Run `npm run license:keygen` once and commit `content/license-public.pem` (see License keys). Tag builds set `MAHORAT_REQUIRE_LICENSE_KEY=1`, so they stop when the key is missing.
2. Raise `version` in `desktop/package.json`, for example to `0.3.0`, and merge.
3. Push a tag with the same number: `git tag v0.3.0 && git push origin v0.3.0`.
4. The workflow builds and tests the installer, then a separate job (the only one allowed to write) puts `Mahorat-Setup-0.3.0.exe`, its `.blockmap` and `latest.yml` on a **draft** release.
5. Check that the draft has those three files, then publish it as the **latest release** (not a pre-release). Installed apps check on start and every 6 hours.

Auto-update reads releases from this repository, so the repository's releases must be public.

### Checklist on a real Windows PC (owner)

Before selling, on Windows 10 22H2 and Windows 11:

1. Uninstall any earlier test build of Mahorat first (0.2.0 used a different installer that could install for all users).
2. Install as a Windows user whose name has a space and Cyrillic letters; check the installer's language and that no administrator prompt appears.
3. SmartScreen: **More info → Run anyway** works; Windows Defender (and Kaspersky, if you can) do not quarantine the app.
4. The first start takes under 15 seconds; lessons open with the internet off.
5. Do half a lab, close and reopen the app: the draft is still there.
6. End **Mahorat** in Task Manager, then start it again: it opens normally and Task Manager shows no leftover Mahorat process.
7. Save an API key, restart the app: the key still works.
8. Publish a test update (for example 0.2.1): the app asks, shows progress, restarts into the new version, and progress, license and API key are kept.
9. Uninstall and choose “No”: `%APPDATA%\Mahorat` stays; reinstall continues where you stopped. Uninstall and choose “Yes”: the folder is gone.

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
npm run license:revoke -- --id lic_0123456789abcdef   # id from issued-licenses.csv
git add content/license-revoked.json                           # commit, then release an update
```

The revocation list ships inside every update: once a learner's app updates, a revoked key can no longer be activated, and Pro ends on the next start for a copy that already used it. To see what a key says and whether it is valid: `npm run license:show -- MH1....`.

Limits to know: a license is not tied to one computer, revocation reaches only apps that update, and the check uses the computer's clock. Online activation with a seat count would need a server, which Mahorat does not have yet.

The installer is not code-signed yet, so Windows SmartScreen shows a warning on first install. Signing needs a code-signing certificate.

## Who pays for Claude

`CLAUDE_BILLING_MODE` decides:

- `both` (default): a learner's own key if they added one, the site's `ANTHROPIC_API_KEY` otherwise, with `DAILY_LIMIT` requests per learner per day. With no site key set, every learner needs their own.
- `byok`: each learner adds their own Claude API key on the Account page.
- `platform`: the site's key is used for everyone, with the same daily limit.

Model: `CLAUDE_MODEL` (default `claude-opus-5-6`; accounts with zero data retention fall back to `claude-opus-5-5`, because Opus 5.6 needs 30-day retention). Depth: `CLAUDE_EFFORT` for chat (default `medium`) and `CLAUDE_GRADE_EFFORT` for grading (default `high`). Without Pro, a learner on the site's key gets `FREE_DAILY_LIMIT` requests a day (default 10). Behind a reverse proxy, set `TRUST_PROXY_HOPS` to the number of proxies so rate limits read the real client address; without it, forwarding headers are ignored.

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
