import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import type pg from "pg";
import { companyKeySql, foldSearchText, VACANCY_IDENTITY_KEYS, vacancyIdentitySourceSql } from "../lib/company-identity.js";
import { isPlaceholderKey } from "../lib/company-key.js";
import { liveJobSql } from "../lib/job-freshness.js";
import { buildCompanyUrl } from "../lib/job-seo.js";
import { buildMarketSnapshot, type MarketRow } from "../lib/market-report.js";
import { getOfficialCareersUrl } from "../data/official-careers-links.js";
import { CLOSED_RETENTION_DAYS, EXPORT_PART_SIZE, MIN_SALARY_SAMPLE, USAGE_RETENTION_DAYS } from "./config.js";
import { bogotaDay, periodFor } from "./plans.js";
import { cityLabels, ROLE_LABELS, TRANSFORM_VERSION, transformJobs, type RawJob } from "./transform.js";
import type { CountRow, JobRecord, PartnerCatalog, PartnerCompany, PartnerJob, SalaryRow } from "./types.js";

// Rebuilds the partner copy of the catalogue. Runs in GitHub Actions through
// scripts/partner-api-refresh.ts, never in the web process. One transaction:
// either every table moves to the new state or none does.

const LOCK_KEY = 727_001;
const BATCH = 500;
/** A catalogue that shrank by half is a source failure, not news. */
const MIN_KEPT_SHARE = 0.5;
const GUARD_MIN_JOBS = 1_000;

export interface RefreshOptions {
  dryRun?: boolean;
  /** Accept a catalogue under half the previous size. */
  allowDrop?: boolean;
  /** Rebuild market data and the daily file even if today's exist. */
  forceDaily?: boolean;
  /** Tests only: runs just before the completeness check. */
  beforeCheck?: (client: pg.ClientBase) => Promise<void>;
}

export interface RefreshResult {
  catalogTotal: number;
  inserted: number;
  modified: number;
  closed: number;
  companies: number;
  companiesWritten: number;
  exportParts: number;
  exportBytes: number;
  isDaily: boolean;
  maxSeq: number;
  dryRun: boolean;
}

const RAW_COLUMNS = `j.id, j.title, j.company, j.location, j.country, j.url, j.source, j.sources, j.published_at, j.created_at,
  j.valid_through, j.description, j.requirements, j.technologies, j.employment_type, j.salary_min, j.salary_max,
  j.salary_currency, j.salary_raw, j.remote_type`;

// Same canonical projection as the site (job-repository.ts). A disabled source
// is excluded BEFORE picking the canonical row, so a copy of the vacancy on an
// allowed source takes its place.
const CANONICAL_SQL = `
  CREATE TEMP TABLE partner_canon ON COMMIT DROP AS
  SELECT c.id, c.vacancy_key, COALESCE(j.company_key, ${companyKeySql("j.company")}) AS company_key,
         -- Only the switched-off sources this vacancy lists: they change its
         -- source.all, and nobody else's row should look modified.
         md5(ROW(${RAW_COLUMNS}, j.company_key)::text || '|${TRANSFORM_VERSION}|' || COALESCE(
           (SELECT string_agg(off.source, '|' ORDER BY off.source) FROM partner_disabled_sources off WHERE j.sources ? off.source), ''
         )) AS content_hash
  FROM (
    SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS}) id,
           md5(concat_ws('|', ${VACANCY_IDENTITY_KEYS})) AS vacancy_key
    FROM ${vacancyIdentitySourceSql(
      `is_active = TRUE AND ${liveJobSql()} AND NOT EXISTS (SELECT 1 FROM partner_disabled_sources off WHERE off.source = jobs.source)`
    )} jobs
    ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
  ) c
  JOIN jobs j ON j.id = c.id`;

const RECORD_COLUMNS = `id, vacancy_key, content_hash, country, search_text, cities, roles, company_id, company_name, source, sources,
  workplace_type, employment_type, salary_low, salary_top, salary_currency, has_salary, has_description, published_at, payload`;
