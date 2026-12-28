/**
 * Updates the data partner API clients read (src/partner-api/refresh.ts).
 * Runs from .github/workflows/partner-api-refresh.yml. Prints totals only:
 * the logs of this repository are public.
 *
 *   npx tsx scripts/partner-api-refresh.ts --dry-run          full run, then ROLLBACK
 *   npx tsx scripts/partner-api-refresh.ts --allow-remote-db  (production)
 *   --force-daily   rebuild today's market data and daily file
 *   --allow-drop    accept a catalogue under half the previous size
 */
import dotenv from "dotenv";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";

dotenv.config();

async function main() {
  const flags = process.argv.slice(2);
  const unknown = flags.filter((flag) => !["--dry-run", "--allow-remote-db", "--force-daily", "--allow-drop"].includes(flag));
  if (unknown.length) throw new Error(`Opción desconocida: ${unknown.join(", ")}`);
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const { pool } = await import("../src/db/client.js");
  const { refreshPartnerData } = await import("../src/partner-api/refresh.js");
  const started = Date.now();
  const client = await pool.connect();
  try {
    const result = await refreshPartnerData(client, {
      dryRun: flags.includes("--dry-run"),
      forceDaily: flags.includes("--force-daily"),
      allowDrop: flags.includes("--allow-drop")
    });
    console.log(JSON.stringify({ event: "partner_refresh", seconds: Math.round((Date.now() - started) / 1000), ...result }));
  } finally {
    client.release();
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[partner-api-refresh] Falló; los clientes siguen con la última copia buena:", (error as Error)?.message || error);
  process.exit(1);
});
