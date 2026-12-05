import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "child_process";
import { readFile } from "node:fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "../src/db/client.js";

// B2B M3: /para-empresas server HTML and the lead form's API in its three
// production states (flag off, flag on without the table, flag on with it).

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_PORT = Number(process.env.TEST_HTTP_PORT);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const MARK = "ZzLeadPrueba";
const LEAD = {
  company: `${MARK} SAS`,
  contactName: "Ana Prueba",
  email: "ana@ejemplo-prueba.co",
  interest: "informe",
  message: "Prueba de integración.",
  consent: true
};

async function waitForServer(server: ChildProcess, maxAttempts = 80, delayMs = 250): Promise<void> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (server.exitCode !== null) throw new Error(`El servidor de prueba terminó con código ${server.exitCode}.`);
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return;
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
    env: { ...process.env, PORT: String(TEST_PORT), EMPLOYER_LEADS_ENABLED: enabled ? "true" : "false" }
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

function post(body: unknown, contentType = "application/json") {
  return fetch(`${BASE_URL}/api/employer-leads`, { method: "POST", headers: { "Content-Type": contentType }, body: JSON.stringify(body) });
}

async function tableExists(): Promise<boolean> {
  const result = await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'employer_leads'`);
  return (result.rowCount ?? 0) > 0;
}

async function main() {
  console.log("\n🧪 SUITE: /para-empresas y contactos de empresas\n");
  if (await tableExists()) await pool.query(`DROP TABLE employer_leads`);

  // 1. Flag off (production default): page served, form off, nothing stored.
  let server = await startServer(false);
  try {
    const page = await fetch(`${BASE_URL}/para-empresas`);
    assert.equal(page.status, 200);
    const html = await page.text();
    assert.match(html, /<title>Para empresas: tus vacantes y su alcance \| BuscoTrabajo<\/title>/);
    assert.match(html, /<link rel="canonical" href="https:\/\/buscotrabajo\.co\/para-empresas"/);
    assert.match(html, /<h1[^>]*>BuscoTrabajo para empresas<\/h1>/);
    assert.ok(html.includes("Qué medimos, sin datos personales"));
    assert.ok(!/noindex/.test(html.match(/<meta name="robots"[^>]*>/)?.[0] ?? ""), "la página es indexable");
    const sitemap = await (await fetch(`${BASE_URL}/sitemap-pages.xml`)).text();
    assert.ok(sitemap.includes("https://buscotrabajo.co/para-empresas"));
    console.log("✅ [PASSED] /para-empresas: title, canonical, H1 y texto en el HTML crudo; en el sitemap.");

    const status = await fetch(`${BASE_URL}/api/employer-leads`);
    assert.equal(status.status, 200);
    assert.equal(status.headers.get("cache-control"), "private, no-store");
    assert.deepEqual(await status.json(), { enabled: false });
    assert.equal((await post(LEAD)).status, 404);
    assert.equal(await tableExists(), false);
    console.log("✅ [PASSED] Flag apagado: formulario oculto (enabled:false) y POST 404.");
  } finally {
    await stopServer(server);
  }

  // 2. Flag on, migration not run: 503, the site keeps working.
  server = await startServer(true);
  try {
    assert.deepEqual(await (await fetch(`${BASE_URL}/api/employer-leads`)).json(), { enabled: true });
    assert.equal((await post(LEAD)).status, 503);
    assert.equal((await fetch(`${BASE_URL}/api/health`)).status, 200);
    console.log("✅ [PASSED] Sin tabla: 503 y el sitio sigue sano.");
  } finally {
    await stopServer(server);
  }

  // 3. With the table (applied twice: idempotent).
  for (const role of ["anon", "authenticated"]) {
    await pool.query(`DO $$ BEGIN CREATE ROLE ${role} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
  }
  const schema = await readFile(path.join(__dirname, "..", "src", "db", "schema.sql"), "utf8");
  const block = /-- BEGIN employer-leads\r?\n([\s\S]*?)-- END employer-leads/.exec(schema)?.[1];
  assert.ok(block, "schema.sql no contiene el bloque employer-leads");
  await pool.query(block);
  await pool.query(block);
  server = await startServer(true);
  try {
    assert.equal((await fetch(`${BASE_URL}/api/employer-leads`, { method: "PUT" })).status, 405);
    assert.equal((await post(LEAD, "text/plain")).status, 415);
    assert.equal((await post({ ...LEAD, consent: false })).status, 400);
    assert.equal((await post({ ...LEAD, website: "http://spam.example" })).status, 201);
    // Those three reached the limit (3 per 10 min): the fourth is 429.
    assert.equal((await post(LEAD)).status, 429);
    assert.equal((await fetch(`${BASE_URL}/api/health`)).status, 200);
    const none = await pool.query(`SELECT 1 FROM employer_leads WHERE company LIKE $1`, [`${MARK}%`]);
    assert.equal(none.rowCount, 0, "honeypot, 415, 400 y 429 no guardan nada");
    console.log("✅ [PASSED] Rechazos (415, 400, honeypot) sin guardar nada y límite de 3 envíos cada 10 minutos.");
  } finally {
    await stopServer(server);
  }

  // A fresh process resets the in-memory limit.
  server = await startServer(true);
  try {
    assert.equal((await post(LEAD)).status, 201);
    const rows = await pool.query<{ email: string; consent_version: string; status: string }>(
      `SELECT email, consent_version, status FROM employer_leads WHERE company LIKE $1`,
      [`${MARK}%`]
    );
    assert.equal(rows.rowCount, 1);
    assert.equal(rows.rows[0].email, "ana@ejemplo-prueba.co");
    assert.equal(rows.rows[0].status, "new");
    assert.match(rows.rows[0].consent_version, /^\d{4}-\d{2}-\d{2}$/);
    console.log("✅ [PASSED] Con tabla: guarda el contacto válido con la versión del consentimiento.");

    const rls = await pool.query(
      `SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relname = 'employer_leads' AND c.relrowsecurity`
    );
    assert.equal(rls.rowCount, 1);
    console.log("✅ [PASSED] employer_leads con RLS.");
  } finally {
    await stopServer(server);
    await pool.query(`DROP TABLE IF EXISTS employer_leads`);
    await pool.end();
  }
  console.log("\n🎉 [TEST SUITE PASSED] /para-empresas.\n");
}

main().catch((error) => {
  console.error("❌ [TEST FAILED]", error);
  process.exit(1);
});
