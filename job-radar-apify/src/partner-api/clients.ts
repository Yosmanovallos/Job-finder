import type pg from "pg";
import { partnerPool } from "./db.js";
import { generateKey, hashKey, keyHint } from "./keys.js";
import { effectivePlan, isPlanId, parseOverrides, periodFor, PLANS, type PlanId, type PlanLimits } from "./plans.js";

// Clients, keys and sources: what /admin and scripts/partner-api-admin.ts do.
// Both call these functions, so the rules are the same in both places.

/** A mistake the owner can fix; its message is shown as is. */
export class AdminInputError extends Error {}

export interface AdminKey {
  id: number;
  label: string;
  hint: string;
  created_at: string;
  expires_at: string | null;
  revoked_at: string | null;
  last_used_on: string | null;
}

export interface AdminClient {
  id: number;
  name: string;
  plan: PlanId;
  status: "active" | "suspended";
  ends_at: string | null;
  overrides: Partial<PlanLimits>;
  notes: string | null;
  /** Created by a user from /cuenta#api. */
  self_service: boolean;
  limits: PlanLimits;
  usage: { vacancies: number; requests_today: number; requests_30d: number; exports_30d: number };
  keys: AdminKey[];
}

export interface AdminSource {
  source: string;
  open_jobs: number;
  disabled: boolean;
}

function requiredText(value: unknown, name: string, max: number): string {
  if (typeof value !== "string" || !value.trim()) throw new AdminInputError(`Falta ${name}.`);
  if (value.trim().length > max) throw new AdminInputError(`${name} admite hasta ${max} caracteres.`);
  return value.trim();
}

function optionalText(value: unknown, name: string, max: number): string | null {
  return value === null || value === undefined || value === "" ? null : requiredText(value, name, max);
}

function optionalDate(value: unknown, name: string): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) throw new AdminInputError(`${name} debe tener el formato AAAA-MM-DD.`);
  const utc = new Date(`${value}T00:00:00Z`);
  if (Number.isNaN(utc.getTime()) || utc.toISOString().slice(0, 10) !== value) throw new AdminInputError(`${name} no es una fecha real.`);
  // Valid through the end of that day in Bogotá.
  return new Date(utc.getTime() + 29 * 3_600_000 - 1).toISOString();
}

function planId(value: unknown): PlanId {
  if (!isPlanId(value)) throw new AdminInputError(`El plan debe ser uno de: ${Object.keys(PLANS).join(", ")}.`);
  return value;
}

function overridesOf(value: unknown): Partial<PlanLimits> {
  try {
    return parseOverrides(value);
  } catch (error) {
    throw new AdminInputError((error as Error).message);
  }
}

function clientId(value: unknown): number {
  if (typeof value !== "number" || !Number.isInteger(value) || value < 1 || value > 2_147_483_647) throw new AdminInputError("Cliente inválido.");
  return value;
}

const isDuplicate = (error: unknown) => (error as { code?: string })?.code === "23505";

export interface ClientInput {
  name?: unknown;
  plan?: unknown;
  status?: unknown;
  /** AAAA-MM-DD, last day of access. null or "" = no end. */
  ends_on?: unknown;
  overrides?: unknown;
  notes?: unknown;
}

export async function createClient(input: ClientInput): Promise<number> {
  const name = requiredText(input.name, "el nombre", 120);
  const plan = planId(input.plan);
  const days = PLANS[plan].duration_days;
  const endsAt = optionalDate(input.ends_on, "La fecha final") ?? (days === null ? null : new Date(Date.now() + days * 86_400_000).toISOString());
  try {
    const { rows } = await partnerPool().query<{ id: number }>(
      `INSERT INTO partner_clients (name, plan, ends_at, overrides, notes) VALUES ($1, $2, $3, $4::jsonb, $5) RETURNING id`,
      [name, plan, endsAt, JSON.stringify(overridesOf(input.overrides)), optionalText(input.notes, "La nota", 500)]
    );
    return rows[0]!.id;
  } catch (error) {
    if (isDuplicate(error)) throw new AdminInputError("Ya existe un cliente con ese nombre.");
    throw error;
  }
}

