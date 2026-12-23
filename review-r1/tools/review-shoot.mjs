// Usage: node review-shoot.mjs <outDir> [--w=1280] [--h=800] [--dark] [--full] name=/path [name2=/path2 ...]
// Signs in to the local Mahorat server on 127.0.0.1:3999 (desktop mode) and screenshots each path.
// Also prints page errors and the visible text length of each page.
import { chromium } from 'playwright';
import fs from 'node:fs';
const args = process.argv.slice(2);
const out = args.shift();
fs.mkdirSync(out, { recursive: true });
const opt = { w: 1280, h: 800, dark: false, full: false, pro: false, en: false };
const shots = [];
for (const a of args) {
  if (a.startsWith('--w=')) opt.w = +a.slice(4);
  else if (a.startsWith('--h=')) opt.h = +a.slice(4);
  else if (a === '--dark') opt.dark = true;
  else if (a === '--full') opt.full = true;
  else if (a === '--pro') opt.pro = true;
  else if (a === '--en') opt.en = true;
  else { const i = a.indexOf('='); shots.push([a.slice(0, i), a.slice(i + 1)]); }
}
const browser = await chromium.launch({ executablePath: '/tmp/chromium', args: ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: opt.w, height: opt.h }, colorScheme: opt.dark ? 'dark' : 'light', deviceScaleFactor: 1 });
const page = await ctx.newPage();
const errs = [];
page.on('pageerror', e => errs.push(String(e.message).slice(0, 300)));
page.on('console', m => { if (m.type() === 'error') errs.push('console: ' + m.text().slice(0, 300)); });
const base = 'http://127.0.0.1:3999';
await page.goto(base + '/desktop/start?t=REVIEW_TOKEN_SET_LOCALLY', { waitUntil: 'networkidle' });
if (opt.pro) {
  await page.goto(base + '/account', { waitUntil: 'networkidle' });
  const t = page.locator('textarea[name=license]');
  if (await t.count()) { await t.fill(fs.readFileSync('/path/to/test-license.txt', 'utf8').trim()); await t.locator('xpath=ancestor::form').locator('button').click(); await page.waitForLoadState('networkidle'); }
}
if (opt.en) { await page.request.post(base + '/api/lang', { data: { lang: 'en' }, headers: { origin: base } }).catch(() => {}); }
for (const [name, p] of shots) {
  errs.length = 0;
  await page.goto(base + p, { waitUntil: 'networkidle' }).catch(e => errs.push('goto: ' + e.message));
  await page.waitForTimeout(1800);
  const file = `${out}/${name}.png`;
  await page.screenshot({ path: file, fullPage: opt.full });
  const len = await page.evaluate(() => document.body.innerText.length).catch(() => -1);
  console.log(JSON.stringify({ name, path: p, finalUrl: page.url().replace(base, ''), file, textLength: len, errors: [...errs] }));
}
await browser.close();