const RECORD_TYPES = `id uuid, vacancy_key text, content_hash text, country text, search_text text, cities text[], roles text[],
  company_id text, company_name text, source text, sources text[], workplace_type text, employment_type text, salary_low numeric, salary_top numeric,
  salary_currency text, has_salary boolean, has_description boolean, published_at timestamptz, payload jsonb, seq bigint`;

/** Returns how many rows clients will see as new or modified. */
async function writeJobs(client: pg.ClientBase, records: JobRecord[], firstSeq: number): Promise<number> {
  const updates = RECORD_COLUMNS.split(",")
    .map((name) => name.trim())
    .filter((name) => name !== "id")
    .map((name) => `${name} = EXCLUDED.${name}`)
    .join(", ");
  const { rows } = await client.query<{ announced: boolean }>(
    `INSERT INTO partner_jobs (${RECORD_COLUMNS}, added_seq, change_seq)
     SELECT ${RECORD_COLUMNS}, seq, seq FROM jsonb_to_recordset($1::jsonb) AS r(${RECORD_TYPES})
     ON CONFLICT (id) DO UPDATE SET ${updates},
       -- A closed vacancy that comes back is new again for the client.
       added_seq = CASE WHEN partner_jobs.active THEN partner_jobs.added_seq ELSE EXCLUDED.added_seq END,
       -- Same delivered record: no change to announce, no quota spent. An
       -- empty hash means its source came back and it must be sent again.
       change_seq = CASE WHEN partner_jobs.active AND partner_jobs.content_hash <> '' AND partner_jobs.payload = EXCLUDED.payload
                         THEN partner_jobs.change_seq ELSE EXCLUDED.change_seq END,
       active = TRUE, closed_at = NULL, close_reason = NULL, replaced_by = NULL
     RETURNING change_seq >= $2 AS announced`,
    [JSON.stringify(records.map((record, index) => ({ ...record, seq: firstSeq + index }))), firstSeq]
  );
  return rows.filter((row) => row.announced).length;
}

const byCount = (a: CountRow, b: CountRow) => b.open_jobs - a.open_jobs || a.name.localeCompare(b.name, "es");
const countRows = (counts: Map<string, number>, limit = Infinity): CountRow[] =>
  [...counts.entries()].map(([name, open_jobs]) => ({ name, open_jobs })).sort(byCount).slice(0, limit);
const bump = (counts: Map<string, number>, key: string | null | undefined) => {
  if (key) counts.set(key, (counts.get(key) ?? 0) + 1);
};

interface LightJob {
  company_id: string | null;
  company_name: string | null;
  country: "CO" | "VE" | null;
  city: string | null;
  roles: string[];
  source: string;
  employment_type: string | null;
  workplace_type: string | null;
  salary_low: string | null;
  salary_top: string | null;
  salary_currency: string | null;
}

interface Portal {
  companyName: string;
  atsTechnology: string | null;
  careerPortalUrl: string;
  website: string | null;
}

function loadPortals(): Portal[] {
  const file = new URL("../../data/verified-official-portals-co.json", import.meta.url);
  return (JSON.parse(readFileSync(file, "utf8")) as { portals: Portal[] }).portals;
}

async function companyKeys(client: pg.ClientBase, names: string[]): Promise<Map<string, string>> {
  const { rows } = await client.query<{ name: string; key: string }>(
    `SELECT name, ${companyKeySql("name")} AS key FROM unnest($1::text[]) AS n(name)`,
    [names]
  );
  return new Map(rows.map((row) => [row.name, row.key]));
}

