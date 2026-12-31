import { randomBytes, randomUUID } from "node:crypto";
import type { PoolClient } from "pg";
import { pool } from "../../db/client.js";
import type { CvStudioConfig, PassOffer } from "./config.js";
import { hashToken, newToken, seal } from "./vault.js";

// Lo que se guarda en la base: dueños sin nombre, CV cifrados que caducan,
// pagos y pases. Nada de aquí permite leer un CV.

export interface Owner {
  id: string;
  token: string;
}

export async function findOwner(token: string): Promise<Owner | null> {
  const r = await pool.query(`UPDATE cvt_owners SET last_seen_at = NOW() WHERE token_hash = $1 RETURNING id`, [hashToken(token)]);
  return r.rows[0] ? { id: r.rows[0].id, token } : null;
}

export async function createOwner(): Promise<Owner> {
  const owner = { id: randomUUID(), token: newToken() };
  await pool.query(`INSERT INTO cvt_owners (id, token_hash) VALUES ($1, $2)`, [owner.id, hashToken(owner.token)]);
  return owner;
}

/** Con sesión iniciada, el pase también sirve en los otros dispositivos de esa cuenta. */
export async function linkUser(ownerId: string, userId: string): Promise<void> {
  await pool.query(`UPDATE cvt_owners SET user_id = $2 WHERE id = $1 AND user_id IS NULL`, [ownerId, userId]);
}

