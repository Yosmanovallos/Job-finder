// Freezes one edition of the monthly labour-market report
// (openspec/changes/adsense-readiness F4) into data/market-reports/.
//
//   npx tsx scripts/build-market-report.ts --dry-run            # print, write nothing
//   npx tsx scripts/build-market-report.ts --write              # CO edition of the current month
//   npx tsx scripts/build-market-report.ts --write --country VE # VE (hub comparisons only)
//   npx tsx scripts/build-market-report.ts --write --cities     # CO city reports of the month
//
// --cities writes data/market-reports/CO-AAAA-MM-ciudades.json, with its own
// cutoff, from the same query and aggregation; it never touches the national
// edition of the month.
//
// One bounded query (the dashboard's canonical projection, light columns, no
// URL/id/description) inside BEGIN READ ONLY with a statement_timeout, then
// pure aggregation (src/lib/market-report.ts). The file holds aggregates
// only: groups under 10 vacancies are suppressed, no URLs, ids or personal
// data. Running it against production is the owner's call; the server never
// runs it and never queries the database for the report.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { pool } from "../src/db/client.js";
import { queryMarketRows } from "../src/db/job-repository.js";
import { buildMarketCityEditions, buildMarketSnapshot, isMarketCityEditions, isMarketSnapshot } from "../src/lib/market-report.js";

const STATEMENT_TIMEOUT_MS = 60_000;
const args = process.argv.slice(2);
const write = args.includes("--write");
const dryRun = args.includes("--dry-run") || !write;
const countryArg = args[args.indexOf("--country") + 1];
const country = args.includes("--country") ? countryArg : "CO";
if (country !== "CO" && country !== "VE") throw new Error("--country debe ser CO o VE");
const cities = args.includes("--cities");
if (cities && country !== "CO") throw new Error("--cities solo existe para CO.");
if (write && args.includes("--dry-run")) throw new Error("Usa --dry-run o --write, no ambos.");
const outDir = process.env.MARKET_REPORTS_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "data", "market-reports");

const client = await pool.connect();
try {
  await client.query("BEGIN READ ONLY");
  await client.query(`SET LOCAL statement_timeout = '${STATEMENT_TIMEOUT_MS}ms'`);
  const cutoff = new Date();
  const rows = await queryMarketRows(client, country);
  await client.query("ROLLBACK");
  let body: string;
  let file: string;
  if (cities) {
    const edition = await buildMarketCityEditions(rows, { cutoff });
    if (!isMarketCityEditions(edition)) throw new Error("Los informes por ciudad no pasaron la validación de forma.");
    console.error(`[market-report] ciudades con informe: ${edition.cities.map((city) => `${city.label} ${city.total}`).join(", ") || "ninguna"}.`);
    body = `${JSON.stringify(edition, null, 2)}\n`;
    file = path.join(outDir, `CO-${edition.period}-ciudades.json`);
  } else {
    const snapshot = await buildMarketSnapshot(rows, { country, cutoff });
    if (!isMarketSnapshot(snapshot)) throw new Error("El informe generado no pasó la validación de forma.");
    body = `${JSON.stringify(snapshot, null, 2)}\n`;
    file = path.join(outDir, `${country}-${snapshot.period}.json`);
  }
  if (dryRun) {
    process.stdout.write(body);
    console.error(`[market-report] --dry-run: ${rows.length} vacantes leídas; no se escribió ${file}.`);
  } else {
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(file, body);
    console.error(`[market-report] ${rows.length} vacantes leídas; escrito ${file}. Revísalo y haz commit.`);
  }
} catch (error) {
  await client.query("ROLLBACK").catch(() => undefined);
  throw error;
} finally {
  client.release();
  await pool.end();
}
