/**
 * Syncs curated brand/division aliases from data/curated-employer-aliases.json
 * into employer_aliases using (atsType, atsRef) -> employer_sources lookup.
 *
 *   npx tsx scripts/sync-employer-aliases.ts --dry-run
 *   npx tsx scripts/sync-employer-aliases.ts --execute --allow-remote-db
 *
 * Dry-run by default (READ ONLY transaction): never overwrites an existing
 * alias mapped to another employer (`conflict_skipped`). On `--execute`,
 * inserts missing aliases idempotently and runs `supersedeCopies()` if any
 * new alias was added.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { z } from "zod";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { companyKey, isPlaceholderKey } from "../src/direct/discovery/company-key.js";
import { DIRECT_ATS_TYPES } from "../src/direct/types.js";

dotenv.config();

const CuratedAliasEntry = z.object({
  atsType: z.enum(DIRECT_ATS_TYPES),
  atsRef: z.string().min(1).max(200),
  aliases: z.array(z.string().min(1).max(200)).min(1)
});

const CuratedAliasesFile = z.object({
  employers: z.array(CuratedAliasEntry).min(1)
});

async function main() {
  const execute = process.argv.includes("--execute") && !process.argv.includes("--dry-run");
  if (execute || process.argv.includes("--allow-remote-db")) {
    assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  }

  const raw = JSON.parse(
    await readFile(new URL("../data/curated-employer-aliases.json", import.meta.url), "utf8")
  );
  const parsed = CuratedAliasesFile.parse(raw);

  const keyOwner = new Map<string, string>();
  const resolvedEntries = parsed.employers.map((entry) => {
    const keys: { alias: string; key: string }[] = [];
    const seen = new Set<string>();
    for (const alias of entry.aliases) {
      const key = companyKey(alias);
      if (!key || isPlaceholderKey(key) || seen.has(key)) continue;
      seen.add(key);
      const boardLabel = `${entry.atsType}:${entry.atsRef}`;
      const prevOwner = keyOwner.get(key);
      if (prevOwner && prevOwner !== boardLabel) {
        throw new Error(`Clave duplicada en JSON curado (${key}): ${prevOwner} vs ${boardLabel}`);
      }
      keyOwner.set(key, boardLabel);
      keys.push({ alias, key });
    }
    return { atsType: entry.atsType, atsRef: entry.atsRef, keys };
  });

  if (!process.env.DATABASE_URL) {
    console.log(
      `[sync-aliases] --dry-run (sin DB): ${resolvedEntries.length} tableros curados, ${keyOwner.size} claves válidas.`
    );
    return;
  }

  const { pool } = await import("../src/db/client.js");
  const { supersedeCopies } = await import("../src/db/direct-projection-repository.js");

  let boardsMatched = 0;
  let missingBoard = 0;
  let alreadyMapped = 0;
  let conflicts = 0;
  let toInsertCount = 0;
  let inserted = 0;

  try {
    const toInsert: { employerId: string; slug: string; key: string; alias: string }[] = [];

    const client = await pool.connect();
    try {
      await client.query("BEGIN READ ONLY");
      for (const entry of resolvedEntries) {
        const boardRes = await client.query<{ employer_id: string; slug: string; display_name: string }>(
          `SELECT e.id AS employer_id, e.slug, e.display_name
             FROM employer_sources s
             JOIN employers e ON e.id = s.employer_id
            WHERE s.ats_type = $1 AND lower(s.ats_ref) = lower($2)
            LIMIT 1`,
          [entry.atsType, entry.atsRef]
        );
        if (!boardRes.rows[0]) {
          missingBoard++;
          console.log(`  missing_board    ${entry.atsType}:${entry.atsRef}`);
          continue;
        }
        boardsMatched++;
        const employer = boardRes.rows[0];
        const aliasRes = await client.query<{ company_key: string; employer_id: string; slug: string }>(
          `SELECT a.company_key, a.employer_id, e.slug
             FROM employer_aliases a
             JOIN employers e ON e.id = a.employer_id
            WHERE a.company_key = ANY($1::text[])`,
          [entry.keys.map((item) => item.key)]
        );
        const existingByKey = new Map(aliasRes.rows.map((row) => [row.company_key, row]));

        for (const item of entry.keys) {
          const existing = existingByKey.get(item.key);
          if (!existing) {
            toInsert.push({ employerId: employer.employer_id, slug: employer.slug, key: item.key, alias: item.alias });
            toInsertCount++;
            console.log(`  to_insert        ${employer.slug.padEnd(32)} <- "${item.alias}" (${item.key})`);
          } else if (existing.employer_id === employer.employer_id) {
            alreadyMapped++;
          } else {
            conflicts++;
            console.log(
              `  conflict_skipped ${employer.slug.padEnd(32)} <- "${item.alias}" (${item.key}) ya pertenece a ${existing.slug}`
            );
          }
        }
      }
      await client.query("COMMIT");
    } catch (error) {
      await client.query("ROLLBACK").catch(() => undefined);
      throw error;
    } finally {
      client.release();
    }

    if (execute && toInsert.length > 0) {
      const insertRes = await pool.query<{ company_key: string }>(
        `INSERT INTO employer_aliases (company_key, employer_id)
         SELECT r.company_key, r.employer_id
           FROM unnest($1::text[], $2::uuid[]) AS r(company_key, employer_id)
         ON CONFLICT (company_key) DO NOTHING
         RETURNING company_key`,
        [toInsert.map((item) => item.key), toInsert.map((item) => item.employerId)]
      );
      inserted = insertRes.rowCount ?? 0;
    }

    let superseded = 0;
    if (execute && inserted > 0) {
      superseded = await supersedeCopies();
    }

    console.log(
      `\n[sync-aliases] ${execute ? "execute" : "dry-run"} OK — boardsMatched=${boardsMatched} missingBoard=${missingBoard} ` +
        `alreadyMapped=${alreadyMapped} ${execute ? `inserted=${inserted}` : `wouldInsert=${toInsertCount}`} conflicts=${conflicts}` +
        (execute ? ` superseded=${superseded}` : "")
    );
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[sync-aliases] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
