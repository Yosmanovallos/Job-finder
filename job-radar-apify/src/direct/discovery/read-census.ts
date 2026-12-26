import type { Pool } from "pg";
import { liveDirectJobSql } from "../ingest.js";
import { ROW_LIMIT, type Board, type Candidate } from "./employer-census.js";
import { storedCompanyKeySql } from "../../lib/company-identity.js";
import { liveJobSql } from "../../lib/job-freshness.js";

// One snapshot for both sets. No calls to ATSs or per-employer queries.
export async function readCensus(pool: Pool) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await client.query("SET LOCAL statement_timeout = '45s'");
    await client.query("SET LOCAL lock_timeout = '2s'");
    await client.query("SET LOCAL idle_in_transaction_session_timeout = '15s'");
    const directory = await client.query<Candidate>(`
      WITH live AS (
        SELECT ${storedCompanyKeySql()} AS k, company, source,
               (source = 'Computrabajo' OR sources ? 'Computrabajo') AS ct
          FROM jobs
         WHERE is_active AND direct_job_id IS NULL AND ${liveJobSql()}
           AND (country = 'CO' OR country IS NULL)
      ), active AS (
        SELECT k, min(company) AS name, count(*)::int AS n,
               bool_or(ct) AS ct, array_agg(DISTINCT source ORDER BY source) AS sources
          FROM live WHERE k <> '' GROUP BY k
      ), keys AS (
        SELECT k FROM active UNION SELECT company_key FROM employer_discovery
        UNION SELECT company_key FROM employer_aliases
      )
      SELECT k AS key, coalesce(d.company_name, l.name, e.display_name, k) AS name,
             NULL AS global, coalesce(l.n, 0) AS co, NULL AS official,
             json_build_object('decision', d.decision, 'domain', coalesce(d.website_domain, e.website_domain),
               'nextProbe', d.next_probe_at, 'employer', e.slug,
               'computrabajo', coalesce(l.ct, false), 'sources', coalesce(l.sources, '{}')) AS discovery
        FROM keys LEFT JOIN active l USING (k)
        LEFT JOIN employer_discovery d ON d.company_key = k
        LEFT JOIN employer_aliases a ON a.company_key = k
        LEFT JOIN employers e ON e.id = a.employer_id
       ORDER BY co DESC, k LIMIT $1`, [ROW_LIMIT + 1]);
    if (directory.rows.length > ROW_LIMIT) throw new Error("Directory limit exceeded");
    const boards = await client.query<Board>(`
      WITH counts AS (
        SELECT d.employer_source_id, count(*)::int AS live,
               count(*) FILTER (WHERE j.is_active AND ${liveJobSql("j")} AND
                 (j.country = 'CO' OR j.country IS NULL))::int AS projected
          FROM direct_jobs d LEFT JOIN jobs j ON j.id = d.id AND j.direct_job_id = d.id
         WHERE d.country = 'CO' AND ${liveDirectJobSql("d")}
         GROUP BY d.employer_source_id
      )
      SELECT coalesce(s.ats_type, i.ats_type) AS ats, coalesce(s.ats_ref, i.ats_ref) AS ref,
             i.status AS inventory, i.next_probe_at AS "nextProbe", e.slug AS employer,
             s.enabled, s.last_run_at AS "lastRun", s.last_ok_at AS "lastOk",
             s.consecutive_failures AS failures, s.last_colombia_total AS "lastCO",
             coalesce(c.live, 0) AS live, coalesce(c.projected, 0) AS projected
        FROM employer_sources s FULL JOIN ats_board_inventory i
          ON i.ats_type = s.ats_type AND i.ref_key = lower(s.ats_ref)
        LEFT JOIN employers e ON e.id = s.employer_id
        LEFT JOIN counts c ON c.employer_source_id = s.id
       ORDER BY ats, ref LIMIT $1`, [ROW_LIMIT + 1]);
    if (boards.rows.length > ROW_LIMIT) throw new Error("Inventory limit exceeded");
    await client.query("COMMIT");
    return { candidates: directory.rows, boards: boards.rows };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
