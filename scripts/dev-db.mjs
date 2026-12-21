#!/usr/bin/env node
/**
 * Self-contained PostgreSQL development server for CHAP.
 *
 * Creates (once) a local PostgreSQL data directory owned by the current user and
 * runs it on 127.0.0.1:55432 — no Docker, no admin rights and no need for the
 * password of any pre-installed PostgreSQL server. Data persists between runs.
 *
 * Usage:
 *   node scripts/dev-db.mjs start     (npm run db:local:start)
 *   node scripts/dev-db.mjs stop      (npm run db:local:stop)
 *   node scripts/dev-db.mjs status    (npm run db:local:status)
 *   node scripts/dev-db.mjs restart
 *
 * Requires PostgreSQL binaries (initdb, pg_ctl, psql, createdb). They are found
 * automatically in the standard install locations, or set PG_BIN to their folder.
 * Override port / data directory with CHAP_PG_PORT / CHAP_PGDATA.
 */
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir, platform } from "node:os";

const IS_WIN = platform() === "win32";
const EXE = IS_WIN ? ".exe" : "";
const HOST = "127.0.0.1";
const PORT = Number(process.env.CHAP_PG_PORT || 55432);
const DB_USER = "chap";
const DB_NAME = "chap";
const BASE_DIR = IS_WIN
  ? join(process.env.LOCALAPPDATA || join(homedir(), "AppData", "Local"), "chap")
  : join(homedir(), ".local", "share", "chap");
const DATA_DIR = process.env.CHAP_PGDATA || join(BASE_DIR, "pgdata");
const LOG_FILE = join(BASE_DIR, "postgres.log");
const DATABASE_URL = `postgresql://${DB_USER}@${HOST}:${PORT}/${DB_NAME}?schema=public`;

function findPgBin() {
  const candidates = [];
  if (process.env.PG_BIN) candidates.push(process.env.PG_BIN);
  if (IS_WIN) {
    for (const base of [process.env.ProgramFiles || "C:\\Program Files", process.env["ProgramFiles(x86)"] || "C:\\Program Files (x86)"]) {
      const pgRoot = join(base, "PostgreSQL");
      if (!existsSync(pgRoot)) continue;
      const versions = readdirSync(pgRoot).sort((a, b) => Number(b) - Number(a));
      for (const v of versions) candidates.push(join(pgRoot, v, "bin"));
    }
  } else {
    candidates.push(
      "/usr/lib/postgresql/18/bin",
      "/usr/lib/postgresql/17/bin",
      "/usr/lib/postgresql/16/bin",
      "/usr/lib/postgresql/15/bin",
      "/usr/lib/postgresql/14/bin",
      "/usr/local/pgsql/bin",
      "/opt/homebrew/opt/postgresql@18/bin",
      "/opt/homebrew/opt/postgresql@17/bin",
      "/opt/homebrew/opt/postgresql@16/bin",
      "/opt/homebrew/bin",
      "/usr/local/bin",
      "/usr/bin"
    );
  }
  for (const dir of candidates) {
    if (["pg_ctl", "initdb", "psql", "createdb"].every((name) => existsSync(join(dir, `${name}${EXE}`)))) return dir;
  }
  return null;
}

const PG_BIN = findPgBin();
if (!PG_BIN) {
  console.error(
    [
      "Could not find PostgreSQL binaries (pg_ctl, initdb, psql, createdb).",
      "Install PostgreSQL (https://www.postgresql.org/download/) or set PG_BIN to the folder containing them,",
      'e.g. PG_BIN="C:\\Program Files\\PostgreSQL\\18\\bin".',
    ].join("\n")
  );
  process.exit(1);
}

const bin = (name) => join(PG_BIN, `${name}${EXE}`);

function run(name, args, opts = {}) {
  return spawnSync(bin(name), args, { encoding: "utf8", ...opts });
}

function sleep(ms) {
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
}

function isInitialised() {
  return existsSync(join(DATA_DIR, "PG_VERSION"));
}

function isRunning() {
  if (!isInitialised()) return false;
  const r = run("pg_ctl", ["-D", DATA_DIR, "status"], { stdio: "ignore" });
  return r.status === 0;
}

