/**
 * Imports the curated verified corporate career portals inventory from
 * data/verified-official-portals-co.json into ats_board_inventory.
 *
 *   npx tsx scripts/import-verified-portals-inventory.ts --dry-run
 *   npx tsx scripts/import-verified-portals-inventory.ts --execute --allow-remote-db
 *
 * Dry-run by default: validates refs, skips staffing agencies, and reports counts
 * without touching the database. `--execute` inserts supported non-owned boards
 * idempotently with first_source = 'curated_research' and status = 'pending'.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { canonicalStoredRef, inventoryKey } from "../src/direct/discovery/inventory.js";
import { companyKey } from "../src/lib/company-key.js";

dotenv.config();

const CURATED_SOURCE = "curated_research";

interface PortalInventoryEntry {
  companyName: string;
  atsTechnology: string;
  atsType: string | null;
  atsRef: string | null;
  mode: "connector" | "link_only" | "unsupported";
}

interface ValidatedBoard {
  companyName: string;
  atsType: string;
  atsRef: string;
  refKey: string;
}

async function main() {
  const execute = process.argv.includes("--execute");
  const dryRun = !execute || process.argv.includes("--dry-run");
  if (!dryRun) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  } else if (process.env.DATABASE_URL && process.argv.includes("--allow-remote-db")) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  }

  const [portalsRaw, agenciesRaw] = await Promise.all([
    readFile(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8"),
    readFile(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8")
  ]);

  const parsedPortals = JSON.parse(portalsRaw) as { portals: PortalInventoryEntry[] };
  const parsedAgencies = JSON.parse(agenciesRaw) as { agencies: string[] };
  const agencyKeys = new Set(parsedAgencies.agencies.map((name) => companyKey(name)));

  const byAts: Record<string, number> = {};
  const validBoards = new Map<string, ValidatedBoard>();
  let skippedAgency = 0;
  let skippedInvalidRef = 0;
  let linkOnlyCount = 0;
  let unsupportedCount = 0;

  for (const entry of parsedPortals.portals) {
    const key = companyKey(entry.companyName);
    if (!key || agencyKeys.has(key)) {
      skippedAgency++;
      continue;
    }
    if (entry.mode === "link_only") {
      linkOnlyCount++;
      continue;
    }
    if (entry.mode !== "connector" || !entry.atsType || !entry.atsRef) {
      unsupportedCount++;
      continue;
    }
    const canonical = canonicalStoredRef(entry.atsType, entry.atsRef);
    if (!canonical || !canonical.supported) {
      skippedInvalidRef++;
      continue;
    }
    const mapKey = inventoryKey(canonical.atsType, canonical.atsRef);
    if (!validBoards.has(mapKey)) {
      validBoards.set(mapKey, {
        companyName: entry.companyName,
        atsType: canonical.atsType,
        atsRef: canonical.atsRef,
        refKey: mapKey
      });
      byAts[canonical.atsType] = (byAts[canonical.atsType] ?? 0) + 1;
    }
  }

  console.log(
    `[verified-inventory] Curated JSON: ${validBoards.size} supported connectors, ` +
      `${linkOnlyCount} link_only, ${unsupportedCount} unsupported, ` +
      `${skippedAgency} agency-excluded, ${skippedInvalidRef} invalid refs.`
  );
  console.log("[verified-inventory] Connectors by ATS:", JSON.stringify(byAts));

  const useDb = Boolean(process.env.DATABASE_URL) && (!dryRun || process.argv.includes("--allow-remote-db"));
  if (!useDb) {
    console.log("[verified-inventory] --dry-run (no database write).");
    return;
  }

  const { pool } = await import("../src/db/client.js");
  const { existingInventoryKeys, inventoryTableExists, ownedBoardKeys, readOnly } = await import(
    "../src/db/direct-inventory-repository.js"
  );
  try {
    const present = await inventoryTableExists();
    if (!present) {
      console.log("[verified-inventory] ats_board_inventory table not migrated yet; nothing to do.");
      return;
    }

    const [ownedKeys, existingKeys] = await readOnly(async () =>
      Promise.all([ownedBoardKeys(), existingInventoryKeys()])
    );
    const toInsert = [...validBoards.values()].filter((board) => !ownedKeys.has(board.refKey));
    const alreadyOwned = validBoards.size - toInsert.length;
    const alreadyInventoried = toInsert.filter((board) => existingKeys.has(board.refKey)).length;
    const brandNew = toInsert.length - alreadyInventoried;

    console.log(
      `[verified-inventory] DB check: ${alreadyOwned} already in employer_sources, ` +
        `${alreadyInventoried} already in ats_board_inventory, ${brandNew} brand-new pending boards.`
    );

    if (dryRun) {
      console.log("[verified-inventory] --dry-run (READ ONLY complete; no rows written).");
      return;
    }

    let inserted = 0;
    let sourcesUpdated = 0;
    const batchSize = 500;
    for (let start = 0; start < toInsert.length; start += batchSize) {
      const batch = toInsert.slice(start, start + batchSize);
      const result = await pool.query<{ inserted: boolean }>(
        `INSERT INTO ats_board_inventory (ats_type, ats_ref, first_source, sources, status, declared_name)
         SELECT r.ats_type, r.ats_ref, $4::text, ARRAY[$4::text], 'pending', r.declared_name
         FROM unnest($1::text[], $2::text[], $3::text[]) AS r(ats_type, ats_ref, declared_name)
         ON CONFLICT (ats_type, ref_key) DO UPDATE
           SET sources = CASE
                 WHEN NOT (ats_board_inventory.sources @> ARRAY[$4::text])
                   THEN ARRAY(SELECT DISTINCT unnest(ats_board_inventory.sources || ARRAY[$4::text]) ORDER BY 1)
                 ELSE ats_board_inventory.sources
               END,
               updated_at = NOW()
         WHERE NOT (ats_board_inventory.sources @> ARRAY[$4::text])
         RETURNING (xmax = 0) AS inserted`,
        [
          batch.map((b) => b.atsType),
          batch.map((b) => b.atsRef),
          batch.map((b) => b.companyName.slice(0, 255)),
          CURATED_SOURCE
        ]
      );
      for (const row of result.rows) {
        if (row.inserted) inserted++;
        else sourcesUpdated++;
      }
    }
    console.log(
      `[verified-inventory] --execute OK: +${inserted} new pending boards, ${sourcesUpdated} gained curated_research provenance.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[verified-inventory] Failed:", (error as Error)?.message || error);
  process.exit(1);
});