async function inTx<T>(work: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const out = await work(client);
    await client.query("COMMIT");
    return out;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

// ---------- Pases y cupos ----------

const MINE = `p.owner_id IN (SELECT $1::uuid UNION SELECT o.id FROM cvt_owners me JOIN cvt_owners o ON o.user_id = me.user_id WHERE me.id = $1)`;

export interface Balance {
  freeLeft: number;
  /** `reference`: la del pago más reciente; con ella se recupera el pase si se pierde el celular. */
  pass: { left: number; total: number; expiresAt: string; reference: string } | null;
}

export async function balanceOf(ownerId: string, config: CvStudioConfig): Promise<Balance> {
  const [owner, passes] = await Promise.all([
    pool.query(`SELECT free_used FROM cvt_owners WHERE id = $1`, [ownerId]),
    pool.query(`SELECT runs_total, runs_used, expires_at, reference FROM cvt_passes p WHERE ${MINE} AND starts_at <= NOW() AND expires_at > NOW() ORDER BY expires_at DESC`, [ownerId])
  ]);
  const left = passes.rows.reduce((n, p) => n + p.runs_total - p.runs_used, 0);
  return {
    freeLeft: Math.max(0, config.freeRuns - Number(owner.rows[0]?.free_used ?? 0)),
    pass: passes.rows.length ? { left, total: passes.rows.reduce((n, p) => n + p.runs_total, 0), expiresAt: new Date(Math.max(...passes.rows.map((p) => +new Date(p.expires_at)))).toISOString(), reference: passes.rows[0].reference } : null
  };
}

export type Refusal = "no_runs" | "ip_limit" | "day_budget" | "already_running" | "too_many";

export interface NewRun {
  id: string;
  ownerId: string;
  data: Buffer;
  ip: string;
  consent: string;
}

/** Cobra un uso y guarda el CV en la misma transacción: nunca queda uno sin el otro. */
export async function startRun(run: NewRun, config: CvStudioConfig): Promise<{ ok: true } | { ok: false; why: Refusal; runId?: string }> {
  const day = new Date().toISOString().slice(0, 10);
  return inTx(async (c) => {
    const owner = await c.query(`SELECT free_used FROM cvt_owners WHERE id = $1 FOR UPDATE`, [run.ownerId]);
    const busy = await c.query(`SELECT id FROM cvt_runs WHERE owner_id = $1 AND status IN ('queued', 'running') AND expires_at > NOW() ORDER BY created_at DESC LIMIT 1`, [run.ownerId]);
    if (busy.rows[0]) return { ok: false as const, why: "already_running" as const, runId: busy.rows[0].id };
    const recent = await c.query(`SELECT COUNT(*)::int AS n FROM cvt_runs WHERE owner_id = $1 AND created_at > NOW() - INTERVAL '24 hours'`, [run.ownerId]);
    if (recent.rows[0].n >= 40) return { ok: false as const, why: "too_many" as const };
    const spent = await c.query(`SELECT usd_micro FROM cvt_spend_daily WHERE day = $1`, [day]);
    if (Number(spent.rows[0]?.usd_micro ?? 0) >= config.dailyBudgetUsd * 1e6) return { ok: false as const, why: "day_budget" as const };
    const pass = await c.query(
      `SELECT p.id FROM cvt_passes p WHERE ${MINE} AND starts_at <= NOW() AND expires_at > NOW() AND runs_used < runs_total ORDER BY expires_at LIMIT 1 FOR UPDATE`,
      [run.ownerId]
    );
    let paidWith: string;
    if (pass.rows[0]) {
      await c.query(`UPDATE cvt_passes SET runs_used = runs_used + 1 WHERE id = $1`, [pass.rows[0].id]);
      paidWith = `pass:${pass.rows[0].id}`;
    } else {
      if (Number(owner.rows[0]?.free_used ?? 0) >= config.freeRuns) return { ok: false as const, why: "no_runs" as const };
      const ip = seal(config.secret, `${day}|${run.ip}`);
      const taken = await c.query(
        `INSERT INTO cvt_free_daily (day, ip_hash, runs) VALUES ($1, $2, 1)
         ON CONFLICT (day, ip_hash) DO UPDATE SET runs = cvt_free_daily.runs + 1 WHERE cvt_free_daily.runs < $3 RETURNING runs`,
        [day, ip, config.freePerIpDay]
      );
      if (!taken.rowCount) return { ok: false as const, why: "ip_limit" as const };
      await c.query(`UPDATE cvt_owners SET free_used = free_used + 1 WHERE id = $1`, [run.ownerId]);
      paidWith = "free";
    }
    await c.query(`INSERT INTO cvt_consents (owner_id, version) VALUES ($1, $2)`, [run.ownerId, run.consent]);
    await c.query(
      `INSERT INTO cvt_runs (id, owner_id, status, paid_with, data, expires_at) VALUES ($1, $2, 'queued', $3, $4, NOW() + make_interval(hours => $5))`,
      [run.id, run.ownerId, paidWith, run.data, config.hours]
    );
    return { ok: true as const };
  });
}

/** Termina sin CV: la persona recupera su uso. Solo cuenta una vez, aunque se llame dos. */
export async function failRun(id: string, data: Buffer): Promise<void> {
  await inTx(async (c) => {
    const r = await c.query(`UPDATE cvt_runs SET status = 'failed', data = $2, beat_at = NOW() WHERE id = $1 AND status IN ('queued', 'running') RETURNING owner_id, paid_with`, [id, data]);
    if (r.rows[0]) await giveBack(c, r.rows[0].owner_id, r.rows[0].paid_with);
  });
}

/** El CV no se parecía a la vacante: se entrega igual, pero no se cobra. */
export async function finishRun(id: string, data: Buffer, charge: boolean): Promise<boolean> {
  return inTx(async (c) => {
    const r = await c.query(
      `UPDATE cvt_runs SET status = 'done', data = $2, beat_at = NOW(), paid_with = CASE WHEN $3 THEN paid_with ELSE 'waived' END
       FROM (SELECT id, paid_with AS was FROM cvt_runs WHERE id = $1 FOR UPDATE) old
       WHERE cvt_runs.id = old.id AND status IN ('queued', 'running') RETURNING owner_id, old.was`,
      [id, data, charge]
    );
    if (r.rows[0] && !charge) await giveBack(c, r.rows[0].owner_id, r.rows[0].was);
    return Boolean(r.rows[0]);
  });
}

async function giveBack(c: PoolClient, ownerId: string, paidWith: string): Promise<void> {
  if (paidWith === "free") await c.query(`UPDATE cvt_owners SET free_used = GREATEST(free_used - 1, 0) WHERE id = $1`, [ownerId]);
  else if (paidWith.startsWith("pass:")) await c.query(`UPDATE cvt_passes SET runs_used = GREATEST(runs_used - 1, 0) WHERE id = $1`, [paidWith.slice(5)]);
}

// ---------- CV en curso y terminados ----------

export interface RunRow {
  id: string;
  status: "queued" | "running" | "done" | "failed";
  attempts: number;
  data: Buffer;
  createdAt: string;
  expiresAt: string;
  /** Segundos desde la última señal de vida. */
  quiet: number;
}

const toRun = (r: Pick<RunRow, "id" | "status" | "attempts" | "data"> & { created_at: Date; expires_at: Date; quiet: string }): RunRow => ({ id: r.id, status: r.status, attempts: r.attempts, data: r.data, createdAt: new Date(r.created_at).toISOString(), expiresAt: new Date(r.expires_at).toISOString(), quiet: Number(r.quiet) });
const RUN = `id, status, attempts, data, created_at, expires_at, EXTRACT(EPOCH FROM NOW() - beat_at) AS quiet`;

export async function getRun(ownerId: string, id: string): Promise<RunRow | null> {
  const r = await pool.query(`SELECT ${RUN} FROM cvt_runs WHERE id = $1 AND owner_id = $2 AND expires_at > NOW()`, [id, ownerId]);
  return r.rows[0] ? toRun(r.rows[0]) : null;
}

export async function recentRuns(ownerId: string): Promise<RunRow[]> {
  const r = await pool.query(`SELECT ${RUN} FROM cvt_runs WHERE owner_id = $1 AND expires_at > NOW() AND status <> 'failed' ORDER BY created_at DESC LIMIT 12`, [ownerId]);
  return r.rows.map(toRun);
}

/** Toma el CV para trabajarlo. Si otro proceso ya lo tiene vivo, no lo toma. */
export async function claimRun(id: string, staleSeconds: number): Promise<number | null> {
  const r = await pool.query(
    `UPDATE cvt_runs SET status = 'running', attempts = attempts + 1, beat_at = NOW()
     WHERE id = $1 AND (status = 'queued' OR (status = 'running' AND beat_at < NOW() - make_interval(secs => $2))) RETURNING attempts`,
    [id, staleSeconds]
  );
  return r.rows[0]?.attempts ?? null;
}

export async function saveProgress(id: string, data: Buffer): Promise<void> {
  await pool.query(`UPDATE cvt_runs SET data = $2, beat_at = NOW() WHERE id = $1 AND status = 'running'`, [id, data]);
}
export async function beat(id: string): Promise<void> {
  await pool.query(`UPDATE cvt_runs SET beat_at = NOW() WHERE id = $1 AND status IN ('queued', 'running')`, [id]);
}
/** Guarda una edición solo si nadie cambió el CV entretanto. */
export async function saveEdit(ownerId: string, id: string, before: Buffer, after: Buffer): Promise<boolean> {
  const r = await pool.query(`UPDATE cvt_runs SET data = $4 WHERE id = $1 AND owner_id = $2 AND status = 'done' AND data = $3`, [id, ownerId, before, after]);
  return Boolean(r.rowCount);
}

export async function deleteRun(ownerId: string, id: string): Promise<boolean> {
  return Boolean((await pool.query(`DELETE FROM cvt_runs WHERE id = $1 AND owner_id = $2`, [id, ownerId])).rowCount);
}
export async function deleteAllRuns(ownerId: string): Promise<number> {
  return (await pool.query(`DELETE FROM cvt_runs WHERE owner_id = $1`, [ownerId])).rowCount ?? 0;
}

/** Borra lo vencido. Los dueños sin pagos ni CV se van a los 90 días. */
export async function purgeExpired(): Promise<number> {
  const gone = await pool.query(`DELETE FROM cvt_runs WHERE expires_at <= NOW()`);
  await pool.query(`DELETE FROM cvt_free_daily WHERE day < CURRENT_DATE - 2`);
  await pool.query(`DELETE FROM cvt_owners o WHERE last_seen_at < NOW() - INTERVAL '90 days' AND NOT EXISTS (SELECT 1 FROM cvt_orders WHERE owner_id = o.id) AND NOT EXISTS (SELECT 1 FROM cvt_runs WHERE owner_id = o.id)`);
  return gone.rowCount ?? 0;
}

/** Dólares gastados hoy en IA. */
export async function spentToday(): Promise<number> {
  const { rows } = await pool.query(`SELECT usd_micro FROM cvt_spend_daily WHERE day = (NOW() AT TIME ZONE 'UTC')::date`);
  return Number(rows[0]?.usd_micro ?? 0) / 1e6;
}

export async function recordSpend(usd: number, calls: number, run: boolean): Promise<void> {
  await pool.query(
    `INSERT INTO cvt_spend_daily (day, usd_micro, runs, calls) VALUES ((NOW() AT TIME ZONE 'UTC')::date, $1, $2, $3)
     ON CONFLICT (day) DO UPDATE SET usd_micro = cvt_spend_daily.usd_micro + EXCLUDED.usd_micro, runs = cvt_spend_daily.runs + EXCLUDED.runs, calls = cvt_spend_daily.calls + EXCLUDED.calls`,
    [Math.ceil(usd * 1e6), run ? 1 : 0, calls]
  );
}

// ---------- Pagos ----------

export const ORDER_PREFIX = "cvpase_";
export const ORDER = /^cvpase_[a-f0-9]{32}$/;

export async function createOrder(ownerId: string, offer: PassOffer): Promise<string> {
  const reference = `${ORDER_PREFIX}${randomBytes(16).toString("hex")}`;
  await pool.query(`INSERT INTO cvt_orders (reference, owner_id, amount_in_cents, pass_days, pass_runs) VALUES ($1, $2, $3, $4, $5)`, [reference, ownerId, offer.amountInCents, offer.days, offer.runs]);
  return reference;
}

export async function orderStatus(ownerId: string, reference: string): Promise<"pending" | "approved" | "declined" | "error" | null> {
  return (await pool.query(`SELECT status FROM cvt_orders WHERE reference = $1 AND owner_id = $2`, [reference, ownerId])).rows[0]?.status ?? null;
}

export type OrderOutcome = "approved" | "already_approved" | "closed" | "ignored" | "unknown_reference" | "amount_mismatch";

/**
 * Lo único que entrega un pase. Una sola transacción: bloquea el pedido,
 * compara monto y moneda con lo que se cobró, y crea el pase. Un aviso
 * repetido no entrega otro; un rechazo que llega tarde no quita uno aprobado.
 */
export async function settleOrder(event: { reference: string; providerId: string; status: string; amountInCents: unknown; currency: unknown }): Promise<OrderOutcome> {
  return inTx(async (c) => {
    const order = (await c.query(`SELECT * FROM cvt_orders WHERE reference = $1 FOR UPDATE`, [event.reference])).rows[0];
    if (!order) return "unknown_reference";
    if (order.status === "approved") return "already_approved";
    if (event.status !== "APPROVED") {
      if (!["DECLINED", "VOIDED", "ERROR"].includes(event.status)) return "ignored";
      await c.query(`UPDATE cvt_orders SET status = $2, provider_id = $3, updated_at = NOW() WHERE reference = $1`, [event.reference, event.status === "ERROR" ? "error" : "declined", event.providerId]);
      return "closed";
    }
    if (event.amountInCents !== Number(order.amount_in_cents) || event.currency !== order.currency) return "amount_mismatch";
    await c.query(`UPDATE cvt_orders SET status = 'approved', provider_id = $2, updated_at = NOW() WHERE reference = $1`, [event.reference, event.providerId]);
    await c.query(
      `INSERT INTO cvt_passes (id, owner_id, reference, runs_total, starts_at, expires_at) VALUES ($1, $2, $3, $4, NOW(), NOW() + make_interval(days => $5)) ON CONFLICT (reference) DO NOTHING`,
      [randomUUID(), order.owner_id, event.reference, order.pass_runs, order.pass_days]
    );
    return "approved";
  });
}

// ---------- Recuperar el pase en otro celular ----------

const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
export const cleanCode = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, "");

