import type { PoolClient } from "pg";
import { pool } from "./client.js";
import { groupChannels, type ChannelCount, type FirstTouchRow } from "../lib/admin-channels.js";

// Owner admin panel (src/server/routes/admin-panel.ts). Every function here
// is READ ONLY: each runs inside `BEGIN READ ONLY` with a short statement
// timeout, so a mistake can never write and a slow query can never hold a
// connection the public site needs. A table that does not exist yet (its
// migration has not run) becomes `null` for that block, never an error page.

export type Country = "CO" | "VE";
export type Metric = "job_view" | "outbound_apply" | "company_page_view";
export const METRICS: readonly Metric[] = ["job_view", "outbound_apply", "company_page_view"];

const STATEMENT_TIMEOUT_MS = 5000;

/** Real signups, the same definition as scripts/report-signup-attribution.ts: no test inboxes. */
const REAL_USER = `email NOT ILIKE '%yopmail%' AND email NOT ILIKE '%example-test%'`;

function isMissingTable(error: unknown): boolean {
  return (error as { code?: string })?.code === "42P01" || (error as { code?: string })?.code === "42703";
}

async function readOnly<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query(`SET LOCAL statement_timeout = ${STATEMENT_TIMEOUT_MS}`);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** Runs one block; a missing table/column means "not available yet" (null). */
async function optional<T>(client: PoolClient, fn: () => Promise<T>): Promise<T | null> {
  await client.query("SAVEPOINT block");
  try {
    const value = await fn();
    await client.query("RELEASE SAVEPOINT block");
    return value;
  } catch (error) {
    await client.query("ROLLBACK TO SAVEPOINT block");
    if (isMissingTable(error)) return null;
    throw error;
  }
}

export interface DayPoint {
  day: string;
  value: number;
}

export interface MetricTotals {
  job_view: number;
  outbound_apply: number;
  company_page_view: number;
}

function emptyTotals(): MetricTotals {
  return { job_view: 0, outbound_apply: 0, company_page_view: 0 };
}

/** Every day of the window, oldest first, zero-filled (Bogotá calendar). */
function fillDays(rows: Array<{ day: string; value: number }>, days: number, today: string): DayPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.value)]));
  const out: DayPoint[] = [];
  const end = new Date(`${today}T00:00:00Z`);
  for (let i = days - 1; i >= 0; i--) {
    const d = new Date(end.getTime() - i * 86400000).toISOString().slice(0, 10);
    out.push({ day: d, value: byDay.get(d) ?? 0 });
  }
  return out;
}

async function bogotaToday(client: PoolClient): Promise<string> {
  const { rows } = await client.query<{ today: string }>(`SELECT to_char((NOW() AT TIME ZONE 'America/Bogota')::date, 'YYYY-MM-DD') AS today`);
  return rows[0].today;
}

// ---------------------------------------------------------------- overview

export interface OverviewData {
  today: string;
  days: number;
  users: { total: number; newInWindow: number; newLast7: number; perDay: DayPoint[] } | null;
  channels: { label: string; users: number }[] | null;
  channelsUnknown: number | null;
  stats: { firstDay: string | null; totals: Record<Country, MetricTotals>; perDay: Record<Metric, DayPoint[]> } | null;
  leads: { total: number; new: number } | null;
  problems: { pending: number } | null;
}

