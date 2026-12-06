/**
 * Reads Search Console and GA4 for buscotrabajo.co and stores the numbers
 * in measurement_snapshots, for the owner panel's «Historial» (see
 * src/lib/measurement-sync.ts for the rules).
 *
 *   npx tsx scripts/sync-measurements.ts                     dry run: reads Google, prints, writes nothing
 *   npx tsx scripts/sync-measurements.ts --backfill          dry run since 2026-07-01
 *   npx tsx scripts/sync-measurements.ts --execute --allow-remote-db [--backfill]
 *
 * Scheduled daily by .github/workflows/measurement-sync.yml. Each run
 * re-reads a trailing window (Google revises recent days) and REPLACES the
 * stored values, so re-running never double-counts. Bounded: 20 s per call,
 * at most 3 attempts on 429/5xx, one pass per run.
 *
 * Credentials: GOOGLE_INDEXING_CLIENT_EMAIL / GOOGLE_INDEXING_PRIVATE_KEY
 * (the service account that is Owner in Search Console). GA4 needs that
 * account added as Viewer to the GA4 property; until then the run records
 * «sin acceso» for GA4 and still stores Search Console.
 */
import dotenv from "dotenv";
import { buildJwtAssertion, readCredentials } from "../src/lib/google-indexing.js";
import {
  GA4_PROPERTY,
  GA4_SCOPE,
  GSC_SCOPE,
  GSC_SITE,
  HISTORY_START,
  addDays,
  ga4DailyApplyUsersBody,
  ga4DailyEventsBody,
  ga4MonthlySessionsBody,
  googleErrorSummary,
  gscDailyBody,
  lastGscDay,
  parseGa4DailyApplyUsers,
  parseGa4DailyEvents,
  parseGa4MonthlySessions,
  parseGscDaily,
  type SnapshotRow
} from "../src/lib/measurement-sync.js";

dotenv.config();

const TOKEN_URL = "https://oauth2.googleapis.com/token";
const TIMEOUT_MS = 20_000;
const MAX_ATTEMPTS = 3;
const GSC_WINDOW_DAYS = 10;
const GA4_WINDOW_DAYS = 5;

import type { SourceStatus } from "../src/db/measurement-repository.js";

function bogotaToday(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota" }).format(new Date());
}

async function fetchBounded(url: string, init: RequestInit): Promise<Response> {
  let last: Response | null = null;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    const response = await fetch(url, { ...init, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (response.status !== 429 && response.status < 500) return response;
    last = response;
    await response.arrayBuffer().catch(() => undefined);
    if (attempt < MAX_ATTEMPTS) await new Promise((r) => setTimeout(r, 2000 * attempt));
  }
  return last as Response;
}

async function accessToken(scope: string): Promise<string> {
  const { clientEmail, privateKey } = readCredentials();
  const assertion = buildJwtAssertion(clientEmail, privateKey, Math.floor(Date.now() / 1000), scope);
  const response = await fetchBounded(TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion })
  });
  const body = await response.text();
  if (!response.ok) throw new Error(`token: ${googleErrorSummary(response.status, body)}`);
  return (JSON.parse(body) as { access_token: string }).access_token;
}

