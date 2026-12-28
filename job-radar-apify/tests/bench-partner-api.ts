import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../src/db/client.js";
import { createClient, issueKey } from "../src/partner-api/clients.js";
import { closePartnerPool } from "../src/partner-api/db.js";
import { refreshPartnerData } from "../src/partner-api/refresh.js";

// How much the partner API costs, and what it does to the site while busy.
// 40,000 synthetic vacancies on a disposable PostgreSQL; local figures, not
// production ones. Not part of any gate.

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
// The site must be built (npm run build) or /dashboard is a 404.
assert.ok(fs.existsSync(path.join(root, "public", "index.html")), "Falta compilar: npm run build");
const PORT = Number(process.env.TEST_HTTP_PORT);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const ROWS = 40_000;

const quantile = (values: number[], q: number) => Math.round([...values].sort((a, b) => a - b)[Math.min(values.length - 1, Math.floor(values.length * q))]!);

async function timed(url: string, init?: RequestInit): Promise<{ ms: number; status: number; next: string | null }> {
  const started = performance.now();
  const res = await fetch(url, init);
  const text = Buffer.from(await res.arrayBuffer());
  const ms = performance.now() - started;
  const json = res.headers.get("content-type")?.includes("json") ? (JSON.parse(text.toString()) as { meta?: { next_cursor?: string } }) : null;
  return { ms, status: res.status, next: json?.meta?.next_cursor ?? null };
}