async function buildCompanies(client: pg.ClientBase, jobs: readonly LightJob[]): Promise<PartnerCompany[]> {
  interface Group {
    names: Map<string, number>;
    cities: Map<string, number>;
    roles: Map<string, number>;
    sources: Map<string, number>;
    CO: number;
    VE: number;
    total: number;
    portal?: Portal;
    reputation: PartnerCompany["reputation"];
  }
  const groups = new Map<string, Group>();
  const group = (id: string): Group => {
    let entry = groups.get(id);
    if (!entry) {
      entry = { names: new Map(), cities: new Map(), roles: new Map(), sources: new Map(), CO: 0, VE: 0, total: 0, reputation: [] };
      groups.set(id, entry);
    }
    return entry;
  };
  for (const job of jobs) {
    if (!job.company_id || !job.company_name) continue;
    const entry = group(job.company_id);
    bump(entry.names, job.company_name);
    bump(entry.cities, job.city);
    for (const role of job.roles) bump(entry.roles, role);
    bump(entry.sources, job.source);
    entry.total += 1;
    if (job.country) entry[job.country] += 1;
  }

  const portals = loadPortals();
  const portalKeys = await companyKeys(client, portals.map((portal) => portal.companyName));
  for (const portal of portals) {
    const id = portalKeys.get(portal.companyName);
    if (!id || isPlaceholderKey(id)) continue;
    const entry = group(id);
    entry.portal ??= portal;
    if (entry.names.size === 0) entry.names.set(portal.companyName, 0);
  }

  const reputation = await client.query<{ raw: string; source: string; score: string | null; score_scale: string; review_count: number | null; source_url: string }>(
    `SELECT a.raw_company_name AS raw, r.source, r.score, r.score_scale, r.review_count, r.source_url
     FROM company_reputation_alias a
     JOIN company_reputation r ON r.company_name = a.canonical_name AND r.source = a.source
     ORDER BY a.raw_company_name, r.source`
  );
  const reputationKeys = await companyKeys(client, [...new Set(reputation.rows.map((row) => row.raw))]);
  for (const row of reputation.rows) {
    const entry = groups.get(reputationKeys.get(row.raw) ?? "");
    if (!entry || entry.reputation.some((item) => item.source === row.source)) continue;
    entry.reputation.push({
      source: row.source,
      score: row.score === null ? null : Number(row.score),
      scale: row.score_scale,
      reviews: row.review_count,
      url: row.source_url
    });
  }

  return [...groups.entries()].map(([id, entry]) => {
    const names = [...entry.names.entries()]
      .sort(([a, x], [b, y]) => y - x || a.length - b.length || a.localeCompare(b))
      .map(([name]) => name);
    const name = names[0]!;
    return {
      id,
      name,
      aliases: names.slice(1, 11),
      website: entry.portal?.website ?? null,
      careers_url: entry.portal?.careerPortalUrl ?? getOfficialCareersUrl(names),
      careers_platform: entry.portal?.atsTechnology ?? null,
      open_jobs: { total: entry.total, CO: entry.CO, VE: entry.VE },
      cities: countRows(entry.cities, 10),
      roles: countRows(entry.roles, 10),
      sources: countRows(entry.sources),
      reputation: entry.reputation,
      links: { buscotrabajo: entry.total > 0 ? buildCompanyUrl(name, entry.CO === 0 && entry.VE > 0 ? "VE" : "CO") : null }
    };
  });
}

