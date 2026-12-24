/**
 * Word index of the vacancy search (2026-12-23). Applies schema.sql's
 * `search-words` block: one function and one GIN index on jobs, no column and no row changes.
 *
 *   npx tsx scripts/migrate-search-words.ts                                  (dry-run, no connection)
 *   npx tsx scripts/migrate-search-words.ts --execute                        (local DB)
 *   npx tsx scripts/migrate-search-words.ts --execute --allow-remote-db      (production, only after the
 *                                                                           owner approves the SQL)
 *
 * Any order with the deploy works: without the index, searches keep their
 * previous query. Building it blocks writes to jobs for a few seconds (reads
 * go on); it gives up after 2 s if a scraper holds the table.
 * Rollback: DROP INDEX idx_jobs_search_words; DROP FUNCTION jobs_search_words; then restart the web service.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

const args = process.argv.slice(2);
if (args.some((arg) => !["--execute", "--dry-run", "--allow-remote-db"].includes(arg)) ||
    (args.includes("--execute") && args.includes("--dry-run"))) {
  throw new Error("Use --dry-run (default) OR --execute [--allow-remote-db].");
}
const schema = await readFile(new URL("../src/db/schema.sql", import.meta.url), "utf8");
const sql = /-- BEGIN search-words\r?\n([\s\S]*?)-- END search-words/.exec(schema)?.[1];
if (!sql) throw new Error("Missing search-words schema block.");
if (!args.includes("--execute")) {
  console.log("[migrate-search-words] DRY RUN — no connection or writes. SQL:\n" + sql);
} else {
  dotenv.config();
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const { pool } = await import("../src/db/client.js");
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SET LOCAL lock_timeout = '2s'; SET LOCAL statement_timeout = '5min'");
    await client.query(sql);
    // Statistics for the indexed expression, or the planner may ignore it.
    await client.query("ANALYZE jobs");
    const size = await client.query<{ size: string }>("SELECT pg_size_pretty(pg_relation_size('idx_jobs_search_words')) AS size");
    await client.query("COMMIT");
    console.log(`[migrate-search-words] OK: idx_jobs_search_words, ${size.rows[0].size}.`);
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("[migrate-search-words] Failed; transaction rolled back.");
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}
