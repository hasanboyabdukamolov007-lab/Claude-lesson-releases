// Mahorat for Windows: runs the course site on 127.0.0.1 inside a locked-down window,
// keeps exactly one local server per install, and updates itself from this repository's GitHub releases.
"use strict";

const { app, BrowserWindow, Menu, dialog, nativeTheme, safeStorage, screen, session, shell } = require("electron");
const { spawn, execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const APP_ID = "uz.mahorat.desktop";
const UPDATE_EVERY_MS = 6 * 60 * 60 * 1000;
const START_TIMEOUT_MS = 90_000;
const STOP_GRACE_MS = 4000;
const ASK_AGAIN_AFTER_MS = 3 * 24 * 60 * 60 * 1000;
const KEEP_BACKUPS = 2;
// MAHORAT_SMOKE=1: start the server with no window, check that it answers, stop it, exit 0 or 1 (used by CI).
const SMOKE = process.env.MAHORAT_SMOKE === "1";

let win = null;
let server = null; // the running server child process
let origin = null; // http://127.0.0.1:<port>
let quitting = false;
let lang = "uz";
const crashes = [];

/* ---------- Paths, state and log ---------- */

if (SMOKE && process.env.MAHORAT_SMOKE_DIR) app.setPath("userData", path.resolve(process.env.MAHORAT_SMOKE_DIR));
app.setAppUserModelId(APP_ID);

const userDir = () => app.getPath("userData");
const dataDir = () => path.join(userDir(), "data");
const logDir = () => path.join(userDir(), "logs");
const logFile = () => path.join(logDir(), "mahorat.log");
const stateFile = () => path.join(userDir(), "desktop-state.json");
const lockFile = () => path.join(dataDir(), "server.lock");

function log(...parts) {
  try {
    fs.mkdirSync(logDir(), { recursive: true });
    // Keep the log small: past 2 MB the old log becomes mahorat.old.log and a new one starts.
    if (fs.existsSync(logFile()) && fs.statSync(logFile()).size > 2_000_000) fs.renameSync(logFile(), path.join(logDir(), "mahorat.old.log"));
    fs.appendFileSync(logFile(), `[${new Date().toISOString()}] ${parts.join(" ")}\n`);
  } catch {
    /* logging must never break the app */
  }
}

function writeAtomic(file, data, mode) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, data, mode ? { mode } : undefined);
  fs.renameSync(tmp, file);
}

function rmQuiet(p) {
  try {
    fs.rmSync(p, { recursive: true, force: true });
  } catch (e) {
    log("could not remove", p, e?.message ?? e);
  }
}

let state = null;
function loadState() {
  if (state) return state;
  try {
    state = JSON.parse(fs.readFileSync(stateFile(), "utf8"));
    if (!state || typeof state !== "object") state = {};
  } catch {
    state = {};
  }
  return state;
}
function saveState() {
  try {
    writeAtomic(stateFile(), JSON.stringify(state ?? {}, null, 2));
  } catch (e) {
    log("could not save state", e?.message ?? e);
  }
}

/* ---------- Words the launcher shows (Uzbek first, English when the learner picked another language) ---------- */

