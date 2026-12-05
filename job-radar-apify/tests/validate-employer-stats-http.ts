import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "child_process";
import { readFile } from "node:fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/db/client.js";

// B2B M2 (schema.sql's employer-stats block, POST /api/metrics). The code
// ships with EMPLOYER_STATS_ENABLED off and before the table exists, so
// this suite drives the real server in the three production states: flag
// off, flag on without the table, and flag on with the table.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_PORT = Number(process.env.TEST_HTTP_PORT);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const BROWSER_UA = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";
const FLUSH_MS = 700;

async function waitForServer(server: ChildProcess, maxAttempts = 80, delayMs = 250): Promise<void> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (server.exitCode !== null) throw new Error(`El servidor de prueba terminó con código ${server.exitCode}.`);
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`El servidor no respondió en ${maxAttempts * delayMs}ms`);
}

async function startServer(enabled: boolean): Promise<ChildProcess> {
  const server = spawn(process.execPath, [...process.execArgv, path.join(__dirname, "..", "src", "server.ts")], {
    cwd: process.cwd(),
    shell: false,
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: String(TEST_PORT),
      EMPLOYER_STATS_ENABLED: enabled ? "true" : "false",
      EMPLOYER_STATS_FLUSH_MS: String(FLUSH_MS)
    }
  });
  await waitForServer(server);
  return server;
}

async function stopServer(server: ChildProcess): Promise<void> {
  if (server.exitCode !== null) return;
  await new Promise<void>((resolve) => {
    server.once("exit", () => resolve());
    server.kill("SIGTERM");
  });
}

function beacon(body: unknown, headers: Record<string, string> = {}) {
  return fetch(`${BASE_URL}/api/metrics`, {
    method: "POST",
    headers: { "Content-Type": "text/plain;charset=UTF-8", "User-Agent": BROWSER_UA, "Sec-Fetch-Site": "same-origin", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body)
  });
}