/** Changes only the fields that are present. */
export async function updateClient(id: unknown, input: ClientInput): Promise<void> {
  const sets: string[] = [];
  const values: unknown[] = [clientId(id)];
  const set = (column: string, value: unknown, cast = "") => sets.push(`${column} = $${values.push(value)}${cast}`);
  if (input.name !== undefined) set("name", requiredText(input.name, "el nombre", 120));
  if (input.plan !== undefined) {
    set("plan", planId(input.plan));
    // Leaving the trial also leaves its end date, unless one is given.
    if (input.ends_on === undefined) {
      const { rows } = await partnerPool().query<{ plan: string }>(`SELECT plan FROM partner_clients WHERE id = $1`, [values[0]]);
      const from = rows[0]?.plan;
      if (isPlanId(from) && PLANS[from].duration_days !== null && PLANS[planId(input.plan)].duration_days === null) set("ends_at", null, "::timestamptz");
    }
  }
  if (input.status !== undefined) {
    if (input.status !== "active" && input.status !== "suspended") throw new AdminInputError("El estado debe ser active o suspended.");
    set("status", input.status);
  }
  if (input.ends_on !== undefined) set("ends_at", optionalDate(input.ends_on, "La fecha final"), "::timestamptz");
  if (input.overrides !== undefined) set("overrides", JSON.stringify(overridesOf(input.overrides)), "::jsonb");
  if (input.notes !== undefined) set("notes", optionalText(input.notes, "La nota", 500));
  if (sets.length === 0) throw new AdminInputError("No hay cambios.");
  try {
    const result = await partnerPool().query(`UPDATE partner_clients SET ${sets.join(", ")}, updated_at = NOW() WHERE id = $1`, values);
    if (!result.rowCount) throw new AdminInputError("Ese cliente no existe.");
  } catch (error) {
    if (isDuplicate(error)) throw new AdminInputError("Ya existe un cliente con ese nombre.");
    throw error;
  }
}