const TEXT = {
  uz: {
    serverDied: "Mahoratning ichki serveri toʻxtab qoldi.",
    serverDiedDetail: "Darslar va natijalaringiz joyida. “Qayta ishga tushirish”ni bosing.\n\nMuammo takrorlansa, jurnal fayli shu yerda:\n{log}",
    serverLoop: "Mahoratning ichki serveri qayta-qayta toʻxtamoqda.",
    serverLoopDetail: "Kompyuterni oʻchirib yoqing, keyin Mahoratni yana oching. Yordam bermasa, ilovani qayta oʻrnating: natijalaringiz saqlanib qoladi.\n\nJurnal fayli: {log}",
    startFailed: "Mahoratni ishga tushirib boʻlmadi.",
    startFailedDetail: "{error}\n\nJurnal fayli: {log}",
    staleServer: "Oldingi ishga tushirishdan qolgan Mahorat jarayoni toʻxtamadi.",
    staleServerDetail: "Kompyuterni oʻchirib yoqing, keyin Mahoratni oching.",
    restoreAsk: "Oxirgi zaxira nusxadan tiklansinmi?",
    restoreAskDetail: "Natijalaringiz {date} holatiga qaytadi (versiya {v}). Hozirgi maʼlumotlar oʻchirilmaydi, ular shu papkada qoladi:\n{dir}",
    restoreFailed: "Zaxira nusxadan tiklab boʻlmadi.",
    btnRestart: "Qayta ishga tushirish",
    btnRetry: "Qayta urinish",
    btnRestore: "Zaxiradan tiklash",
    btnLogs: "Jurnal papkasini ochish",
    btnClose: "Yopish",
    btnCancel: "Bekor qilish",
    btnDownload: "Yuklab olish",
    btnLater: "Keyinroq",
    btnInstallNow: "Qayta ishga tushirib yangilash",
    upLatest: "Sizda eng soʻnggi versiya oʻrnatilgan.",
    upLatestDetail: "Versiya {v}. Yangi versiya chiqsa, Mahorat oʻzi xabar beradi.",
    upOffline: "Yangilanishni tekshirib boʻlmadi.",
    upOfflineDetail: "Internetga ulanganingizni tekshirib, keyinroq urinib koʻring.",
    upFailed: "Yangilanishni tekshirib boʻlmadi.",
    upFailedDetail: "Keyinroq urinib koʻring. Jurnal fayli: {log}",
    upAvailable: "Yangi versiya chiqdi: {v}",
    upAvailableDetail: "Hajmi taxminan {mb} MB. Yuklab olish fonda boradi, darslarni davom ettiravering. Natijalaringiz saqlanib qoladi.",
    upAvailableDetailNoSize: "Yuklab olish fonda boradi, darslarni davom ettiravering. Natijalaringiz saqlanib qoladi.",
    upDownloading: "Mahorat — yangilanish yuklanmoqda: {p}%",
    upDownloadFailed: "Yangilanishni yuklab boʻlmadi.",
    upDownloadFailedDetail: "Internet aloqasini tekshiring. Keyingi tekshiruvda yana urinib koʻramiz.",
    upReady: "Yangi versiya tayyor: {v}",
    upReadyDetail: "Hozir qayta ishga tushirsangiz, yangilanish bir daqiqa ichida oʻrnatiladi va Mahorat yana ochiladi. “Keyinroq” desangiz, ilovani yopganingizda oʻrnatiladi. Natijalaringiz saqlanib qoladi.",
    upDev: "Bu nusxa yangilanishlarni tekshirmaydi (ishlab chiquvchi nusxasi).",
    mApp: "Mahorat",
    mCheck: "Yangilanishni tekshirish",
    mData: "Maʼlumotlar papkasini ochish",
    mLogs: "Jurnal papkasini ochish",
    mVersion: "Versiya {v}",
    mQuit: "Chiqish",
    mView: "Koʻrinish",
    mReload: "Qayta yuklash",
    mZoomIn: "Kattalashtirish",
    mZoomOut: "Kichraytirish",
    mZoomReset: "Asl oʻlcham",
    mFullscreen: "Toʻliq ekran",
    mEdit: "Tahrirlash",
    mUndo: "Bekor qilish",
    mRedo: "Qaytarish",
    mCut: "Kesib olish",
    mCopy: "Nusxa olish",
    mPaste: "Joylash",
    mSelectAll: "Hammasini belgilash",
  },
  en: {
    serverDied: "Mahorat's local server stopped.",
    serverDiedDetail: "Your lessons and progress are safe. Press “Restart”.\n\nIf this keeps happening, the log file is here:\n{log}",
    serverLoop: "Mahorat's local server keeps stopping.",
    serverLoopDetail: "Restart your computer, then open Mahorat again. If that does not help, reinstall the app: your progress is kept.\n\nLog file: {log}",
    startFailed: "Mahorat could not start.",
    startFailedDetail: "{error}\n\nLog file: {log}",
    staleServer: "A Mahorat process from an earlier run did not stop.",
    staleServerDetail: "Restart your computer, then open Mahorat.",
    restoreAsk: "Restore from the latest backup?",
    restoreAskDetail: "Your progress goes back to {date} (version {v}). Your current data is not deleted; it stays in this folder:\n{dir}",
    restoreFailed: "The backup could not be restored.",
    btnRestart: "Restart",
    btnRetry: "Try again",
    btnRestore: "Restore backup",
    btnLogs: "Open log folder",
    btnClose: "Close",
    btnCancel: "Cancel",
    btnDownload: "Download",
    btnLater: "Later",
    btnInstallNow: "Restart and update",
    upLatest: "You have the latest version.",
    upLatestDetail: "Version {v}. Mahorat tells you when a new version is out.",
    upOffline: "Could not check for updates.",
    upOfflineDetail: "Check that you are online and try again later.",
    upFailed: "Could not check for updates.",
    upFailedDetail: "Try again later. Log file: {log}",
    upAvailable: "A new version is out: {v}",
    upAvailableDetail: "About {mb} MB. It downloads in the background, so you can keep learning. Your progress is kept.",
    upAvailableDetailNoSize: "It downloads in the background, so you can keep learning. Your progress is kept.",
    upDownloading: "Mahorat — downloading update: {p}%",
    upDownloadFailed: "The update could not be downloaded.",
    upDownloadFailedDetail: "Check your internet connection. Mahorat tries again at the next check.",
    upReady: "The new version is ready: {v}",
    upReadyDetail: "Restart now and the update installs within a minute, then Mahorat opens again. Choose “Later” and it installs when you close the app. Your progress is kept.",
    upDev: "This copy does not check for updates (developer copy).",
    mApp: "Mahorat",
    mCheck: "Check for updates",
    mData: "Open data folder",
    mLogs: "Open log folder",
    mVersion: "Version {v}",
    mQuit: "Quit",
    mView: "View",
    mReload: "Reload",
    mZoomIn: "Zoom in",
    mZoomOut: "Zoom out",
    mZoomReset: "Actual size",
    mFullscreen: "Full screen",
    mEdit: "Edit",
    mUndo: "Undo",
    mRedo: "Redo",
    mCut: "Cut",
    mCopy: "Copy",
    mPaste: "Paste",
    mSelectAll: "Select all",
  },
};