async function postJson(url: string, token: string, body: unknown): Promise<{ ok: boolean; status: number; text: string }> {
  const response = await fetchBounded(url, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  return { ok: response.ok, status: response.status, text: await response.text() };
}

async function readGsc(start: string, end: string): Promise<{ rows: SnapshotRow[]; status: SourceStatus }> {
  try {
    const token = await accessToken(GSC_SCOPE);
    const url = `https://www.googleapis.com/webmasters/v3/sites/${encodeURIComponent(GSC_SITE)}/searchAnalytics/query`;
    const res = await postJson(url, token, gscDailyBody(start, end));
    if (!res.ok) return { rows: [], status: { source: "gsc", ok: false, message: googleErrorSummary(res.status, res.text), dataThrough: null } };
    const json = JSON.parse(res.text) as unknown;
    const through = lastGscDay(json);
    // Zero-fill only up to the last day Google answered for: later days are
    // "not published yet", not zero.
    const rows = through ? parseGscDaily(json, start, through < end ? through : end) : [];
    return { rows, status: { source: "gsc", ok: true, message: "ok", dataThrough: through } };
  } catch (error) {
    return { rows: [], status: { source: "gsc", ok: false, message: (error as Error).message.slice(0, 240), dataThrough: null } };
  }
}

async function readGa4(eventsStart: string, end: string): Promise<{ rows: SnapshotRow[]; status: SourceStatus }> {
  try {
    const token = await accessToken(GA4_SCOPE);
    const url = `https://analyticsdata.googleapis.com/v1beta/properties/${GA4_PROPERTY}:runReport`;
    const events = await postJson(url, token, ga4DailyEventsBody(eventsStart, end));
    if (!events.ok) return { rows: [], status: { source: "ga4", ok: false, message: googleErrorSummary(events.status, events.text), dataThrough: null } };
    const sessions = await postJson(url, token, ga4MonthlySessionsBody(HISTORY_START, end));
    if (!sessions.ok) return { rows: [], status: { source: "ga4", ok: false, message: googleErrorSummary(sessions.status, sessions.text), dataThrough: null } };
    const users = await postJson(url, token, ga4DailyApplyUsersBody(eventsStart, end));
    if (!users.ok) return { rows: [], status: { source: "ga4", ok: false, message: googleErrorSummary(users.status, users.text), dataThrough: null } };
    const rows = [
      ...parseGa4DailyEvents(JSON.parse(events.text), eventsStart, end),
      ...parseGa4DailyApplyUsers(JSON.parse(users.text), eventsStart, end),
      ...parseGa4MonthlySessions(JSON.parse(sessions.text))
    ];
    return { rows, status: { source: "ga4", ok: true, message: "ok", dataThrough: end } };
  } catch (error) {
    return { rows: [], status: { source: "ga4", ok: false, message: (error as Error).message.slice(0, 240), dataThrough: null } };
  }
}

function monthlyTotals(rows: SnapshotRow[]): Map<string, Map<string, number>> {
  const out = new Map<string, Map<string, number>>();
  for (const r of rows) {
    if (r.metric === "outbound_apply_users") continue; // people are not additive across days
    const key = `${r.source}:${r.metric}`;
    const month = r.period.slice(0, 7);
    const inner = out.get(month) ?? new Map<string, number>();
    inner.set(key, (inner.get(key) ?? 0) + r.value);
    out.set(month, inner);
  }
  return out;
}

/** null = the tables don't exist yet (migration not approved/applied). */
async function storedRowCount(): Promise<number | null> {
  const { pool } = await import("../src/db/client.js");
  const exists = await pool.query(
    `SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name IN ('measurement_snapshots', 'measurement_sources')`
  );
  if (exists.rowCount !== 2) return null;
  const { rows } = await pool.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM measurement_snapshots`);
  return rows[0].n;
}

async function main(): Promise<void> {
  const execute = process.argv.includes("--execute");
  let backfill = process.argv.includes("--backfill");
  if (execute) {
    const { assertDirectDatabaseAllowed } = await import("../src/direct/db-guard.js");
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
    const stored = await storedRowCount();
    if (stored === null) {
      // Before the owner approves and applies the migration: nothing to do,
      // and not an error (the panel keeps its labeled manual snapshot).
      console.log("[sync-measurements] Las tablas measurement_snapshots/measurement_sources aún no existen: nada guardado.");
      const { pool } = await import("../src/db/client.js");
      await pool.end();
      return;
    }
    if (stored === 0) backfill = true; // first run: load the whole history
  }
  const today = bogotaToday();
  const end = addDays(today, -1); // complete days only
  const gscStart = backfill ? HISTORY_START : addDays(end, -(GSC_WINDOW_DAYS - 1));
  const ga4Start = backfill ? HISTORY_START : addDays(end, -(GA4_WINDOW_DAYS - 1));

  const gsc = await readGsc(gscStart, end);
  const ga4 = await readGa4(ga4Start, end);
  const rows = [...gsc.rows, ...ga4.rows];

  console.log(`# Mediciones de Google — ${execute ? "EJECUCIÓN" : "simulación (no se escribe nada)"}`);
  console.log(`Leído: ${new Date().toISOString()}. Días completos hasta ${end} (hora de Bogotá).`);
  for (const s of [gsc.status, ga4.status]) {
    console.log(`- ${s.source === "gsc" ? "Search Console" : "GA4"}: ${s.ok ? `ok, datos hasta ${s.dataThrough ?? "—"}` : `SIN DATOS — ${s.message}`}`);
  }
  if (!ga4.status.ok) {
    console.log("  Para GA4: agregar la cuenta de servicio como «Lector» en GA4 → Administrar → Acceso a la propiedad.");
  }
  console.log("\n| Mes | Clics GSC | Impresiones GSC | Sesiones GA4 | outbound_apply GA4 | view_job GA4 | select_job GA4 |");
  console.log("| --- | ---: | ---: | ---: | ---: | ---: | ---: |");
  const totals = monthlyTotals(rows);
  let gscClicks = 0;
  let gscImpressions = 0;
  for (const month of [...totals.keys()].sort()) {
    const m = totals.get(month)!;
    const v = (k: string) => (m.has(k) ? String(m.get(k)) : "—");
    gscClicks += m.get("gsc:clicks") ?? 0;
    gscImpressions += m.get("gsc:impressions") ?? 0;
    console.log(`| ${month} | ${v("gsc:clicks")} | ${v("gsc:impressions")} | ${v("ga4:sessions")} | ${v("ga4:outbound_apply")} | ${v("ga4:view_job")} | ${v("ga4:select_job")} |`);
  }
  console.log(`\nTotales Search Console en este rango: ${gscClicks} clics, ${gscImpressions} impresiones.`);

  if (!execute) {
    console.log("\nSimulación: nada se escribió. Usa --execute --allow-remote-db para guardar.");
    return;
  }
  const { writeMeasurements } = await import("../src/db/measurement-repository.js");
  const { pool } = await import("../src/db/client.js");
  try {
    await writeMeasurements(pool, rows, [gsc.status, ga4.status]);
  } finally {
    await pool.end();
  }
  console.log(`\nGuardado: ${rows.length} valores (reemplazan los anteriores del mismo periodo).`);
  if (!gsc.status.ok && !ga4.status.ok) process.exitCode = 1;
}

main().catch((error) => {
  console.error("[sync-measurements] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
