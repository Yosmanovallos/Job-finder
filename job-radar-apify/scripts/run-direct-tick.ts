/**
 * Official-vacancy tick (docs/adr/0006-direct-employers.md): reads each due
 * employer board from its public ATS API, stores the live Colombian postings
 * in direct_jobs, closes postings missing from 2 complete listings, purges
 * closed rows. Never writes `jobs`. Never imported by the web server.
 *
 *   npx tsx scripts/run-direct-tick.ts --dry-run [--employer slug] [--include-disabled]
 *       Reads the boards listed in the seed file, prints what WOULD be stored.
 *       No database at all.
 *   npx tsx scripts/run-direct-tick.ts [--employer slug] [--limit N] [--deadline-min M] [--force]
 *       Local database only (see src/direct/db-guard.ts); --force ignores the
 *       per-board interval.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { listBoard } from "../src/direct/connectors.js";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { boundedGet } from "../src/direct/http.js";
import { selectColombianPostings } from "../src/direct/ingest.js";
import { parseEmployerSeed } from "../src/direct/seed.js";
import { DETAIL_BUDGET, MIN_INTERVAL_HOURS, type SourceReport } from "../src/direct/tick.js";

dotenv.config();

// Boards per run. The real bound is the deadline (--deadline-min): a run
// stops starting boards once it passes, and the rest wait for the next hourly
// run, oldest first.
const DEFAULT_LIMIT = 50;
const MAX_LIMIT = 1000;
const DEFAULT_DEADLINE_MIN = 14;

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function parseShard(raw: string | undefined): { index: number; total: number } | undefined {
  if (!raw) return undefined;
  const match = /^(\d+)\/(\d+)$/.exec(raw.trim());
  if (!match) {
    throw new Error(`[direct-tick] --shard inválido (${raw}); formato esperado i/N (p. ej. 0/2).`);
  }
  const index = Number(match[1]);
  const total = Number(match[2]);
  if (!Number.isInteger(index) || !Number.isInteger(total) || total < 1 || index < 0 || index >= total) {
    throw new Error(`[direct-tick] --shard fuera de rango (${raw}).`);
  }
  return { index, total };
}

async function dryRun(employerSlug: string | undefined): Promise<void> {
  const seeds = parseEmployerSeed(
    JSON.parse(await readFile(new URL("../data/direct-employers.seed.json", import.meta.url), "utf8"))
  );
  const includeDisabled = process.argv.includes("--include-disabled");
  let total = 0;
  let deferred = 0;
  const started = Date.now();
  for (const seed of seeds) {
    if (employerSlug && seed.slug !== employerSlug) continue;
    for (const source of seed.sources) {
      if (!source.enabled && !includeDisabled) continue;
      // Same detail budget as a first real read (nothing known yet).
      const boardStarted = Date.now();
      const listing = await listBoard(source, boundedGet, { detailBudget: DETAIL_BUDGET });
      const seconds = `${((Date.now() - boardStarted) / 1000).toFixed(1)} s`;
      const board = `${source.atsType}:${source.atsRef}${source.enabled ? "" : " (off)"}`;
      if (listing.kind !== "complete") {
        console.log(`  ${seed.slug.padEnd(16)} ${board.padEnd(32)} ${listing.kind}: ${listing.detail} (${seconds})`);
        continue;
      }
      deferred += listing.deferred ?? 0;
      const { postings, stats } = selectColombianPostings(listing.postings);
      total += postings.length;
      console.log(
        `  ${seed.slug.padEnd(16)} ${board.padEnd(32)} tablero ${String(stats.boardTotal).padStart(4)} · ` +
          `Colombia vigentes ${String(stats.kept).padStart(3)} · fuera de Colombia ${stats.notColombia} · >30 días/vencidas ${stats.stale}` +
          `${listing.deferred ? ` · diferidas ${listing.deferred}` : ""} (${seconds})`
      );
      for (const posting of postings.slice(0, 2)) {
        console.log(
          `      - ${posting.title} | ${posting.city ?? posting.locationRaw} | ${posting.workplace ?? "modalidad no indicada"} | ` +
            `${posting.publishedAt?.slice(0, 10) ?? "fecha no indicada"}`
        );
      }
    }
  }
  console.log(
    `[direct-tick] --dry-run: ${total} vacantes oficiales vigentes en Colombia en la primera lectura` +
      `${deferred ? ` (+${deferred} nuevas que esperan su detalle a la siguiente)` : ""}; ${((Date.now() - started) / 1000).toFixed(0)} s en total, en serie. No se escribió nada.`
  );
}

function printReports(reports: SourceReport[], purged: number): void {
  let inserted = 0;
  let closed = 0;
  for (const report of reports.sort((a, b) => a.employer.localeCompare(b.employer))) {
    inserted += report.saved?.inserted ?? 0;
    closed += report.saved?.closed ?? 0;
    const saved = report.saved
      ? `+${report.saved.inserted} nuevas · ${report.saved.updated} vistas · ${report.saved.markedMissing} ausentes · ${report.saved.closed} cerradas`
      : "";
    console.log(
      `  ${report.employer.padEnd(16)} ${report.board.padEnd(28)} ${report.status.padEnd(9)} ` +
        `${report.stats ? `CO ${report.stats.kept}/${report.stats.boardTotal} · ` : ""}${saved}${report.detail ? ` · ${report.detail}` : ""}`
    );
  }
  const failed = reports.filter((report) => report.status === "error" || report.status === "not_found").length;
  const notModified = reports.filter((report) => report.status === "not_modified").length;
  const cacheNote = notModified > 0 ? `, ${notModified} sin cambios (304)` : "";
  console.log(
    `[direct-tick] OK — ${reports.length} tableros (${failed} con falla${cacheNote}), ${inserted} vacantes nuevas, ` +
      `${closed} cerradas, ${purged} purgadas.`
  );
}

async function main() {
  const employerSlug = argValue("--employer");
  if (process.argv.includes("--dry-run")) return dryRun(employerSlug);

  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const limit = Math.min(Math.max(Number(argValue("--limit") ?? DEFAULT_LIMIT) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  const { pool } = await import("../src/db/client.js");
  const repository = await import("../src/db/direct-repository.js");
  const { runDirectTick } = await import("../src/direct/tick.js");
  try {
    // A scheduled run that lands before the migration is a clean no-op.
    const ready = await pool.query(`SELECT to_regclass('public.direct_jobs') IS NOT NULL AS present`);
    if (!ready.rows[0].present) {
      console.log("[direct-tick] Sin migración (falta direct_jobs): no se hace nada. Ver ADR 0006 fase D2.");
      return;
    }
    const projectionOnly = process.argv.includes("--projection-only");
    const skipProjection =
      process.argv.includes("--no-projection") || process.argv.includes("--skip-projection");
    if (!projectionOnly) {
      const shard = parseShard(argValue("--shard"));
      const adaptiveCadence = process.argv.includes("--adaptive-cadence");
      const sources = await repository.pickDueSources({
        limit,
        minIntervalHours: process.argv.includes("--force") ? 0 : MIN_INTERVAL_HOURS,
        employerSlug,
        shard,
        adaptiveCadence
      });
      const deadlineMin = Math.min(Math.max(Number(argValue("--deadline-min") ?? DEFAULT_DEADLINE_MIN) || DEFAULT_DEADLINE_MIN, 1), 18);
      const reports = await runDirectTick(
        sources,
        {
          http: boundedGet,
          saveListing: repository.saveListing,
          recordOutcome: repository.recordSourceOutcome,
          recordNotModified: repository.recordNotModified,
          closeConfirmed: repository.closeConfirmedGone,
          knownIds: repository.knownExternalIds
        },
        new Date(),
        Date.now() + deadlineMin * 60_000
      );
      if (reports.length < sources.length) {
        console.log(`[direct-tick] Plazo de ${deadlineMin} min cumplido: ${sources.length - reports.length} tableros quedan para la próxima corrida.`);
      }
      const purged = await repository.purgeClosedDirectJobs();
      printReports(reports, purged);
    }
    // Phase D4 (ADR 0006 §10): project the live official vacancies into
    // `jobs` and hide their job-board copies — only once the additive
    // migration added the projection columns; before that, a clean no-op.
    const columns = await pool.query(
      `SELECT COUNT(*)::int AS n FROM information_schema.columns
       WHERE table_schema = 'public' AND table_name = 'jobs' AND column_name IN ('direct_job_id', 'superseded_by')`
    );
    if (columns.rows[0].n !== 2) {
      console.log("[direct-tick] Sin columnas de proyección en jobs (falta la migración D4): no se proyecta nada.");
    } else if (skipProjection) {
      console.log("[direct-tick] --skip-projection / --no-projection: no se tocó jobs.");
    } else {
      const { syncProjections } = await import("../src/db/direct-projection-repository.js");
      const projection = await syncProjections();
      console.log(
        `[direct-tick] Proyección en jobs: +${projection.inserted} nuevas · ${projection.updated} actualizadas · ` +
          `${projection.removed} retiradas · ${projection.superseded} copias de bolsas ocultadas · ` +
          `${projection.reverted} copias restauradas${projection.revertSkipped ? ` (${projection.revertSkipped} pospuestas)` : ""}.`
      );
    }
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[direct-tick] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