function t(key, vars = {}) {
  const s = TEXT[lang]?.[key] ?? TEXT.uz[key] ?? key;
  return s.replace(/\{(\w+)\}/g, (m, k) => (k in vars ? String(vars[k]) : m));
}

/** The site keeps the learner's language in the mh_lang cookie. Uzbek unless they picked another language. */
async function refreshLang() {
  try {
    const [c] = await session.defaultSession.cookies.get({ name: "mh_lang" });
    const next = c && c.value && c.value !== "uz" ? "en" : "uz";
    if (next !== lang) {
      lang = next;
      loadState().lang = lang;
      saveState();
      buildMenu();
    }
  } catch {
    /* keep the current language */
  }
}

/* ---------- The secret that encrypts the learner's API key ----------
 * A random 32-byte key made once per install. It is sealed with Windows DPAPI (Electron safeStorage),
 * so a copy of the data folder alone cannot decrypt the stored API key. Version 0.2.0 kept it in
 * plain text in secret.key: that file is sealed into secret.key.enc and removed on the first start.
 */
const validSecret = (s) => typeof s === "string" && Buffer.from(s, "base64").length >= 32;

function appSecret() {
  const plain = path.join(userDir(), "secret.key");
  const sealed = path.join(userDir(), "secret.key.enc");
  let canSeal = false;
  try {
    canSeal = safeStorage.isEncryptionAvailable();
  } catch {
    canSeal = false;
  }

  if (canSeal && fs.existsSync(sealed)) {
    try {
      const s = safeStorage.decryptString(fs.readFileSync(sealed)).trim();
      if (validSecret(s)) {
        if (fs.existsSync(plain)) rmQuiet(plain);
        return s;
      }
      log("secret: sealed secret is malformed");
    } catch (e) {
      log("secret: cannot unseal (data copied from another Windows account?)", e?.message ?? e);
    }
    // Keep the unreadable file for support and start a new secret. A saved API key must then be entered again.
    try {
      fs.renameSync(sealed, `${sealed}.unreadable-${Date.now()}`);
    } catch {
      rmQuiet(sealed);
    }
  }

  let secret = null;
  if (fs.existsSync(plain)) {
    const s = fs.readFileSync(plain, "utf8").trim();
    if (validSecret(s)) secret = s;
  }
  secret ??= crypto.randomBytes(32).toString("base64");

  if (canSeal) {
    try {
      writeAtomic(sealed, safeStorage.encryptString(secret));
      if (safeStorage.decryptString(fs.readFileSync(sealed)) === secret) {
        if (fs.existsSync(plain)) {
          rmQuiet(plain);
          log("secret: moved the plain secret.key into secret.key.enc (sealed by the OS)");
        }
        return secret;
      }
      log("secret: sealing did not round-trip, keeping the plain file");
    } catch (e) {
      log("secret: sealing failed, keeping the plain file", e?.message ?? e);
    }
  }
  if (!fs.existsSync(plain) || fs.readFileSync(plain, "utf8").trim() !== secret) writeAtomic(plain, secret, 0o600);
  return secret;
}

/* ---------- A port that stays the same ----------
 * The page origin includes the port, and the browser keeps lab and quiz drafts per origin.
 * So the first free port is remembered and reused on every start and after updates.
 */
function canListen(port) {
  return new Promise((resolve) => {
    const srv = net.createServer();
    srv.unref();
    srv.once("error", () => resolve(false));
    srv.listen({ port, host: "127.0.0.1", exclusive: true }, () => srv.close(() => resolve(true)));
  });
}

function anyFreePort() {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.unref();
    srv.on("error", reject);
    srv.listen(0, "127.0.0.1", () => {
      const { port } = srv.address();
      srv.close(() => resolve(port));
    });
  });
}

async function pickPort() {
  const st = loadState();
  if (Number.isInteger(st.port) && st.port > 1024 && st.port < 65536) {
    if (await canListen(st.port)) {
      if (st.portMisses) {
        st.portMisses = 0;
        saveState();
      }
      return st.port;
    }
    // Busy this time. Use another port for now; adopt a new home port only if it stays busy.
    st.portMisses = (st.portMisses ?? 0) + 1;
    log(`port ${st.port} is busy (${st.portMisses} time(s) in a row)`);
    if (st.portMisses < 3) {
      saveState();
      return anyFreePort();
    }
  }
  // Below the Windows ephemeral range (49152+), where outgoing connections take ports at random.
  let p = 0;
  for (let i = 0; i < 12 && !p; i++) {
    const candidate = 21000 + crypto.randomInt(9000);
    if (await canListen(candidate)) p = candidate;
  }
  p ||= await anyFreePort();
  st.port = p;
  st.portMisses = 0;
  saveState();
  return p;
}

