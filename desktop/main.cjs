// Mahorat for Windows: runs the course site on 127.0.0.1 inside a locked-down window,
// and updates itself from the GitHub releases of this repository.
"use strict";

const { app, BrowserWindow, Menu, dialog, shell, session } = require("electron");
const { spawn } = require("node:child_process");
const crypto = require("node:crypto");
const fs = require("node:fs");
const http = require("node:http");
const net = require("node:net");
const path = require("node:path");

const UPDATE_EVERY_MS = 6 * 60 * 60 * 1000;
const START_TIMEOUT_MS = 90_000;

let win = null;
let server = null;
let origin = null;
let quitting = false;

const userDir = () => app.getPath("userData");
const logFile = () => path.join(userDir(), "logs", "mahorat.log");

function log(...parts) {
  try {
    fs.mkdirSync(path.dirname(logFile()), { recursive: true });
    // Keep the log small: start over past 2 MB.
    if (fs.existsSync(logFile()) && fs.statSync(logFile()).size > 2_000_000) fs.rmSync(logFile());
    fs.appendFileSync(logFile(), `[${new Date().toISOString()}] ${parts.join(" ")}\n`);
  } catch {
    /* logging must never break the app */
  }
}

/** A random key made once per install. It encrypts the learner's API key in the local database. */
function appSecret() {
  const file = path.join(userDir(), "secret.key");
  if (fs.existsSync(file)) {
    const s = fs.readFileSync(file, "utf8").trim();
    if (Buffer.from(s, "base64").length >= 32) return s;
  }
  const s = crypto.randomBytes(32).toString("base64");
  fs.mkdirSync(userDir(), { recursive: true });
  fs.writeFileSync(file, s, { mode: 0o600 });
  return s;
}

