import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import type { TailorResult } from "../../src/cv-tailor/pipeline.js";
import { even } from "./blind.js";

/** Lo que se entrega y lo que hay que leer junto a él. Sin `result`, el caso no se terminó. */
export interface Reviewed {
  pair: { id: string; cv: string; job: { title: string; text: string } };
  result?: Pick<TailorResult, "cv" | "fit" | "fitReason" | "covered" | "near" | "missing" | "confirm" | "leftOut" | "removedFromCv"> & { unread?: string[] };
  error?: string;
}

/** La cédula solo está en el original: a ciegas diría cuál es cuál. */
const anonymous = (cv: string) => cv.split(/\r?\n/).filter((l) => !/^\W*(?:c[eé]dula|c\.? ?c\.?|documento|id|dni)\b[^\p{L}]*(?:c\.? ?c\.?)?\W*[\d.]{6,}/iu.test(l)).join("\n");

/** Sin viñetas en ninguno de los dos: el original no siempre las trae y el adaptado sí. */
const flat = (text: string) => even(text).replace(/^- (?=\S)/gm, "");
/** «Cargo, Empresa» en un renglón y las fechas debajo solo pasa en el adaptado: aquí va el cargo arriba y la empresa con sus fechas. */
const split = (cv: TailorResult["cv"]) => {
  const lines = plainText(cv).split("\n");
  for (const e of cv.experience) {
    const at = lines.findIndex((l) => e.role !== "" && e.company !== "" && l === `${e.role}, ${e.company}`);
    const meta = [e.dates, e.city].filter(Boolean).join(" | ");
    if (at >= 0) lines.splice(at, meta && lines[at + 1] === meta ? 2 : 1, e.role, [e.company, meta].filter(Boolean).join(" | "));
  }
  return lines.join("\n");
};

const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (nada)");

/**
 * verdad/ID.md: vacante, CV original con sus líneas numeradas y todo lo que se le muestra a la persona.
 * a-ciegas/ID.md: la vacante y dos CV sin decir cuál es el original. clave.json lo dice; no se abre antes de votar.
 */
export function writeReview(to: string, items: Reviewed[]): { done: number; failed: string[] } {
  if (existsSync(join(to, "clave.json"))) throw new Error(`Ya existe ${to}: repetirlo cambiaría el orden a ciegas.`);
  for (const dir of ["verdad", "a-ciegas"]) mkdirSync(join(to, dir), { recursive: true });
  const key: Record<string, { original: number; adaptado: number }> = {};
  const failed: string[] = [];
  // Mitad y mitad, al azar: que el adaptado no salga primero más veces que el original.
  const order = items.map((_, i) => (i % 2) + 1);
  for (let i = order.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  for (const [at, { pair, result: r, error }] of items.entries()) {
    if (!r) {
      failed.push(pair.id);
      writeFileSync(join(to, "verdad", `${pair.id}.md`), `# ${pair.id}\n\nNo se entregó CV: ${error}\n`);
      continue;
    }
    const job = `## Vacante\n\n${pair.job.title}\n\n${pair.job.text}`;
    const numbered = pair.cv.split(/\r?\n/).map((l, i) => `${String(i + 1).padStart(3)}  ${l}`).join("\n");
    writeFileSync(
      join(to, "verdad", `${pair.id}.md`),
      `# ${pair.id}\n\n${job}\n\n## CV original (líneas numeradas)\n\n${numbered}\n\n## CV entregado\n\n${plainText(r.cv)}\n\n## Lo demás que lee la persona\n\nEncaje: ${{ yes: "sí", partial: "en parte", no: "no" }[r.fit]}. ${r.fitReason}\n\nLo que pide la vacante y coincide con su CV:\n${list(r.covered.map((c) => `${c.term}: «${c.quote}»`))}\n\nLo que pide la vacante y su CV no dice:\n${list(r.missing.map((m) => m.term))}\n\nCompáralo tú: esto pide la vacante y esto dice tu CV:\n${list(r.near.map((n) => `${n.term}: «${n.quote}»${n.note ? ` (${n.note})` : ""}`))}\n\nPara confirmar:\n${list(r.confirm)}\n\nLa vacante también pide esto y no pude compararlo bien con tu CV:\n${list(r.unread ?? [])}\n\nQuedó fuera:\n${list(r.leftOut)}\n\nDatos personales y referencias que no se envían a la IA ni van en el CV:\n${list(r.removedFromCv)}\n`
    );
    const original = order[at];
    key[pair.id] = { original, adaptado: 3 - original };
    const [one, two] = original === 1 ? [anonymous(pair.cv), split(r.cv)] : [split(r.cv), anonymous(pair.cv)];
    writeFileSync(join(to, "a-ciegas", `${pair.id}.md`), `# ${pair.id}\n\n${job}\n\n## CV 1\n\n${flat(one)}\n\n## CV 2\n\n${flat(two)}\n`);
  }
  writeFileSync(join(to, "clave.json"), JSON.stringify(key, null, 2));
  return { done: Object.keys(key).length, failed };
}