export async function readOverview(days: number): Promise<OverviewData> {
  return readOnly(async (client) => {
    const today = await bogotaToday(client);
    const users = await optional(client, async () => {
      const { rows } = await client.query<{ total: string; in_window: string; last7: string }>(
        `SELECT COUNT(*) AS total,
                COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'America/Bogota')::date > $1::date - $2::int) AS in_window,
                COUNT(*) FILTER (WHERE (created_at AT TIME ZONE 'America/Bogota')::date > $1::date - 7) AS last7
           FROM users
          WHERE ${REAL_USER}`,
        [today, days]
      );
      const perDay = await client.query<{ day: string; value: number }>(
        `SELECT to_char((created_at AT TIME ZONE 'America/Bogota')::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS value
           FROM users
          WHERE ${REAL_USER} AND (created_at AT TIME ZONE 'America/Bogota')::date > $1::date - $2::int
          GROUP BY 1`,
        [today, days]
      );
      return {
        total: Number(rows[0].total),
        newInWindow: Number(rows[0].in_window),
        newLast7: Number(rows[0].last7),
        perDay: fillDays(perDay.rows, days, today)
      };
    });
    const channelRows = await optional(client, async () => {
      const { rows } = await client.query<FirstTouchRow>(
        `SELECT first_touch_path AS path, first_touch_referrer_host AS referrer_host,
                first_touch_utm_source AS utm_source, first_touch_utm_medium AS utm_medium
           FROM users
          WHERE ${REAL_USER} AND (created_at AT TIME ZONE 'America/Bogota')::date > $1::date - $2::int`,
        [today, days]
      );
      return groupChannels(rows);
    });
    const stats = await optional(client, async () => {
      const first = await client.query<{ first_day: string | null }>(
        `SELECT to_char(MIN(day), 'YYYY-MM-DD') AS first_day FROM employer_daily_stats`
      );
      const totals = await client.query<{ country: Country; metric: Metric; total: number }>(
        `SELECT country, metric, SUM(count)::int AS total
           FROM employer_daily_stats
          WHERE dim_type = 'total' AND day > $1::date - $2::int
          GROUP BY 1, 2`,
        [today, days]
      );
      const perDay = await client.query<{ metric: Metric; day: string; value: number }>(
        `SELECT metric, to_char(day, 'YYYY-MM-DD') AS day, SUM(count)::int AS value
           FROM employer_daily_stats
          WHERE dim_type = 'total' AND day > $1::date - $2::int
          GROUP BY 1, 2`,
        [today, days]
      );
      const byCountry: Record<Country, MetricTotals> = { CO: emptyTotals(), VE: emptyTotals() };
      for (const row of totals.rows) if (byCountry[row.country]) byCountry[row.country][row.metric] = Number(row.total);
      const series = {} as Record<Metric, DayPoint[]>;
      for (const metric of METRICS) {
        series[metric] = fillDays(perDay.rows.filter((r) => r.metric === metric), days, today);
      }
      return { firstDay: first.rows[0]?.first_day ?? null, totals: byCountry, perDay: series };
    });
    const leads = await optional(client, async () => {
      const { rows } = await client.query<{ total: number; fresh: number }>(
        `SELECT COUNT(*)::int AS total, COUNT(*) FILTER (WHERE status = 'new')::int AS fresh FROM employer_leads`
      );
      return { total: rows[0].total, new: rows[0].fresh };
    });
    const problems = await optional(client, async () => {
      const { rows } = await client.query<{ pending: number }>(
        `SELECT COUNT(*)::int AS pending FROM site_feedback WHERE kind = 'problem' AND status = 'pending'`
      );
      return { pending: rows[0].pending };
    });
    return {
      today,
      days,
      users,
      channels: channelRows?.channels ?? null,
      channelsUnknown: channelRows ? channelRows.unknown : null,
      stats,
      leads,
      problems
    };
  });
}

// --------------------------------------------------------------- companies

export interface RankedRow extends MetricTotals {
  key: string;
}

export interface CompaniesData {
  country: Country;
  days: number;
  firstDay: string | null;
  companies: RankedRow[];
  cities: RankedRow[];
  categories: RankedRow[];
}

async function ranked(client: PoolClient, country: Country, dimType: string, today: string, days: number, limit: number): Promise<RankedRow[]> {
  const { rows } = await client.query<RankedRow>(
    `SELECT dim_key AS key,
            COALESCE(SUM(count) FILTER (WHERE metric = 'job_view'), 0)::int AS job_view,
            COALESCE(SUM(count) FILTER (WHERE metric = 'outbound_apply'), 0)::int AS outbound_apply,
            COALESCE(SUM(count) FILTER (WHERE metric = 'company_page_view'), 0)::int AS company_page_view
       FROM employer_daily_stats
      WHERE country = $1 AND dim_type = $2 AND day > $3::date - $4::int
      GROUP BY dim_key
      ORDER BY 2 DESC, 4 DESC, 3 DESC, dim_key
      LIMIT $5`,
    [country, dimType, today, days, limit]
  );
  return rows;
}

export async function readCompanies(country: Country, days: number, limit: number): Promise<CompaniesData | null> {
  return readOnly(async (client) => {
    const today = await bogotaToday(client);
    return optional(client, async () => {
      const first = await client.query<{ first_day: string | null }>(`SELECT to_char(MIN(day), 'YYYY-MM-DD') AS first_day FROM employer_daily_stats`);
      return {
        country,
        days,
        firstDay: first.rows[0]?.first_day ?? null,
        companies: await ranked(client, country, "company", today, days, limit),
        cities: await ranked(client, country, "city", today, days, 15),
        categories: await ranked(client, country, "category", today, days, 15)
      };
    });
  });
}