/** Un código nuevo cada vez que se pide: el anterior deja de servir. */
export async function passCode(ownerId: string, config: CvStudioConfig): Promise<string | null> {
  const code = [...randomBytes(16)].map((b) => ALPHABET[b % ALPHABET.length]).join("");
  const r = await pool.query(
    `UPDATE cvt_passes SET code_hash = $2 WHERE id = (SELECT p.id FROM cvt_passes p WHERE ${MINE} AND expires_at > NOW() ORDER BY expires_at DESC LIMIT 1) RETURNING id`,
    [ownerId, seal(config.secret, `code:${code}`)]
  );
  return r.rowCount ? code.replace(/(.{4})(?=.)/g, "$1-") : null;
}

/**
 * Se perdió el celular o se borró el navegador: la referencia del pago (128 bits al azar, en el recibo de
 * Wompi) trae el pase a este equipo y lo saca del anterior.
 */
export async function recoverPass(ownerId: string, reference: string): Promise<boolean> {
  if (!ORDER.test(reference)) return false;
  return Boolean((await pool.query(`UPDATE cvt_passes SET owner_id = $1, code_hash = NULL WHERE reference = $2 AND expires_at > NOW()`, [ownerId, reference])).rowCount);
}

/** Mueve el pase a este celular. El código se gasta al usarlo. */
export async function redeemCode(ownerId: string, code: string, config: CvStudioConfig): Promise<boolean> {
  const r = await pool.query(`UPDATE cvt_passes SET owner_id = $1, code_hash = NULL WHERE code_hash = $2 AND expires_at > NOW()`, [ownerId, seal(config.secret, `code:${cleanCode(code)}`)]);
  return Boolean(r.rowCount);
}
