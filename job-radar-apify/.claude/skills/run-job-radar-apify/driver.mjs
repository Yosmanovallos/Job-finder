#!/usr/bin/env node
// Opens the site locally with invented data and photographs it on desktop and
// phone. Works on Windows, macOS and Linux. See SKILL.md.
//
//   node driver.mjs start                      build + disposable database + server, returns when ready
//   node driver.mjs shot <route> [...]         1440 px and phone captures of a running preview
//        --ver <css selector>  scroll to that element first (default: top of the page)
//        --completa            the whole page in one image
//        --login               signed in as an invented account
//        --out <dir>
//   node driver.mjs status                     URLs of the running preview
//   node driver.mjs stop                       stops exactly what `start` started
//   node driver.mjs smoke [route ...]          start + shot + stop
//
// It never reads .env and never uses the habitual DATABASE_URL: the data comes
// from scripts/admin-preview.ts (throwaway PostgreSQL in local Docker).

import { execFileSync, spawn } from "node:child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { setTimeout as delay } from "node:timers/promises";
import { chromium } from "playwright";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");
// One preview per working copy, so two worktrees don't stop each other's.
const key = createHash("sha256").update(root.toLowerCase()).digest("hex").slice(0, 10);
const stateFile = path.join(os.tmpdir(), `job-radar-preview-${key}.json`);
const logFile = path.join(os.tmpdir(), `job-radar-preview-${key}.log`);
const DEFAULT_ROUTES = ["/", "/dashboard", "/empleos/bogota", "/login"];
const PHONE_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36";
// The server picks the phone layout of the homepage by user agent, so a narrow
// desktop window is not the same page a phone gets.
const DEVICES = [
  { name: "escritorio", options: { viewport: { width: 1440, height: 900 } } },
  { name: "movil", options: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, userAgent: PHONE_UA } }
];

function readState() {
  try {
    return JSON.parse(fs.readFileSync(stateFile, "utf8"));
  } catch {
    return null;
  }
}

