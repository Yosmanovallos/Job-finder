import type { Pool } from "pg";
import type { SnapshotRow } from "../lib/measurement-sync.js";

// Writes for scripts/sync-measurements.ts (the scheduled job). The web
// server never imports this file: the panel only reads (admin-panel-repository).

export type SourceStatus = { source: "gsc" | "ga4"; ok: boolean; message: string; dataThrough: string | null };

/** One transaction. Values REPLACE what was stored for the same period: re-running never double-counts. */
export async function writeMeasurements(pool: Pool, rows: SnapshotRow[], statuses: SourceStatus[]): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (rows.length > 0) {
      await client.query(
        `INSERT INTO measurement_snapshots (period_type, period, source, metric, value)
         SELECT * FROM unnest($1::varchar[], $2::date[], $3::varchar[], $4::varchar[], $5::bigint[])
         ON CONFLICT (period_type, period, source, metric)
         DO UPDATE SET value = EXCLUDED.value, fetched_at = NOW()`,
        [rows.map((r) => r.periodType), rows.map((r) => r.period), rows.map((r) => r.source), rows.map((r) => r.metric), rows.map((r) => r.value)]
      );
    }
    for (const s of statuses) {
      // A failed read keeps the last good data_through: the panel shows the
      // stored numbers with the error next to them, never silently.
      await client.query(
        `INSERT INTO measurement_sources (source, ok, message, data_through, checked_at)
         VALUES ($1, $2, $3, $4, NOW())
         ON CONFLICT (source) DO UPDATE SET ok = EXCLUDED.ok, message = EXCLUDED.message,
           data_through = COALESCE(EXCLUDED.data_through, measurement_sources.data_through), checked_at = NOW()`,
        [s.source, s.ok, s.message.slice(0, 300), s.dataThrough]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
