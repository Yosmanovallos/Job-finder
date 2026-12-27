import { open, readFile, realpath, stat } from "node:fs/promises";
import { dirname, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { assertDirectDatabaseAllowed } from "../src/direct/db-guard.js";
import { parseAgencyKeys } from "../src/direct/discovery/candidates.js";
import { historyFile, summarizeHistory } from "../src/direct/discovery/census-history.js";
import { catalogFile, directoryFile, fromPublic, leadFile, reconcile } from "../src/direct/discovery/employer-census.js";
import { parseCuratedEmployerAliases } from "../src/direct/discovery/employer-identity.js";

async function json(path: string): Promise<unknown> {
  if ((await stat(path)).size > 32 * 1024 * 1024) throw new Error("Oversize input");
  return JSON.parse((await readFile(path, "utf8")).replace(/^\uFEFF/, ""));
}

async function snapshot(folder: string) {
  const load = async (file: string) => directoryFile.parse(await json(join(folder, file)));
  return { candidates: fromPublic(await load("global.json"), await load("co.json"), await load("oficial.json")), boards: null };
}

async function database() {
  assertDirectDatabaseAllowed(process.env.DATABASE_URL, process.argv);
  const { readCensus } = await import("../src/direct/discovery/read-census.js");
  const { pool } = await import("../src/db/client.js");
  try {
    return await readCensus(pool);
  } finally {
    await pool.end();
  }
}

async function main() {
  const { values } = parseArgs({ options: {
    history: { type: "string" }, snapshot: { type: "string" }, database: { type: "boolean" }, out: { type: "string" },
    "dry-run": { type: "boolean" }, "allow-remote-db": { type: "boolean" }
  } });
  if (Boolean(values.snapshot) === Boolean(values.database) || (values.snapshot && values["allow-remote-db"])) {
    throw new Error("Select one input");
  }
  const catalog = catalogFile.parse(await json("data/verified-official-portals-co.json"));
  const history = values.history ? summarizeHistory(historyFile.parse(await json(values.history)), catalog.portals) : null;
  const { candidates, boards } = values.snapshot ? await snapshot(values.snapshot) : await database();
  const leads = leadFile.parse(await json("data/employer-census-leads.json"));
  const agencyKeys = parseAgencyKeys(await json("data/direct-discovery-agencies.json"));
  const curatedAliases = parseCuratedEmployerAliases(await json("data/curated-employer-aliases.json"), agencyKeys);
  const report = reconcile(candidates, catalog.portals, boards, leads, curatedAliases);
  const source = values.snapshot ? "public_snapshot" : "database_co";
  if (values.out && !values["dry-run"]) {
    const path = resolve(values.out);
    const parent = relative(await realpath(".."), await realpath(dirname(path)));
    if (!path.endsWith(".json") || !(parent === ".." || parent.startsWith(".." + sep))) {
      throw new Error("Use an external JSON path");
    }
    const file = await open(path, "wx", 0o600);
    try {
      await file.writeFile(JSON.stringify({ source, ...report, history }));
    } finally {
      await file.close();
    }
  }
  console.log(JSON.stringify({ source, ...report.summary, history: history?.summary ?? null }));
}

main().catch(() => {
  console.error("Censo fallido. Revise origen, límites, permisos y destino JSON nuevo fuera del repositorio.");
  process.exitCode = 1;
});
