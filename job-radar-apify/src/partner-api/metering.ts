import { USAGE_FLUSH_MS } from "./config.js";
import { partnerPool } from "./db.js";
import { PartnerError } from "./errors.js";
import { bogotaDay, dayResetsAt, periodFor, type Plan } from "./plans.js";

const secondsUntil = (date: Date) => Math.max(1, Math.ceil((date.getTime() - Date.now()) / 1000));

export interface ChargeResult {
  /** How many of the vacancies, in the given order, may be delivered. */
  allowed: number;
  used: number;
}

/**
 * Charges the vacancies of a response before it is sent. A vacancy already
 * delivered in the period is free, so repeating a failed request costs
 * nothing. If the quota runs out half way, the page is cut there.
 */
export async function chargeVacancies(clientId: number, plan: Plan, nums: readonly number[]): Promise<ChargeResult> {
  const period = periodFor(plan);
  const pool = partnerPool();
  // Fast path without locks or writes: everything was delivered before.
  const before = await pool.query<{ known: number; used: number }>(
    `SELECT (SELECT count(*)::int FROM partner_deliveries WHERE client_id = $1 AND period = $2 AND job_num = ANY($3::int[])) AS known,
            COALESCE((SELECT jobs FROM partner_usage_periods WHERE client_id = $1 AND period = $2), 0) AS used`,
    [clientId, period, nums]
  );
  if (before.rows[0]!.known === nums.length) return { allowed: nums.length, used: before.rows[0]!.used };

  const db = await pool.connect();
  try {
    await db.query("BEGIN");
    await db.query(`INSERT INTO partner_usage_periods (client_id, period) VALUES ($1, $2) ON CONFLICT DO NOTHING`, [clientId, period]);
    // This lock puts parallel requests of the same client in line.
    const used = (await db.query<{ jobs: number }>(`SELECT jobs FROM partner_usage_periods WHERE client_id = $1 AND period = $2 FOR UPDATE`, [clientId, period])).rows[0]!.jobs;
    const known = new Set(
      (await db.query<{ job_num: number }>(`SELECT job_num FROM partner_deliveries WHERE client_id = $1 AND period = $2 AND job_num = ANY($3::int[])`, [clientId, period, nums])).rows.map((row) => row.job_num)
    );
    const remaining = Math.max(0, plan.jobs_per_period - used);
    const fresh: number[] = [];
    let allowed = 0;
    for (const num of nums) {
      if (!known.has(num)) {
        if (fresh.length >= remaining) break;
        fresh.push(num);
      }
      allowed += 1;
    }
    if (fresh.length > 0) {
      await db.query(`INSERT INTO partner_deliveries (client_id, period, job_num) SELECT $1, $2, unnest($3::int[])`, [clientId, period, fresh]);
      await db.query(`UPDATE partner_usage_periods SET jobs = jobs + $3 WHERE client_id = $1 AND period = $2`, [clientId, period, fresh.length]);
      await db.query(
        `INSERT INTO partner_usage_daily (client_id, day, jobs) VALUES ($1, $2, $3)
         ON CONFLICT (client_id, day) DO UPDATE SET jobs = partner_usage_daily.jobs + EXCLUDED.jobs`,
        [clientId, bogotaDay(), fresh.length]
      );
    }
    await db.query("COMMIT");
    return { allowed, used: used + fresh.length };
  } catch (error) {
    await db.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    db.release();
  }
}

/** Counts one download, or throws when the day's downloads are used up. */
export async function chargeExport(clientId: number, plan: Plan): Promise<void> {
  const { rowCount } = await partnerPool().query(
    `INSERT INTO partner_usage_daily (client_id, day, exports) SELECT $1, $2, 1 WHERE $3 > 0
     ON CONFLICT (client_id, day) DO UPDATE SET exports = partner_usage_daily.exports + 1 WHERE partner_usage_daily.exports < $3::int`,
    [clientId, bogotaDay(), plan.exports_per_day]
  );
  if (!rowCount) {
    throw new PartnerError("daily_export_limit_exceeded", `Tu plan admite ${plan.exports_per_day} al día. Usa /changes para lo nuevo.`, secondsUntil(dayResetsAt()));
  }
}