function freePort() {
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

function serverDir() {
  return app.isPackaged ? path.join(process.resourcesPath, "server") : path.join(__dirname, "..", ".next", "standalone");
}

/** Only what the server needs. The user's own variables (DATABASE_URL, API keys) must not leak in. */
function serverEnv(port, token) {
  const keep = ["PATH", "Path", "SystemRoot", "SYSTEMROOT", "TEMP", "TMP", "HOME", "USERPROFILE", "APPDATA", "LOCALAPPDATA", "LANG"];
  const env = {};
  for (const k of keep) if (process.env[k]) env[k] = process.env[k];
  return {
    ...env,
    ELECTRON_RUN_AS_NODE: "1",
    NODE_ENV: "production",
    NEXT_TELEMETRY_DISABLED: "1",
    HOSTNAME: "127.0.0.1",
    PORT: String(port),
    MAHORAT_DESKTOP: "1",
    MAHORAT_LAUNCH_TOKEN: token,
    MAHORAT_DATA_DIR: path.join(userDir(), "data"),
    MAHORAT_VERSION: app.getVersion(),
    APP_SECRET: appSecret(),
  };
}

function waitUntilUp(url) {
  const until = Date.now() + START_TIMEOUT_MS;
  return new Promise((resolve, reject) => {
    const tryOnce = () => {
      const req = http.get(url, (res) => {
        res.resume();
        resolve();
      });
      req.setTimeout(3000, () => req.destroy());
      req.on("error", () => {
        if (Date.now() > until) reject(new Error("The local server did not start in time."));
        else setTimeout(tryOnce, 300);
      });
    };
    tryOnce();
  });
}

async function startServer() {
  const port = await freePort();
  const token = crypto.randomBytes(32).toString("base64url");
  const dir = serverDir();
  const entry = path.join(dir, "server.js");
  if (!fs.existsSync(entry)) throw new Error(`Server files are missing: ${entry}`);
  fs.mkdirSync(path.join(userDir(), "data"), { recursive: true });

  server = spawn(process.execPath, [entry], { cwd: dir, env: serverEnv(port, token), stdio: ["ignore", "pipe", "pipe"], windowsHide: true });
  server.stdout.on("data", (b) => log("server:", b.toString().trimEnd()));
  server.stderr.on("data", (b) => log("server!", b.toString().trimEnd()));
  server.on("exit", (code, signal) => {
    log(`server exited code=${code} signal=${signal}`);
    server = null;
    if (!quitting) onServerDied();
  });

  origin = `http://127.0.0.1:${port}`;
  await waitUntilUp(`${origin}/learn`);
  return `${origin}/desktop/start?t=${encodeURIComponent(token)}`;
}

function onServerDied() {
  const choice = dialog.showMessageBoxSync(win ?? undefined, {
    type: "error",
    title: "Mahorat",
    message: "Mahorat'ning ichki serveri to‘xtab qoldi.",
    detail: `Ilovani qayta ishga tushirib ko‘ring. Muammo takrorlansa, shu faylni yuboring:\n${logFile()}`,
    buttons: ["Qayta ishga tushirish", "Yopish"],
    defaultId: 0,
    cancelId: 1,
  });
  if (choice === 0) app.relaunch();
  app.quit();
}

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

function createWindow() {
  win = new BrowserWindow({
    width: 1280,
    height: 860,
    minWidth: 380,
    minHeight: 560,
    show: false,
    title: "Mahorat",
    backgroundColor: "#F6F7FB",
    autoHideMenuBar: true,
    webPreferences: {
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
      webviewTag: false,
      spellcheck: false,
      devTools: !app.isPackaged,
    },
  });
  win.once("ready-to-show", () => win.show());

  // Links to other sites open in the learner's own browser; the window never leaves the app.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (!isOurs(url)) openOutside(url);
    return { action: "deny" };
  });
  win.webContents.on("will-navigate", (e, url) => {
    if (!isOurs(url) && !url.startsWith("file:")) {
      e.preventDefault();
      openOutside(url);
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
      label: "Mahorat",
      submenu: [
        { label: "Yangilanishni tekshirish", click: () => checkForUpdates(true) },
        { label: "Jurnal papkasini ochish", click: () => shell.showItemInFolder(logFile()) },
        { type: "separator" },
        { label: `Versiya ${app.getVersion()}`, enabled: false },
        { type: "separator" },
        { role: "quit", label: "Chiqish" },
      ],
    },
    {
      label: "Ko‘rinish",
      submenu: [
        { role: "reload", label: "Qayta yuklash" },
        { role: "zoomIn", label: "Kattalashtirish" },
        { role: "zoomOut", label: "Kichraytirish" },
        { role: "resetZoom", label: "Asl o‘lcham" },
        { role: "togglefullscreen", label: "To‘liq ekran" },
        ...(app.isPackaged ? [] : [{ role: "toggleDevTools" }]),
      ],
    },
    { label: "Tahrirlash", submenu: [{ role: "undo" }, { role: "redo" }, { type: "separator" }, { role: "cut" }, { role: "copy" }, { role: "paste" }, { role: "selectAll" }] },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

/* ---------- Updates ----------
 * electron-updater reads latest.yml from this repository's published GitHub releases,
 * downloads the new installer in the background, checks its sha512, and installs on restart.
 */
let updater = null;
let manualCheck = false;

function setupUpdates() {
  if (!app.isPackaged) return;
  ({ autoUpdater: updater } = require("electron-updater"));
  updater.autoDownload = true;
  updater.autoInstallOnAppQuit = true;
  updater.allowPrerelease = false;
  updater.logger = { info: (m) => log("update:", m), warn: (m) => log("update?", m), error: (m) => log("update!", m), debug: () => {} };
  updater.on("update-not-available", () => {
    if (manualCheck) dialog.showMessageBox(win ?? undefined, { type: "info", title: "Mahorat", message: "Sizda eng so‘nggi versiya o‘rnatilgan." });
    manualCheck = false;
  });
  updater.on("error", (e) => {
    log("update error", e?.message ?? String(e));
    if (manualCheck) dialog.showMessageBox(win ?? undefined, { type: "warning", title: "Mahorat", message: "Yangilanishni tekshirib bo‘lmadi.", detail: "Internet aloqasini tekshirib, keyinroq urinib ko‘ring." });
    manualCheck = false;
  });
  updater.on("update-downloaded", async (info) => {
    manualCheck = false;
    const { response } = await dialog.showMessageBox(win ?? undefined, {
      type: "info",
      title: "Mahorat",
      message: `Yangi versiya tayyor: ${info.version}`,
      detail: "Hozir qayta ishga tushirsangiz, yangilanish o‘rnatiladi. Keyinroq desangiz, ilovani yopganingizda o‘rnatiladi. O‘quv natijalaringiz saqlanib qoladi.",
      buttons: ["Hozir qayta ishga tushirish", "Keyinroq"],
      defaultId: 0,
      cancelId: 1,
    });
    if (response === 0) {
      quitting = true;
      updater.quitAndInstall();
    }
  });
  checkForUpdates(false);
  setInterval(() => checkForUpdates(false), UPDATE_EVERY_MS).unref();
}

function checkForUpdates(manual) {
  if (!updater) {
    if (manual) dialog.showMessageBox(win ?? undefined, { type: "info", title: "Mahorat", message: "Bu nusxa yangilanishlarni tekshirmaydi (ishlab chiquvchi rejimi)." });
    return;
  }
  manualCheck = manual;
  updater.checkForUpdates().catch((e) => log("update check failed", e?.message ?? String(e)));
}

/* ---------- Start ---------- */
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on("second-instance", () => {
    if (win) {
      if (win.isMinimized()) win.restore();
      win.focus();
    }
  });

  app.whenReady().then(async () => {
    // The lessons need no camera, microphone, location or notifications.
    session.defaultSession.setPermissionRequestHandler((_wc, permission, done) => done(permission === "clipboard-sanitized-write"));
    buildMenu();
    createWindow();
    await win.loadFile(path.join(__dirname, "loading.html"));
    try {
      const startUrl = await startServer();
      await win.loadURL(startUrl);
    } catch (e) {
      log("start failed", e?.stack ?? String(e));
      dialog.showErrorBox("Mahorat", `Ilovani ishga tushirib bo‘lmadi.\n\n${e?.message ?? e}\n\nJurnal: ${logFile()}`);
      quitting = true;
      app.quit();
      return;
    }
    setupUpdates();
  });

  app.on("window-all-closed", () => app.quit());
  app.on("before-quit", () => {
    quitting = true;
    if (server) server.kill();
  });
}