/* ---------- One server per database ----------
 * The single-instance lock keeps a second launcher away. The lock file next to the database
 * records the server's process id, so a server left running by a crashed launcher is stopped
 * before a new one opens the same PGlite folder.
 */
function alive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (e) {
    return e.code === "EPERM";
  }
}

function looksLikeOurServer(pid) {
  try {
    if (process.platform === "win32") {
      const out = execFileSync("tasklist", ["/FI", `PID eq ${pid}`, "/FO", "CSV", "/NH"], { encoding: "utf8", windowsHide: true, timeout: 5000 });
      return out.toLowerCase().includes(`"${path.basename(process.execPath).toLowerCase()}"`);
    }
    if (process.platform === "linux") return fs.readFileSync(`/proc/${pid}/cmdline`, "utf8").includes("server.js");
    return execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8", timeout: 5000 }).includes("server.js");
  } catch {
    return false;
  }
}

async function clearStaleServer() {
  let info = null;
  try {
    info = JSON.parse(fs.readFileSync(lockFile(), "utf8"));
  } catch {
    return;
  }
  const pid = Number(info?.pid);
  if (pid && pid !== process.pid && alive(pid) && looksLikeOurServer(pid)) {
    log(`stopping a server left from an earlier run: pid=${pid} port=${info.port}`);
    try {
      process.kill(pid);
    } catch {
      /* already gone */
    }
    const until = Date.now() + 6000;
    while (alive(pid) && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
    if (alive(pid)) {
      const err = new Error(t("staleServer"));
      err.detail = t("staleServerDetail");
      throw err;
    }
  }
  rmQuiet(lockFile());
}

/* ---------- Backups ----------
 * Before a new version opens the database for the first time (and runs its migrations),
 * the database folder is copied to data/backups. The newest two copies are kept.
 */
const backupsDir = () => path.join(dataDir(), "backups");

function listBackups() {
  try {
    return fs
      .readdirSync(backupsDir(), { withFileTypes: true })
      .filter((e) => e.isDirectory() && e.name.startsWith("pglite-"))
      .map((e) => {
        const dir = path.join(backupsDir(), e.name);
        return { dir, name: e.name, time: fs.statSync(dir).mtimeMs };
      })
      .sort((a, b) => b.time - a.time);
  } catch {
    return [];
  }
}

function backupOnUpgrade() {
  const st = loadState();
  const current = app.getVersion();
  const db = path.join(dataDir(), "pglite");
  if (st.lastVersion && st.lastVersion !== current && fs.existsSync(db)) {
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const dest = path.join(backupsDir(), `pglite-${String(st.lastVersion).replace(/[^\w.]/g, "")}-${stamp}`);
    try {
      fs.cpSync(db, dest, { recursive: true });
      log(`backed up the database before ${st.lastVersion} -> ${current}: ${dest}`);
      for (const old of listBackups().slice(KEEP_BACKUPS)) rmQuiet(old.dir);
    } catch (e) {
      log("backup failed", e?.message ?? e);
    }
  }
  if (st.lastVersion !== current) {
    st.lastVersion = current;
    saveState();
  }
}

async function offerRestore() {
  const [latest] = listBackups();
  if (!latest) return false;
  const version = latest.name.split("-")[1] ?? "?";
  const keep = path.join(dataDir(), `pglite-before-restore-${Date.now()}`);
  const { response } = await dialog.showMessageBox(win ?? undefined, {
    type: "question",
    title: "Mahorat",
    message: t("restoreAsk"),
    detail: t("restoreAskDetail", { date: new Date(latest.time).toLocaleString(lang === "uz" ? "uz-UZ" : "en-GB"), v: version, dir: keep }),
    buttons: [t("btnRestore"), t("btnCancel")],
    defaultId: 0,
    cancelId: 1,
  });
  if (response !== 0) return false;
  try {
    const db = path.join(dataDir(), "pglite");
    if (fs.existsSync(db)) fs.renameSync(db, keep);
    fs.cpSync(latest.dir, db, { recursive: true });
    log(`restored ${latest.dir}; the previous database is in ${keep}`);
    return true;
  } catch (e) {
    log("restore failed", e?.message ?? e);
    dialog.showErrorBox("Mahorat", `${t("restoreFailed")}\n\n${e?.message ?? e}`);
    return false;
  }
}

/* ---------- The local server ----------
 * The server runs as this same executable in Node mode (ELECTRON_RUN_AS_NODE). A small guard,
 * passed with -e, starts it and exits as soon as the launcher is gone: its stdin is a pipe from the
 * launcher, which the operating system closes when the launcher exits for any reason, including a
 * crash or a Task Manager kill. It also watches the launcher's process id. On a normal quit the
 * launcher closes the pipe, the guard lets Next shut down, and only a straggler is killed.
 */
const SERVER_GUARD = `
const entry = process.argv[process.argv.length - 1];
let stopping = false;
const stop = () => {
  if (stopping) return;
  stopping = true;
  setTimeout(() => process.exit(0), 3000).unref();
  if (process.listenerCount("SIGTERM") > 0) process.emit("SIGTERM", "SIGTERM");
  else process.exit(0);
};
process.stdin.on("end", stop);
process.stdin.on("error", stop);
process.stdin.resume();
const parent = Number(process.env.MAHORAT_PARENT_PID);
if (parent) {
  setInterval(() => {
    try { process.kill(parent, 0); } catch (e) { if (e.code === "ESRCH") stop(); }
  }, 2000).unref();
}
import(require("node:url").pathToFileURL(entry).href).catch((e) => { console.error(e); process.exit(1); });
`;

function serverDir() {
  return app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", ".next", "standalone");
}

/** Only what the server needs. The user's own variables (DATABASE_URL, API keys) must not leak in. */
function serverEnv(port, token) {
  const keep = ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "LANG"];
  // An office proxy must keep working for Claude calls.
  const proxy = ["HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy"];
  const env = {};
  for (const k of [...keep, ...proxy]) if (process.env[k]) env[k] = process.env[k];
  if (proxy.some((k) => process.env[k])) env.NODE_USE_ENV_PROXY = "1";
  return {
    ...env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    MAHORAT_DESKTOP: "1",
    MAHORAT_LAUNCH_TOKEN: token,
    MAHORAT_DATA_DIR: dataDir(),
    MAHORAT_VERSION: app.getVersion(),
    MAHORAT_PARENT_PID: String(process.pid),
    APP_SECRET: appSecret(),
  };
}