export async function readUsage(clientId: number, plan: Plan): Promise<{ vacancies: number; exportsToday: number; history: Array<{ day: string; requests: number; vacancies: number; exports: number }> }> {
  const { rows } = await partnerPool().query<{ vacancies: number; history: Array<{ day: string; requests: number; vacancies: number; exports: number }> | null }>(
    `SELECT COALESCE((SELECT jobs FROM partner_usage_periods WHERE client_id = $1 AND period = $2), 0) AS vacancies,
            (SELECT json_agg(h) FROM (SELECT day, requests, jobs AS vacancies, exports FROM partner_usage_daily
                                      WHERE client_id = $1 AND day > $3::date - 31 ORDER BY day DESC) h) AS history`,
    [clientId, periodFor(plan), bogotaDay()]
  );
  const history = rows[0]!.history ?? [];
  return { vacancies: rows[0]!.vacancies, exportsToday: history.find((row) => row.day === bogotaDay())?.exports ?? 0, history };
}

interface DayCounter {
  day: string;
  /** Requests already in the database when this process started counting, plus what it flushed. */
  stored: number;
  pending: number;
}

/**
 * Requests per day: counted in memory and saved once a minute as deltas, so a
 * busy client costs one small write per minute instead of one per request.
 */
export class RequestCounter {
  private readonly counters = new Map<number, DayCounter>();
  private readonly loading = new Map<number, Promise<void>>();
  /** Counts of a day that ended before its flush. */
  private readonly past: Array<{ clientId: number; day: string; count: number }> = [];
  private readonly usedKeys = new Set<number>();
  private timer: NodeJS.Timeout | null = null;

  start(): void {
    this.timer ??= setInterval(() => void this.flush(), USAGE_FLUSH_MS).unref();
  }

  private async load(clientId: number, day: string): Promise<void> {
    const { rows } = await partnerPool().query<{ requests: number }>(`SELECT requests FROM partner_usage_daily WHERE client_id = $1 AND day = $2`, [clientId, day]);
    const old = this.counters.get(clientId);
    if (old && old.pending > 0) this.past.push({ clientId, day: old.day, count: old.pending });
    this.counters.set(clientId, { day, stored: rows[0]?.requests ?? 0, pending: 0 });
  }

  /** Counts one request and returns today's total; throws over the limit. */
  async count(clientId: number, keyId: number, plan: Plan): Promise<number> {
    const day = bogotaDay();
    if (this.counters.get(clientId)?.day !== day) {
      let load = this.loading.get(clientId);
      if (!load) {
        load = this.load(clientId, day).finally(() => this.loading.delete(clientId));
        this.loading.set(clientId, load);
      }
      await load;
    }
    const counter = this.counters.get(clientId)!;
    const used = counter.stored + counter.pending;
    if (used >= plan.requests_per_day) {
      throw new PartnerError("daily_request_limit_exceeded", `Tu plan admite ${plan.requests_per_day} al día.`, secondsUntil(dayResetsAt()));
    }
    counter.pending += 1;
    this.usedKeys.add(keyId);
    return used + 1;
  }

  today(clientId: number): number {
    const counter = this.counters.get(clientId);
    return counter && counter.day === bogotaDay() ? counter.stored + counter.pending : 0;
  }

  async flush(): Promise<void> {
    const rows = this.past.splice(0);
    for (const [clientId, counter] of this.counters) {
      if (counter.pending === 0) continue;
      rows.push({ clientId, day: counter.day, count: counter.pending });
      counter.stored += counter.pending;
      counter.pending = 0;
    }
    if (rows.length === 0) return;
    const keys = [...this.usedKeys];
    this.usedKeys.clear();
    try {
      await partnerPool().query(
        `INSERT INTO partner_usage_daily (client_id, day, requests)
         SELECT client_id, day, sum(n)::int FROM unnest($1::int[], $2::date[], $3::int[]) AS u(client_id, day, n)
         -- A client deleted with its account must not hold back the others.
         WHERE EXISTS (SELECT 1 FROM partner_clients c WHERE c.id = u.client_id)
         GROUP BY client_id, day
         ON CONFLICT (client_id, day) DO UPDATE SET requests = partner_usage_daily.requests + EXCLUDED.requests`,
        [rows.map((row) => row.clientId), rows.map((row) => row.day), rows.map((row) => row.count)]
      );
    } catch (error) {
      // Kept for the next flush; `stored` already includes them.
      this.past.push(...rows);
      for (const key of keys) this.usedKeys.add(key);
      console.error(JSON.stringify({ event: "partner_usage_flush_failed", message: (error as Error).message }));
      return;
    }
    await partnerPool()
      .query(`UPDATE partner_api_keys SET last_used_on = $2 WHERE id = ANY($1::int[]) AND last_used_on IS DISTINCT FROM $2::date`, [keys, bogotaDay()])
      .catch((error: Error) => console.error(JSON.stringify({ event: "partner_usage_flush_failed", message: error.message })));
  }
}
