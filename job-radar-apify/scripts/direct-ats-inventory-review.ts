/**
 * Human review and rollback of the ATS inventory probe, phase I2
 * (openspec/changes/ats-inventory-co-2026-11, design §8; ADR 0006 §13).
 *
 *   npx tsx scripts/direct-ats-inventory-review.ts list [--status ambiguous,agency] [--limit 100]
 *       Read-only: rows waiting for a person, most Colombian postings first.
 *   npx tsx scripts/direct-ats-inventory-review.ts approve <ats_type:ats_ref> [--dry-run]
 *       A person states the employer's name for an `ambiguous` board (an ATS
 *       that declares none: Ashby, Lever…). The board is listed again now and
 *       must be complete with ≥ 1 live Colombian posting; agency, generic and
 *       placeholder names are refused; insert-only with the same conflict
 *       checks as the automatic path.
 *   npx tsx scripts/direct-ats-inventory-review.ts revert <ats_type:ats_ref | all> [--dry-run]
 *       Rollback: boards the inventory enabled are switched off and become
 *       `ambiguous` with the reason. Nothing is deleted.
 *   npx tsx scripts/direct-ats-inventory-review.ts approve-curated [--limit 300] [--max-enable 100] [--deadline-min 12] [--ats <csv>] [--execute] [--allow-remote-db]
 *       Dry-run by default: validates ambiguous/error/pending boards that appear in
 *       data/verified-official-portals-co.json using their verified companyName,
 *       re-lists live, and promotes non-conflicting CO boards when --execute is passed.
 *
 * The employer name (approve) and the reason (approve, revert, approve-curated) come from the
 * REVIEW_NAME and REVIEW_NOTE environment variables, so a workflow input is
 * never interpolated into a shell command. Local database only unless
 * --allow-remote-db.
 */
import dotenv from "dotenv";
import { readFile } from "node:fs/promises";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { boundedGet } from "../src/direct/http.js";
import { parseAgencyKeys } from "../src/direct/discovery/candidates.js";
import { companyKey } from "../src/direct/discovery/company-key.js";
import { canonicalStoredRef, inventoryKey } from "../src/direct/discovery/inventory.js";
import { conflictOf, DUE_STATUSES, nextProbeDays, readBoard, reviewVerdict } from "../src/direct/discovery/inventory-probe.js";
import { WORKDAY_POD_PAUSE_MS, workdayPodOf } from "../src/direct/tick.js";
import { DIRECT_ATS_TYPES } from "../src/direct/types.js";

dotenv.config();

const VALUE_FLAGS = ["--status", "--limit", "--max-enable", "--deadline-min", "--ats"];
const CURATED_CONCURRENCY = 3;