// ----------------------------------------------------------- one company

export interface CompanyData {
  slug: string;
  country: Country;
  days: number;
  today: string;
  firstDay: string | null;
  totals: MetricTotals;
  perDay: Record<Metric, DayPoint[]>;
  /** The company's share of all posting views in the country, same window (0-1). */
  viewShare: number | null;
  /** 1 = the most viewed company in the window. */
  rank: number | null;
  companiesWithViews: number;
}

export async function readCompany(slug: string, country: Country, days: number): Promise<CompanyData | null> {
  return readOnly(async (client) => {
    const today = await bogotaToday(client);
    return optional(client, async () => {
      const first = await client.query<{ first_day: string | null }>(`SELECT to_char(MIN(day), 'YYYY-MM-DD') AS first_day FROM employer_daily_stats`);
      const perDayRows = await client.query<{ metric: Metric; day: string; value: number }>(
        `SELECT metric, to_char(day, 'YYYY-MM-DD') AS day, SUM(count)::int AS value
           FROM employer_daily_stats
          WHERE country = $1 AND dim_type = 'company' AND dim_key = $2 AND day > $3::date - $4::int
          GROUP BY 1, 2`,
        [country, slug, today, days]
      );
      const totals = emptyTotals();
      const perDay = {} as Record<Metric, DayPoint[]>;
      for (const metric of METRICS) {
        const rows = perDayRows.rows.filter((r) => r.metric === metric);
        totals[metric] = rows.reduce((sum, r) => sum + Number(r.value), 0);
        perDay[metric] = fillDays(rows, days, today);
      }
      const all = await client.query<{ key: string; views: number }>(
        `SELECT dim_key AS key, SUM(count)::int AS views
           FROM employer_daily_stats
          WHERE country = $1 AND dim_type = 'company' AND metric = 'job_view' AND day > $2::date - $3::int
          GROUP BY dim_key
          ORDER BY 2 DESC, dim_key`,
        [country, today, days]
      );
      const totalRow = await client.query<{ views: number | null }>(
        `SELECT SUM(count)::int AS views FROM employer_daily_stats
          WHERE country = $1 AND dim_type = 'total' AND metric = 'job_view' AND day > $2::date - $3::int`,
        [country, today, days]
      );
      const countryViews = Number(totalRow.rows[0]?.views ?? 0);
      const index = all.rows.findIndex((r) => r.key === slug);
      return {
        slug,
        country,
        days,
        today,
        firstDay: first.rows[0]?.first_day ?? null,
        totals,
        perDay,
        viewShare: countryViews > 0 ? totals.job_view / countryViews : null,
        rank: index >= 0 ? index + 1 : null,
        companiesWithViews: all.rows.length
      };
    });
  });
}

// ------------------------------------------------------------------ leads

export interface LeadRow {
  id: string;
  created_at: string;
  company: string;
  contact_name: string;
  contact_role: string | null;
  email: string;
  phone: string | null;
  interest: string;
  message: string;
  status: string;
}

export async function readLeads(limit: number): Promise<LeadRow[] | null> {
  return readOnly(async (client) =>
    optional(client, async () => {
      const { rows } = await client.query<LeadRow>(
        `SELECT id::text AS id, to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS created_at,
                company, contact_name, contact_role, email, phone, interest, message, status
           FROM employer_leads
          ORDER BY created_at DESC
          LIMIT $1`,
        [limit]
      );
      return rows;
    })
  );
}

// --------------------------------------------------------------- problems

export interface ProblemsData {
  feedback: {
    id: string;
    created_at: string;
    category: string;
    message: string;
    page_path: string | null;
    status: string;
    team_reply: string | null;
    /** The sender was signed in, so they can read a reply in /cuenta. */
    has_account: boolean;
    /** Shown anonymously on /opiniones. */
    is_public: boolean;
  }[] | null;
  /** Opinions (kind 'opinion', from an account), pending first: the owner publishes them here. */
  opinions: {
    id: string;
    created_at: string;
    category: string;
    message: string;
    rating: number;
    display_name: string | null;
    status: string;
    team_reply: string | null;
  }[] | null;
  runs: { status: string; runs: number }[] | null;
  recentFailures: { workflow: string; country: string | null; status: string; reason: string | null; started_at: string }[] | null;
  openCircuits: { source: string; failures: number; open_until: string }[] | null;
}

