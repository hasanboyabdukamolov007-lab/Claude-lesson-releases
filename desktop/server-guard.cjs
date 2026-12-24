// Runs in an Electron utility process (utilityProcess.fork in main.cjs) and starts the course's local server in it.
// A utility process is part of the app: it needs no Node-mode executable (the runAsNode fuse stays off), and
// Electron ends it when the app's main process goes away, for any reason, including a crash or a Task Manager kill.
//
// Stopping: the app sends { type: "stop" }. The guard raises SIGTERM inside this process, where the server's own
// handler (src/instrumentation.ts, active because the app sets NEXT_MANUAL_SIG_HANDLE=1) closes the database and
// exits. If that does not happen in time, the guard exits by itself.
"use strict";

const { pathToFileURL } = require("node:url");

const entry = process.env.MAHORAT_SERVER_ENTRY;
const STOP_LIMIT_MS = 5000;
let stopping = false;

function stop(why) {
  if (stopping) return;
  stopping = true;
  console.log(`guard: stopping the server (${why})`);
  setTimeout(() => {
    console.error("guard: the server did not stop in time");
    process.exit(0);
  }, STOP_LIMIT_MS).unref();
  if (process.listenerCount("SIGTERM") > 0) process.emit("SIGTERM", "SIGTERM");
  else process.exit(0);
}

if (process.parentPort) {
  process.parentPort.on("message", (e) => {
    if (e && e.data && e.data.type === "stop") stop("asked by the app");
  });
}

// Belt and braces: if the app's process is gone and this one is still here, stop.
const parent = Number(process.env.MAHORAT_PARENT_PID);
if (parent) {
  setInterval(() => {
    try {
      process.kill(parent, 0);
    } catch (e) {
      if (e.code === "ESRCH") stop("the app is gone");
    }
  }, 2000).unref();
}

if (!entry) {
  console.error("guard: MAHORAT_SERVER_ENTRY is not set");
  process.exit(1);
}
import(pathToFileURL(entry).href).catch((e) => {
  console.error(e);
  process.exit(1);
});
