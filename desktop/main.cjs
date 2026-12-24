// Mahorat for Windows: runs the course site on 127.0.0.1 inside a locked-down window,
// keeps exactly one local server per install, and updates itself from this repository's GitHub releases.
"use strict";

const { app, BrowserWindow, Menu, dialog, nativeTheme, safeStorage, screen, session, shell, utilityProcess } = require("electron");
const { execFileSync } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const APP_ID = "uz.mahorat.desktop";
const UPDATE_EVERY_MS = 6 * 60 * 60 * 1000;
const START_TIMEOUT_MS = 90_000;
const STOP_GRACE_MS = 7000; // the server itself gives up after 5 s (server-guard.cjs), so this only catches a hang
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
// No spellchecker, set the moment each session exists: otherwise Chromium downloads dictionaries from Google's servers.
app.on("session-created", (ses) => noSpellchecker(ses));
function noSpellchecker(ses) {
  try {
    ses.setSpellCheckerEnabled(false);
    ses.setSpellCheckerLanguages([]);
  } catch (e) {
    log("spellchecker settings", e?.message ?? e);
  }
}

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

const TEXT = require("./text.cjs");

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
 * so a copy of the data folder alone cannot decrypt the stored API key. The 0.2.0 test builds kept it in
 * plain text in secret.key: that file is sealed into secret.key.enc and removed on the first start.
 */
const validSecret = (s) => typeof s === "string" && Buffer.from(s, "base64").length >= 32;

/** Electron's sealing (DPAPI on Windows), through the asynchronous API where this Electron has it. */
const seal = {
  async available() {
    try {
      return typeof safeStorage.isAsyncEncryptionAvailable === "function" ? await safeStorage.isAsyncEncryptionAvailable() : safeStorage.isEncryptionAvailable();
    } catch {
      return false;
    }
  },
  async encrypt(text) {
    return typeof safeStorage.encryptStringAsync === "function" ? safeStorage.encryptStringAsync(text) : safeStorage.encryptString(text);
  },
  /** Resolves with { text, reseal }: reseal is true when the OS asks for the data to be sealed again. */
  async decrypt(buf) {
    if (typeof safeStorage.decryptStringAsync === "function") {
      const r = await safeStorage.decryptStringAsync(buf);
      return { text: r.result, reseal: Boolean(r.shouldReEncrypt) };
    }
    return { text: safeStorage.decryptString(buf), reseal: false };
  },
};

let secretOnce = null;
function appSecret() {
  secretOnce ??= loadSecret().catch((e) => {
    secretOnce = null;
    throw e;
  });
  return secretOnce;
}