export async function readProblems(): Promise<ProblemsData> {
  return readOnly(async (client) => {
    const feedback = await optional(client, async () => {
      const { rows } = await client.query<NonNullable<ProblemsData["feedback"]>[number]>(
        `SELECT id::text AS id, to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS created_at,
                category, message, page_path, status, team_reply, (user_id IS NOT NULL) AS has_account,
                (published_at IS NOT NULL) AS is_public
           FROM site_feedback
          WHERE kind = 'problem'
          ORDER BY (status = 'pending') DESC, created_at DESC
          LIMIT 50`
      );
      return rows;
    });
    const opinions = await optional(client, async () => {
      const { rows } = await client.query<NonNullable<ProblemsData["opinions"]>[number]>(
        `SELECT id::text AS id, to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS created_at,
                category, message, rating, display_name, status, team_reply
           FROM site_feedback
          WHERE kind = 'opinion' AND user_id IS NOT NULL
          ORDER BY (status = 'pending') DESC, created_at DESC
          LIMIT 50`
      );
      return rows;
    });
    const runs = await optional(client, async () => {
      const { rows } = await client.query<{ status: string; runs: number }>(
        `SELECT status, COUNT(*)::int AS runs FROM scrape_runs
          WHERE started_at > NOW() - INTERVAL '24 hours' AND NOT is_test
          GROUP BY status ORDER BY 2 DESC`
      );
      return rows;
    });
    const recentFailures = await optional(client, async () => {
      const { rows } = await client.query<NonNullable<ProblemsData["recentFailures"]>[number]>(
        `SELECT workflow, country, status, reason,
                to_char(started_at AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS started_at
           FROM scrape_runs
          WHERE status IN ('failed', 'timeout', 'interrupted') AND NOT is_test
            AND started_at > NOW() - INTERVAL '7 days'
          ORDER BY started_at DESC
          LIMIT 10`
      );
      return rows;
    });
    const openCircuits = await optional(client, async () => {
      const { rows } = await client.query<NonNullable<ProblemsData["openCircuits"]>[number]>(
        `SELECT source_name AS source, failures,
                to_char(open_until AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD HH24:MI') AS open_until
           FROM source_circuit_state
          WHERE open_until > NOW()
          ORDER BY open_until DESC
          LIMIT 20`
      );
      return rows;
    });
    return { feedback, opinions, runs, recentFailures, openCircuits };
  });
}

// ---------------------------------------------------------------- signups

export interface SignupsData {
  today: string;
  month: string;
  /** Every month with at least one account, oldest first (Bogotá calendar). */
  months: { month: string; users: number }[];
  total: number;
  /** Day 1 of the month through its last day, or through today for the current month. */
  perDay: DayPoint[];
  channels: ChannelCount[] | null;
  channelsUnknown: number | null;
  /** First day (Bogotá) any account has a stored first touch: the start of channel attribution. */
  attributionSince: string | null;
}

const MONTH = /^(\d{4})-(0[1-9]|1[0-2])$/;

export function isMonth(value: string): boolean {
  return MONTH.test(value);
}

/** Days of `month` (YYYY-MM) up to `today`, zero-filled. */
function monthDays(rows: Array<{ day: string; value: number }>, month: string, today: string): DayPoint[] {
  const byDay = new Map(rows.map((r) => [r.day, Number(r.value)]));
  const [y, m] = month.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const out: DayPoint[] = [];
  for (let d = 1; d <= last; d++) {
    const day = `${month}-${String(d).padStart(2, "0")}`;
    if (day > today) break;
    out.push({ day, value: byDay.get(day) ?? 0 });
  }
  return out;
}