async function writeCompanies(client: pg.ClientBase, companies: PartnerCompany[]): Promise<number> {
  const existing = await client.query<{ id: string; content_hash: string }>(`SELECT id, content_hash FROM partner_companies`);
  const hashes = new Map(existing.rows.map((row) => [row.id, row.content_hash]));
  const changed = companies
    .map((payload) => ({ payload, hash: createHash("sha256").update(JSON.stringify(payload)).digest("hex") }))
    .filter(({ payload, hash }) => hashes.get(payload.id) !== hash);
  for (let i = 0; i < changed.length; i += BATCH) {
    await client.query(
      `INSERT INTO partner_companies (id, search_text, open_jobs, open_jobs_co, open_jobs_ve, has_careers, has_reputation, content_hash, payload)
       SELECT id, search_text, open_jobs, co, ve, careers, reputation, hash, payload
       FROM jsonb_to_recordset($1::jsonb) AS r(id text, search_text text, open_jobs int, co int, ve int, careers boolean, reputation boolean, hash text, payload jsonb)
       ON CONFLICT (id) DO UPDATE SET search_text = EXCLUDED.search_text, open_jobs = EXCLUDED.open_jobs,
         open_jobs_co = EXCLUDED.open_jobs_co, open_jobs_ve = EXCLUDED.open_jobs_ve, has_careers = EXCLUDED.has_careers,
         has_reputation = EXCLUDED.has_reputation, content_hash = EXCLUDED.content_hash, payload = EXCLUDED.payload, updated_at = NOW()`,
      [
        JSON.stringify(
          changed.slice(i, i + BATCH).map(({ payload, hash }) => ({
            id: payload.id,
            search_text: foldSearchText([payload.name, ...payload.aliases].join(" ")),
            open_jobs: payload.open_jobs.total,
            co: payload.open_jobs.CO,
            ve: payload.open_jobs.VE,
            careers: payload.careers_url !== null,
            reputation: payload.reputation.length > 0,
            hash,
            payload
          }))
        )
      ]
    );
  }
  // A company without vacancies stays in the directory, with zeros.
  const known = companies.map((company) => company.id);
  const emptied = await client.query(
    `UPDATE partner_companies SET open_jobs = 0, open_jobs_co = 0, open_jobs_ve = 0, content_hash = repeat('0', 64), updated_at = NOW(),
            payload = payload || '{"open_jobs":{"total":0,"CO":0,"VE":0},"cities":[],"roles":[],"sources":[]}'::jsonb
                              || jsonb_build_object('links', jsonb_build_object('buscotrabajo', NULL))
     WHERE open_jobs > 0 AND NOT (id = ANY($1::text[]))`,
    [known]
  );
  return changed.length + (emptied.rowCount ?? 0);
}

function quantile(sorted: number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  return Math.round(sorted[low]! + (sorted[Math.ceil(position)]! - sorted[low]!) * (position - low));
}

/** Published salaries by city, role and both; groups under the minimum sample are left out. */
export function buildSalaries(jobs: readonly Pick<LightJob, "city" | "roles" | "salary_low" | "salary_top" | "salary_currency">[]): SalaryRow[] {
  const groups = new Map<string, { city: string | null; role: string | null; currency: string; values: number[] }>();
  const add = (city: string | null, role: string | null, currency: string, value: number) => {
    const key = JSON.stringify([city, role, currency]);
    const entry = groups.get(key) ?? { city, role, currency, values: [] };
    entry.values.push(value);
    groups.set(key, entry);
  };
  for (const job of jobs) {
    const currency = job.salary_currency;
    if (!currency || job.salary_low === null || job.salary_top === null) continue;
    const value = (Number(job.salary_low) + Number(job.salary_top)) / 2;
    add(null, null, currency, value);
    if (job.city) add(job.city, null, currency, value);
    for (const role of job.roles) {
      add(null, role, currency, value);
      if (job.city) add(job.city, role, currency, value);
    }
  }
  return [...groups.values()]
    .filter((entry) => entry.values.length >= MIN_SALARY_SAMPLE)
    .map(({ city, role, currency, values }) => {
      const sorted = values.sort((a, b) => a - b);
      return { city, role, currency, sample: sorted.length, p25: quantile(sorted, 0.25), median: quantile(sorted, 0.5), p75: quantile(sorted, 0.75) };
    })
    .sort((a, b) => b.sample - a.sample || String(a.city).localeCompare(String(b.city)) || String(a.role).localeCompare(String(b.role)));
}

async function writeDocument(client: pg.ClientBase, kind: string, country: string, payload: unknown): Promise<void> {
  await client.query(
    `INSERT INTO partner_documents (kind, country, payload) VALUES ($1, $2, $3::jsonb)
     ON CONFLICT (kind, country) DO UPDATE SET payload = EXCLUDED.payload, updated_at = NOW()`,
    [kind, country, JSON.stringify(payload)]
  );
}

