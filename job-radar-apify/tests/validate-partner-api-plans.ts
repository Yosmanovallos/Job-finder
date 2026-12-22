import "./require-isolated-database.js";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { gunzipSync } from "node:zlib";
import { pool } from "../src/db/client.js";
import { closePartnerPool } from "../src/partner-api/db.js";
import { bogotaDay, periodFor, PLANS, type PlanId } from "../src/partner-api/plans.js";
import { refreshPartnerData, type RefreshOptions } from "../src/partner-api/refresh.js";
import { fakeToken, fakeUserId } from "./fake-supabase.js";

// Every plan as it is sold, from end to end: the owner activates it in the
// panel, the user creates the tokens in the account and uses them up to each
// limit, on the real server. Runs last, on the database of the other files.

// Written here on purpose, not read from plans.ts: a change must be noticed.
const SOLD = {
  prueba: { label: "Prueba", vacancies: 500, day: 100, second: 2, atOnce: 1, tokens: 1, files: 0, fresh: false, ends: true },
  basico: { label: "Básico", vacancies: 10_000, day: 1_000, second: 2, atOnce: 2, tokens: 1, files: 0, fresh: false, ends: false },
  pro: { label: "Pro", vacancies: 50_000, day: 5_000, second: 5, atOnce: 2, tokens: 3, files: 3, fresh: true, ends: false },
  empresa: { label: "Empresa", vacancies: 150_000, day: 20_000, second: 10, atOnce: 3, tokens: 10, files: 5, fresh: true, ends: false }
} as const satisfies Record<PlanId, unknown>;
const IDS = Object.keys(SOLD) as PlanId[];

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const ORIGIN = `http://127.0.0.1:${process.env.TEST_HTTP_PORT}`;
const PREVIEW = "p".repeat(40);
const ok = (message: string) => console.log(`✅ ${message}`);
type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
const mail = (plan: PlanId) => `plan-${plan}@example.com`;

