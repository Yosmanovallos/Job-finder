/**
 * Phase F6 — Independent discovery of multinationals and off-board employers.
 *
 *   npx tsx scripts/direct-independent-discovery.ts --dry-run
 *   npx tsx scripts/direct-independent-discovery.ts --execute [--allow-remote-db]
 *
 * Dry-run by default: validates `data/independent-multinational-seeds.json`,
 * computes sector and ATS board coverage (offline or against a READ ONLY DB
 * snapshot), and writes nothing. `--execute` idempotently inserts new boards
 * into `ats_board_inventory` (`first_source = 'independent_seed'`) and syncs
 * off-board corporate domain candidates into `employer_discovery`.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { parseAgencyKeys } from "../src/direct/discovery/candidates.js";
import {
  CURATED_INDEPENDENT_SEED_ORIGIN,
  INDEPENDENT_SEED_PROVENANCE,
  parseIndependentSeeds,
  planIndependentDiscovery
} from "../src/direct/discovery/independent-discovery.js";

dotenv.config();

async function main() {
  const execute = process.argv.includes("--execute");
  const dryRun = !execute || process.argv.includes("--dry-run");
  if (!dryRun) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  } else if (process.env.DATABASE_URL && process.argv.includes("--allow-remote-db")) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  }

  const [seedsRaw, agenciesRaw] = await Promise.all([
    readFile(new URL("../data/independent-multinational-seeds.json", import.meta.url), "utf8"),
    readFile(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8")
  ]);

  const agencyKeys = parseAgencyKeys(JSON.parse(agenciesRaw));
  const seeds = parseIndependentSeeds(JSON.parse(seedsRaw), agencyKeys);

  const useDb = Boolean(process.env.DATABASE_URL) && (!dryRun || process.argv.includes("--allow-remote-db"));
  if (!useDb) {
    const offlinePlan = planIndependentDiscovery(seeds);
    console.log(
      `[independent-discovery] Curated seeds: ${offlinePlan.totalSeeds} employers ` +
        `(${offlinePlan.withKnownOrDetectedBoard} with ATS board ref, ${offlinePlan.domainOnlySeeds} corporate-domain-first).`
    );
    console.log("[independent-discovery] By sector:", JSON.stringify(offlinePlan.bySector));
    console.log(
      `[independent-discovery] Offline plan: ${offlinePlan.boards.newSupportedPending.length} supported connector boards, ` +
        `${offlinePlan.boards.newUnsupportedTracked.length} tracked unsupported boards.`
    );
    console.log("[independent-discovery] --dry-run (no database read or write).");
    return;
  }

  const { pool } = await import("../src/db/client.js");
  const invRepo = await import("../src/db/direct-inventory-repository.js");
  const discRepo = await import("../src/db/direct-discovery-repository.js");

  try {
    const hasInventory = await invRepo.inventoryTableExists();
    const [ownedKeys, existingInvKeys, directoryRows] = await invRepo.readOnly(async () =>
      Promise.all([
        invRepo.ownedBoardKeys(),
        hasInventory ? invRepo.existingInventoryKeys() : Promise.resolve(new Set<string>()),
        discRepo.loadDirectoryCandidates(20_000)
      ])
    );
    const inBoardKeys = new Set(directoryRows.map((row) => row.companyKey));
    const plan = planIndependentDiscovery(seeds, {
      ownedBoardKeys: ownedKeys,
      existingInventoryKeys: existingInvKeys,
      inBoardCompanyKeys: inBoardKeys
    });

    console.log(
      `[independent-discovery] Seeds: ${plan.totalSeeds} · already owned: ${plan.boards.alreadyOwned.length} · ` +
        `already inventoried: ${plan.boards.alreadyInventoried.length} · ` +
        `new supported boards: ${plan.boards.newSupportedPending.length} · ` +
        `new tracked unsupported: ${plan.boards.newUnsupportedTracked.length} · ` +
        `off-board employers (0 jobs in boards today): ${plan.offBoardDiscoveryCandidates.length}.`
    );

    if (dryRun) {
      console.log("[independent-discovery] --dry-run (READ ONLY snapshot complete; nothing written).");
      return;
    }

    if (!hasInventory) {
      throw new Error("ats_board_inventory no existe: aplica primero la migración.");
    }

    const toInsert = [...plan.boards.newSupportedPending, ...plan.boards.newUnsupportedTracked];
    let insertedBoards = 0;
    let updatedProvenance = 0;
    if (toInsert.length > 0) {
      const res = await pool.query<{ inserted: boolean }>(
        `INSERT INTO ats_board_inventory (ats_type, ats_ref, first_source, sources, status, declared_name)
         SELECT r.ats_type, r.ats_ref, $5::text, ARRAY[$5::text], r.status, r.declared_name
         FROM unnest($1::text[], $2::text[], $3::text[], $4::text[])
              AS r(ats_type, ats_ref, status, declared_name)
         ON CONFLICT (ats_type, ref_key) DO UPDATE
           SET sources = CASE
                 WHEN NOT (ats_board_inventory.sources @> ARRAY[$5::text])
                   THEN ARRAY(SELECT DISTINCT unnest(ats_board_inventory.sources || ARRAY[$5::text]) ORDER BY 1)
                 ELSE ats_board_inventory.sources
               END,
               updated_at = NOW()
         WHERE NOT (ats_board_inventory.sources @> ARRAY[$5::text])
         RETURNING (xmax = 0) AS inserted`,
        [
          toInsert.map((b) => b.atsType),
          toInsert.map((b) => b.atsRef),
          toInsert.map((b) => b.status),
          toInsert.map((b) => b.companyName.slice(0, 255)),
          INDEPENDENT_SEED_PROVENANCE
        ]
      );
      for (const row of res.rows) {
        if (row.inserted) insertedBoards++;
        else updatedProvenance++;
      }
    }

    // Sync all seed corporate domains & off-board candidates into employer_discovery (insert-only / sticky-safe).
    const seedCandidates = seeds.map((seed) => ({
      companyKey: seed.companyKey,
      companyName: seed.companyName,
      directoryCount: directoryRows.find((r) => r.companyKey === seed.companyKey)?.directoryCount ?? 0,
      websiteDomain: seed.websiteDomain,
      domainOrigin: CURATED_INDEPENDENT_SEED_ORIGIN,
      isAgency: false
    }));
    const synced = await discRepo.syncCandidates(seedCandidates);
    console.log(
      `[independent-discovery] --execute OK: +${insertedBoards} inventory boards (${updatedProvenance} provenance updated) · ` +
        `discovery sync: +${synced.inserted} inserted, ${synced.refreshed} refreshed, ${synced.known} already known.`
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[independent-discovery] Failed:", (error as Error)?.message || error);
  process.exit(1);
});