function argValue(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

function boundedInt(name: string, fallback: number, min: number, max: number): number {
  const value = Number(argValue(name) ?? fallback);
  return Number.isInteger(value) ? Math.min(Math.max(value, min), max) : fallback;
}

function parseBoard(value: string | undefined): { atsType: string; atsRef: string } {
  const [atsType, ...rest] = (value ?? "").split(":");
  const atsRef = rest.join(":");
  if (!(DIRECT_ATS_TYPES as readonly string[]).includes(atsType) || !/^[A-Za-z0-9][A-Za-z0-9._@/-]{0,199}$/.test(atsRef)) {
    throw new Error("Tablero inválido: usa <ats_type:ats_ref> de un ATS con conector.");
  }
  return { atsType, atsRef };
}

function note(): string {
  const value = (process.env.REVIEW_NOTE ?? "").trim();
  if (value.length < 3) throw new Error("Falta el motivo (REVIEW_NOTE).");
  return value.slice(0, 200);
}

async function main() {
  const args = process.argv.slice(2).filter((arg, index, all) => !arg.startsWith("--") && !(index > 0 && VALUE_FLAGS.includes(all[index - 1])));
  const [command, target] = args;
  const dryRun = process.argv.includes("--dry-run");
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const repo = await import("../src/db/direct-inventory-repository.js");
  const { pool } = await import("../src/db/client.js");
  try {
    if (command === "list") {
      const statuses = (argValue("--status") ?? "ambiguous").split(",");
      const rows = await repo.listInventoryForReview(statuses, Math.min(Math.max(Number(argValue("--limit") ?? 100) || 100, 1), 1000));
      for (const row of rows) {
        const stats = row.colombiaCount === null ? "" : `${row.colombiaCount}/${row.totalCount} CO`;
        console.log(`${`${row.atsType}:${row.atsRef}`.slice(0, 48).padEnd(49)}${row.status.padEnd(11)}${stats.padEnd(12)}${(row.declaredName ?? "—").slice(0, 32).padEnd(33)}${row.reason ?? ""}`);
      }
      console.log(`\n${rows.length} tableros (${statuses.join(", ")}).`);
      return;
    }

    if (command === "approve") {
      const board = parseBoard(target);
      const name = (process.env.REVIEW_NAME ?? "").trim();
      if (!name) throw new Error("Falta el nombre de la empresa (REVIEW_NAME).");
      const row = await repo.getInventoryBoard(board.atsType, board.atsRef);
      if (!row) throw new Error("Ese tablero no está en el inventario: no se aprueba a ciegas.");
      if (row.status !== "ambiguous") throw new Error(`Solo se aprueban tableros ambiguous; este está en ${row.status}.`);
      const agencyKeys = parseAgencyKeys(JSON.parse(await readFile(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8")));
      const verdict = reviewVerdict(name, await readBoard(row, boundedGet, new Date()), agencyKeys);
      if (verdict.status === "refused") throw new Error(`No se aprueba: ${verdict.reason}.`);
      const reason = `${verdict.reason} (${note()})`;
      const context = await repo.readOnly((query) => repo.enablementContext(query, row, verdict));
      const conflict = conflictOf(context, verdict.companyKey, false);
      if (conflict) throw new Error(`Conflicto (${conflict.status}), no se escribió nada: ${conflict.reason}.`);
      if (dryRun) return console.log(`--dry-run: se habilitaría ${board.atsType}:${row.atsRef} como "${verdict.declaredName}" (${verdict.colombiaCount} vacantes CO). Nada se escribió.`);
      const result = await repo.promoteInventoryBoard(row, { ...verdict, reason }, ["ambiguous"]);
      if (result.kind === "conflict") throw new Error(`Conflicto (${result.status}), no se escribió nada: ${result.reason}.`);
      return console.log(`Habilitado: ${board.atsType}:${row.atsRef} como "${verdict.declaredName}" (${verdict.colombiaCount} vacantes CO). Lo lee el próximo tick.`);
    }

    if (command === "revert") {
      const board = target === "all" ? null : parseBoard(target);
      const reason = note();
      const result = await repo.revertInventoryBoards(board, reason, dryRun);
      console.log(
        `${dryRun ? "--dry-run: se apagarían" : "Apagados"} ${result.boards.length} tableros habilitados por el inventario` +
          `${result.boards.length ? `: ${result.boards.join(", ")}` : ""}.${dryRun ? " Nada se escribió." : ` Motivo: ${reason}.`}`
      );
      return;
    }

    if (command === "approve-curated") {
      const execute = process.argv.includes("--execute") && !dryRun;
      const limit = boundedInt("--limit", 300, 1, 1000);
      const maxEnable = boundedInt("--max-enable", 100, 0, 500);
      const deadlineAt = Date.now() + boundedInt("--deadline-min", 12, 1, 18) * 60_000;
      const atsRaw = argValue("--ats");
      const atsFilter = atsRaw
        ? new Set(
            atsRaw
              .split(",")
              .map((item) => item.trim().toLowerCase())
              .filter(Boolean)
          )
        : null;
      if (atsFilter) {
        const valid = new Set<string>(DIRECT_ATS_TYPES);
        for (const item of atsFilter) {
          if (!valid.has(item)) throw new Error(`ATS inválido en --ats: ${item}`);
        }
      }
      const reasonNote = note();
      const [portalsRaw, agenciesRaw] = await Promise.all([
        readFile(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8"),
        readFile(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8")
      ]);
      const agencyKeys = parseAgencyKeys(JSON.parse(agenciesRaw));
      const parsedPortals = JSON.parse(portalsRaw) as {
        portals: Array<{ companyName: string; atsType: string | null; atsRef: string | null; mode: string }>;
      };
      const curatedMap = new Map<string, { atsType: string; atsRef: string; companyName: string }>();
      for (const entry of parsedPortals.portals) {
        if (entry.mode !== "connector" || !entry.atsType || !entry.atsRef) continue;
        const key = companyKey(entry.companyName);
        if (!key || agencyKeys.has(key)) continue;
        const canonical = canonicalStoredRef(entry.atsType, entry.atsRef);
        if (!canonical || !canonical.supported) continue;
        if (atsFilter && !atsFilter.has(canonical.atsType)) continue;
        const mapKey = inventoryKey(canonical.atsType, canonical.atsRef);
        if (!curatedMap.has(mapKey)) {
          curatedMap.set(mapKey, { atsType: canonical.atsType, atsRef: canonical.atsRef, companyName: entry.companyName.trim() });
        }
      }
      const includeNoColombia = process.argv.includes("--include-no-colombia");
      const allowedStatuses = includeNoColombia
        ? ["ambiguous", "blocked", "error", "pending", "no_colombia"]
        : ["ambiguous", "blocked", "error", "pending"];
      const candidates = await repo.listCuratedInventoryRows(
        [...curatedMap.values()].map((item) => ({ atsType: item.atsType, atsRef: item.atsRef })),
        allowedStatuses,
        limit
      );
      const owned = await repo.ownedBoardKeys();
      console.log(
        `[approve-curated] ${candidates.length} candidatos curados en revisión (tope ${limit}; habilitaciones máx. ${maxEnable}).` +
          (execute ? "" : " Dry-run: no se escribe nada (enabled* = se habilitaría).")
      );

      let probed = 0;
      let enabled = 0;
      let deferred = 0;
      let ownedCount = 0;
      let refused = 0;
      let conflicts = 0;
      let stoppedByDeadline = false;
      const claimed = new Set<string>();
      const podChains = new Map<string, { chain: Promise<void>; lastFinishedAt: number }>();
      let queue: Promise<unknown> = Promise.resolve();
      const exclusive = (task: () => Promise<void>): Promise<void> => {
        const run = queue.then(task);
        queue = run.catch(() => undefined);
        return run;
      };

      let next = 0;
      await Promise.all(
        Array.from({ length: Math.max(1, Math.min(CURATED_CONCURRENCY, candidates.length)) }, async () => {
          while (next < candidates.length) {
            if (Date.now() >= deadlineAt) {
              stoppedByDeadline = true;
              return;
            }
            const row = candidates[next++];
            probed++;
            const key = inventoryKey(row.atsType, row.atsRef);
            if (owned.has(key)) {
              ownedCount++;
              console.log(`  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}owned       ya pertenece a employer_sources`);
              continue;
            }
            const curatedName = curatedMap.get(key)?.companyName;
            if (!curatedName) {
              refused++;
              continue;
            }
            const pod = workdayPodOf(row);
            let boardRead;
            if (pod) {
              let state = podChains.get(pod);
              if (!state) {
                state = { chain: Promise.resolve(), lastFinishedAt: 0 };
                podChains.set(pod, state);
              }
              const currentState = state;
              const readPromise = currentState.chain.then(async () => {
                if (currentState.lastFinishedAt > 0) {
                  const remainingMs = WORKDAY_POD_PAUSE_MS - (Date.now() - currentState.lastFinishedAt);
                  if (remainingMs > 0) await new Promise((resolve) => setTimeout(resolve, remainingMs));
                }
                const res = await readBoard(row, boundedGet, new Date());
                currentState.lastFinishedAt = Date.now();
                return res;
              });
              currentState.chain = readPromise.then(() => undefined, () => undefined);
              boardRead = await readPromise;
            } else {
              boardRead = await readBoard(row, boundedGet, new Date());
            }
            const verdict = reviewVerdict(curatedName, boardRead, agencyKeys);
            if (verdict.status === "refused") {
              refused++;
              if (execute && (DUE_STATUSES as readonly string[]).includes(row.status)) {
                const probeStatus = boardRead.kind === "failed" ? boardRead.status : "no_colombia";
                const notFound = boardRead.kind === "failed" ? boardRead.notFound : false;
                await repo
                  .recordInventoryProbe(row, {
                    status: probeStatus,
                    reason: verdict.reason,
                    declaredName: curatedName,
                    colombiaCount: boardRead.kind === "listed" ? boardRead.colombiaCount : null,
                    totalCount: boardRead.kind === "listed" ? boardRead.totalCount : null,
                    nextProbeDays: nextProbeDays(probeStatus, row.probeAttempts, notFound)
                  })
                  .catch(() => false);
              }
              console.log(`  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}refused     ${curatedName.slice(0, 28).padEnd(29)}${verdict.reason}`);
              continue;
            }
            await exclusive(async () => {
              const claim = `${verdict.companyKey}:${row.atsType}`;
              const context = await repo.readOnly((query) => repo.enablementContext(query, row, verdict));
              const conflict = conflictOf(context, verdict.companyKey, claimed.has(claim));
              if (conflict) {
                conflicts++;
                console.log(`  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}conflict    ${curatedName.slice(0, 28).padEnd(29)}${conflict.reason}`);
                return;
              }
              if (enabled >= maxEnable) {
                deferred++;
                console.log(`  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}deferred    ${curatedName.slice(0, 28).padEnd(29)}tope --max-enable alcanzado`);
                return;
              }
              if (execute) {
                const reason = `${verdict.reason} (${reasonNote})`;
                const outcome = await repo.promoteInventoryBoard(row, { ...verdict, reason }, allowedStatuses);
                if (outcome.kind === "conflict") {
                  conflicts++;
                  console.log(`  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}conflict    ${curatedName.slice(0, 28).padEnd(29)}${outcome.reason}`);
                  return;
                }
              }
              claimed.add(claim);
              enabled++;
              console.log(
                `  ${`${row.atsType}:${row.atsRef}`.padEnd(49)}${(execute ? "enabled" : "enabled*").padEnd(12)}${verdict.colombiaCount}/${verdict.totalCount} CO   ${verdict.declaredName}`
              );
            });
          }
        })
      );
      console.log(
        `\n[approve-curated] probed=${probed} ${execute ? "enabled" : "wouldEnable"}=${enabled} deferred=${deferred} ` +
          `refused=${refused} conflicts=${conflicts} owned=${ownedCount}` +
          (stoppedByDeadline ? ` (detenido por plazo; restantes=${candidates.length - next})` : "")
      );
      return;
    }

    throw new Error("Uso: list [--status s1,s2] | approve <ats:ref> | revert <ats:ref|all> | approve-curated  (REVIEW_NAME / REVIEW_NOTE por entorno)");
  } finally {
    await pool.end();
  }
}

main().catch((error) => {
  console.error("[ats-inventory-review] Falló:", (error as Error)?.message || error);
  process.exit(1);
});