async function inTransaction<T>(work: (client: pg.PoolClient) => Promise<T>): Promise<T> {
  const client = await partnerPool().connect();
  try {
    await client.query("BEGIN");
    const result = await work(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}

/** The full key is returned here once and is never stored. */
export async function issueKey(id: unknown, input: { label?: unknown; expires_on?: unknown }): Promise<{ id: number; key: string; hint: string }> {
  const client = clientId(id);
  const label = requiredText(input.label, "el nombre de la clave", 80);
  const expiresAt = optionalDate(input.expires_on, "El vencimiento");
  if (expiresAt && Date.parse(expiresAt) <= Date.now()) throw new AdminInputError("El vencimiento ya pasó.");
  return inTransaction(async (db) => {
    // The row lock makes two simultaneous requests respect max_keys.
    const { rows } = await db.query<{ plan: PlanId; overrides: Partial<PlanLimits> }>(`SELECT plan, overrides FROM partner_clients WHERE id = $1 FOR UPDATE`, [client]);
    if (!rows[0]) throw new AdminInputError("Ese cliente no existe.");
    const max = effectivePlan(rows[0].plan, rows[0].overrides).max_keys;
    const live = await db.query<{ n: number }>(
      `SELECT count(*)::int AS n FROM partner_api_keys WHERE client_id = $1 AND revoked_at IS NULL AND (expires_at IS NULL OR expires_at > NOW())`,
      [client]
    );
    if (live.rows[0]!.n >= max) throw new AdminInputError(`Este cliente ya tiene ${live.rows[0]!.n} de ${max} claves activas. Revoca una o amplía max_keys.`);
    const key = generateKey();
    const hint = keyHint(key);
    const created = await db.query<{ id: number }>(
      `INSERT INTO partner_api_keys (client_id, label, key_hash, key_hint, expires_at) VALUES ($1, $2, $3, $4, $5) RETURNING id`,
      [client, label, hashKey(key), hint, expiresAt]
    );
    return { id: created.rows[0]!.id, key, hint };
  });
}

export async function revokeKey(keyId: unknown): Promise<void> {
  if (typeof keyId !== "number" || !Number.isInteger(keyId) || keyId < 1 || keyId > 2_147_483_647) throw new AdminInputError("Clave inválida.");
  const result = await partnerPool().query(`UPDATE partner_api_keys SET revoked_at = COALESCE(revoked_at, NOW()) WHERE id = $1`, [keyId]);
  if (!result.rowCount) throw new AdminInputError("Esa clave no existe.");
}

export async function setSourceEnabled(source: unknown, enabled: unknown): Promise<void> {
  const name = requiredText(source, "la fuente", 100);
  if (typeof enabled !== "boolean") throw new AdminInputError("enabled debe ser true o false.");
  if (!enabled) {
    await partnerPool().query(`INSERT INTO partner_disabled_sources (source) VALUES ($1) ON CONFLICT DO NOTHING`, [name]);
    return;
  }
  await inTransaction(async (db) => {
    const removed = await db.query(`DELETE FROM partner_disabled_sources WHERE source = $1`, [name]);
    // While it was off, clients may have read past these rows in /changes.
    // An empty hash makes the next refresh announce them again.
    if (removed.rowCount) await db.query(`UPDATE partner_jobs SET content_hash = '' WHERE active AND source = $1`, [name]);
  });
}

/** Every client, or only the one that belongs to a user. */
export async function listClients(userId: string | null = null): Promise<AdminClient[]> {
  const { rows } = await partnerPool().query<{
    id: number;
    name: string;
    plan: string;
    status: "active" | "suspended";
    ends_at: Date | null;
    overrides: Partial<PlanLimits>;
    notes: string | null;
    self_service: boolean;
    periods: Record<string, number> | null;
    requests_today: number;
    requests_30d: number;
    exports_30d: number;
    keys: AdminKey[] | null;
  }>(
    `SELECT c.id, c.name, c.plan, c.status, c.ends_at, c.overrides, c.notes, c.user_id IS NOT NULL AS self_service,
            (SELECT json_object_agg(u.period, u.jobs) FROM partner_usage_periods u WHERE u.client_id = c.id) AS periods,
            COALESCE(d.today, 0)::int AS requests_today, COALESCE(d.requests, 0)::int AS requests_30d, COALESCE(d.exports, 0)::int AS exports_30d,
            (SELECT json_agg(json_build_object('id', k.id, 'label', k.label, 'hint', k.key_hint, 'created_at', k.created_at,
                                               'expires_at', k.expires_at, 'revoked_at', k.revoked_at, 'last_used_on', k.last_used_on) ORDER BY k.id DESC)
             FROM partner_api_keys k WHERE k.client_id = c.id) AS keys
     FROM partner_clients c
     LEFT JOIN LATERAL (
       SELECT sum(requests) FILTER (WHERE day = (NOW() AT TIME ZONE 'America/Bogota')::date) AS today, sum(requests) AS requests, sum(exports) AS exports
       FROM partner_usage_daily WHERE client_id = c.id AND day > (NOW() AT TIME ZONE 'America/Bogota')::date - 30
     ) d ON TRUE
     WHERE $1::uuid IS NULL OR c.user_id = $1::uuid
     ORDER BY c.status, c.name`,
    [userId]
  );
  return rows.map((row) => {
    const plan = isPlanId(row.plan) ? row.plan : "prueba";
    const limits = effectivePlan(plan, row.overrides);
    return {
      id: row.id,
      name: row.name,
      plan,
      status: row.status,
      ends_at: row.ends_at?.toISOString() ?? null,
      overrides: row.overrides,
      notes: row.notes,
      self_service: row.self_service,
      limits: {
        jobs_per_period: limits.jobs_per_period,
        requests_per_day: limits.requests_per_day,
        requests_per_second: limits.requests_per_second,
        concurrent_requests: limits.concurrent_requests,
        max_keys: limits.max_keys,
        exports_per_day: limits.exports_per_day
      },
      usage: {
        vacancies: row.periods?.[String(periodFor(limits))] ?? 0,
        requests_today: row.requests_today,
        requests_30d: row.requests_30d,
        exports_30d: row.exports_30d
      },
      keys: row.keys ?? []
    };
  });
}

export async function listSources(): Promise<AdminSource[]> {
  const { rows } = await partnerPool().query<AdminSource>(
    `SELECT COALESCE(j.source, d.source) AS source, COALESCE(j.n, 0)::int AS open_jobs, d.source IS NOT NULL AS disabled
     FROM (SELECT source, count(*) AS n FROM partner_jobs WHERE active GROUP BY source) j
     FULL JOIN partner_disabled_sources d ON d.source = j.source
     ORDER BY open_jobs DESC, source`
  );
  return rows;
}

export async function lastRefresh(): Promise<{ finished_at: string; catalog_total: number; stats: Record<string, number> } | null> {
  const { rows } = await partnerPool().query<{ finished_at: Date; catalog_total: number; stats: Record<string, number> }>(
    `SELECT finished_at, catalog_total, stats FROM partner_refreshes ORDER BY id DESC LIMIT 1`
  );
  return rows[0] ? { ...rows[0], finished_at: rows[0].finished_at.toISOString() } : null;
}