async function withServer(fn: () => Promise<void>): Promise<void> {
  const server = spawn(process.execPath, [...process.execArgv, "--import", pathToFileURL(path.join(root, "tests", "fake-supabase-fetch.ts")).href, path.join(root, "src", "server.ts")], {
    cwd: process.cwd(),
    stdio: ["ignore", "ignore", "inherit"],
    env: { ...process.env, PORT: String(process.env.TEST_HTTP_PORT), PARTNER_API_ENABLED: "true", ADMIN_PREVIEW_TOKEN: PREVIEW, MARKET_REPORTS_DIR: path.join(root, "data", "market-reports") }
  });
  try {
    for (let attempt = 0; ; attempt++) {
      if (server.exitCode !== null || attempt > 120) throw new Error("El servidor no respondió.");
      if (await fetch(`${ORIGIN}/api/health`).then((res) => res.ok, () => false)) break;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    await fn();
  } finally {
    if (server.exitCode === null) {
      const gone = new Promise((resolve) => server.once("exit", resolve));
      server.kill("SIGTERM");
      await gone;
    }
  }
}

async function send(route: string, bearer: string, body?: unknown): Promise<{ status: number; body: Json }> {
  const res = await fetch(ORIGIN + route, {
    method: body === undefined ? "GET" : "POST",
    headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  return { status: res.status, body: (await res.json()) as Json };
}
const account = (plan: PlanId, body?: unknown) => send("/api/me/api", fakeToken(mail(plan)), body);
const panel = (body?: unknown) => send("/api/panel/partner", `preview:${PREVIEW}`, body);

/** One request; the per-second limit is waited out, as a client should. */
async function get(route: string, key: string): Promise<{ status: number; body: Json; headers: Headers }> {
  for (;;) {
    const res = await fetch(`${ORIGIN}/partner/v1${route}`, { headers: { Authorization: `Bearer ${key}` } });
    const body = (await res.json()) as Json;
    if (body.error?.code !== "rate_limit_exceeded") return { status: res.status, body, headers: res.headers };
    await new Promise((resolve) => setTimeout(resolve, 300));
  }
}
async function fails(route: string, key: string, status: number, code: string): Promise<void> {
  const res = await get(route, key);
  assert.deepEqual([res.status, res.body.error?.code], [status, code], route);
}

async function refresh(options: RefreshOptions = {}) {
  const client = await pool.connect();
  try {
    return await refreshPartnerData(client, options);
  } finally {
    client.release();
  }
}
const insertJobs = (prefix: string, count: number) =>
  pool.query(
    `INSERT INTO jobs (url_hash, title, company, location, country, url, source, sources, published_at)
     SELECT md5($1 || i), 'Analista ' || $1 || i, $1 || ' Empresa ' || i, 'Cali, Colombia', 'CO', 'https://example.com/' || $1 || i, 'Elempleo', '["Elempleo"]', NOW() - INTERVAL '1 hour'
     FROM generate_series(1, $2::int) i`,
    [prefix, count]
  );
const clientOf = async (plan: PlanId) => Number((await pool.query("SELECT id FROM partner_clients WHERE user_id = $1", [fakeUserId(mail(plan))])).rows[0].id);

async function main() {
  console.log("\n🧪 SUITE: los cuatro planes, de punta a punta\n");
  await pool.query("DELETE FROM partner_clients");
  await insertJobs("zzplan", 620);
  await refresh({ allowDrop: true, forceDaily: true });
  await insertJobs("zzfresca", 3);
  await refresh();
  const tokens = {} as Record<PlanId, string[]>;

  await withServer(async () => {
    for (const plan of IDS) {
      const sold = SOLD[plan];
      // The user writes, the owner activates, the user creates the tokens.
      assert.equal((await account(plan, { action: "contact", plan, message: `Quiero el plan ${sold.label} para mi empresa.` })).status, 201);
      const request = (await panel()).body.data.requests.find((item: Json) => item.email === mail(plan));
      assert.equal((await panel({ action: "activate-request", request: request.id, plan })).status, 200);
      tokens[plan] = [];
      for (let i = 1; i <= sold.tokens; i++) {
        const created = await account(plan, { action: "create-key", label: `token ${i}` });
        assert.equal(created.status, 201, `${plan}: token ${i}`);
        tokens[plan].push(created.body.key);
      }
      assert.equal((await account(plan, { action: "create-key", label: "de más" })).status, 400, `${plan}: solo ${sold.tokens}`);
      for (const key of tokens[plan]) assert.equal((await get("/status", key)).status, 200, `${plan}: todos sus tokens sirven`);

      const usage = (await get("/usage", tokens[plan][0]!)).body.data;
      assert.deepEqual(
        [usage.plan, usage.vacancies.limit, usage.requests.limit_per_day, usage.requests.limit_per_second, usage.exports.limit_per_day, usage.access_ends_at !== null, usage.vacancies.resets_at === null],
        [sold.label, sold.vacancies, sold.day, sold.second, sold.files, sold.ends, sold.ends],
        plan
      );
      assert.equal(usage.requests.used_today, sold.tokens + 1, `${plan}: los tokens comparten el cupo`);
      const shown = (await account(plan)).body.account;
      assert.deepEqual([shown.plan, shown.status, shown.limits.jobs_per_period, shown.limits.requests_per_day, shown.keys.length], [plan, "active", sold.vacancies, sold.day, sold.tokens]);
      ok(`${sold.label}: se activa, da ${sold.tokens} ${sold.tokens === 1 ? "token" : "tokens"} y muestra sus límites.`);
    }

    // Every plan reads the same endpoints; only the freshness differs.
    for (const plan of IDS) {
      const key = tokens[plan][0]!;
      const first = await get("/jobs?limit=1", key);
      for (const route of ["/jobs?limit=1", `/changes?limit=1&cursor=${first.body.meta.change_cursor}`, "/companies?limit=1", "/market/summary?country=CO", "/catalogs?country=CO"]) assert.equal((await get(route, key)).status, 200, `${plan} ${route}`);
      const fresh = (await get("/jobs?q=zzfresca&limit=10", key)).body.data.length;
      assert.equal(fresh, SOLD[plan].fresh ? 3 : 0, `${plan}: datos del momento`);
    }
    ok("Mismos datos en todos. Pro y Empresa ven lo nuevo en cada carga; Prueba y Básico, en la del día siguiente.");

    // Speed: a burst gets at most the plan's share, and a clear answer.
    await new Promise((resolve) => setTimeout(resolve, 1_100));
    for (const plan of IDS) {
      const started = Date.now();
      const burst = await Promise.all(Array.from({ length: SOLD[plan].second * 6 }, () => fetch(`${ORIGIN}/partner/v1/status`, { headers: { Authorization: `Bearer ${tokens[plan][0]}` } })));
      const seconds = (Date.now() - started) / 1000;
      const codes = await Promise.all(burst.map(async (res) => (res.status === 200 ? "ok" : ((await res.json()) as Json).error.code)));
      const served = codes.filter((code) => code === "ok").length;
      const limited = codes.filter((code) => code === "rate_limit_exceeded").length;
      // Short bursts of twice the rate are allowed, and it refills meanwhile.
      assert.ok(served >= 1 && codes.length - limited <= SOLD[plan].second * (2 + seconds) + 1, `${plan}: ${codes.length - limited} pasaron en ${seconds} s`);
      assert.ok(limited > 0, `${plan}: frena la ráfaga (${seconds} s)`);
      assert.ok(codes.every((code) => ["ok", "rate_limit_exceeded", "too_many_concurrent_requests"].includes(code)), codes.join());
      assert.equal((await get("/status", tokens[plan][0]!)).status, 200, "después sigue");
    }
    assert.equal((await fetch(`${ORIGIN}/api/health`)).status, 200);
    ok("Las ráfagas se frenan en cada plan sin afectar al sitio.");

    // The daily file.
    for (const plan of IDS) {
      const { files } = SOLD[plan];
      const key = tokens[plan][0]!;
      if (files === 0) {
        await fails("/exports", key, 403, "not_in_plan");
        await fails("/exports/jobs", key, 403, "not_in_plan");
        continue;
      }
      await new Promise((resolve) => setTimeout(resolve, 1_100));
      const before = (await get("/usage", key)).body.data.vacancies.used;
      for (let i = 0; i < files; i++) {
        const res = await fetch(`${ORIGIN}/partner/v1/exports/jobs`, { headers: { Authorization: `Bearer ${key}` } });
        assert.equal(res.status, 200, `${plan}: descarga ${i + 1}`);
        const lines = gunzipSync(Buffer.from(await res.arrayBuffer())).toString("utf8").trim().split("\n");
        assert.equal(lines.length, Number(res.headers.get("x-total-jobs")));
        await new Promise((resolve) => setTimeout(resolve, 250));
      }
      await fails("/exports/jobs", key, 429, "daily_export_limit_exceeded");
      assert.equal((await get("/usage", key)).body.data.vacancies.used, before, "el archivo no gasta vacantes");
    }
    ok("Archivo diario: Pro 3 descargas, Empresa 5; Prueba y Básico no lo incluyen.");

    // The trial uses up its 500 for real, page by page.
    const trial = tokens.prueba[0]!;
    const seen = new Set<string>();
    let cursor: string | null = null;
    let end = { status: 200, body: {} as Json };
    while (end.status === 200) {
      end = await get(`/jobs?limit=200${cursor ? `&cursor=${cursor}` : ""}`, trial);
      for (const job of end.body.data ?? []) seen.add(job.id);
      if (end.status === 200) cursor = end.body.meta.next_cursor;
      assert.ok(cursor, "el catálogo de la prueba tiene más de 500");
    }
    assert.deepEqual([end.status, end.body.error.code], [429, "vacancy_quota_exceeded"]);
    const used = (await get("/usage", trial)).body.data.vacancies;
    assert.deepEqual([used.used, used.remaining], [500, 0]);
    assert.ok(seen.size <= 500 && seen.size >= 495, `${seen.size} recibidas`);
    assert.equal((await get(`/jobs/${[...seen][0]}`, trial)).status, 200, "lo ya recibido se puede repetir");
    ok("Prueba: entrega 500 vacantes distintas y ahí se detiene.");

    // The larger ones are taken to 5 of their limit.
    for (const plan of ["basico", "pro", "empresa"] as const) {
      const id = await clientOf(plan);
      await pool.query("UPDATE partner_usage_periods SET jobs = $2 WHERE client_id = $1 AND period = $3", [id, SOLD[plan].vacancies - 5, periodFor(PLANS[plan])]);
      const page = await get("/jobs?q=zzplan&limit=50", tokens[plan][0]!);
      assert.equal(page.status, 200);
      const { used: total } = (await get("/usage", tokens[plan][0]!)).body.data.vacancies;
      assert.equal(total, SOLD[plan].vacancies, `${plan}: nunca pasa de su cupo`);
      await fails(`/jobs?q=zzplan&limit=50&cursor=${page.body.meta.next_cursor}`, tokens[plan][0]!, 429, "vacancy_quota_exceeded");
      // A new month starts from zero.
      await pool.query("UPDATE partner_usage_periods SET period = 202001 WHERE client_id = $1", [id]);
      await pool.query("UPDATE partner_deliveries SET period = 202001 WHERE client_id = $1", [id]);
      const again = await get("/jobs?q=zzplan&limit=10", tokens[plan][0]!);
      assert.equal(again.body.data.length, 10);
      assert.equal((await get("/usage", tokens[plan][0]!)).body.data.vacancies.used, 10, `${plan}: mes nuevo`);
    }
    ok("Básico, Pro y Empresa: se detienen justo en su cupo y vuelven a empezar cada mes.");

    // Changing the plan in the panel applies at once, with the same token.
    const id = await clientOf("prueba");
    assert.equal((await panel({ action: "update-client", client: id, plan: "pro" })).status, 200);
    assert.equal((await get("/jobs?q=zzfresca&limit=10", trial)).body.data.length, 3);
    const upgraded = (await get("/usage", trial)).body.data;
    assert.deepEqual([upgraded.plan, upgraded.vacancies.limit, upgraded.vacancies.used, upgraded.access_ends_at], ["Pro", 50_000, 3, null]);
    assert.equal((await panel({ action: "update-client", client: id, status: "suspended" })).status, 200);
    await fails("/status", trial, 403, "account_suspended");
    assert.equal((await panel({ action: "update-client", client: id, status: "active" })).status, 200);
    assert.equal((await get("/status", trial)).status, 200);
    assert.equal((await panel({ action: "update-client", client: id, ends_on: "2020-01-01" })).status, 200);
    await fails("/status", trial, 403, "account_expired");
    assert.equal((await panel({ action: "update-client", client: id, plan: "prueba", ends_on: null })).status, 200);
    ok("Subir de plan, suspender, reactivar y vencer aplican al momento con el mismo token.");
  });

  // The day's requests: one left for each plan, then the clear refusal.
  await refresh({ forceDaily: true });
  for (const plan of IDS) {
    await pool.query(
      `INSERT INTO partner_usage_daily (client_id, day, requests) VALUES ($1, $2, $3) ON CONFLICT (client_id, day) DO UPDATE SET requests = EXCLUDED.requests`,
      [await clientOf(plan), bogotaDay(), SOLD[plan].day - 1]
    );
  }
  await withServer(async () => {
    for (const plan of IDS) {
      const last = await get("/status", tokens[plan][0]!);
      assert.deepEqual([last.status, last.headers.get("x-ratelimit-limit"), last.headers.get("x-ratelimit-remaining")], [200, String(SOLD[plan].day), "0"], plan);
      await fails("/status", tokens[plan].at(-1)!, 429, "daily_request_limit_exceeded");
    }
  });
  ok("Consultas por día: 100, 1.000, 5.000 y 20.000 exactas, también tras reiniciar el servidor.");
  console.log("\n🎉 Los cuatro planes: todo pasó.\n");
}

try {
  await main();
} finally {
  await closePartnerPool();
  await pool.end();
}