async function withServer<T>(fn: () => Promise<T>): Promise<T> {
  const probe = `data:text/javascript,setInterval(()=>console.log("RSS "+Math.round(process.memoryUsage().rss/1048576)),1000).unref()`;
  const server = spawn(process.execPath, [...process.execArgv, "--import", probe, path.join(root, "src", "server.ts")], {
    cwd: process.cwd(),
    stdio: ["ignore", "pipe", "inherit"],
    env: { ...process.env, PORT: String(PORT), PARTNER_API_ENABLED: "true" }
  });
  const rss: number[] = [];
  server.stdout.on("data", (chunk: Buffer) => {
    for (const [, value] of chunk.toString().matchAll(/^RSS (\d+)$/gm)) rss.push(Number(value));
  });
  try {
    for (let i = 0; i < 160; i++) {
      if (await fetch(`${ORIGIN}/api/health`).then((res) => res.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    const out = await fn();
    console.log(`memoria del proceso: ${rss[0] ?? "?"} MB al inicio, máximo ${Math.max(...rss)} MB`);
    return out;
  } finally {
    const gone = new Promise((resolve) => server.once("exit", resolve));
    server.kill();
    await gone;
  }
}

try {
  await pool.query(`DO $$ BEGIN CREATE ROLE anon NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$; DO $$ BEGIN CREATE ROLE authenticated NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
  const schema = fs.readFileSync(path.join(root, "src/db/schema.sql"), "utf8");
  await pool.query(/CREATE TABLE IF NOT EXISTS users \([\s\S]*?\);/.exec(schema)![0]);
  await pool.query(/-- BEGIN partner-api\r?\n([\s\S]*?)-- END partner-api/.exec(schema)![1]!);
  await pool.query(
    `INSERT INTO jobs (url_hash, title, company, location, country, url, source, sources, published_at, description, salary_min, salary_max, salary_currency)
     SELECT md5(i::text) || '00000000', (ARRAY['Contador Público','Asesor Comercial','Desarrollador Python','Auxiliar Administrativo','Conductor'])[1 + i % 5] || ' ' || i,
       'Empresa ' || i % 6000, (ARRAY['Bogotá, Colombia','Medellín, Colombia','Cali, Colombia','Pasto, Colombia'])[1 + i % 4], CASE WHEN i % 12 = 0 THEN 'VE' ELSE 'CO' END,
       'https://example.com/b/' || i, 'Elempleo', '["Elempleo"]', NOW() - (i || ' seconds')::interval,
       CASE WHEN i % 4 = 0 THEN repeat('Descripción de la vacante con funciones y horario. ', 35) END,
       CASE WHEN i % 2 = 0 THEN 1500000 + i END, CASE WHEN i % 2 = 0 THEN 2500000 + i END, CASE WHEN i % 2 = 0 THEN 'COP' END
     FROM generate_series(1, ${ROWS}) i`
  );
  await pool.query("ANALYZE jobs");
  for (const label of ["primera carga", "sin cambios"]) {
    const started = performance.now();
    const client = await pool.connect();
    const result = await refreshPartnerData(client).finally(() => client.release());
    console.log(`refresco (${label}): ${Math.round(performance.now() - started)} ms, ${result.catalogTotal} vacantes, ${result.inserted} nuevas, memoria ${Math.round(process.memoryUsage().rss / 1048576)} MB`);
  }
  const size = await pool.query<{ mb: number }>("SELECT round(sum(pg_total_relation_size(oid)) / 1048576.0)::int AS mb FROM pg_class WHERE relname LIKE 'partner_%' AND relkind = 'r'");
  console.log(`tablas de la API: ${size.rows[0]!.mb} MB`);

  const keys: string[] = [];
  for (let i = 0; i < 3; i++) keys.push((await issueKey(await createClient({ name: `Carga ${i}`, plan: "empresa", overrides: { jobs_per_period: 2_000_000, requests_per_day: 200_000, requests_per_second: 50, concurrent_requests: 4, exports_per_day: 20 } }), { label: "x" })).key);
  const headers = (key: string) => ({ Authorization: `Bearer ${key}` });

  const site = async (label: string) => {
    const dashboard: number[] = [];
    const api: number[] = [];
    let bad = 0;
    for (let i = 0; i < 50; i++) {
      const page = await timed(`${ORIGIN}/dashboard?unica=${label.length}${i}`);
      dashboard.push(page.ms);
      // Reaches the database every time, unlike the cached dashboard page.
      const search = await timed(`${ORIGIN}/api/jobs?country=CO&search=${encodeURIComponent(`empresa ${100 + i + (label.length % 7) * 50}`)}`);
      api.push(search.ms);
      if (page.status !== 200 || search.status !== 200) bad++;
    }
    console.log(`sitio ${label}: /dashboard p50 ${quantile(dashboard, 0.5)} ms, p95 ${quantile(dashboard, 0.95)} ms; búsqueda en /api/jobs p50 ${quantile(api, 0.5)} ms, p95 ${quantile(api, 0.95)} ms; fallos ${bad}`);
  };

  for (const load of [false, true]) {
    await withServer(async () => {
      let stop = false;
      const pages: number[] = [];
      const codes = new Map<number, number>();
      const workers = !load ? [] : keys.flatMap((key, k) => [0, 1, 2].map(async (w) => {
        let cursor: string | null = null;
        while (!stop) {
          if (w === 2 && k === 0) {
            await timed(`${ORIGIN}/partner/v1/exports/jobs`, { headers: headers(key) });
            continue;
          }
          const res = await timed(`${ORIGIN}/partner/v1/jobs?limit=500${w === 1 ? "&q=contador" : ""}${cursor ? `&cursor=${cursor}` : ""}`, { headers: headers(key) });
          codes.set(res.status, (codes.get(res.status) ?? 0) + 1);
          if (res.status === 200) pages.push(res.ms);
          cursor = res.next;
        }
      }));
      if (load) await new Promise((resolve) => setTimeout(resolve, 1_000));
      const cold = await timed(`${ORIGIN}/dashboard?frio=${load}`);
      console.log(`primera entrada a /dashboard ${load ? "con" : "sin"} carga: ${Math.round(cold.ms)} ms`);
      await site(load ? "con carga" : "sin carga");
      stop = true;
      await Promise.all(workers);
      if (load) console.log(`API, 9 procesos seguidos, páginas de 500: ${pages.length} respuestas, p50 ${quantile(pages, 0.5)} ms, p95 ${quantile(pages, 0.95)} ms, códigos ${JSON.stringify([...codes])}`);
      else {
        for (const route of ["/jobs?limit=500", "/jobs?limit=50&q=contador&city=Cali", "/jobs?salary_min=2000000&limit=50", "/companies?limit=500", "/market/summary", "/status"]) {
          const times: number[] = [];
          for (let i = 0; i < 10; i++) times.push((await timed(`${ORIGIN}/partner/v1${route}`, { headers: headers(keys[0]!) })).ms);
          console.log(`API sola ${route}: p50 ${quantile(times, 0.5)} ms, p95 ${quantile(times, 0.95)} ms`);
        }
        const file = await timed(`${ORIGIN}/partner/v1/exports/jobs`, { headers: headers(keys[0]!) });
        console.log(`archivo diario: ${file.status}, ${Math.round(file.ms)} ms`);
      }
    });
  }
} finally {
  await closePartnerPool();
  await pool.end();
}