/** Signups for one calendar month (default: the current one), by day and by channel. */
export async function readSignups(month: string | null): Promise<SignupsData | null> {
  return readOnly(async (client) => {
    const today = await bogotaToday(client);
    const current = today.slice(0, 7);
    const wanted = month && isMonth(month) && month <= current ? month : current;
    return optional(client, async () => {
      const { rows: months } = await client.query<{ month: string; users: number }>(
        `SELECT to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM') AS month, COUNT(*)::int AS users
           FROM users
          WHERE ${REAL_USER}
          GROUP BY 1
          ORDER BY 1`
      );
      const inMonth = `${REAL_USER} AND to_char(created_at AT TIME ZONE 'America/Bogota', 'YYYY-MM') = $1`;
      const perDay = await client.query<{ day: string; value: number }>(
        `SELECT to_char((created_at AT TIME ZONE 'America/Bogota')::date, 'YYYY-MM-DD') AS day, COUNT(*)::int AS value
           FROM users
          WHERE ${inMonth}
          GROUP BY 1`,
        [wanted]
      );
      const touch = await optional(client, async () => {
        const { rows } = await client.query<FirstTouchRow>(
          `SELECT first_touch_path AS path, first_touch_referrer_host AS referrer_host,
                  first_touch_utm_source AS utm_source, first_touch_utm_medium AS utm_medium
             FROM users
            WHERE ${inMonth}`,
          [wanted]
        );
        const since = await client.query<{ since: string | null }>(
          `SELECT to_char(MIN(first_touch_at) AT TIME ZONE 'America/Bogota', 'YYYY-MM-DD') AS since FROM users WHERE ${REAL_USER}`
        );
        return { ...groupChannels(rows), since: since.rows[0]?.since ?? null };
      });
      return {
        today,
        month: wanted,
        months,
        total: months.find((m) => m.month === wanted)?.users ?? 0,
        perDay: monthDays(perDay.rows, wanted, today),
        channels: touch?.channels ?? null,
        channelsUnknown: touch ? touch.unknown : null,
        attributionSince: touch?.since ?? null
      };
    });
  });
}

// ---------------------------------------------------------------- history

export interface HistorySourceState {
  /** auto = read from the API by the daily job; manual = the hand-copied snapshot. */
  mode: "auto" | "manual";
  ok: boolean | null;
  message: string | null;
  dataThrough: string | null;
  checkedAt: string | null;
}

export interface HistoryData {
  today: string;
  gsc: HistorySourceState;
  ga4: HistorySourceState;
  manualReadAt: string;
  gscFirstDay: string;
  ga4ApplyFirstDay: string;
  months: { month: string; gscClicks: number | null; gscImpressions: number | null; ga4Sessions: number | null; ga4ApplyClicks: number | null }[];
  /** Server counters vs GA4, complete Bogotá days only; null until GA4 is read automatically. */
  comparison: {
    firstServerDay: string | null;
    days: { day: string; serverApply: number; ga4Apply: number; ga4ApplyUsers: number | null; serverViews: number; ga4Views: number; partial: boolean }[];
  } | null;
}

const COMPARE_DAYS = 14;

