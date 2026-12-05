/**
 * Read-only report of the B2B M2 counters (employer_daily_stats).
 * Prints, per country, the top companies, cities and categories by
 * posting views, clicks to apply and company-page views. Writes nothing.
 *
 *   npx tsx scripts/employer-stats-report.ts --days 30 --limit 15 --allow-remote-db
 */
import dotenv from "dotenv";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

function numberArg(name: string, fallback: number, max: number): number {
  const index = process.argv.indexOf(name);
  const value = index >= 0 ? Number(process.argv[index + 1]) : fallback;
  return Number.isInteger(value) && value > 0 ? Math.min(value, max) : fallback;
}

async function main() {
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const days = numberArg("--days", 30, 366);
  const limit = numberArg("--limit", 15, 100);
  const { pool } = await import("../src/db/client.js");
  const { readStatsSummary } = await import("../src/db/employer-stats-repository.js");
  try {
    for (const country of ["CO", "VE"] as const) {
      const rows = await readStatsSummary(country, days, limit);
      console.log(`\n=== ${country} · últimos ${days} días ===`);
      if (rows.length === 0) {
        console.log("(sin datos todavía)");
        continue;
      }
      let current = "";
      for (const row of rows) {
        const group = `${row.dim_type} · ${row.metric}`;
        if (group !== current) {
          current = group;
          console.log(`\n-- ${group}`);
        }
        console.log(`${String(row.total).padStart(8)}  ${row.dim_key}`);
      }
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[employer-stats-report] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