function waitUntilUp(url, exited) {
  const until = Date.now() + START_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    let done = false;
    exited.then((why) => {
      if (!done) {
        done = true;
        reject(new Error(why));
      }
    });
    const tryOnce = () => {
      if (done) return;
      const req = http.get(url, (res) => {
        res.resume();
        if (!done) {
          done = true;
          resolve();
        }
      });
      req.setTimeout(3000, () => req.destroy());
      req.on("error", () => {
        if (done) return;
        if (Date.now() > until) {
          done = true;
          reject(new Error("The local server did not start in time."));
        } else setTimeout(tryOnce, 300);
      });
    };
    tryOnce();
  });
}

/** Starts the server and resolves with the one-time sign-in address for the window. */
async function startServer() {
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) throw new Error(`Server files are missing: ${entry}`);
  fs.mkdirSync(dataDir(), { recursive: true });
  await clearStaleServer();
  backupOnUpgrade();

  const port = await pickPort();
  const token = crypto.randomBytes(32).toString("base64url");
  const child = spawn(process.execPath, ["-e", SERVER_GUARD, entry], {
    cwd: dir,
    env: serverEnv(port, token),
    stdio: ["pipe", "pipe", "pipe"],
    windowsHide: true,
  });
  server = child;
  let tail = "";
  child.stdout.on("data", (b) => log("server:", b.toString().trimEnd()));
  child.stderr.on("data", (b) => {
    const s = b.toString();
    tail = (tail + s).slice(-1500);
    log("server!", s.trimEnd());
  });
  child.stdin.on("error", () => {
    /* the server is gone; its exit is handled below */
  });
  const exited = new Promise((resolve) => {
    child.on("error", (e) => {
      log("server could not start", e?.message ?? e);
      resolve(`The local server could not start: ${e?.message ?? e}`);
    });
    child.on("exit", (code, signal) => {
      log(`server exited code=${code} signal=${signal}${child.expected ? " (asked to stop)" : ""}`);
      if (server === child) server = null;
      try {
        if (JSON.parse(fs.readFileSync(lockFile(), "utf8")).pid === child.pid) rmQuiet(lockFile());
      } catch {
        /* no lock to remove */
      }
      resolve(`The local server stopped while starting (code ${code}). ${tail.trim().split("\n").slice(-3).join(" ")}`.trim());
      if (!quitting && !child.expected && child.started) onServerDied();
    });
  });
  if (child.pid) writeAtomic(lockFile(), JSON.stringify({ pid: child.pid, port, launcherPid: process.pid, version: app.getVersion(), startedAt: new Date().toISOString() }));

  origin = `http://127.0.0.1:${port}`;
  await waitUntilUp(`${origin}/learn`, exited);
  child.started = true;
  log(`server ready on ${origin} (pid ${child.pid})`);
  return { url: `${origin}/desktop/start?t=${encodeURIComponent(token)}`, token };
}

/** Asks the server to finish its work, then makes sure it is gone. */
function stopServer() {
  const child = server;
  if (!child || child.exitCode !== null || child.signalCode !== null) return Promise.resolve();
  child.expected = true;
  return new Promise((resolve) => {
    let finished = false;
    let timer = null;
    const finish = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      resolve();
    };
    child.once("exit", finish);
    try {
      child.stdin.end();
    } catch {
      /* already closed */
    }
    timer = setTimeout(() => {
      log("server did not stop in time; ending it");
      try {
        child.kill();
      } catch {
        /* already gone */
      }
      setTimeout(finish, 1000);
    }, STOP_GRACE_MS);
  });
}

