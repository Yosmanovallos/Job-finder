/**
 * Deja una corrida lista para que la revise alguien que no conoce el motor.
 *   npx tsx scripts/cv-quality/dossier.ts --split held --final --variant X
 * verdad/ID.md: vacante, CV original con sus líneas numeradas y todo lo que se le muestra a la persona.
 * a-ciegas/ID.md: la vacante y dos CV sin decir cuál es el original. clave.json lo dice; no se abre antes de votar.
 */
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import { even } from "./blind.js";
import { arg, OUT_DIR, pairsOf } from "./common.js";

const split = arg("split", "dev");
const variant = arg("variant").replace(/[^a-z0-9.-]+/gi, "_");
const from = join(OUT_DIR, "runs", split, variant);
const to = join(OUT_DIR, "revision", split, variant);
if (existsSync(join(to, "clave.json"))) throw new Error(`Ya existe ${to}: repetirlo cambiaría el orden a ciegas.`);
for (const dir of ["verdad", "a-ciegas"]) mkdirSync(join(to, dir), { recursive: true });

const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (nada)");
const key: Record<string, { original: number; adaptado: number }> = {};
const failed: string[] = [];

// Mitad y mitad, al azar: que el adaptado no salga primero más veces que el original.
const pairs = pairsOf(split);
const order = pairs.map((_, i) => (i % 2) + 1);
for (let i = order.length - 1; i > 0; i--) {
  const j = randomInt(i + 1);
  [order[i], order[j]] = [order[j], order[i]];
}

for (const [at, pair] of pairs.entries()) {
  const file = join(from, `${pair.id}.json`);
  const r = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { error: "no se corrió" };
  const job = `## Vacante\n\n${pair.job.title}\n\n${pair.job.text}`;
  if (!r.cv) {
    failed.push(pair.id);
    writeFileSync(join(to, "verdad", `${pair.id}.md`), `# ${pair.id}\n\nNo se entregó CV: ${r.error}\n`);
    continue;
  }
  const numbered = pair.cv.split(/\r?\n/).map((l, i) => `${String(i + 1).padStart(3)}  ${l}`).join("\n");
  writeFileSync(
    join(to, "verdad", `${pair.id}.md`),
    `# ${pair.id}\n\n${job}\n\n## CV original (líneas numeradas)\n\n${numbered}\n\n## CV entregado\n\n${plainText(r.cv)}\n\n## Lo demás que lee la persona\n\nEncaje: ${r.fit}. ${r.fitReason}\n\nLo que pide la vacante y coincide con su CV:\n${list(r.covered.map((c: { term: string; quote: string }) => `${c.term}: «${c.quote}»`))}\n\nLo que pide la vacante y su CV no dice:\n${list(r.missing.map((m: { term: string }) => m.term))}\n\nCompáralo tú: esto pide la vacante y esto dice tu CV:\n${list(r.near.map((n: { term: string; quote: string; note?: string }) => `${n.term}: «${n.quote}»${n.note ? ` (${n.note})` : ""}`))}\n\nPara confirmar:\n${list(r.confirm)}\n\nQuedó fuera:\n${list(r.leftOut)}\n\nDatos personales y referencias que no se envían a la IA ni van en el CV:\n${list(r.removedFromCv)}\n`
  );
  const original = order[at];
  key[pair.id] = { original, adaptado: 3 - original };
  const [one, two] = original === 1 ? [pair.cv, plainText(r.cv)] : [plainText(r.cv), pair.cv];
  writeFileSync(join(to, "a-ciegas", `${pair.id}.md`), `# ${pair.id}\n\n${job}\n\n## CV 1\n\n${even(one)}\n\n## CV 2\n\n${even(two)}\n`);
}
writeFileSync(join(to, "clave.json"), JSON.stringify(key, null, 2));
console.log(`${Object.keys(key).length} casos en ${to}${failed.length ? `. Sin CV: ${failed.join(", ")}` : ""}`);
