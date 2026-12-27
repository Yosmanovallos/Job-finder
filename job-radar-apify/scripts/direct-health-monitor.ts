/**
 * Phase F8 — Read-only coverage & cadence SLO health monitor for official employers.
 *
 *   npx tsx scripts/direct-health-monitor.ts [--input-json health-snapshot.json] [--json] [--fail-on-critical]
 *
 * Never writes to the database. Without `--input-json`, runs offline over the
 * curated catalog (`data/verified-official-portals-co.json`) unless local or
 * `--allow-remote-db` PostgreSQL access is explicitly enabled (`READ ONLY`).
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import {
  evaluateDirectCoverageHealth,
  type CoverageHealthInput,
  type ProviderObservation
} from "../src/direct/health-monitor.js";

dotenv.config();

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

async function main() {
  const inputFile = argValue("--input-json");
  const jsonOutput = process.argv.includes("--json");
  const failOnCritical = process.argv.includes("--fail-on-critical");

  const catalogRaw = JSON.parse(
    await readFile(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8")
  ) as { stats?: { connector?: number } };
  const supportedConnectorsTotal = catalogRaw.stats?.connector ?? 0;

  let snapshot: CoverageHealthInput;
  if (inputFile) {
    const parsed = JSON.parse(await readFile(inputFile, "utf8")) as CoverageHealthInput;
    snapshot = {
      ...parsed,
      catalog: parsed.catalog ?? {
        supportedConnectorsTotal,
        trackedInProdOrInventory: supportedConnectorsTotal
      }
    };
  } else if (process.env.DATABASE_URL && process.argv.includes("--allow-remote-db")) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
    const { pool } = await import("../src/db/client.js");
    const { readOnly } = await import("../src/db/direct-inventory-repository.js");
    try {
      snapshot = await readOnly(async (query) => {
        const boardsRes = await query<{
          enabled_total: number;
          stale_6h: number;
          never_ok: number;
        }>(
          `SELECT COUNT(*)::int AS enabled_total,
                  COUNT(*) FILTER (WHERE last_ok_at IS NOT NULL AND last_ok_at < NOW() - INTERVAL '6 hours')::int AS stale_6h,
                  COUNT(*) FILTER (WHERE last_ok_at IS NULL)::int AS never_ok
             FROM employer_sources
            WHERE enabled = TRUE`
        );
        const provRes = await query<{
          ats_type: string;
          attempts: number;
          failures: number;
          http_429: number;
        }>(
          `SELECT ats_type,
                  COUNT(*)::int AS attempts,
                  COUNT(*) FILTER (WHERE consecutive_failures > 0)::int AS failures,
                  COUNT(*) FILTER (WHERE last_error LIKE '%429%')::int AS http_429
             FROM employer_sources
            WHERE enabled = TRUE AND last_attempt_at >= NOW() - INTERVAL '24 hours'
            GROUP BY ats_type`
        );
        const row = boardsRes.rows[0] ?? { enabled_total: 0, stale_6h: 0, never_ok: 0 };
        const providers: ProviderObservation[] = provRes.rows.map((r) => ({
          atsType: r.ats_type,
          attempts: r.attempts,
          failures: r.failures,
          http429Count: r.http_429
        }));
        return {
          tickRunTimestamps: [new Date().toISOString()],
          providers,
          boards: {
            enabledTotal: row.enabled_total,
            staleOver6hCount: row.stale_6h,
            neverSucceededCount: row.never_ok
          },
          catalog: {
            supportedConnectorsTotal,
            trackedInProdOrInventory: supportedConnectorsTotal
          }
        };
      });
    } finally {
      await pool.end();
    }
  } else {
    snapshot = {
      tickRunTimestamps: [new Date().toISOString()],
      providers: [],
      boards: { enabledTotal: 0, staleOver6hCount: 0, neverSucceededCount: 0 },
      catalog: {
        supportedConnectorsTotal,
        trackedInProdOrInventory: supportedConnectorsTotal
      }
    };
  }

  const report = evaluateDirectCoverageHealth(snapshot);
  if (jsonOutput) {
    console.log(JSON.stringify(report));
  } else {
    console.log(
      `[direct:health] status=${report.status} · runs=${report.cadence.runsObserved} · ` +
        `maxGapMin=${report.cadence.maxGapMinutes ?? "n/a"} · enabledBoards=${report.boards.enabledTotal} · ` +
        `stale6h=${report.boards.staleOver6hCount} · neverOk=${report.boards.neverSucceededCount} · ` +
        `supportedCatalogConnectors=${report.catalog.supportedConnectorsTotal} · alerts=${report.alerts.length}`
    );
    for (const alert of report.alerts) {
      console.log(
        `  [${alert.severity.toUpperCase()}] ${alert.code} (${alert.provider}): observed=${alert.observedValue} threshold=${alert.thresholdValue}`
      );
    }
  }

  if (failOnCritical && report.status === "critical") {
    process.exit(1);
  }
}

main().catch((error) => {
  console.error("[direct:health] Failed:", (error as Error)?.message || error);
  process.exit(1);
});