async function openApp() {
  for (;;) {
    try {
      if (win && !win.isDestroyed()) await win.loadFile(path.join(__dirname, "loading.html"), { hash: lang === "en" ? "en" : "uz" });
      const { url } = await startServer();
      if (win && !win.isDestroyed()) await win.loadURL(url);
      return true;
    } catch (e) {
      log("start failed", e?.stack ?? String(e));
      await stopServer();
      const hasBackup = listBackups().length > 0;
      const buttons = [t("btnRetry"), ...(hasBackup ? [t("btnRestore")] : []), t("btnLogs"), t("btnClose")];
      const { response } = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, {
        type: "error",
        title: "Mahorat",
        message: t("startFailed"),
        detail: e?.detail ?? t("startFailedDetail", { error: e?.message ?? String(e), log: logFile() }),
        buttons,
        defaultId: 0,
        cancelId: buttons.length - 1,
      });
      const picked = buttons[response];
      if (picked === t("btnRetry")) continue;
      if (picked === t("btnRestore")) {
        await offerRestore();
        continue;
      }
      if (picked === t("btnLogs")) {
        shell.showItemInFolder(logFile());
        continue;
      }
      quitting = true;
      app.quit();
      return false;
    }
  }
}

async function onServerDied() {
  const now = Date.now();
  crashes.push(now);
  while (crashes.length && now - crashes[0] > 3 * 60_000) crashes.shift();
  const looping = crashes.length >= 3;
  const buttons = looping ? [t("btnLogs"), t("btnClose")] : [t("btnRestart"), t("btnClose")];
  const { response } = await dialog.showMessageBox(win && !win.isDestroyed() ? win : undefined, {
    type: "error",
    title: "Mahorat",
    message: looping ? t("serverLoop") : t("serverDied"),
    detail: looping ? t("serverLoopDetail", { log: logFile() }) : t("serverDiedDetail", { log: logFile() }),
    buttons,
    defaultId: 0,
    cancelId: 1,
  });
  if (!looping && response === 0) {
    await openApp();
    return;
  }
  if (looping && response === 0) shell.showItemInFolder(logFile());
  quitting = true;
  app.quit();
}

/* ---------- The window ---------- */

function isOurs(url) {
  try {
    return origin !== null && new URL(url).origin === origin;
  } catch {
    return false;
  }
}

function openOutside(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" || u.protocol === "http:" || u.protocol === "mailto:") shell.openExternal(u.toString());
  } catch {
    /* ignore malformed links */
  }
}

function savedBounds() {
  const b = loadState().window;
  if (!b || !Number.isFinite(b.width) || !Number.isFinite(b.height)) return null;
  const area = screen.getDisplayMatching(b).workArea;
  const visible = b.x < area.x + area.width - 80 && b.x + b.width > area.x + 80 && b.y >= area.y - 10 && b.y < area.y + area.height - 80;
  return visible ? b : { width: b.width, height: b.height, maximized: b.maximized };
}

function createWindow() {
  const b = savedBounds();
  win = new BrowserWindow({
    width: Math.max(b?.width ?? 1280, 380),
    height: Math.max(b?.height ?? 860, 560),
    ...(b && Number.isFinite(b.x) ? { x: b.x, y: b.y } : {}),
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: "Mahorat",
    backgroundColor: nativeTheme.shouldUseDarkColors ? "#12142A" : "#F6F7FB",
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  win.once("ready-to-show", () => {
    if (b?.maximized) win.maximize();
    win.show();
  });

  // The window only ever shows the local site. Its own links open in place; other sites open in the learner's browser.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isOurs(url)) win.loadURL(url);
    else openOutside(url);
    return { action: "deny" };
  });
  const keepInside = (e, url) => {
    if (!isOurs(url)) {
      e.preventDefault();
      openOutside(url);
    }
  };
  win.webContents.on("will-navigate", keepInside);
  win.webContents.on("will-redirect", keepInside);
  win.webContents.on("did-navigate", () => refreshLang());
  win.webContents.on("did-navigate-in-page", () => refreshLang());

  const pageCrashes = [];
  win.webContents.on("render-process-gone", (_e, details) => {
    log("page process gone", details.reason, details.exitCode);
    if (quitting || details.reason === "clean-exit") return;
    const now = Date.now();
    pageCrashes.push(now);
    while (pageCrashes.length && now - pageCrashes[0] > 60_000) pageCrashes.shift();
    if (pageCrashes.length <= 3 && origin) setTimeout(() => win && !win.isDestroyed() && win.loadURL(`${origin}/learn`), 500);
  });

  win.on("close", () => {
    try {
      loadState().window = { ...win.getNormalBounds(), maximized: win.isMaximized() };
      saveState();
    } catch {
      /* not important */
    }
  });
  win.on("closed", () => {
    win = null;
  });
  return win;
}

