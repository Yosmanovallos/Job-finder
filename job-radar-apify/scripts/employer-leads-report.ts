/**
 * Read-only list of recent /para-empresas leads WITHOUT personal data:
 * date, company, interest, status and the e-mail's domain only. Full rows
 * (name, e-mail, phone) are read in Supabase, never printed in CI logs.
 *
 *   npx tsx scripts/employer-leads-report.ts --days 30 --allow-remote-db
 */
import dotenv from "dotenv";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

async function main() {
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const index = process.argv.indexOf("--days");
  const parsed = index >= 0 ? Number(process.argv[index + 1]) : 30;
  const days = Number.isInteger(parsed) && parsed > 0 ? Math.min(parsed, 366) : 30;
  const { pool } = await import("../src/db/client.js");
  const { listLeadSummaries } = await import("../src/db/employer-leads-repository.js");
  try {
    const rows = await listLeadSummaries(days, 200);
    console.log(`[employer-leads] ${rows.length} contacto(s) en los últimos ${days} días.`);
    for (const row of rows) {
      console.log(`${row.created_at.toISOString().slice(0, 16)}  ${row.status.padEnd(9)}  ${row.interest.padEnd(14)}  ${row.company}  (@${row.email_domain})`);
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[employer-leads-report] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
