import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "child_process";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "path";
import { fileURLToPath } from "url";
import { saveJobs } from "../src/db/job-repository.js";
import { pool } from "../src/db/client.js";
import type { Job } from "../src/sources/types.js";

// Owner admin panel against the real HTTP server:
// 1. ADMIN_USER_ID unset (production today): /admin and /api/panel/* are
//    404 and the public pages are byte-identical to a server with the panel on.
// 2. Panel on: /admin is a private, noindex, untracked shell; every
//    /api/panel/* is 404 to anyone who is not the owner.
// 3. Test preview token: the owner's endpoints answer, read-only, private.

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_PORT = Number(process.env.TEST_HTTP_PORT);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
const URL_PREFIX = "https://www.example.com/job/admin-panel-";
const OWNER = "11111111-2222-4333-8444-555555555555";
const PREVIEW = "p".repeat(40);
const PUBLIC_PATHS = ["/empresas/zzpanel-sas", "/api/companies/zzpanel-sas?country=CO", "/para-empresas", "/robots.txt", "/sitemap-pages.xml"];
const PANEL_API = ["/api/panel/me", "/api/panel/overview", "/api/panel/companies", "/api/panel/company?slug=zzpanel-sas", "/api/panel/leads", "/api/panel/problems", "/api/panel/signups", "/api/panel/signups?month=2026-11", "/api/panel/history"];

function job(id: string): Job {
  return {
    jobId: id,
    title: `Analista ZzPanel ${id}`,
    company: "ZzPanel SAS",
    location: "Bogotá, Colombia",
    url: `${URL_PREFIX}${id}`,
    dateText: "Hace 1 día",
    source: "LinkedIn",
    publishedAt: new Date(Date.now() - 24 * 3600000).toISOString()
  };
}

async function waitForServer(server: ChildProcess): Promise<void> {
  for (let attempt = 0; attempt < 80; attempt++) {
    if (server.exitCode !== null) throw new Error(`El servidor terminó con código ${server.exitCode}.`);
    try {
      if ((await fetch(`${BASE_URL}/api/health`)).ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, 250));
  }
  throw new Error("El servidor no respondió.");
}

async function withServer<T>(env: Record<string, string>, fn: () => Promise<T>): Promise<T> {
  const server = spawn(process.execPath, [...process.execArgv, path.join(__dirname, "..", "src", "server.ts")], {
    cwd: process.cwd(),
    shell: false,
    stdio: "inherit",
    env: { ...process.env, PORT: String(TEST_PORT), ADMIN_USER_ID: "", ADMIN_PREVIEW_TOKEN: "", ...env }
  });
  try {
    await waitForServer(server);
    return await fn();
  } finally {
    if (server.exitCode === null) {
      await new Promise<void>((resolve) => {
        server.once("exit", () => resolve());
        server.kill("SIGTERM");
      });
    }
  }
}

async function hashes(): Promise<Record<string, { status: number; hash: string }>> {
  const out: Record<string, { status: number; hash: string }> = {};
  for (const p of PUBLIC_PATHS) {
    const res = await fetch(`${BASE_URL}${p}`);
    out[p] = { status: res.status, hash: createHash("sha256").update(await res.text()).digest("hex") };
  }
  return out;
}

async function status(p: string, init?: RequestInit): Promise<number> {
  const res = await fetch(`${BASE_URL}${p}`, init);
  await res.arrayBuffer();
  return res.status;
}

