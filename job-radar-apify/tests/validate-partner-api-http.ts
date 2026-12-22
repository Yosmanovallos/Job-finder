import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { execFileSync, spawn, type ChildProcess } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync } from "node:zlib";
import { pool } from "../src/db/client.js";
import { getJobsPage } from "../src/db/job-repository.js";
import { createClient, issueKey, listClients, revokeKey, setSourceEnabled, updateClient } from "../src/partner-api/clients.js";
import { closePartnerPool } from "../src/partner-api/db.js";
import { ENDPOINTS } from "../src/partner-api/endpoints.js";
import { SANDBOX_KEY } from "../src/partner-api/keys.js";
import { chargeVacancies, RequestCounter } from "../src/partner-api/metering.js";
import { effectivePlan } from "../src/partner-api/plans.js";
import { refreshPartnerData, type RefreshOptions } from "../src/partner-api/refresh.js";
import { schemaErrors } from "./partner-api-schema.js";

// The partner API against the real server and a disposable PostgreSQL.

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const PORT = Number(process.env.TEST_HTTP_PORT);
const ORIGIN = `http://127.0.0.1:${PORT}`;
const V1 = `${ORIGIN}/partner/v1`;
const PREVIEW = "p".repeat(40);
const ok = (message: string) => console.log(`✅ ${message}`);

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Windows kills instead of signalling, so the signal is raised from inside. */
const RAISE_SIGTERM = `data:text/javascript,process.stdin.once("data",()=>process.emit("SIGTERM"));process.stdin.unref()`;