function buildMenu() {
  const template = [
    {
      label: t("mApp"),
      submenu: [
        { label: t("mCheck"), click: () => checkForUpdates(true) },
        { label: t("mData"), click: () => shell.openPath(userDir()) },
        { label: t("mLogs"), click: () => shell.showItemInFolder(logFile()) },
        { type: "separator" },
        { label: t("mVersion", { v: app.getVersion() }), enabled: false },
        { type: "separator" },
        { role: "quit", label: t("mQuit") },
      ],
    },
    {
      label: t("mView"),
      submenu: [
        { role: "reload", label: t("mReload") },
        { role: "zoomIn", label: t("mZoomIn") },
        { role: "zoomOut", label: t("mZoomOut") },
        { role: "resetZoom", label: t("mZoomReset") },
        { role: "togglefullscreen", label: t("mFullscreen") },
        ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }]),
      ],
    },
    {
      label: t("mEdit"),
      submenu: [
        { role: "undo", label: t("mUndo") },
        { role: "redo", label: t("mRedo") },
        { type: "separator" },
        { role: "cut", label: t("mCut") },
        { role: "copy", label: t("mCopy") },
        { role: "paste", label: t("mPaste") },
        { role: "selectAll", label: t("mSelectAll") },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Updates ----------
 * electron-updater reads latest.yml from this repository's published GitHub releases.
 * It asks before downloading (mobile data can be metered), shows progress on the taskbar,
 * checks the installer's sha512, and installs on restart or when the app is closed.
 * A missing or draft release is normal before the first release, so it is never shown as an error.
 */
let updater = null;
const upd = { phase: "idle", manual: false, readyVersion: null };

const QUIET_UPDATE_ERRORS = new Set([
  "ERR_UPDATER_LATEST_VERSION_NOT_FOUND",
  "ERR_UPDATER_NO_PUBLISHED_VERSIONS",
  "ERR_UPDATER_CHANNEL_FILE_NOT_FOUND",
  "ERR_UPDATER_RELEASE_NOT_FOUND",
  "ERR_UPDATER_ASSET_NOT_FOUND",
]);
const OFFLINE = /ENOTFOUND|EAI_AGAIN|ETIMEDOUT|ECONNREFUSED|ECONNRESET|ENETUNREACH|EHOSTUNREACH|net::ERR_|socket hang up|timeout/i;

/** "none": no published release yet (normal), "offline": no internet, "other": anything else. */
function updateErrorKind(e) {
  const msg = `${e?.code ?? ""} ${e?.message ?? e}`;
  if (QUIET_UPDATE_ERRORS.has(e?.code) || e?.statusCode === 404 || /\b404\b|No published versions|Unable to find latest version|Cannot find latest/i.test(msg)) return "none";
  if (OFFLINE.test(msg)) return "offline";
  return "other";
}

function info(message, detail) {
  return dialog.showMessageBox(win ?? undefined, { type: "info", title: "Mahorat", message, detail });
}

function setDownloadProgress(p) {
  if (!win || win.isDestroyed()) return;
  if (p === null) {
    win.setProgressBar(-1);
    win.setTitle("Mahorat");
  } else {
    win.setProgressBar(Math.max(0, Math.min(1, p / 100)));
    win.setTitle(t("upDownloading", { p: Math.floor(p) }));
  }
}

async function askToInstall(version) {
  const { response } = await dialog.showMessageBox(win ?? undefined, {
    type: "info",
    title: "Mahorat",
    message: t("upReady", { v: version }),
    detail: t("upReadyDetail"),
    buttons: [t("btnInstallNow"), t("btnLater")],
    defaultId: 0,
    cancelId: 1,
  });
  if (response === 0) {
    quitting = true;
    await stopServer();
    updater.quitAndInstall(false, true);
  }
}

function setupUpdates() {
  // Auto-update is for the Windows installer. Other builds (the Linux test build, developer runs) skip it.
  if (!app.isPackaged || process.platform !== "win32") return;
  ({ autoUpdater: updater } = require("electron-updater"));
  updater.autoDownload = false;
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = false;
  updater.allowDowngrade = false;
  updater.logger = { info: (m) => log("update:", m), warn: (m) => log("update?", m), error: (m) => log("update!", m), debug: () => {} };

  updater.on("update-not-available", () => {
    const manual = upd.manual;
    upd.phase = "idle";
    upd.manual = false;
    if (manual) info(t("upLatest"), t("upLatestDetail", { v: app.getVersion() }));
  });

  updater.on("update-available", async (i) => {
    const manual = upd.manual;
    upd.manual = false;
    const st = loadState();
    const dismissed = st.updateDismissed;
    if (!manual && dismissed && dismissed.version === i.version && Date.now() - dismissed.at < ASK_AGAIN_AFTER_MS) {
      log(`update ${i.version} available; the learner chose "later" recently`);
      upd.phase = "idle";
      return;
    }
    const bytes = (i.files ?? []).reduce((n, f) => n + (f.size ?? 0), 0);
    const mb = bytes ? Math.max(1, Math.round(bytes / 1_000_000)) : 0;
    const { response } = await dialog.showMessageBox(win ?? undefined, {
      type: "info",
      title: "Mahorat",
      message: t("upAvailable", { v: i.version }),
      detail: mb ? t("upAvailableDetail", { mb }) : t("upAvailableDetailNoSize"),
      buttons: [t("btnDownload"), t("btnLater")],
      defaultId: 0,
      cancelId: 1,
    });
    if (response !== 0) {
      st.updateDismissed = { version: i.version, at: Date.now() };
      saveState();
      upd.phase = "idle";
      return;
    }
    upd.phase = "downloading";
    setDownloadProgress(0);
    updater.downloadUpdate().catch((e) => log("update download failed", e?.message ?? String(e)));
  });

  updater.on("download-progress", (p) => setDownloadProgress(p.percent ?? 0));

  updater.on("update-downloaded", (i) => {
    upd.phase = "ready";
    upd.readyVersion = i.version;
    setDownloadProgress(null);
    askToInstall(i.version);
  });

  updater.on("error", (e) => {
    const wasDownloading = upd.phase === "downloading";
    const manual = upd.manual;
    upd.phase = "idle";
    upd.manual = false;
    setDownloadProgress(null);
    const kind = updateErrorKind(e);
    log(`update error (${kind})`, e?.code ?? "", e?.message ?? String(e));
    if (wasDownloading) {
      info(t("upDownloadFailed"), t("upDownloadFailedDetail"));
      return;
    }
    if (!manual) return;
    if (kind === "none") info(t("upLatest"), t("upLatestDetail", { v: app.getVersion() }));
    else if (kind === "offline") info(t("upOffline"), t("upOfflineDetail"));
    else info(t("upFailed"), t("upFailedDetail", { log: logFile() }));
  });

  checkForUpdates(false);
  setInterval(() => checkForUpdates(false), UPDATE_EVERY_MS).unref();
}

function checkForUpdates(manual) {
  if (!updater) {
    if (manual) info(t("upDev"));
    return;
  }
  if (upd.phase === "ready") {
    if (manual) askToInstall(upd.readyVersion);
    return;
  }
  if (upd.phase !== "idle") return; // a check or a download is already running
  upd.phase = "checking";
  upd.manual = manual;
  updater.checkForUpdates().catch((e) => log("update check failed", e?.message ?? String(e)));
}

/* ---------- Smoke test (CI): the packaged app's own server, started the real way ---------- */

function get(url) {
  return new Promise((resolve, reject) => {
    const req = http.get(url, (res) => {
      res.resume();
      resolve(res.statusCode);
    });
    req.setTimeout(30_000, () => req.destroy(new Error(`timeout: ${url}`)));
    req.on("error", reject);
  });
}

async function smoke() {
  const result = { ok: false, version: app.getVersion(), checks: [] };
  const expect = async (name, url, want) => {
    const got = await get(url);
    result.checks.push({ name, got, want });
    if (got !== want) throw new Error(`${name}: HTTP ${got}, expected ${want}`);
  };
  try {
    const { token } = await startServer();
    result.port = Number(new URL(origin).port);
    await expect("learn", `${origin}/learn`, 200);
    await expect("sign-in with the launch token", `${origin}/desktop/start?t=${encodeURIComponent(token)}`, 303);
    await expect("sign-in with a wrong token", `${origin}/desktop/start?t=wrong`, 404);
    const pid = server?.pid;
    await stopServer();
    if (pid && alive(pid)) throw new Error("the server is still running after stop");
    if (fs.existsSync(lockFile())) throw new Error("the lock file was not removed");
    result.sealedSecret = fs.existsSync(path.join(userDir(), "secret.key.enc"));
    result.ok = true;
  } catch (e) {
    result.error = e?.message ?? String(e);
    await stopServer();
  }
  log("smoke", JSON.stringify(result));
  try {
    writeAtomic(path.join(userDir(), "smoke-result.json"), JSON.stringify(result, null, 2));
  } catch {
    /* the exit code still tells */
  }
  quitting = true;
  app.exit(result.ok ? 0 : 1);
}

/* ---------- Start ---------- */

// A packaged app is never opened for remote debugging (that would get around devTools: false).
if (app.isPackaged && ["remote-debugging-port", "remote-debugging-pipe", "inspect", "inspect-brk"].some((s) => app.commandLine.hasSwitch(s))) {
  app.exit(1);
} else if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  lang = loadState().lang === "en" ? "en" : "uz";

  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    if (SMOKE) return smoke();
    // The lessons need no camera, microphone, location or notifications.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(permission === "clipboard-sanitized-write"));
    await refreshLang();
    buildMenu();
    createWindow();
    if (await openApp()) setupUpdates();
  });

  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", (e) => {
    quitting = true;
    if (server && !server.expected) {
      // Let the server finish writing, then quit for real.
      e.preventDefault();
      stopServer().finally(() => app.quit());
    }
  });
}