async function main() {
  console.log("\n🧪 SUITE: panel de administrador (apagado por defecto)\n");
  await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${URL_PREFIX}%`]);
  await saveJobs([job("p1"), job("p2")], "Test Admin Panel");
  // users is not in the disposable baseline: its CREATE and additive columns
  // from schema.sql, plus synthetic accounts for the monthly signups checks.
  const schema = fs.readFileSync(path.join(__dirname, "..", "src", "db", "schema.sql"), "utf8");
  await pool.query(/CREATE TABLE IF NOT EXISTS users \([\s\S]*?\);/.exec(schema)![0]);
  for (const alter of schema.match(/ALTER TABLE users ADD COLUMN IF NOT EXISTS [^;]+;/g) ?? []) await pool.query(alter);
  await pool.query(`DELETE FROM users WHERE email LIKE 'zzpanel-%@example.com' OR email LIKE 'zzpanel-%@yopmail.com'`);
  // A test inbox: never a real signup (same rule as the weekly signups report).
  await pool.query(`INSERT INTO users (email, created_at, first_touch_path, first_touch_at) VALUES ('zzpanel-test@yopmail.com', NOW(), '/', NOW())`);
  const touches: Array<[string | null, string | null]> = [
    ["google_jobs_apply", null], [null, "google.com"], [null, "www.google.com"], [null, "chatgpt.com"], [null, null]
  ];
  for (let i = 0; i < 14; i++) {
    const [utm, host] = touches[i % touches.length];
    const known = i % 7 !== 6; // two accounts with no first touch at all (Sin dato)
    await pool.query(
      `INSERT INTO users (email, created_at, first_touch_utm_source, first_touch_referrer_host, first_touch_path, first_touch_at)
       VALUES ($1, NOW() - make_interval(hours => $2), $3, $4, $5, $6)`,
      [`zzpanel-${i}@example.com`, i * 3, known ? utm : null, known ? host : null, known ? "/empleos/x" : null, known ? new Date() : null]
    );
  }

  try {
    // 1. Off: 404 everywhere, public pages as they are.
    const off = await withServer({}, async () => {
      for (const p of ["/admin", "/admin/empresas", ...PANEL_API]) {
        assert.equal(await status(p), 404, `apagado: ${p} es 404`);
      }
      return hashes();
    });
    for (const p of PUBLIC_PATHS) assert.equal(off[p].status, 200, `${p} responde 200`);
    console.log("✅ Sin ADMIN_USER_ID: /admin y /api/panel/* son 404.");

    // 2. On for the owner, but nobody here is the owner.
    await withServer({ ADMIN_USER_ID: OWNER }, async () => {
      const on = await hashes();
      for (const p of PUBLIC_PATHS) assert.equal(on[p].hash, off[p].hash, `${p} idéntico byte a byte con el panel encendido`);
      const page = await fetch(`${BASE_URL}/admin`);
      const html = await page.text();
      assert.equal(page.status, 200);
      assert.match(page.headers.get("cache-control") || "", /no-store/);
      assert.match(page.headers.get("x-robots-tag") || "", /noindex/);
      assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'), "noindex en el HTML");
      assert.ok(html.indexOf('window["ga-disable-G-QV1E0K4KZF"]=true') < html.indexOf('gtag("config"'), "GA desactivado antes de su config");
      for (const p of PANEL_API) {
        assert.equal(await status(p), 404, `sin sesión: ${p}`);
        assert.equal(await status(p, { headers: { Authorization: "Bearer token-falso" } }), 404, `token falso: ${p}`);
        assert.equal(await status(p, { headers: { Authorization: `Bearer preview:${PREVIEW}` } }), 404, `preview sin token configurado: ${p}`);
      }
      const sitemap = await (await fetch(`${BASE_URL}/sitemap-pages.xml`)).text();
      assert.ok(!sitemap.includes("/admin"), "fuera del sitemap");
    });
    console.log("✅ Encendido: páginas públicas idénticas; /admin privado y sin GA; API 404 a quien no es el dueño.");

    // 3. Test preview token = the owner, read-only.
    await withServer({ ADMIN_USER_ID: OWNER, ADMIN_PREVIEW_TOKEN: PREVIEW }, async () => {
      const auth = { headers: { Authorization: `Bearer preview:${PREVIEW}` } };
      for (const p of PANEL_API) {
        const res = await fetch(`${BASE_URL}${p}`, auth);
        const body = await res.text();
        assert.equal(res.status, 200, `dueño: ${p} → ${res.status} ${body.slice(0, 200)}`);
        assert.match(res.headers.get("cache-control") || "", /no-store, private/);
        assert.match(res.headers.get("x-robots-tag") || "", /noindex/);
        JSON.parse(body);
      }
      const overview = (await (await fetch(`${BASE_URL}/api/panel/overview?days=7`, auth)).json()) as { days: number; users: unknown };
      assert.equal(overview.days, 7);
      assert.equal((await (await fetch(`${BASE_URL}/api/panel/overview?days=999`, auth)).json() as { days: number }).days, 30, "días fuera de lista = 30");
      assert.equal(await status("/api/panel/company?slug=../etc", auth), 400);
      assert.equal(await status("/api/panel/signups?month=2026-13", auth), 400, "mes inválido");
      assert.equal(await status("/api/panel/signups?month=2026-11'--", auth), 400, "mes inválido");
      const signups = (await (await fetch(`${BASE_URL}/api/panel/signups`, auth)).json()) as {
        data: { month: string; today: string; total: number; perDay: { value: number }[]; months: { month: string; users: number }[]; channels: { users: number }[] | null; channelsUnknown: number | null };
      };
      assert.equal(signups.data.month, signups.data.today.slice(0, 7), "por defecto, el mes en curso");
      assert.equal(signups.data.perDay.reduce((s, p) => s + p.value, 0), signups.data.total, "los días suman el total del mes");
      assert.ok(signups.data.total > 0, "hay registros sintéticos este mes");
      // Other suites may share this disposable database: compare with every
      // account, the yopmail inbox (created this month) being the only one left out.
      const counts = await pool.query<{ real_month: number; all_month: number; real_all: number }>(
        `SELECT COUNT(*) FILTER (WHERE email NOT ILIKE '%yopmail%' AND email NOT ILIKE '%example-test%' AND m = $1)::int AS real_month,
                COUNT(*) FILTER (WHERE m = $1)::int AS all_month,
                COUNT(*) FILTER (WHERE email NOT ILIKE '%yopmail%' AND email NOT ILIKE '%example-test%')::int AS real_all
           FROM (SELECT email, to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM') AS m FROM users) u`,
        [signups.data.month]
      );
      assert.equal(signups.data.total, counts.rows[0].real_month, "cuenta exacta del mes");
      assert.ok(counts.rows[0].all_month > counts.rows[0].real_month, "la bandeja yopmail existe y queda fuera");
      const overview30 = (await (await fetch(`${BASE_URL}/api/panel/overview?days=30`, auth)).json()) as { users: { total: number } };
      assert.equal(overview30.users.total, counts.rows[0].real_all, "el total excluye yopmail");
      assert.ok(signups.data.months.some((m) => m.month === signups.data.month && m.users === signups.data.total));
      assert.ok(signups.data.channels, "canales disponibles");
      assert.ok(signups.data.channels!.some((c) => (c as { label?: string }).label === "Google (búsqueda)"), "google.com y www.google.com agrupados");
      if (signups.data.channels) {
        assert.equal(signups.data.channels.reduce((s, c) => s + c.users, 0) + (signups.data.channelsUnknown ?? 0), signups.data.total, "los canales suman el total");
      }
      const future = (await (await fetch(`${BASE_URL}/api/panel/signups?month=2999-01`, auth)).json()) as { data: { month: string; today: string } };
      assert.equal(future.data.month, future.data.today.slice(0, 7), "un mes futuro cae al mes en curso");
      assert.equal(await status("/api/panel/overview", { ...auth, method: "POST" }), 404, "solo lectura");
      assert.equal(await status("/api/panel/no-existe", auth), 404);
      assert.equal(await status("/api/panel/users", auth), 404, "el panel no lista usuarios");
      assert.equal(await status(`/api/panel/me`, { headers: { Authorization: `Bearer preview:${PREVIEW}x` } }), 404);
    });
    console.log("✅ Vista previa de prueba: endpoints del dueño responden, privados y de solo lectura.");
    console.log("\n🎉 [TEST SUITE PASSED] panel de administrador.");
  } finally {
    await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${URL_PREFIX}%`]);
    await pool.query(`DELETE FROM users WHERE email LIKE 'zzpanel-%@example.com' OR email LIKE 'zzpanel-%@yopmail.com'`);
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
