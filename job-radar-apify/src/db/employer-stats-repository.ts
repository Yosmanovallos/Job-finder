import { pool } from "./client.js";
import { EmployerStatsUnavailableError, type StatsJob, type StatsRow } from "../lib/employer-stats.js";

// schema.sql's employer-stats block. Written only by the flusher in
// src/lib/employer-stats.ts (one batched upsert every few minutes); read by
// scripts/employer-stats-report.ts and, later, the /para-empresas figures.

/** 42P01 = undefined_table: the migration hasn't run yet. */
function isUnavailable(error: unknown): boolean {
  return (error as { code?: string })?.code === "42P01";
}

/** title/company/location/country for the given posting ids (primary-key lookup). */
export async function fetchStatsJobs(ids: string[]): Promise<Map<string, StatsJob>> {
  const out = new Map<string, StatsJob>();
  if (ids.length === 0) return out;
  const { rows } = await pool.query<StatsJob>(
    `SELECT id::text AS id, title, company, location, country FROM jobs WHERE id = ANY($1::uuid[])`,
    [ids]
  );
  for (const row of rows) out.set(row.id, row);
  return out;
}

/** One statement for the whole batch; counts add up on conflict. */
export async function upsertStatsRows(rows: StatsRow[]): Promise<void> {
  if (rows.length === 0) return;
  try {
    await pool.query(
      `INSERT INTO employer_daily_stats (day, country, dim_type, dim_key, metric, count)
       SELECT * FROM unnest($1::date[], $2::varchar[], $3::varchar[], $4::varchar[], $5::varchar[], $6::int[])
       ON CONFLICT (day, country, dim_type, dim_key, metric)
       DO UPDATE SET count = employer_daily_stats.count + EXCLUDED.count, updated_at = NOW()`,
      [
        rows.map((r) => r.day),
        rows.map((r) => r.country),
        rows.map((r) => r.dimType),
        rows.map((r) => r.dimKey),
        rows.map((r) => r.metric),
        rows.map((r) => r.count)
      ]
    );
  } catch (error) {
    if (isUnavailable(error)) throw new EmployerStatsUnavailableError("employer_daily_stats does not exist yet.");
    throw error;
  }
}

export interface StatsSummaryRow {
  dim_type: string;
  dim_key: string;
  metric: string;
  total: number;
}

/** Sums per dimension for the last `days` days (read-only, bounded by `limit` per dimension). */
export async function readStatsSummary(country: "CO" | "VE", days: number, limit: number): Promise<StatsSummaryRow[]> {
  try {
    const { rows } = await pool.query<StatsSummaryRow>(
      `SELECT dim_type, dim_key, metric, total FROM (
         SELECT dim_type, dim_key, metric, SUM(count)::int AS total,
                ROW_NUMBER() OVER (PARTITION BY dim_type, metric ORDER BY SUM(count) DESC, dim_key) AS rn
         FROM employer_daily_stats
         WHERE country = $1 AND day >= (CURRENT_DATE - $2::int)
         GROUP BY dim_type, dim_key, metric
       ) ranked WHERE rn <= $3
       ORDER BY dim_type, metric, total DESC, dim_key`,
      [country, days, limit]
    );
    return rows;
  } catch (error) {
    if (isUnavailable(error)) throw new EmployerStatsUnavailableError("employer_daily_stats does not exist yet.");
    throw error;
  }
}