async function buildCatalog(client: pg.ClientBase, jobs: readonly LightJob[], country: "CO" | "VE"): Promise<PartnerCatalog> {
  const cities = new Map(cityLabels(country).map((name) => [name, 0]));
  const roles = new Map(ROLE_LABELS.map((name) => [name, 0]));
  const sources = new Map<string, number>();
  const employment = new Map<string, number>();
  const workplace = new Map<string, number>();
  for (const job of jobs) {
    bump(cities, job.city);
    for (const role of job.roles) bump(roles, role);
    bump(sources, job.source);
    bump(employment, job.employment_type);
    bump(workplace, job.workplace_type);
  }
  const seen = await client.query<{ source: string; last_seen: Date }>(
    `SELECT p.source, max(j.last_seen_at) AS last_seen FROM partner_jobs p JOIN jobs j ON j.id = p.id
     WHERE p.active AND (p.country = $1 OR p.country IS NULL) GROUP BY p.source`,
    [country]
  );
  const lastSeen = new Map(seen.rows.map((row) => [row.source, new Date(row.last_seen).toISOString()]));
  return {
    cities: countRows(cities),
    roles: countRows(roles),
    sources: countRows(sources).map((row) => ({ ...row, last_seen: lastSeen.get(row.name) ?? null })),
    employment_types: countRows(employment),
    workplace_types: countRows(workplace)
  };
}

async function buildDailyMarket(client: pg.ClientBase, country: "CO" | "VE"): Promise<void> {
  const { rows } = await client.query(
    `SELECT j.title, j.company, j.location, j.source, j.sources, j.remote_type, j.published_at, j.country, j.salary_min, j.salary_max, j.salary_currency
     FROM partner_canon c JOIN jobs j ON j.id = c.id WHERE j.country = $1 OR j.country IS NULL`,
    [country]
  );
  const marketRows: MarketRow[] = rows.map((row) => ({
    title: row.title,
    company: row.company,
    location: row.location,
    source: row.source,
    sources: Array.isArray(row.sources) ? row.sources.filter((item: unknown) => typeof item === "string") : [],
    remoteType: row.remote_type,
    publishedAt: new Date(row.published_at).toISOString(),
    country: row.country,
    salaryMin: row.salary_min === null ? null : Number(row.salary_min),
    salaryMax: row.salary_max === null ? null : Number(row.salary_max),
    salaryCurrency: row.salary_currency
  }));
  await writeDocument(client, "market", country, await buildMarketSnapshot(marketRows, { country, cutoff: new Date() }));
}

/** `last_seen` is not stored (it changes on every scrape), so it is added on read. */
export function withLastSeen(payload: PartnerJob, lastSeen: Date | string | null): PartnerJob {
  return { ...payload, dates: { ...payload.dates, last_seen: lastSeen ? new Date(lastSeen).toISOString() : null } };
}

/** XX = vacancies without a country (remote for both). */
const EXPORT_COUNTRIES = ["CO", "VE", "XX"] as const;

async function writeExport(client: pg.ClientBase, refreshId: number): Promise<{ parts: number; bytes: number }> {
  let parts = 0;
  let bytes = 0;
  for (const country of EXPORT_COUNTRIES) {
    let after = 0;
    for (let partNo = 1; ; partNo++) {
      const { rows } = await client.query<{ num: number; payload: PartnerJob; last_seen_at: Date | null }>(
        `SELECT p.num, p.payload, j.last_seen_at FROM partner_jobs p LEFT JOIN jobs j ON j.id = p.id
         WHERE p.active AND COALESCE(p.country, 'XX') = $1 AND p.num > $2 ORDER BY p.num LIMIT $3`,
        [country, after, EXPORT_PART_SIZE]
      );
      if (rows.length === 0) break;
      after = rows[rows.length - 1]!.num;
      const body = gzipSync(rows.map((row) => `${JSON.stringify(withLastSeen(row.payload, row.last_seen_at))}\n`).join(""), { level: 9 });
      await client.query(`INSERT INTO partner_export_parts (refresh_id, country, part_no, jobs, bytes, body) VALUES ($1, $2, $3, $4, $5, $6)`, [
        refreshId,
        country,
        partNo,
        rows.length,
        body.length,
        body
      ]);
      parts += 1;
      bytes += body.length;
    }
  }
  return { parts, bytes };
}

