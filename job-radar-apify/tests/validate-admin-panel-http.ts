import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn, type ChildProcess } from "child_process";
import { createHash } from "node:crypto";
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
const PANEL_API = ["/api/panel/me", "/api/panel/overview", "/api/panel/companies", "/api/panel/company?slug=zzpanel-sas", "/api/panel/leads", "/api/panel/problems"];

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
      assert.equal(await status("/api/panel/overview", { ...auth, method: "POST" }), 404, "solo lectura");
      assert.equal(await status("/api/panel/no-existe", auth), 404);
      assert.equal(await status("/api/panel/users", auth), 404, "el panel no lista usuarios");
      assert.equal(await status(`/api/panel/me`, { headers: { Authorization: `Bearer preview:${PREVIEW}x` } }), 404);
    });
    console.log("✅ Vista previa de prueba: endpoints del dueño responden, privados y de solo lectura.");
    console.log("\n🎉 [TEST SUITE PASSED] panel de administrador.");
  } finally {
    await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${URL_PREFIX}%`]);
    await pool.end();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