export async function readHistory(): Promise<HistoryData> {
  const { TRAFFIC_HISTORY } = await import("../lib/traffic-history.js");
  const { HISTORY_START } = await import("../lib/measurement-sync.js");
  return readOnly(async (client) => {
    const today = await bogotaToday(client);
    const sources = await optional(client, async () => {
      const { rows } = await client.query<{ source: "gsc" | "ga4"; ok: boolean; message: string; data_through: string | null; checked_at: string }>(
        `SELECT source, ok, message, to_char(data_through, 'YYYY-MM-DD') AS data_through, checked_at::text AS checked_at FROM measurement_sources`
      );
      return rows;
    });
    const monthly = await optional(client, async () => {
      // Clicks, impressions and events add up across days; GA4 sessions do
      // not, so they come from GA4's own monthly rows.
      const { rows } = await client.query<{ month: string; source: string; metric: string; value: string }>(
        `SELECT to_char(period, 'YYYY-MM') AS month, source, metric, SUM(value)::text AS value
           FROM measurement_snapshots
          WHERE (period_type = 'day' AND (source, metric) IN (('gsc', 'clicks'), ('gsc', 'impressions'), ('ga4', 'outbound_apply')))
             OR (period_type = 'month' AND source = 'ga4' AND metric = 'sessions')
          GROUP BY 1, 2, 3`
      );
      return rows;
    });
    const has = (source: string) => (monthly ?? []).some((r) => r.source === source);
    const state = (source: "gsc" | "ga4"): HistorySourceState => {
      const s = sources?.find((r) => r.source === source);
      return {
        mode: has(source) ? "auto" : "manual",
        ok: s ? s.ok : null,
        message: s ? s.message : null,
        dataThrough: s?.data_through ?? null,
        checkedAt: s?.checked_at ?? null
      };
    };
    const gsc = state("gsc");
    const ga4 = state("ga4");
    const auto = new Map((monthly ?? []).map((r) => [`${r.month}|${r.source}:${r.metric}`, Number(r.value)]));
    const manual = new Map(TRAFFIC_HISTORY.months.map((m) => [m.month, m]));

    const months: HistoryData["months"] = [];
    for (let m = HISTORY_START.slice(0, 7); m <= today.slice(0, 7); ) {
      const hand = manual.get(m);
      const a = (k: string) => auto.get(`${m}|${k}`) ?? null;
      const applyExists = `${m}-31` >= TRAFFIC_HISTORY.ga4ApplyFirstDay;
      months.push({
        month: m,
        gscClicks: gsc.mode === "auto" ? a("gsc:clicks") : hand?.gscClicks ?? null,
        gscImpressions: gsc.mode === "auto" ? a("gsc:impressions") : hand?.gscImpressions ?? null,
        ga4Sessions: ga4.mode === "auto" ? a("ga4:sessions") : hand?.ga4Sessions ?? null,
        ga4ApplyClicks: !applyExists ? null : ga4.mode === "auto" ? a("ga4:outbound_apply") : hand?.ga4ApplyClicks ?? null
      });
      const [y, mo] = m.split("-").map(Number);
      m = mo === 12 ? `${y + 1}-01` : `${y}-${String(mo + 1).padStart(2, "0")}`;
    }

    let comparison: HistoryData["comparison"] = null;
    if (ga4.mode === "auto") {
      comparison = await optional(client, async () => {
        const first = await client.query<{ first_day: string | null }>(
          `SELECT to_char(MIN(day), 'YYYY-MM-DD') AS first_day FROM employer_daily_stats WHERE dim_type = 'total'`
        );
        const firstServerDay = first.rows[0]?.first_day ?? null;
        const { rows } = await client.query<{ day: string; server_apply: number; ga4_apply: number; ga4_apply_users: number; server_views: number; ga4_views: number }>(
          `WITH days AS (
             SELECT generate_series($1::date - $2::int, $1::date - 1, interval '1 day')::date AS day
           )
           SELECT to_char(d.day, 'YYYY-MM-DD') AS day,
                  COALESCE((SELECT SUM(count) FROM employer_daily_stats s WHERE s.day = d.day AND s.dim_type = 'total' AND s.metric = 'outbound_apply'), 0)::int AS server_apply,
                  COALESCE((SELECT SUM(count) FROM employer_daily_stats s WHERE s.day = d.day AND s.dim_type = 'total' AND s.metric = 'job_view'), 0)::int AS server_views,
                  COALESCE((SELECT value FROM measurement_snapshots m WHERE m.period_type = 'day' AND m.period = d.day AND m.source = 'ga4' AND m.metric = 'outbound_apply'), -1)::int AS ga4_apply,
                  COALESCE((SELECT value FROM measurement_snapshots m WHERE m.period_type = 'day' AND m.period = d.day AND m.source = 'ga4' AND m.metric = 'outbound_apply_users'), -1)::int AS ga4_apply_users,
                  COALESCE((SELECT SUM(value) FROM measurement_snapshots m WHERE m.period_type = 'day' AND m.period = d.day AND m.source = 'ga4' AND m.metric IN ('view_job', 'select_job')), -1)::int AS ga4_views
             FROM days d
            ORDER BY d.day`,
          [today, COMPARE_DAYS]
        );
        // Only days both sides measured: from the counters' first day, with a GA4 row.
        const days = rows
          .filter((r) => firstServerDay !== null && r.day >= firstServerDay && r.ga4_apply >= 0)
          .map((r) => ({
            day: r.day,
            serverApply: r.server_apply,
            ga4Apply: r.ga4_apply,
            ga4ApplyUsers: r.ga4_apply_users >= 0 ? r.ga4_apply_users : null,
            serverViews: r.server_views,
            ga4Views: Math.max(0, r.ga4_views),
            partial: r.day === firstServerDay
          }));
        return { firstServerDay, days };
      });
    }

    return {
      today,
      gsc,
      ga4,
      manualReadAt: TRAFFIC_HISTORY.readAt,
      gscFirstDay: TRAFFIC_HISTORY.gscFirstDay,
      ga4ApplyFirstDay: TRAFFIC_HISTORY.ga4ApplyFirstDay,
      months,
      comparison
    };
  });
}
