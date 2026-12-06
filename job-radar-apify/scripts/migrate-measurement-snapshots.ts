/**
 * Migration for the owner panel's automatic «Historial»
 * (scripts/sync-measurements.ts). Applies schema.sql's additive
 * `measurement-snapshots` block: TWO new tables (measurement_snapshots,
 * measurement_sources), both with RLS + REVOKE. Nothing existing is altered.
 *
 * Run once, explicitly (or via the measurement-sync workflow modes
 * migrate-dry-run / migrate):
 *   npx tsx scripts/migrate-measurement-snapshots.ts --dry-run --allow-remote-db
 *   npx tsx scripts/migrate-measurement-snapshots.ts --allow-remote-db    (production)
 *
 * Safe to re-run: IF NOT EXISTS everywhere. Until it runs, the panel keeps
 * showing the hand-copied snapshot (src/lib/traffic-history.ts), labeled as such.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

const TABLES = ["measurement_snapshots", "measurement_sources"] as const;
const TAG = "[migrate-measurement-snapshots]";

async function main() {
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const { pool } = await import("../src/db/client.js");
  try {
    const exists = async (table: string) =>
      (await pool.query(`SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = $1`, [table])).rowCount === 1;
    const security = async (table: string) => {
      const rls = await pool.query(
        `SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
         WHERE n.nspname = 'public' AND c.relname = $1 AND c.relrowsecurity`,
        [table]
      );
      const grants = await pool.query<{ grantee: string; privilege_type: string }>(
        `SELECT grantee, privilege_type FROM information_schema.role_table_grants
         WHERE table_schema = 'public' AND table_name = $1 AND grantee IN ('anon', 'authenticated')`,
        [table]
      );
      return { rls: rls.rowCount === 1, grants: grants.rows.map((g) => `${g.grantee}:${g.privilege_type}`) };
    };

    if (process.argv.includes("--dry-run")) {
      for (const table of TABLES) {
        if (!(await exists(table))) {
          console.log(`${TAG} --dry-run: ${table} se crearía (tabla nueva, con RLS y sin permisos para anon/authenticated).`);
          continue;
        }
        // Describe an existing table (read-only) so it can be compared with
        // the approved definition first. Row count only, never contents.
        const columns = await pool.query<{ column_name: string; data_type: string; is_nullable: string }>(
          `SELECT column_name, data_type, is_nullable FROM information_schema.columns
           WHERE table_schema = 'public' AND table_name = $1 ORDER BY ordinal_position`,
          [table]
        );
        const count = await pool.query<{ n: number }>(`SELECT COUNT(*)::int AS n FROM ${table}`);
        const sec = await security(table);
        console.log(
          `${TAG} --dry-run: ${table} ya existe (${columns.rows.map((c) => `${c.column_name} ${c.data_type}${c.is_nullable === "NO" ? " NOT NULL" : ""}`).join(", ")}); ` +
            `filas: ${count.rows[0].n}; RLS: ${sec.rls ? "activo" : "DESACTIVADO"}; permisos públicos: ${sec.grants.join(", ") || "ninguno"}`
        );
      }
      console.log(`${TAG} --dry-run: no se escribió nada.`);
      return;
    }

    const schema = await readFile(new URL("../src/db/schema.sql", import.meta.url), "utf8");
    const block = /-- BEGIN measurement-snapshots\r?\n([\s\S]*?)-- END measurement-snapshots/.exec(schema)?.[1];
    if (!block) throw new Error("schema.sql no contiene el bloque measurement-snapshots.");
    await pool.query(block);

    // Proof, not hope: on Supabase, RLS + REVOKE is the only barrier between
    // these tables and the public anon key.
    for (const table of TABLES) {
      if (!(await exists(table))) throw new Error(`${table} no quedó creada.`);
      const sec = await security(table);
      if (!sec.rls) throw new Error(`RLS desactivado en ${table}.`);
      if (sec.grants.length) throw new Error(`permisos públicos sin revocar en ${table}: ${sec.grants.join(", ")}`);
    }
    console.log(`${TAG} OK — ${TABLES.join(" y ")} listas; RLS activo y 0 permisos para anon/authenticated.`);
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error(`${TAG} Falló:`, (error as Error)?.message || error);
  process.exit(1);
});