async function tableExists(): Promise<boolean> {
  const result = await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'employer_daily_stats'`);
  return (result.rowCount ?? 0) > 0;
}

async function applyBlock(): Promise<void> {
  const schema = await readFile(path.join(__dirname, "..", "src", "db", "schema.sql"), "utf8");
  const block = /-- BEGIN employer-stats\r?\n([\s\S]*?)-- END employer-stats/.exec(schema)?.[1];
  assert.ok(block, "schema.sql no contiene el bloque employer-stats");
  await pool.query(block);
}

async function total(country: string, metric: string): Promise<number> {
  const result = await pool.query<{ n: number }>(
    `SELECT COALESCE(SUM(count), 0)::int AS n FROM employer_daily_stats WHERE country = $1 AND dim_type = 'total' AND metric = $2`,
    [country, metric]
  );
  return result.rows[0].n;
}

async function main() {
  console.log("\n🧪 SUITE: contadores B2B (/api/metrics, employer_daily_stats)\n");
  if (await tableExists()) await pool.query(`DROP TABLE employer_daily_stats`);
  const jobs = await pool.query<{ id: string; country: string | null }>(
    `SELECT id::text AS id, country FROM jobs WHERE country = 'CO' ORDER BY id LIMIT 2`
  );
  assert.equal(jobs.rowCount, 2, "la base desechable necesita 2 vacantes CO");
  const [jobA, jobB] = jobs.rows.map((row) => row.id);

  // 1. Flag off (production default): 204, nothing created or written.
  let server = await startServer(false);
  try {
    assert.equal((await fetch(`${BASE_URL}/api/metrics`)).status, 405);
    const off = await beacon({ m: "job_view", j: jobA });
    assert.equal(off.status, 204);
    assert.equal(off.headers.get("cache-control"), "no-store");
    await new Promise((r) => setTimeout(r, FLUSH_MS * 2));
    assert.equal(await tableExists(), false);
    console.log("✅ [PASSED] Flag apagado: 204 y ninguna escritura.");
  } finally {
    await stopServer(server);
  }

  // 2. Flag on, migration not run: still 204, the flusher switches off, site healthy.
  server = await startServer(true);
  try {
    assert.equal((await beacon({ m: "job_view", j: jobA })).status, 204);
    await new Promise((r) => setTimeout(r, FLUSH_MS * 3));
    assert.equal(await tableExists(), false);
    assert.equal((await fetch(`${BASE_URL}/api/health`)).status, 200);
    console.log("✅ [PASSED] Sin tabla: el contador se apaga solo y el sitio sigue sano.");
  } finally {
    await stopServer(server);
  }

  // 3. Flag on with the table (applied twice: idempotent). Supabase's
  // roles exist in production; the disposable database needs them for REVOKE.
  for (const role of ["anon", "authenticated"]) {
    await pool.query(`DO $$ BEGIN CREATE ROLE ${role} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
  }
  await applyBlock();
  await applyBlock();
  server = await startServer(true);
  try {
    for (let i = 0; i < 3; i++) assert.equal((await beacon({ m: "job_view", j: jobA })).status, 204);
    assert.equal((await beacon({ m: "job_view", j: jobB }, { "Content-Type": "application/json" })).status, 204);
    assert.equal((await beacon({ m: "outbound_apply", j: jobA })).status, 204);
    assert.equal((await beacon({ m: "company_page_view", c: "zz-empresa-prueba", k: "CO" })).status, 204);
    // Not counted: bots, cross-site, other content types, junk.
    assert.equal((await beacon({ m: "job_view", j: jobA }, { "User-Agent": "Googlebot/2.1 (+http://www.google.com/bot.html)" })).status, 204);
    assert.equal((await beacon({ m: "job_view", j: jobA }, { "Sec-Fetch-Site": "cross-site" })).status, 204);
    assert.equal((await beacon({ m: "job_view", j: jobA }, { "Content-Type": "application/x-www-form-urlencoded" })).status, 204);
    assert.equal((await beacon("{not json")).status, 204);
    assert.equal((await beacon({ m: "job_view", j: "unknown" })).status, 204);
    assert.equal((await beacon("x".repeat(2000))).status, 204);
    await new Promise((r) => setTimeout(r, FLUSH_MS * 3));
    assert.equal(await total("CO", "job_view"), 4);
    assert.equal(await total("CO", "outbound_apply"), 1);
    const page = await pool.query<{ count: number }>(
      `SELECT count FROM employer_daily_stats WHERE dim_type = 'company' AND dim_key = 'zz-empresa-prueba' AND metric = 'company_page_view'`
    );
    assert.equal(page.rows[0]?.count, 1);
    console.log("✅ [PASSED] Con tabla: cuenta vistas, clics y páginas de empresa; ignora bots, cross-site y basura.");

    // 4. Beacons never eat the visitor's general /api budget (120/min).
    for (let i = 0; i < 125; i++) await beacon({ m: "job_view", j: jobB });
    const api = await fetch(`${BASE_URL}/api/home-stats?country=CO`, { headers: { "User-Agent": BROWSER_UA } });
    assert.notEqual(api.status, 429, "los beacons consumieron el límite general de /api");
    // Their own limit (120 per 10 min) stops counting, never blocks.
    await new Promise((r) => setTimeout(r, FLUSH_MS * 3));
    const before = await total("CO", "job_view");
    // 9 counted requests before this loop (6 valid + 3 junk that passed the
    // header checks) leave 111 of the 120 for the loop.
    assert.equal(before, 4 + 111, `límite propio: ${before}`);
    assert.equal((await fetch(`${BASE_URL}/api/health`)).status, 200);
    console.log("✅ [PASSED] Límite propio: no consume el presupuesto general ni bloquea la IP.");

    // 5. RLS + REVOKE on the new table.
    const rls = await pool.query(
      `SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = 'employer_daily_stats' AND c.relrowsecurity`
    );
    assert.equal(rls.rowCount, 1);
    console.log("✅ [PASSED] employer_daily_stats con RLS.");
  } finally {
    await stopServer(server);
    await pool.query(`DROP TABLE IF EXISTS employer_daily_stats`);
    await pool.end();
  }
  console.log("\n🎉 [TEST SUITE PASSED] Contadores B2B.\n");
}

main().catch(async (error) => {
  console.error("❌ [TEST FAILED]", error);
  process.exit(1);
});