export async function refreshPartnerData(client: pg.ClientBase, options: RefreshOptions = {}): Promise<RefreshResult> {
  await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ");
  try {
    await client.query("SET LOCAL statement_timeout = '180s'");
    await client.query("SET LOCAL timezone = 'UTC'");
    const lock = await client.query<{ ok: boolean }>("SELECT pg_try_advisory_xact_lock($1) AS ok", [LOCK_KEY]);
    if (!lock.rows[0]!.ok) throw new Error("Otra actualización está en curso.");

    const previous = (
      await client.query<{ max_seq: string; pruned_seq: string; catalog_total: number }>(
        `SELECT max_seq, pruned_seq, catalog_total FROM partner_refreshes ORDER BY id DESC LIMIT 1`
      )
    ).rows[0];
    const lastDaily = (await client.query<{ finished_at: Date }>(`SELECT finished_at FROM partner_refreshes WHERE is_daily ORDER BY id DESC LIMIT 1`)).rows[0];
    const isDaily = options.forceDaily === true || !lastDaily || bogotaDay(lastDaily.finished_at) !== bogotaDay();
    const disabled = (await client.query<{ source: string }>(`SELECT source FROM partner_disabled_sources ORDER BY source`)).rows.map((row) => row.source);
    let seq = Number(previous?.max_seq ?? 0);
    let prunedSeq = Number(previous?.pruned_seq ?? 0);

    await client.query(CANONICAL_SQL);
    await client.query("CREATE UNIQUE INDEX ON partner_canon (id)");
    await client.query("ANALYZE partner_canon");
    const catalogTotal = (await client.query<{ n: number }>("SELECT count(*)::int AS n FROM partner_canon")).rows[0]!.n;
    if (!options.allowDrop && previous && previous.catalog_total >= GUARD_MIN_JOBS && catalogTotal < previous.catalog_total * MIN_KEPT_SHARE) {
      throw new Error(`El catálogo bajó de ${previous.catalog_total} a ${catalogTotal}. Se conserva la copia anterior; revisa las fuentes o usa --allow-drop.`);
    }

    const pending = await client.query<{ id: string; fresh: boolean }>(
      `SELECT c.id, (p.id IS NULL OR NOT p.active) AS fresh
       FROM partner_canon c LEFT JOIN partner_jobs p ON p.id = c.id
       WHERE p.id IS NULL OR NOT p.active OR p.content_hash <> c.content_hash OR p.vacancy_key <> c.vacancy_key
       ORDER BY c.id`
    );
    const inserted = pending.rows.filter((row) => row.fresh).length;
    let announced = 0;
    for (let i = 0; i < pending.rows.length; i += BATCH) {
      const raw = await client.query<RawJob>(
        `SELECT ${RAW_COLUMNS}, c.company_key, c.vacancy_key, c.content_hash
         FROM partner_canon c JOIN jobs j ON j.id = c.id WHERE c.id = ANY($1::uuid[]) ORDER BY c.id`,
        [pending.rows.slice(i, i + BATCH).map((row) => row.id)]
      );
      const records = transformJobs(raw.rows, disabled);
      announced += await writeJobs(client, records, seq + 1);
      seq += records.length;
    }

    const closed = await client.query(
      `WITH gone AS (
         SELECT p.num, row_number() OVER (ORDER BY p.num) AS rn FROM partner_jobs p
         WHERE p.active AND NOT EXISTS (SELECT 1 FROM partner_canon c WHERE c.id = p.id)
       )
       UPDATE partner_jobs p SET active = FALSE, closed_at = NOW(), change_seq = $1::bigint + gone.rn,
              close_reason = CASE WHEN EXISTS (SELECT 1 FROM partner_disabled_sources d WHERE d.source = p.source) THEN 'source_disabled' ELSE 'no_longer_listed' END,
              payload = jsonb_set(jsonb_set(p.payload, '{status}', '"closed"'), '{dates,closed}', to_jsonb(to_char(NOW(), 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')))
       FROM gone WHERE gone.num = p.num`,
      [seq]
    );
    const closedCount = closed.rowCount ?? 0;
    // The same vacancy is still listed under another id: say which one.
    if (closedCount > 0) {
      await client.query(
        `UPDATE partner_jobs p SET close_reason = 'replaced', replaced_by = heir.id
         FROM (
           SELECT gone.num, COALESCE(same.id, official.id) AS id
           FROM partner_jobs gone
           LEFT JOIN LATERAL (SELECT a.id FROM partner_jobs a WHERE a.active AND a.vacancy_key = gone.vacancy_key LIMIT 1) same ON TRUE
           LEFT JOIN jobs copy ON copy.id = gone.id
           LEFT JOIN jobs target ON target.direct_job_id = copy.superseded_by
           LEFT JOIN partner_jobs official ON official.id = target.id AND official.active
           WHERE NOT gone.active AND gone.change_seq > $1
         ) heir
         WHERE heir.num = p.num AND heir.id IS NOT NULL`,
        [seq]
      );
    }
    seq += closedCount;

    const light = await client.query<LightJob>(
      `SELECT company_id, company_name, country, cities[1] AS city, roles, source, employment_type, workplace_type,
              salary_low, salary_top, salary_currency
       FROM partner_jobs WHERE active ORDER BY num`
    );
    const companies = await buildCompanies(client, light.rows);
    const companiesWritten = await writeCompanies(client, companies);
    for (const country of ["CO", "VE"] as const) {
      const scoped = light.rows.filter((job) => job.country === country || job.country === null);
      await writeDocument(client, "catalog", country, await buildCatalog(client, scoped, country));
      if (isDaily) {
        await writeDocument(client, "salaries", country, buildSalaries(scoped));
        await buildDailyMarket(client, country);
      }
    }

    const pruned = await client.query<{ change_seq: string }>(
      `DELETE FROM partner_jobs WHERE NOT active AND closed_at < NOW() - make_interval(days => $1) RETURNING change_seq`,
      [CLOSED_RETENTION_DAYS]
    );
    for (const row of pruned.rows) prunedSeq = Math.max(prunedSeq, Number(row.change_seq));

    await options.beforeCheck?.(client);
    const check = (
      await client.query<{ copy: number; matched: number }>(
        `SELECT count(*)::int AS copy, count(c.id)::int AS matched FROM partner_jobs p LEFT JOIN partner_canon c ON c.id = p.id WHERE p.active`
      )
    ).rows[0]!;
    if (check.copy !== catalogTotal || check.matched !== catalogTotal) {
      throw new Error(`La copia no cuadra: catálogo ${catalogTotal}, copia ${check.copy}, coinciden ${check.matched}. Se conserva la anterior.`);
    }

    const refresh = await client.query<{ id: number }>(
      `INSERT INTO partner_refreshes (finished_at, is_daily, max_seq, pruned_seq, catalog_total, stats) VALUES (clock_timestamp(), $1, $2, $3, $4, $5::jsonb) RETURNING id`,
      [isDaily, seq, prunedSeq, catalogTotal, JSON.stringify({ inserted, modified: announced - inserted, closed: closedCount, companies: companies.length })]
    );
    let exported = { parts: 0, bytes: 0 };
    if (isDaily) {
      exported = await writeExport(client, refresh.rows[0]!.id);
      // Two files are kept, so a download in progress can finish.
      await client.query(
        `DELETE FROM partner_export_parts WHERE refresh_id NOT IN (SELECT id FROM partner_refreshes WHERE is_daily ORDER BY id DESC LIMIT 2)`
      );
      const oldest = new Date();
      oldest.setUTCMonth(oldest.getUTCMonth() - 3);
      await client.query(`DELETE FROM partner_deliveries WHERE period > 0 AND period < $1`, [periodFor({ period: "month" }, oldest)]);
      await client.query(`DELETE FROM partner_usage_daily WHERE day < CURRENT_DATE - $1::int`, [USAGE_RETENTION_DAYS]);
    }

    // Autovacuum may take hours to notice a first load; plans need it now.
    if (pending.rows.length + closedCount > 0) await client.query("ANALYZE partner_jobs");
    await client.query(options.dryRun ? "ROLLBACK" : "COMMIT");
    return {
      catalogTotal,
      inserted,
      modified: announced - inserted,
      closed: closedCount,
      companies: companies.length,
      companiesWritten,
      exportParts: exported.parts,
      exportBytes: exported.bytes,
      isDaily,
      maxSeq: seq,
      dryRun: options.dryRun === true
    };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  }
}
