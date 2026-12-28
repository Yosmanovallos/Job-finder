/**
 * Creates the partner API tables (schema.sql's additive `partner-api` block,
 * docs/adr/0017-partner-api.md). New tables only; nothing existing is altered.
 *
 *   npx tsx scripts/migrate-partner-api.ts --dry-run
 *   npx tsx scripts/migrate-partner-api.ts --allow-remote-db    (production)
 *
 * Safe to re-run: IF NOT EXISTS everywhere.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

async function main() {
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const { pool } = await import("../src/db/client.js");
  try {
    const schema = await readFile(new URL("../src/db/schema.sql", import.meta.url), "utf8");
    const block = /-- BEGIN partner-api\r?\n([\s\S]*?)-- END partner-api/.exec(schema)?.[1];
    if (!block) throw new Error("schema.sql no contiene el bloque partner-api.");
    const tables = [...block.matchAll(/CREATE TABLE IF NOT EXISTS (\w+)/g)].map((match) => match[1]!);
    const existing = async () =>
      (
        await pool.query<{ table_name: string }>(
          `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_name = ANY($1)`,
          [tables]
        )
      ).rows.map((row) => row.table_name);

    if (process.argv.includes("--dry-run")) {
      const found = await existing();
      const missing = tables.filter((table) => !found.includes(table));
      console.log(`[migrate-partner-api] --dry-run: no se escribió nada. Ya existen: ${found.join(", ") || "ninguna"}. Se crearían: ${missing.join(", ") || "ninguna"}.`);
      return;
    }

    // One transaction: all the tables or none.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query(block);
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    const found = await existing();
    const missing = tables.filter((table) => !found.includes(table));
    if (missing.length) throw new Error(`No quedaron creadas: ${missing.join(", ")}.`);
    // Proof, not hope: on Supabase, RLS + REVOKE is the only barrier between
    // these tables and the public anon key.
    const open = await pool.query<{ relname: string }>(
      `SELECT c.relname FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
       WHERE n.nspname = 'public' AND c.relname = ANY($1) AND NOT c.relrowsecurity`,
      [tables]
    );
    if (open.rowCount) throw new Error(`RLS desactivado en: ${open.rows.map((row) => row.relname).join(", ")}.`);
    const grants = await pool.query<{ table_name: string; grantee: string }>(
      `SELECT DISTINCT table_name, grantee FROM information_schema.role_table_grants
       WHERE table_schema = 'public' AND table_name = ANY($1) AND grantee IN ('anon', 'authenticated')`,
      [tables]
    );
    if (grants.rowCount) throw new Error(`Permisos públicos sin revocar: ${grants.rows.map((row) => `${row.table_name}:${row.grantee}`).join(", ")}.`);
    console.log(`[migrate-partner-api] OK: ${tables.length} tablas listas, con RLS y sin permisos para anon/authenticated.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[migrate-partner-api] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
