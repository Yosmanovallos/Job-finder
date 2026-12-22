import pg from "pg";
import { DB_POOL_MAX, DB_STATEMENT_TIMEOUT_MS } from "./config.js";

// The partner API never borrows the site's connections: with its own small
// pool, a busy client can only slow down other partner requests.

let pool: pg.Pool | null = null;

export function partnerPool(): pg.Pool {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("[partner-api] Falta DATABASE_URL.");
  pool = new pg.Pool({
    connectionString,
    ssl: /supabase\.(co|com)/.test(connectionString) ? { rejectUnauthorized: false } : undefined,
    max: DB_POOL_MAX,
    connectionTimeoutMillis: 5_000,
    idleTimeoutMillis: 30_000,
    query_timeout: DB_STATEMENT_TIMEOUT_MS + 1_000,
    // Awaited before the connection is used (missing in @types/pg). Port 6543
    // is Supabase's transaction pooler: a SET there would leak into the
    // connections of the site, so only query_timeout applies.
    ...(new URL(connectionString).port === "6543"
      ? {}
      : { onConnect: (client: pg.ClientBase) => client.query(`SET statement_timeout = ${DB_STATEMENT_TIMEOUT_MS}`) })
  } as pg.PoolConfig);
  pool.on("error", (error) => console.error(JSON.stringify({ event: "partner_db_error", message: error.message })));
  return pool;
}

export async function closePartnerPool(): Promise<void> {
  const current = pool;
  pool = null;
  await current?.end();
}

/** 42P01: the migration has not run yet. */
export function isMissingTable(error: unknown): boolean {
  return (error as { code?: string })?.code === "42P01";
}