async function withServer<T>(env: Record<string, string>, fn: () => Promise<T>, graceful = false): Promise<T> {
  const server: ChildProcess = spawn(process.execPath, [...process.execArgv, ...(graceful ? ["--import", RAISE_SIGTERM] : []), path.join(root, "src", "server.ts")], {
    cwd: process.cwd(),
    stdio: [graceful ? "pipe" : "ignore", "ignore", "inherit"],
    env: { ...process.env, PORT: String(PORT), PARTNER_API_ENABLED: "", ADMIN_PREVIEW_TOKEN: PREVIEW, MARKET_REPORTS_DIR: path.join(root, "data", "market-reports"), ...env }
  });
  try {
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null || attempt > 120) throw new Error("El servidor no respondió.");
      if (await fetch(`${ORIGIN}/api/health`).then((res) => res.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return await fn();
  } finally {
    if (server.exitCode === null) {
      const gone = new Promise((resolve) => server.once("exit", resolve));
      if (graceful) server.stdin!.write("x");
      else server.kill("SIGTERM");
      await gone;
    }
  }
}

const auth = (key: string) => ({ headers: { Authorization: `Bearer ${key}` } });

async function call(route: string, key: string, init: RequestInit = {}): Promise<{ status: number; body: Json; headers: Headers }> {
  const res = await fetch(V1 + route, { ...auth(key), ...init });
  assert.equal(res.headers.get("cache-control"), "private, no-store", `${route}: nunca en caché compartida`);
  assert.ok(res.headers.get("x-request-id"));
  const text = await res.text();
  return { status: res.status, body: text ? (JSON.parse(text) as Json) : {}, headers: res.headers };
}

async function expectError(route: string, key: string, status: number, code: string, init: RequestInit = {}): Promise<Json> {
  const res = await call(route, key, init);
  assert.equal(res.status, status, `${route}: ${JSON.stringify(res.body)}`);
  assert.equal(res.body.error.code, code, route);
  assert.deepEqual(schemaErrors({ $ref: "#/components/schemas/Error" }, res.body), []);
  return res.body.error as Json;
}

/** Waits out the per-second limit: these tests are about something else. */
async function get(route: string, key: string): Promise<Json> {
  for (;;) {
    const res = await call(route, key);
    if (res.status === 429 && res.body.error.code === "rate_limit_exceeded" && Number(res.headers.get("retry-after")) < 60) {
      await new Promise((resolve) => setTimeout(resolve, 250));
      continue;
    }
    assert.equal(res.status, 200, `${route}: ${JSON.stringify(res.body)}`);
    const endpoint = ENDPOINTS.find((entry) => new RegExp(`^${entry.path.replace("{id}", "[^/]+")}$`).test(route.split("?")[0]!));
    assert.deepEqual(schemaErrors(endpoint!.schema!, res.body).slice(0, 5), [], route);
    return res.body;
  }
}

async function walk(route: string, key: string, limit: number): Promise<Json[]> {
  const out: Json[] = [];
  let cursor: string | null = null;
  do {
    const page: Json = await get(`${route}${route.includes("?") ? "&" : "?"}limit=${limit}${cursor ? `&cursor=${cursor}` : ""}`, key);
    out.push(...page.data);
    cursor = page.meta.next_cursor;
  } while (cursor);
  return out;
}

async function refresh(options: RefreshOptions = {}) {
  const client = await pool.connect();
  try {
    return await refreshPartnerData(client, options);
  } finally {
    client.release();
  }
}

async function newClient(name: string, plan: string, overrides: Record<string, number> = {}): Promise<{ client: number; key: string; keyId: number }> {
  const client = await createClient({ name, plan, overrides });
  const issued = await issueKey(client, { label: "prueba" });
  return { client, key: issued.key, keyId: issued.id };
}

async function insertJob(fields: Record<string, unknown>): Promise<string> {
  const row: Record<string, unknown> = {
    url_hash: Math.random().toString(16).slice(2).padEnd(40, "0"), title: "Analista de Datos", company: "ZzApi SAS", location: "Cali, Colombia", country: "CO",
    url: `https://example.com/zz-${Math.random()}`, source: "Elempleo", sources: JSON.stringify(["Elempleo"]), published_at: new Date(Date.now() - 3_600_000), ...fields
  };
  const names = Object.keys(row);
  const { rows } = await pool.query<{ id: string }>(`INSERT INTO jobs (${names.join(", ")}) VALUES (${names.map((_, i) => `$${i + 1}`).join(", ")}) RETURNING id`, Object.values(row));
  return rows[0]!.id;
}

const activeCopy = async () => (await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM partner_jobs WHERE active")).rows[0]!.n;

async function main() {
  console.log("\n🧪 SUITE: API de clientes\n");

  await withServer({}, async () => {
    for (const route of ["/partner", "/partner/docs", "/partner/openapi.json", "/partner/v1/jobs"]) assert.equal((await fetch(ORIGIN + route)).status, 404, `apagada: ${route}`);
    assert.ok(!(await (await fetch(`${ORIGIN}/sitemap-pages.xml`)).text()).includes("/partner"), "apagada: fuera del sitemap");
  });
  await withServer({ PARTNER_API_ENABLED: "true" }, async () => {
    const res = await call("/jobs", `bt_live_${"a".repeat(43)}`);
    assert.equal(res.status, 503);
    assert.equal(res.body.error.code, "data_unavailable");
    assert.equal((await call("/jobs", SANDBOX_KEY)).status, 200, "la clave de prueba no necesita tablas");
    assert.equal((await fetch(`${ORIGIN}/api/health`)).status, 200);
  });
  ok("Apagada: 404 en todo. Encendida sin tablas: 503 claro y el sitio sigue sano.");

  for (const role of ["anon", "authenticated"]) await pool.query(`DO $$ BEGIN CREATE ROLE ${role} NOLOGIN; EXCEPTION WHEN duplicate_object THEN NULL; END $$;`);
  const schema = fs.readFileSync(path.join(root, "src/db/schema.sql"), "utf8");
  const block = /-- BEGIN partner-api\r?\n([\s\S]*?)-- END partner-api/.exec(schema)![1]!;
  // The block links clients to users, which the disposable baseline lacks.
  await pool.query(/CREATE TABLE IF NOT EXISTS users \([\s\S]*?\);/.exec(schema)![0]);
  for (const alter of schema.match(/ALTER TABLE users ADD COLUMN IF NOT EXISTS [^;]+;/g) ?? []) await pool.query(alter);
  await pool.query(block);
  await pool.query(block);
  const unsafe = await pool.query(`SELECT relname FROM pg_class WHERE relname LIKE 'partner_%' AND relkind = 'r' AND (NOT relrowsecurity OR has_table_privilege('anon', oid, 'SELECT'))`);
  assert.equal(unsafe.rowCount, 0, "RLS y sin permisos públicos");

  // ---- refresh ----
  const kept = await insertJob({
    title: "Contador Público", description: "Escribe a jefe@zzapi.com o al 300 123 4567.", salary_min: 3_000_000, salary_max: 4_000_000, salary_currency: "COP",
    requirements: JSON.stringify(["Excel"]), published_at: new Date(Date.now() - 1_800_000)
  });
  const confidential = await insertJob({ company: "Confidencial", title: "Cajero ZzApi", location: null });
  await insertJob({ title: "Vencida ZzApi", valid_through: new Date(Date.now() - 1000) });
  const dry = await refresh({ dryRun: true });
  const script = execFileSync(process.execPath, [...process.execArgv, path.join(root, "scripts", "partner-api-refresh.ts"), "--dry-run"], { cwd: process.cwd(), env: process.env, encoding: "utf8" });
  assert.match(script, new RegExp(`"catalogTotal":${dry.catalogTotal},.*"dryRun":true`), "el script del workflow");
  assert.equal(await activeCopy(), 0, "--dry-run no escribe");
  const first = await refresh();
  assert.equal(first.catalogTotal, dry.catalogTotal);
  assert.equal(await activeCopy(), first.catalogTotal);
  const siteTotal = async (country: string) => (await getJobsPage({ filters: { country }, limit: 1, offset: 0, includeDetails: false })).total;
  const copyTotal = async (country: string) => (await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM partner_jobs WHERE active AND (country = $1 OR country IS NULL)", [country])).rows[0]!.n;
  for (const country of ["CO", "VE"]) assert.equal(await copyTotal(country), await siteTotal(country), `mismo total que el sitio en ${country}`);
  await pool.query("UPDATE jobs SET last_seen_at = NOW()");
  const idle = await refresh();
  assert.deepEqual([idle.inserted, idle.modified, idle.closed, idle.companiesWritten, idle.exportParts], [0, 0, 0, 0, 0], "sin cambios no se reescribe nada");
  assert.equal(idle.maxSeq, first.maxSeq);
  ok(`Copia completa (${first.catalogTotal} vacantes, igual que el sitio) y sin escrituras cuando nada cambia.`);

  await assert.rejects(refresh({ beforeCheck: async (client) => void (await client.query("DELETE FROM partner_jobs WHERE id = $1", [kept])) }), /no cuadra/);
  assert.equal(await activeCopy(), first.catalogTotal, "queda la última copia buena");
  ok("Si los totales no cuadran, se deshace todo y queda la copia anterior.");

  const pro = await newClient("ZzApi Pro", "pro", { requests_per_second: 50, concurrent_requests: 4 });
  const daily = await newClient("ZzApi Diario", "basico", { requests_per_second: 50 });
  const small = await newClient("ZzApi Cupo", "basico", { jobs_per_period: 25, requests_per_second: 50, concurrent_requests: 4 });
  const stored = await pool.query<{ key_hash: string; key_hint: string }>("SELECT * FROM partner_api_keys");
  assert.ok(!JSON.stringify(stored.rows).includes(pro.key), "la clave completa no se guarda");

  let cursorBefore = "";
  await withServer({ PARTNER_API_ENABLED: "true" }, async () => {
    // ---- keys ----
    const none = await fetch(`${V1}/jobs`);
    assert.equal(none.status, 401);
    assert.match(none.headers.get("www-authenticate") ?? "", /^Bearer/);
    await expectError("/jobs", "otra", 401, "invalid_api_key");
    await expectError(`/jobs?api_key=${pro.key}`, "otra", 401, "invalid_api_key");
    await expectError("/nada", pro.key, 404, "not_found");
    await expectError("/jobs", pro.key, 405, "method_not_allowed", { method: "POST", body: "{}" });
    await expectError("/jobs?ciudad=Cali", pro.key, 400, "invalid_parameter");
    ok("Claves y errores: 401, 404, 405 y 400 con el mismo formato.");

    // ---- vacancies ----
    const all = await walk("/jobs", pro.key, 37);
    assert.equal(all.length, first.catalogTotal);
    assert.equal(new Set(all.map((job) => job.id)).size, all.length, "sin repetidas ni huecos");
    const page = await get("/jobs?limit=1", pro.key);
    assert.equal(page.meta.total, first.catalogTotal);
    cursorBefore = page.meta.change_cursor;
    const job = (await get(`/jobs/${kept}`, pro.key)).data;
    assert.equal(job.description, "Escribe a [contacto omitido] o al [contacto omitido].");
    assert.deepEqual(job.salary, { min: 3_000_000, max: 4_000_000, currency: "COP", raw: null });
    assert.equal(job.location.city, "Cali");
    assert.equal(job.company.id, "zzapi");
    assert.ok(job.links.original.startsWith("https://example.com/") && job.dates.last_seen, "enlace visible aunque tenga menos de 48 h");
    assert.deepEqual((await get(`/jobs/${confidential}`, pro.key)).data.company, { id: null, name: null });
    const filters: Array<[string, (item: Json) => boolean]> = [
      ["q=contador zzapi", (item) => item.id === kept],
      ["q=100%25", () => false],
      ["country=VE", (item) => item.location.country !== "CO"],
      ["city=cali", (item) => item.location.city === "Cali"],
      ["role=contador publico", (item) => item.roles.includes("Contador Público")],
      ["company_id=zzapi", (item) => item.company.id === "zzapi"],
      ["source=LinkedIn", (item) => item.source.all.includes("LinkedIn")],
      ["workplace_type=remote", (item) => item.workplace_type === "remote"],
      ["salary_min=3500000", (item) => item.salary?.max >= 3_500_000 && item.salary.currency === "COP"],
      ["has_salary=false", (item) => item.salary === null],
      ["has_description=true", (item) => item.description !== null],
      [`published_from=${new Date(Date.now() - 7_200_000).toISOString()}`, (item) => Date.parse(item.dates.published) > Date.now() - 7_300_000],
      ["published_to=2020-01-01", () => false],
      ["country=CO&has_salary=true&city=Cali", (item) => item.id === kept]
    ];
    for (const [query, matches] of filters) {
      const found = await walk(`/jobs?${query}`, pro.key, 100);
      assert.deepEqual(found.map((item) => item.id).sort(), all.filter(matches).map((item) => item.id).sort(), query);
      assert.equal((await get(`/jobs?${query}&limit=1`, pro.key)).meta.total, found.length, `total de ${query}`);
    }
    await expectError(`/jobs?country=CO&cursor=${(await get("/jobs?country=VE&limit=1", pro.key)).meta.next_cursor}`, pro.key, 400, "invalid_cursor");
    await expectError("/jobs/no-es-uuid", pro.key, 404, "not_found");
    ok(`Vacantes: recorrido completo y ${filters.length} filtros exactos.`);

    // ---- companies, market, account ----
    const companies = await walk("/companies", pro.key, 500);
    assert.equal(companies.length, first.companies);
    assert.equal(new Set(companies.map((company) => company.id)).size, companies.length);
    const zz = (await get("/companies/zzapi", pro.key)).data;
    assert.equal(zz.open_jobs.total, 1, "la vencida no cuenta");
    assert.equal((await walk("/companies/zzapi/jobs", pro.key, 1)).length, 1);
    assert.ok((await walk("/companies?has_careers_url=true", pro.key, 500)).every((company) => company.careers_url));
    assert.ok((await walk("/companies?country=VE", pro.key, 100)).every((company) => company.open_jobs.VE > 0));
    await expectError("/companies/noexiste", pro.key, 404, "not_found");
    await expectError("/companies/noexiste/jobs", pro.key, 404, "not_found");
    const market = (await get("/market/summary", pro.key)).data;
    assert.equal(market.report.total, await siteTotal("CO"));
    assert.equal((await get("/market/summary?period=2026-12", pro.key)).data.period, "2026-12");
    await expectError("/market/summary?period=1999-01", pro.key, 404, "not_found");
    await get("/market/salaries?country=CO", pro.key);
    const catalog = (await get("/catalogs?country=CO", pro.key)).data;
    assert.ok(catalog.cities.some((city: Json) => city.name === "Cali" && city.open_jobs >= 1));
    assert.equal((await get("/status", pro.key)).data.open_jobs, first.catalogTotal);
    ok("Empresas, mercado, catálogos y estado: con el formato publicado.");

    // ---- quota ----
    const usage = async (key: string) => (await get("/usage", key)).data;
    assert.equal((await usage(pro.key)).vacancies.used, first.catalogTotal, "cada vacante cuenta una vez");
    const parallel = await Promise.all([0, 1, 2, 3].map((i) => call(`/jobs?limit=10&country=${i % 2 ? "CO" : "VE"}`, small.key)));
    assert.ok(parallel.every((res) => res.status === 200));
    const mine = await usage(small.key);
    assert.ok(mine.vacancies.used >= 10 && mine.vacancies.used <= 20, "las repetidas no cuentan dos veces");
    const cut = await call("/jobs?limit=100", small.key);
    assert.equal(cut.status, 200);
    assert.ok(cut.body.data.length < 100 && cut.body.meta.has_more && cut.body.meta.next_cursor, "la página se corta donde acaba el cupo");
    assert.equal(cut.headers.get("x-vacancies-remaining"), "0");
    assert.equal((await usage(small.key)).vacancies.used, 25, "exacto");
    await expectError(`/jobs?limit=5&cursor=${cut.body.meta.next_cursor}`, small.key, 429, "vacancy_quota_exceeded");
    assert.equal((await get(`/jobs/${cut.body.data[0].id}`, small.key)).data.id, cut.body.data[0].id, "lo ya entregado sigue disponible");
    assert.equal((await usage(pro.key)).client, "ZzApi Pro", "cada cliente ve solo lo suyo");
    ok("Cupo exacto con solicitudes en paralelo; lo ya entregado no se cobra otra vez.");

    // ---- daily file ----
    await expectError("/exports", daily.key, 403, "not_in_plan");
    const info = (await get("/exports", pro.key)).data;
    assert.equal(info.files.find((file: Json) => file.country === "all").jobs, first.catalogTotal);
    const before = (await usage(pro.key)).vacancies.used;
    const download = await fetch(`${V1}/exports/jobs`, auth(pro.key));
    assert.equal(download.headers.get("cache-control"), "private, no-store");
    assert.equal(download.headers.get("content-encoding"), null);
    const lines = gunzipSync(Buffer.from(await download.arrayBuffer())).toString().trimEnd().split("\n").map((line) => JSON.parse(line) as Json);
    assert.deepEqual(lines.map((line) => line.id).sort(), all.map((item) => item.id).sort());
    for (const line of lines) assert.deepEqual(schemaErrors({ $ref: "#/components/schemas/Job" }, line), []);
    assert.equal(download.headers.get("x-change-cursor"), info.change_cursor);
    assert.equal((await fetch(`${V1}/exports/jobs?country=VE`, { ...auth(pro.key), method: "HEAD" })).status, 200, "HEAD no gasta descarga");
    const ve = await fetch(`${V1}/exports/jobs?country=VE`, auth(pro.key));
    assert.equal(gunzipSync(Buffer.from(await ve.arrayBuffer())).toString().trimEnd().split("\n").length, await siteTotal("VE"));
    await (await fetch(`${V1}/exports/jobs`, auth(pro.key))).arrayBuffer();
    await expectError("/exports/jobs", pro.key, 429, "daily_export_limit_exceeded");
    const after = await usage(pro.key);
    assert.deepEqual([after.vacancies.used, after.exports.used_today], [before, 3]);
    ok("Archivo diario: completo, válido, sin gastar cupo y con su límite.");
  });

  // ---- changes ----
  const requestsBefore = (await pool.query<{ n: number }>("SELECT COALESCE(sum(jobs), 0)::int AS n FROM partner_usage_daily WHERE client_id = $1", [pro.client])).rows[0]!.n;
  assert.equal(requestsBefore, first.catalogTotal, "el consumo sobrevive al reinicio");
  await pool.query("UPDATE jobs SET salary_max = 5000000 WHERE id = $1", [kept]);
  await pool.query("UPDATE jobs SET is_active = FALSE WHERE id = $1", [confidential]);
  const added = await insertJob({ title: "Mensajero ZzApi", location: "Pasto, Colombia" });
  const old = (await pool.query<{ id: string; title: string; company: string; location: string; country: string }>("SELECT id, title, company, location, country FROM jobs WHERE title = 'AI Engineer 4'")).rows[0]!;
  const repost = await insertJob({ title: old.title, company: old.company, location: old.location, country: old.country });
  const second = await refresh();
  assert.deepEqual([second.isDaily, second.inserted, second.modified, second.closed], [false, 2, 1, 2]);

  await withServer({ PARTNER_API_ENABLED: "true" }, async () => {
    const changes = await get(`/changes?cursor=${cursorBefore}&limit=2`, pro.key);
    assert.equal(changes.meta.has_more, true);
    const rest = await get(`/changes?cursor=${changes.meta.next_cursor}`, pro.key);
    const seen = new Map<string, Json>([...changes.data, ...rest.data].map((item: Json) => [item.id, item]));
    assert.equal(seen.size, 5);
    assert.equal(seen.get(kept)!.type, "modified");
    assert.equal(seen.get(kept)!.job.salary.max, 5_000_000);
    assert.equal(seen.get(added)!.type, "new");
    assert.deepEqual([seen.get(confidential)!.type, seen.get(confidential)!.reason], ["closed", "no_longer_listed"]);
    assert.deepEqual([seen.get(old.id)!.reason, seen.get(old.id)!.replaced_by], ["replaced", repost]);
    const end = await get(`/changes?cursor=${rest.meta.next_cursor}`, pro.key);
    assert.deepEqual([end.data.length, end.meta.has_more, end.meta.next_cursor], [0, false, rest.meta.next_cursor]);
    assert.equal((await get(`/jobs/${confidential}`, pro.key)).data.status, "closed");
    await expectError("/changes", pro.key, 400, "invalid_parameter");

    assert.equal((await get(`/changes?cursor=${cursorBefore}`, daily.key)).data.length, 0, "plan diario: los cambios llegan en la próxima carga diaria");
    await expectError(`/jobs/${added}`, daily.key, 404, "not_found");
    assert.ok(!(await walk("/jobs?q=zzapi", daily.key, 50)).some((item) => item.id === added));
    ok("Cambios: nuevas, modificadas, cerradas y reemplazadas; el plan diario espera su carga.");
  });

  await refresh({ forceDaily: true });
  await withServer({ PARTNER_API_ENABLED: "true", ADMIN_PREVIEW_TOKEN: PREVIEW }, async () => {
    assert.equal((await get(`/changes?cursor=${cursorBefore}`, daily.key)).data.length, 5);

    // ---- owner panel ----
    const panel = async (body: Json, bearer = `preview:${PREVIEW}`) => {
      const res = await fetch(`${ORIGIN}/api/panel/partner`, { method: "POST", headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" }, body: JSON.stringify(body) });
      return { status: res.status, body: (await res.json()) as Json };
    };
    assert.equal((await panel({ action: "create-client", name: "X", plan: "pro" }, "nadie")).status, 404, "solo el dueño");
    assert.equal((await panel({ action: "create-client", name: "ZzApi Pro", plan: "pro" })).status, 400, "nombre repetido");
    assert.equal((await panel({ action: "create-client", name: "X", plan: "gratis" })).status, 400);
    assert.equal((await panel({ action: "borrar" })).status, 400);
    const created = await panel({ action: "create-client", name: "ZzApi Panel", plan: "prueba" });
    const issued = await panel({ action: "issue-key", client: created.body.client, label: "uno" });
    assert.equal((await get("/usage", issued.body.key)).data.plan, "Prueba");
    assert.match((await panel({ action: "issue-key", client: created.body.client, label: "dos" })).body.error, /1 de 1 claves/);
    const view = (await (await fetch(`${ORIGIN}/api/panel/partner`, auth(`preview:${PREVIEW}`))).json()) as Json;
    const shown = view.data.clients.find((client: Json) => client.id === created.body.client);
    assert.ok(!JSON.stringify(view).includes(issued.body.key));
    const days = (Date.parse(shown.ends_at) - Date.now()) / 86_400_000;
    assert.ok(days > 13.9 && days <= 14, "la prueba dura 14 días");
    await panel({ action: "update-client", client: created.body.client, plan: "basico" });
    assert.equal((await get("/usage", issued.body.key)).data.access_ends_at, null, "misma clave, plan nuevo, sin fecha final");
    await panel({ action: "update-client", client: created.body.client, status: "suspended" });
    await expectError("/usage", issued.body.key, 403, "account_suspended");
    await panel({ action: "update-client", client: created.body.client, status: "active", ends_on: "2020-01-01" });
    await expectError("/usage", issued.body.key, 403, "account_expired");
    await panel({ action: "revoke-key", key: issued.body.id });
    await expectError("/usage", issued.body.key, 401, "invalid_api_key");
    ok("Panel: crear, limitar, cambiar de plan, suspender y revocar, con efecto inmediato.");

    // ---- source switch ----
    await panel({ action: "set-source", source: "LinkedIn", enabled: false });
    const without = await walk("/jobs", pro.key, 500);
    assert.ok(without.length > 0 && without.every((item) => !item.source.all.includes("LinkedIn")), "la fuente desaparece al momento");
    assert.equal((await get("/exports", pro.key)).data.available, false, "el archivo anterior deja de servirse");
    const sharing = without.map((item) => item.id as string);
    const listed = (await pool.query<{ n: number }>("SELECT count(*)::int AS n FROM jobs WHERE id = ANY($1::uuid[]) AND sources ? 'LinkedIn'", [sharing])).rows[0]!.n;
    const off = await refresh({ allowDrop: true, forceDaily: true });
    assert.equal(off.catalogTotal, without.length);
    assert.equal(off.modified, listed, "solo cambian las vacantes que citaban esa fuente");
    assert.ok(off.modified < without.length, "el resto no se vuelve a anunciar ni gasta cupo");
    await panel({ action: "set-source", source: "LinkedIn", enabled: true });
    assert.equal((await refresh({ forceDaily: true })).catalogTotal, second.catalogTotal, "y vuelve completa");
    ok("Interruptor por fuente: quita y devuelve los datos.");

    // ---- isolation from the site ----
    for (let i = 0; i < 40; i++) await call("/jobs", `mala-${i}`);
    await expectError("/jobs", "mala", 429, "rate_limit_exceeded");
    assert.equal((await get("/status", pro.key)).data.api_version, "1.0.0", "una clave válida en uso sigue funcionando");
    assert.equal((await fetch(`${ORIGIN}/api/jobs?limit=1`)).status, 200, "los errores de la API no bloquean la IP en el sitio");
    const sample = await fetch(`${ORIGIN}/api/v1/jobs`);
    assert.equal(sample.status, 200);
    assert.equal(((await sample.json()) as Json).data?.length ?? 3, 3, "la muestra pública sigue igual");
    for (const route of ["/openapi.json", "/llms.txt", "/robots.txt"]) assert.ok(!(await (await fetch(ORIGIN + route)).text()).includes("/partner"), route);

    // ---- docs ----
    const docs = await fetch(`${ORIGIN}/partner/docs`);
    assert.equal(docs.status, 200);
    assert.equal(docs.headers.get("x-robots-tag"), null, "la documentación se puede indexar");
    for (const route of ["/partner/openapi.json", "/partner/v1/status"]) assert.equal((await fetch(ORIGIN + route)).headers.get("x-robots-tag"), "noindex", route);
    const home = await fetch(`${ORIGIN}/partner`, { redirect: "manual" });
    assert.deepEqual([home.status, home.headers.get("location")], [301, "/partner/docs"]);
    assert.equal((await (await fetch(`${ORIGIN}/sitemap-pages.xml`)).text()).split("<loc>https://buscotrabajo.co/partner/docs</loc>").length, 2, "una vez en el sitemap");
    const spec = (await (await fetch(`${ORIGIN}/partner/openapi.json`)).json()) as { paths: Record<string, Json> };
    for (const [route, item] of Object.entries(spec.paths)) {
      const id = item.get.parameters.find((param: Json) => param.in === "path")?.example ?? "";
      const cursor = route === "/changes" ? `?cursor=${(await call("/status", SANDBOX_KEY)).body.data.change_cursor}` : "";
      const res = await fetch(`${V1}${route.replace("{id}", id)}${cursor}`, auth(SANDBOX_KEY));
      assert.equal(res.status, 200, `prueba: ${route}`);
      if (route === "/exports/jobs") assert.ok(gunzipSync(Buffer.from(await res.arrayBuffer())).length > 0);
      else assert.deepEqual(schemaErrors(item.get.responses["200"].content["application/json"].schema, await res.json()), [], route);
    }
    ok("Documentación: cada ruta publicada responde con la clave de prueba y su formato.");
  });

  // ---- depth bound of the site's own list (its own flag, off by default) ----
  await pool.query(`INSERT INTO jobs (url_hash, title, company, location, country, url, source, published_at)
    SELECT md5('zzdepth' || i) || '00000000', 'Profundidad ' || i, 'ZzDepth SAS', 'Cali, Colombia', 'CO', 'https://example.com/depth/' || i, 'Elempleo', NOW() FROM generate_series(1, 600) i`);
  const list = async (query: string) => (await (await fetch(`${ORIGIN}/api/jobs?country=CO&search=profundidad&${query}`)).json()) as Json;
  await withServer({}, async () => {
    assert.deepEqual([(await list("limit=24&offset=552")).count, (await list("limit=24&offset=552")).hasMore], [24, true], "opción apagada");
  });
  await withServer({ PUBLIC_JOBS_MAX_DEPTH: "576" }, async () => {
    const lastPage = await list("limit=24&offset=552");
    assert.deepEqual([lastPage.count, lastPage.hasMore, lastPage.total], [24, false, 600]);
    assert.deepEqual(await list("limit=24&offset=576"), { jobs: [], count: 0, hasMore: false });
    assert.equal((await list("limit=24&offset=0")).hasMore, true);
  });
  await pool.query("DELETE FROM jobs WHERE company = 'ZzDepth SAS'");
  ok("Lista del sitio: la opción de profundidad funciona y viene apagada.");

  // ---- limits that need no server ----
  const counter = new RequestCounter();
  const plan = effectivePlan("basico", { requests_per_day: 5 });
  const fresh = await newClient("ZzApi Contador", "basico");
  await Promise.all([1, 2, 3].map(() => counter.count(fresh.client, fresh.keyId, plan)));
  await counter.flush();
  const restarted = new RequestCounter();
  assert.equal(await restarted.count(fresh.client, fresh.keyId, plan), 4, "sigue contando después de reiniciar");
  assert.equal(await counter.count(fresh.client, fresh.keyId, plan), 4);
  await Promise.all([counter.flush(), restarted.flush()]);
  const saved = (await listClients()).find((client) => client.id === fresh.client)!;
  assert.equal(saved.usage.requests_today, 5, "dos procesos suman, no se pisan");
  assert.ok(saved.keys[0]!.last_used_on);
  await counter.count(fresh.client, fresh.keyId, plan);
  await assert.rejects(counter.count(fresh.client, fresh.keyId, plan), { code: "daily_request_limit_exceeded" });

  const tight = effectivePlan("basico", { jobs_per_period: 10 });
  const charges = await Promise.all([1, 2, 3, 4].map((i) => chargeVacancies(fresh.client, tight, [i * 10, i * 10 + 1, i * 10 + 2, i * 10 + 3])));
  assert.equal(charges.reduce((sum, charge) => sum + charge.allowed, 0), 10, "en paralelo nunca pasa del límite");

  await assert.rejects(updateClient(fresh.client, { overrides: { precio: 1 } }), /desconocido/);
  await assert.rejects(revokeKey(999_999), /no existe/);
  await setSourceEnabled("Fuente", false);
  await setSourceEnabled("Fuente", true);

  // A raw change the client cannot see is not a change for them.
  const seqOf = async () => (await pool.query<{ change_seq: string }>("SELECT change_seq FROM partner_jobs WHERE id = $1", [kept])).rows[0]!.change_seq;
  const seqBefore = await seqOf();
  await pool.query("UPDATE partner_jobs SET content_hash = 'version-anterior' WHERE id = $1", [kept]);
  assert.equal((await refresh()).modified, 0);
  assert.equal(await seqOf(), seqBefore);

  // A deploy stops the process with SIGTERM: the last counts are saved.
  const usedToday = async () => (await listClients()).find((client) => client.id === fresh.client)!.usage.requests_today;
  const usedBefore = await usedToday();
  await withServer({ PARTNER_API_ENABLED: "true" }, async () => assert.equal((await call("/status", fresh.key)).status, 200), true);
  assert.equal(await usedToday(), usedBefore + 1);

  // Closed rows are pruned after the retention and their cursors expire.
  await pool.query("UPDATE partner_jobs SET closed_at = NOW() - INTERVAL '61 days' WHERE NOT active");
  await refresh();
  await withServer({ PARTNER_API_ENABLED: "true" }, async () => {
    await expectError(`/changes?cursor=${cursorBefore}`, pro.key, 410, "cursor_expired");
  });
  await pool.query(`INSERT INTO partner_refreshes (is_daily, max_seq, catalog_total) SELECT TRUE, max_seq, 100000 FROM partner_refreshes ORDER BY id DESC LIMIT 1`);
  await assert.rejects(refresh(), /bajó de 100000/);
  ok("Límites diarios, reinicios, cursores vencidos y caída brusca del catálogo.");

  console.log("\n🎉 API de clientes: todo pasó.\n");
}

try {
  await main();
} finally {
  await closePartnerPool();
  await pool.end();
}
