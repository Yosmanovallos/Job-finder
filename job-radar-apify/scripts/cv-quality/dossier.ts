/**
 * Deja una corrida lista para que la revise alguien que no conoce el motor.
 *   npx tsx scripts/cv-quality/dossier.ts --split held --final --variant X
 */
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { bankCase } from "./bank.js";
import { arg, OUT_DIR, pairsOf } from "./common.js";
import { writeReview } from "./review.js";

const split = arg("split", "dev");
const variant = arg("variant").replace(/[^a-z0-9.-]+/gi, "_");
const from = join(OUT_DIR, "runs", split, variant);
const to = join(OUT_DIR, "revision", split, variant);
// Con `--only B0241,B0245` se leen casos del banco grande.
const only = arg("only").split(",").filter(Boolean);
const pairs = only.length ? [...pairsOf(split).filter((p) => only.includes(p.id)), ...only.filter((id) => /^B\d{4}$/.test(id)).map((id) => bankCase(Number(id.slice(1)) - 1, 7).pair)] : pairsOf(split);
const { done, failed } = writeReview(to, pairs.map((pair) => {
  const file = join(from, `${pair.id}.json`);
  const r = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { error: "no se corrió" };
  return { pair, result: r.cv ? r : undefined, error: r.error };
}));
console.log(`${done} casos en ${to}${failed.length ? `. Sin CV: ${failed.join(", ")}` : ""}`);