async function healthy(url) {
  try {
    return (await fetch(`${url}/api/health`, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

function freePort() {
  return new Promise((resolve, reject) => {
    const server = net.createServer().once("error", reject);
    server.listen(0, "127.0.0.1", () => {
      const { port } = server.address();
      server.close(() => resolve(port));
    });
  });
}

async function start() {
  const previous = readState();
  if (previous && (await healthy(previous.url))) {
    throw new Error(`Ya hay una vista previa en ${previous.url}. Usa "stop" antes, para que incluya tus últimos cambios.`);
  }
  if (previous) stop();
  try {
    execFileSync("docker", ["info"], { stdio: "ignore", timeout: 30000 });
  } catch {
    throw new Error("Docker no responde. Abre Docker Desktop, espera a que inicie y repite.");
  }
  const log = fs.openSync(logFile, "w");
  const child = spawn(process.execPath, ["--import", "tsx", "scripts/admin-preview.ts"], {
    cwd: root,
    detached: true,
    windowsHide: true,
    stdio: ["ignore", log, log],
    env: { ...process.env, ADMIN_PREVIEW_PORT: String(await freePort()), PREVIEW_STATE_FILE: stateFile }
  });
  child.unref();
  for (const deadline = Date.now() + 180000; Date.now() < deadline; await delay(500)) {
    const state = readState();
    if (state && (await healthy(state.url))) {
      console.log(`Vista previa con datos inventados: ${state.url}\nPanel del dueño: ${state.adminUrl}\nRegistro: ${logFile}`);
      return state;
    }
    if (child.exitCode !== null) break;
  }
  stop();
  throw new Error(`La vista previa no inició. Últimas líneas de ${logFile}:\n${fs.readFileSync(logFile, "utf8").slice(-2000)}`);
}

// True only for the preview this driver recorded: a process id can be reused
// by an unrelated program after a restart.
function isOurs(pid) {
  try {
    const command =
      process.platform === "win32"
        ? execFileSync("powershell", ["-NoProfile", "-Command", `(Get-CimInstance Win32_Process -Filter 'ProcessId=${Number(pid)}').CommandLine`], { encoding: "utf8" })
        : execFileSync("ps", ["-o", "command=", "-p", String(Number(pid))], { encoding: "utf8" });
    return command.includes("admin-preview.ts");
  } catch {
    return false;
  }
}

function stop() {
  const state = readState();
  if (!state) return console.log("No hay vista previa abierta.");
  if (isOurs(state.pid)) {
    try {
      // Windows has no SIGTERM handlers: end the process tree, then the container.
      if (process.platform === "win32") execFileSync("taskkill", ["/pid", String(state.pid), "/T", "/F"], { stdio: "ignore" });
      else process.kill(-state.pid, "SIGTERM");
    } catch {
      // Already closed.
    }
  }
  try {
    execFileSync("docker", ["stop", "--time", "3", state.container], { stdio: "ignore", timeout: 30000 });
  } catch {
    // Already removed (it runs with --rm).
  }
  fs.rmSync(state.workDir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  fs.rmSync(stateFile, { force: true });
  console.log("Vista previa detenida y base desechable eliminada.");
}

async function shoot(browser, base, route, device, { out, ver, completa, login }) {
  const context = await browser.newContext({ ...device.options, serviceWorkers: "block" });
  // Loopback only: no analytics, ads or real Supabase from a local check.
  await context.route("**/*", (handler) =>
    ["127.0.0.1", "localhost"].includes(new URL(handler.request().url()).hostname) ? handler.continue() : handler.abort()
  );
  const page = await context.newPage();
  const problems = [];
  if (login) {
    await page.goto(`${base}/login`, { waitUntil: "networkidle" });
    await page.locator('input[type="email"]').fill("persona@example.com");
    await page.locator('input[type="password"]').fill("datos-de-prueba");
    await page.locator('form button[type="submit"]').click();
    await page.waitForURL((url) => url.pathname !== "/login", { timeout: 15000 });
  }
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => {
    // The blocked external requests are expected, not failures of the page.
    if (message.type() === "error" && !message.text().includes("net::ERR_FAILED")) problems.push(message.text());
    if (message.text().includes("hydration mismatch")) problems.push(message.text());
  });
  const response = await page.goto(`${base}${route}`, { waitUntil: "networkidle", timeout: 30000 });
  // An error page has no app to wait for: report it and photograph it as is.
  const loaded = Boolean(response?.ok());
  if (!loaded) problems.push(`HTTP ${response?.status()}`);
  else await page.locator("#app").waitFor({ state: "visible", timeout: 15000 });
  if (ver && loaded) {
    // Centered, then a pause: below the fold, sections animate in on scroll.
    const target = page.locator(ver).first();
    await target.waitFor({ state: "attached", timeout: 15000 });
    await target.evaluate((element) => element.scrollIntoView({ block: "center" }));
    await target.waitFor({ state: "visible", timeout: 15000 });
    await delay(1000);
  }
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  if (overflow > 1) problems.push(`scroll horizontal de ${overflow}px`);
  const name = route.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "") || "portada";
  const file = path.join(out, `${name}-${device.name}.png`);
  await page.screenshot({ path: file, fullPage: completa });
  await context.close();
  console.log(`${problems.length ? "FALLA" : "OK   "} ${device.name.padEnd(10)} ${route} -> ${file}`);
  for (const problem of problems) console.log(`      ${problem}`);
  return problems.length === 0;
}

async function shot(routes, options) {
  const state = readState();
  if (!state || !(await healthy(state.url))) throw new Error('No hay vista previa abierta. Usa "start" primero.');
  fs.mkdirSync(options.out, { recursive: true });
  const browser = await chromium.launch();
  let ok = true;
  try {
    for (const route of routes) {
      for (const device of DEVICES) ok = (await shoot(browser, state.url, route, device, options)) && ok;
    }
  } finally {
    await browser.close();
  }
  if (!ok) process.exitCode = 1;
}

function parse(args) {
  const options = { out: path.join(os.tmpdir(), `job-radar-capturas-${key}`), ver: undefined, completa: false, login: false };
  const routes = [];
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--login") options.login = true;
    else if (args[i] === "--out") options.out = path.resolve(args[++i]);
    else if (args[i] === "--ver") options.ver = args[++i];
    else if (args[i] === "--completa") options.completa = true;
    else if (args[i].startsWith("--")) throw new Error(`Opción desconocida: ${args[i]}`);
    // Git Bash rewrites "/" and "/dashboard" into Windows paths, so routes are
    // written without the leading slash and the homepage as "portada".
    else if (args[i] === "portada") routes.push("/");
    else if (/^[a-z]:[\\/]/i.test(args[i])) throw new Error(`"${args[i]}" no es una ruta del sitio. En Git Bash escribe las rutas sin la barra inicial (dashboard) y la portada como "portada"`);
    else routes.push(`/${args[i].replace(/^\//, "")}`);
  }
  return { routes: routes.length ? routes : DEFAULT_ROUTES, options };
}

const [command, ...rest] = process.argv.slice(2);
try {
  const { routes, options } = parse(rest);
  if (command === "start") await start();
  else if (command === "shot") await shot(routes, options);
  else if (command === "stop") stop();
  else if (command === "status") {
    const state = readState();
    console.log(state && (await healthy(state.url)) ? `${state.url}\n${state.adminUrl}` : "No hay vista previa abierta.");
  } else if (command === "smoke") {
    await start();
    try {
      await shot(routes, options);
    } finally {
      stop();
    }
  } else throw new Error("Uso: node driver.mjs <start|shot|status|stop|smoke> [ruta ...] [--ver selector] [--completa] [--login] [--out dir]");
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
}