async function loadSecret() {
  const plain = path.join(userDir(), "secret.key");
  const sealed = path.join(userDir(), "secret.key.enc");
  const canSeal = await seal.available();

  if (fs.existsSync(sealed)) {
    if (!canSeal) {
      // Never replace a sealed secret just because sealing is unavailable this time (the stored API key would be lost).
      const err = new Error("The operating system's data protection is not available, so the saved API key cannot be read.");
      err.detail = t("startFailedDetail", { error: err.message, log: logFile() });
      throw err;
    }
    try {
      const { text, reseal } = await seal.decrypt(fs.readFileSync(sealed));
      const s = text.trim();
      if (validSecret(s)) {
        if (reseal) {
          try {
            writeAtomic(sealed, await seal.encrypt(s));
          } catch (e) {
            log("secret: could not seal again", e?.message ?? e);
          }
        }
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
      writeAtomic(sealed, await seal.encrypt(secret));
      if ((await seal.decrypt(fs.readFileSync(sealed))).text === secret) {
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
    rmQuiet(sealed);
  }
  // No OS sealing (some Linux desktops): as the 0.2.0 test builds did, a file readable by this user only.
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

/**
 * True only for this install's own server process. Process ids are reused, so the image name alone is not enough
 * (the app's own window and network processes are also Mahorat.exe): on Windows the command line must be a utility
 * process running Node (node.mojom.NodeService) from this same executable; on Linux the process must carry this
 * install's data folder in its environment.
 */
function looksLikeOurServer(pid) {
  try {
    if (process.platform === "win32") {
      const ps = `$p = Get-CimInstance Win32_Process -Filter "ProcessId=${Number(pid)}"; if ($p) { $p.ExecutablePath; $p.CommandLine }`;
      const out = execFileSync("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", ps], { encoding: "utf8", windowsHide: true, timeout: 15000 });
      const [exe = "", cmd = ""] = out.split(/\r?\n/);
      return exe.trim().toLowerCase() === process.execPath.toLowerCase() && cmd.includes("node.mojom.NodeService");
    }
    if (process.platform === "linux") return fs.readFileSync(`/proc/${pid}/environ`, "utf8").split("\0").includes(`MAHORAT_DATA_DIR=${dataDir()}`);
    return execFileSync("ps", ["-p", String(pid), "-o", "command="], { encoding: "utf8", timeout: 5000 }).includes("node.mojom.NodeService");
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
  // No lastVersion with a database present means an upgrade from a 0.2.0 test build, which kept no state file.
  if (st.lastVersion !== current && fs.existsSync(db)) {
    const from = String(st.lastVersion ?? "old").replace(/[^\w.]/g, "") || "old";
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const dest = path.join(backupsDir(), `pglite-${from}-${stamp}`);
    try {
      fs.cpSync(db, dest, { recursive: true });
      log(`backed up the database before ${from} -> ${current}: ${dest}`);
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
 * The server runs in an Electron utility process (server-guard.cjs), not as a separate Node-mode copy of the
 * executable, so the runAsNode fuse is off. Electron ends a utility process when the app's main process goes away,
 * including a crash or a Task Manager kill; the guard also watches the app's process id. On a normal quit the app
 * asks the server to stop, the server closes its database (no crash recovery on the next start) and exits, and
 * only a straggler is killed.
 */
function serverDir() {
  return app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", ".next", "standalone");
}

/** Only what the server needs. The user's own variables (DATABASE_URL, API keys) must not leak in. */
async function serverEnv(port, token) {
  const keep = ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "LANG"];
  // An office proxy must keep working for Claude calls.
  const proxy = ["HTTPS_PROXY", "HTTP_PROXY", "NO_PROXY", "https_proxy", "http_proxy", "no_proxy"];
  const env = {};
  for (const k of [...keep, ...proxy]) if (process.env[k]) env[k] = process.env[k];
  if (proxy.some((k) => process.env[k])) env.NODE_USE_ENV_PROXY = "1";
  return {
    ...env,
    NODE_ENV: "production",
    // Next's own SIGTERM handler exits without closing the database; src/instrumentation.ts takes over instead.
    NEXT_MANUAL_SIG_HANDLE: "1",
    NEXT_TELEMETRY_DISABLED: "1",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    MAHORAT_DESKTOP: "1",
    MAHORAT_LAUNCH_TOKEN: token,
    MAHORAT_DATA_DIR: dataDir(),
    MAHORAT_VERSION: app.getVersion(),
    MAHORAT_PARENT_PID: String(process.pid),
    MAHORAT_SERVER_ENTRY: path.join(serverDir(), "server.js"),
    APP_SECRET: await appSecret(),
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
  const env = await serverEnv(port, token);
  const child = utilityProcess.fork(path.join(__dirname, "server-guard.cjs"), [], {
    cwd: dir,
    env,
    stdio: "pipe",
    serviceName: "Mahorat server",
  });
  child.exited = false;
  server = child;
  let tail = "";
  child.stdout?.on("data", (b) => log("server:", b.toString().trimEnd()));
  child.stderr?.on("data", (b) => {
    const s = b.toString();
    tail = (tail + s).slice(-1500);
    log("server!", s.trimEnd());
  });
  const spawned = new Promise((resolve) => {
    child.once("spawn", resolve);
    child.once("exit", resolve);
  });
  const exited = new Promise((resolve) => {
    child.on("error", (type, location) => {
      log("server process error", type, location ?? "");
    });
    child.on("exit", (code) => {
      child.exited = true;
      log(`server exited code=${code}${child.expected ? " (asked to stop)" : ""}`);
      if (server === child) server = null;
      try {
        if (JSON.parse(fs.readFileSync(lockFile(), "utf8")).pid === child.lockPid) rmQuiet(lockFile());
      } catch {
        /* no lock to remove */
      }
      resolve(`The local server stopped while starting (code ${code}). ${tail.trim().split("\n").slice(-3).join(" ")}`.trim());
      if (!quitting && !child.expected && child.started) onServerDied();
    });
  });
  await spawned;
  child.lockPid = child.pid;
  if (child.pid) writeAtomic(lockFile(), JSON.stringify({ pid: child.pid, port, launcherPid: process.pid, version: app.getVersion(), startedAt: new Date().toISOString() }));

  origin = `http://127.0.0.1:${port}`;
  await waitUntilUp(`${origin}/learn`, exited);
  child.started = true;
  log(`server ready on ${origin} (pid ${child.pid})`);
  return { url: `${origin}/desktop/start?t=${encodeURIComponent(token)}`, token };
}

/** Asks the server to finish its work (it closes the database), then makes sure it is gone. */
function stopServer() {
  const child = server;
  if (!child || child.exited) return Promise.resolve();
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
      child.postMessage({ type: "stop" });
    } catch {
      /* already gone */
    }
    timer = setTimeout(() => {
      log("server did not stop in time; ending it");
      try {
        child.kill();
      } catch {
        /* already gone */
      }
      setTimeout(finish, 1500);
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

/** Links to other sites open in the learner's own browser, and only https ones; anything else is ignored. */
function openOutside(url) {
  try {
    const u = new URL(url);
    if (u.protocol === "https:" && !u.username && !u.password) shell.openExternal(u.toString());
    else log("refused to open a non-https link outside the app:", u.protocol);
  } catch {
    /* ignore malformed links */
  }
}

/** The Help menu's email item: only the address from content/seller.json, already checked by ownerLinks(). */
function openEmail(address) {
  shell.openExternal(`mailto:${encodeURIComponent(address).replace(/%40/g, "@")}`);
}

/** The page's title with the app's name, so the taskbar always says which app this is. */
function windowTitle(pageTitle) {
  const tt = String(pageTitle ?? "").trim();
  if (!tt || tt.startsWith("http") || tt === "loading.html") return t("title");
  return /Mahorat/.test(tt) ? tt : `${tt} — Mahorat`;
}

/** Right-click menu: Cut, Copy, Paste and Select all, as the place clicked allows (Electron has none by default). */
function showContextMenu(wc, params) {
  const f = params.editFlags ?? {};
  const hasText = Boolean(params.selectionText && params.selectionText.trim());
  const items = [];
  if (params.isEditable) {
    items.push(
      { role: "undo", label: t("mUndo"), enabled: f.canUndo !== false },
      { role: "redo", label: t("mRedo"), enabled: f.canRedo !== false },
      { type: "separator" },
      { role: "cut", label: t("mCut"), enabled: hasText && f.canCut !== false },
      { role: "copy", label: t("mCopy"), enabled: hasText && f.canCopy !== false },
      { role: "paste", label: t("mPaste"), enabled: f.canPaste !== false },
      { type: "separator" },
      { role: "selectAll", label: t("mSelectAll") },
    );
  } else {
    if (hasText) items.push({ role: "copy", label: t("mCopy") });
    if (params.linkURL && /^https:/i.test(params.linkURL) && !isOurs(params.linkURL)) {
      items.push({ label: t("mOpenLink"), click: () => openOutside(params.linkURL) });
    }
    if (items.length) items.push({ type: "separator" });
    items.push({ role: "selectAll", label: t("mSelectAll") });
  }
  Menu.buildFromTemplate(items).popup({ window: BrowserWindow.fromWebContents(wc) ?? undefined });
}

/** Session-wide settings for the window's pages. */
function secureSession(ses) {
  // The lessons need no camera, microphone, location or notifications.
  ses.setPermissionRequestHandler((_wc, permission, done) => done(permission === "clipboard-sanitized-write"));
  noSpellchecker(ses);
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
    title: t("title"),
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
  // The title is the page's own plus "Mahorat"; while an update downloads, it shows the progress instead.
  win.on("page-title-updated", (e, title) => {
    e.preventDefault();
    if (upd.phase !== "downloading") win.setTitle(windowTitle(title));
  });
  win.webContents.on("context-menu", (_e, params) => showContextMenu(win.webContents, params));
  // The mouse's Back and Forward buttons (and Alt+Left/Right on Windows) move through the pages.
  win.on("app-command", (_e, cmd) => {
    const nav = win.webContents.navigationHistory;
    if (cmd === "browser-backward" && nav.canGoBack()) nav.goBack();
    if (cmd === "browser-forward" && nav.canGoForward()) nav.goForward();
  });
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
    else if (pageCrashes.length === 4) pageKeepsCrashing();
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

/** After the page crashed four times in a minute: say so and let the learner reload, instead of a blank window. */
async function pageKeepsCrashing() {
  if (!win || win.isDestroyed()) return;
  const { response } = await dialog.showMessageBox(win, {
    type: "error",
    title: "Mahorat",
    message: t("pageCrashed"),
    detail: t("pageCrashedDetail", { log: logFile() }),
    buttons: [t("btnReload"), t("btnLogs"), t("btnClose")],
    defaultId: 0,
    cancelId: 2,
  });
  if (response === 0 && win && !win.isDestroyed() && origin) win.loadURL(`${origin}/learn`);
  else if (response === 1) shell.showItemInFolder(logFile());
  else if (response === 2) app.quit();
}

/* ---------- The owner's links ----------
 * The buy page and the support contact come from the course's own settings (content/plans.json "store",
 * content/seller.json), which the owner fills in. An empty or non-https value hides its menu item.
 */
function httpsUrl(v) {
  try {
    const u = new URL(String(v ?? ""));
    return u.protocol === "https:" ? u.toString() : null;
  } catch {
    return null;
  }
}

function ownerLinks() {
  const read = (name) => {
    try {
      return JSON.parse(fs.readFileSync(path.join(serverDir(), "content", name), "utf8")) ?? {};
    } catch {
      return {};
    }
  };
  const plans = read("plans.json");
  const seller = read("seller.json");
  const email = typeof seller.email === "string" && /^[^\s@<>"]+@[^\s@<>"]+\.[a-z]{2,}$/i.test(seller.email.trim()) ? seller.email.trim() : null;
  return { buy: httpsUrl(plans?.store?.purchaseUrl), support: httpsUrl(seller.supportUrl), email };
}

function showInApp(pathname) {
  if (!win || win.isDestroyed() || !origin) return;
  if (win.isMinimized()) win.restore();
  win.focus();
  win.loadURL(`${origin}${pathname}`);
}

function about() {
  info(t("mAbout"), t("aboutDetail", { v: app.getVersion(), dir: userDir() }));
}

function buildMenu() {
  const links = ownerLinks();
  const template = [
    {
      label: t("mApp"),
      submenu: [
        { label: t("mAccount"), click: () => showInApp("/account") },
        ...(links.buy ? [{ label: t("mBuy"), click: () => openOutside(links.buy) }] : []),
        { type: "separator" },
        { label: t("mCheck"), click: () => checkForUpdates(true) },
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
        // Ctrl+= as well as Ctrl+Shift+=, as in browsers; hidden from the menu.
        { role: "zoomIn", accelerator: "CommandOrControl+=", visible: false, acceleratorWorksWhenHidden: true },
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
    {
      label: t("mHelp"),
      submenu: [
        ...(links.support ? [{ label: t("mContact"), click: () => openOutside(links.support) }] : []),
        ...(links.email ? [{ label: t("mEmail"), click: () => openEmail(links.email) }] : []),
        ...(links.support || links.email ? [{ type: "separator" }] : []),
        { label: t("mData"), click: () => shell.openPath(userDir()) },
        { label: t("mLogs"), click: () => shell.showItemInFolder(logFile()) },
        { type: "separator" },
        { label: t("mAbout"), click: about },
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
    win.setTitle(win.webContents.getTitle() || t("title"));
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
  if (upd.phase === "checking") {
    // An automatic check is already running: show its result to the learner who asked.
    if (manual) upd.manual = true;
    return;
  }
  if (upd.phase === "downloading") {
    if (manual) info(t("upInProgress"));
    return;
  }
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

const pidFile = () => path.join(dataDir(), "pglite", "postmaster.pid");

async function smoke() {
  const result = { ok: false, version: app.getVersion(), checks: [] };
  const check = (name, got, want) => {
    result.checks.push({ name, got, want });
    if (got !== want) throw new Error(`${name}: got ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
  };
  const expect = async (name, url, want) => check(name, await get(url), want);
  try {
    secureSession(session.defaultSession);
    check("spellchecker off (no dictionary downloads)", session.defaultSession.isSpellCheckerEnabled(), false);
    const { token } = await startServer();
    result.port = Number(new URL(origin).port);
    await expect("learn", `${origin}/learn`, 200);
    await expect("sign-in with the launch token", `${origin}/desktop/start?t=${encodeURIComponent(token)}`, 303);
    await expect("sign-in with a wrong token", `${origin}/desktop/start?t=wrong`, 404);

    // A normal stop closes the database: no postmaster.pid is left, so the next start is not a crash recovery.
    await stopServer();
    check("database closed cleanly on stop (no postmaster.pid)", fs.existsSync(pidFile()), false);

    // The launch token above was already used once; a fresh start gives the window its own.
    const { url } = await startServer();
    // The window the learner sees, hidden: the loading page from the app archive, then the course.
    const w = new BrowserWindow({ show: false, webPreferences: { contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: false } });
    await w.loadFile(path.join(__dirname, "loading.html"), { hash: "uz" });
    check("loading page", w.webContents.getTitle(), "Mahorat");
    // First run on a fresh profile: the welcome screen comes before the lessons.
    await w.loadURL(url);
    check("first start lands on the welcome screen", new URL(w.webContents.getURL()).pathname, "/welcome");
    // Once the welcome is done (the page sets this cookie), every start lands on the lessons.
    await w.webContents.session.cookies.set({ url: origin, name: "mh_welcome", value: "1", sameSite: "lax" });
    await w.loadURL(`${origin}/learn`);
    check("later starts land on the lessons", new URL(w.webContents.getURL()).pathname, "/learn");
    w.destroy();

    const pid = server?.pid;
    await stopServer();
    // The exit event can come a moment before the operating system has fully removed the process.
    for (let i = 0; i < 25 && pid && alive(pid); i++) await new Promise((r) => setTimeout(r, 200));
    check("server stopped", Boolean(pid && alive(pid)), false);
    check("lock file removed", fs.existsSync(lockFile()), false);
    check("database closed cleanly on quit (no postmaster.pid)", fs.existsSync(pidFile()), false);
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
    secureSession(session.defaultSession);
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