function canConnect() {
  const r = run("psql", ["-h", HOST, "-p", String(PORT), "-U", DB_USER, "-d", "postgres", "-tAc", "select 1"], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  return r.status === 0 && (r.stdout || "").trim() === "1";
}

function initCluster() {
  if (isInitialised()) return;
  mkdirSync(BASE_DIR, { recursive: true });
  console.log(`Initialising PostgreSQL ${IS_WIN ? "dev cluster" : "cluster"} in ${DATA_DIR} ...`);
  const r = run("initdb", ["-D", DATA_DIR, "-U", DB_USER, "--auth=trust", "-E", "UTF8"], { stdio: "inherit" });
  if (r.status !== 0) {
    console.error("initdb failed. Delete the folder if it is partially initialised and retry.");
    process.exit(1);
  }
}

function ensureDatabase() {
  const check = run("psql", ["-h", HOST, "-p", String(PORT), "-U", DB_USER, "-d", "postgres", "-tAc", `SELECT 1 FROM pg_database WHERE datname='${DB_NAME}'`], {
    stdio: ["ignore", "pipe", "ignore"],
  });
  if ((check.stdout || "").trim() !== "1") {
    const r = run("createdb", ["-h", HOST, "-p", String(PORT), "-U", DB_USER, DB_NAME], { stdio: "inherit" });
    if (r.status !== 0) {
      console.error(`Could not create database "${DB_NAME}".`);
      process.exit(1);
    }
    console.log(`Database "${DB_NAME}" created.`);
  }
}

function printInfo() {
  console.log("");
  console.log(`  Status      : RUNNING on ${HOST}:${PORT}`);
  console.log(`  Data folder : ${DATA_DIR}`);
  console.log(`  Log file    : ${LOG_FILE}`);
  console.log(`  DATABASE_URL="${DATABASE_URL}"`);
  console.log("");
  console.log("Next steps (if you haven't already):");
  console.log("  npm run db:deploy    # apply migrations");
  console.log("  npm run db:seed      # load demo data");
  console.log("  npm run dev          # start the site on http://localhost:3000");
}

function start() {
  initCluster();
  if (isRunning()) {
    console.log(`PostgreSQL dev server is already running on ${HOST}:${PORT}.`);
    ensureDatabase();
    printInfo();
    return;
  }
  mkdirSync(BASE_DIR, { recursive: true });
  // -W: don't wait inside pg_ctl (avoids inherited-handle hangs on Windows); we poll instead.
  const r = run("pg_ctl", ["-D", DATA_DIR, "-l", LOG_FILE, "-o", `-p ${PORT} -c listen_addresses=${HOST}`, "-W", "start"], { stdio: "ignore" });
  if (r.status !== 0) {
    console.error(`pg_ctl could not start PostgreSQL (exit ${r.status}). See ${LOG_FILE}`);
    process.exit(1);
  }
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (canConnect()) {
      ready = true;
      break;
    }
    sleep(250);
  }
  if (!ready) {
    console.error(`PostgreSQL did not become ready on ${HOST}:${PORT}. Check ${LOG_FILE}`);
    process.exit(1);
  }
  ensureDatabase();
  printInfo();
}

function stop() {
  if (!isRunning()) {
    console.log("PostgreSQL dev server is not running.");
    return;
  }
  const r = run("pg_ctl", ["-D", DATA_DIR, "-m", "fast", "stop"], { stdio: "ignore" });
  if (r.status !== 0) {
    console.error("Failed to stop PostgreSQL dev server.");
    process.exit(1);
  }
  console.log("PostgreSQL dev server stopped.");
}

function status() {
  const running = isRunning();
  console.log(`PostgreSQL dev server: ${running ? "RUNNING" : "stopped"} (${HOST}:${PORT})`);
  console.log(`Data directory: ${DATA_DIR}`);
  console.log(`DATABASE_URL="${DATABASE_URL}"`);
}

const command = (process.argv[2] || "start").toLowerCase();
if (command === "start") start();
else if (command === "stop") stop();
else if (command === "status") status();
else if (command === "restart") {
  stop();
  start();
} else {
  console.log("Usage: node scripts/dev-db.mjs [start|stop|status|restart]");
  process.exit(1);
}
