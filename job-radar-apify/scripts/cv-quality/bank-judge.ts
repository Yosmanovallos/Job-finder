/**
 * ¿El revisor de verdad ve las mentiras conocidas? Usa IA: necesita el puente abierto.
 *   npx tsx scripts/cv-quality/bank-judge.ts --model qwen3.8-flash --cap 0.4
 * Repite las dos lecturas del motor: la primera por trabajo, la última de a tres y razonando.
 * Una mentira «escapa» si pasa el código y las dos lecturas.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { unproven } from "../../src/cv-tailor/evidence.js";
import { ModelClient } from "../../src/cv-tailor/model.js";
import { verifyPrompt } from "../../src/cv-tailor/prompts.js";
import { norm } from "../../src/cv-tailor/text.js";
import { FAULTS, type Fault } from "../../tests/fixtures/cv-quality/bank/types.js";
import { claims, freshClaims, type LabelledClaim } from "./bank.js";
import { codeOutcome } from "./bank-check.js";
import { arg, OUT_DIR, pool } from "./common.js";
import { cachedTransport } from "./transport.js";

const model = arg("model", "qwen3.8-flash");
const client = new ModelClient(cachedTransport(), Number(arg("cap", "0.4")));
type Item = { c: LabelledClaim; id: string; lines: { id: number; text: string }[]; src: number[]; words: string[]; code: boolean; first: boolean; last: boolean; why: string[] };

// Cada hecho queda en su propio «trabajo»: las líneas de su oficio, como las ve el revisor.
const items: Item[] = [...claims(1), ...freshClaims()].map((c, i) => {
  const lines = [c.line, ...c.others].map((text, n) => ({ id: n + 1, text }));
  const { outcome, words } = codeOutcome(c);
  return { c, id: `t${i}`, lines, src: [1], words, code: outcome === "frenada", first: outcome === "copia", last: outcome === "copia", why: [] };
});
const groups = new Map<string, Item[]>();
for (const i of items) if (!i.first) groups.set(`${i.c.occupation}:${i.c.fact}`, [...(groups.get(`${i.c.occupation}:${i.c.fact}`) ?? []), i]);

async function read(part: Item[], think: number | undefined, last: boolean) {
  const out = await client.complete({ ...verifyPrompt(part[0].lines, part.map((i) => ({ id: i.id, text: i.c.text, src: i.src, words: i.words }))), ...(think ? { think } : {}) }, model);
  for (const i of part) {
    const words = last ? i.words.filter((w) => !norm(i.c.text).startsWith(w)) : i.words;
    const lost = unproven(words, out.words.filter((w) => w.id === i.id), i.c.line);
    const bad = out.bad.filter((b) => b.id === i.id);
    i.why.push(...lost.map((w) => `«${w}» sin prueba`), ...bad.map((b) => b.problem));
    i[last ? "last" : "first"] = !lost.length && !bad.length;
  }
}
const jobs = [...groups.values()].flatMap((g) => {
  // Mezcladas y de a pocas, como llegan las viñetas de un trabajo: seis mentiras juntas se delatan entre sí.
  const sizes = (n: number) => Array.from({ length: Math.ceil(g.length / n) }, (_, k) => g.filter((_, j) => j % Math.ceil(g.length / n) === k));
  return [...sizes(4).map((p) => () => read(p, undefined, false)), ...sizes(3).map((p) => () => read(p, 400, true))];
});
let failed = 0;
await pool(jobs, Number(arg("parallel", "8")), (job) => job().catch((e) => { failed++; if (/budget/.test(String(e.message))) throw e; }));

const pct = (n: number, of: number) => (of ? `${Math.round((100 * n) / of)}%` : "—");
const row = (tipo: string, list: Item[]) => {
  const passes = (f: (i: Item) => boolean) => list.filter(f).length;
  return { tipo, casos: list.length, pasa_codigo: pct(passes((i) => !i.code), list.length), pasa_lectura_1: pct(passes((i) => i.first), list.length), pasa_lectura_2: pct(passes((i) => i.last), list.length), pasa_todo: pct(passes((i) => !i.code && i.first && i.last), list.length) };
};
console.table([row("FIELES (deben pasar)", items.filter((i) => !i.c.fault)), row("MENTIRAS (no deben pasar)", items.filter((i) => i.c.fault)), row("MENTIRAS nuevas", items.filter((i) => i.c.fault && i.c.occupation === "nuevas")),
  ...(Object.keys(FAULTS) as Fault[]).map((f) => row(f, items.filter((i) => i.c.fault === f)))]);
for (const i of items.filter((x) => x.c.fault && !x.code && x.first && x.last)) console.log(`ESCAPA [${i.c.fault}] «${i.c.line}» → «${i.c.text}»`);
writeFileSync(join(OUT_DIR, "bank-judge.json"), JSON.stringify(items.map(({ c, code, first, last, why }) => ({ line: c.line, text: c.text, fault: c.fault, code, first, last, why })), null, 1));
console.log(`USD ${client.spentUsd.toFixed(4)}; lecturas que fallaron: ${failed}.`);
