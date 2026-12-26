/**
 * Cientos de CV inventados por el motor completo, con IA real. Necesita el puente abierto.
 *   npx tsx scripts/cv-quality/bank-run.ts --cases 120 --model qwen3.8-flash --cap 0.6
 * Deja `revision/banco/` con la lectura de verdad y la comparación a ciegas, y `banco/lectura.md`: cada frase entregada junto a su línea, para leerla entera.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import { ModelClient, type ModelRequest } from "../../src/cv-tailor/model.js";
import { tailorCv, type TailorResult } from "../../src/cv-tailor/pipeline.js";
import { norm } from "../../src/cv-tailor/text.js";
import { bankCase, STRETCH, type BankCase } from "./bank.js";
import { inspect, slips, type Problem } from "./bank-sim.js";
import { arg, OUT_DIR, pool } from "./common.js";
import { writeReview } from "./review.js";
import { scoreCv } from "./score.js";
import { cachedTransport } from "./transport.js";

const [from, total, cap, model] = [Number(arg("from", "0")), Number(arg("cases", "120")), Number(arg("cap", "0.6")), arg("model", "qwen3.8-flash")];
// `--composer modelo --compose profile|whole`: quien piensa el CV entero y hasta dónde llega.
const composer = arg("composer") ? { composer: arg("composer"), compose: arg("compose", "whole") as "profile" | "whole" | "labels" } : {};
const dir = join(OUT_DIR, "banco");
mkdirSync(dir, { recursive: true });
const ask = cachedTransport();
let spent = 0;
const done: { c: BankCase; out: TailorResult; problems: Problem[]; wall: number }[] = [];
const failed: string[] = [];
await pool(Array.from({ length: total }, (_, i) => from + i), Number(arg("parallel", "6")), async (i) => {
  const c = bankCase(i, 7);
  if (spent >= cap) return void failed.push(`${c.pair.id}: no se corrió, se llegó al tope`);
  const sent: ModelRequest[] = [];
  const began = Date.now();
  try {
    const out = await tailorCv({ cv: c.pair.cv, job: c.pair.job }, new ModelClient(async (q) => {
      sent.push(q);
      const r = await ask(q);
      spent += r.costUsd;
      return r;
    }, 0.05), { writer: model, judge: model, second: model, maxRepairs: 2, ...composer, now: new Date("2026-12-25T12:00:00Z") });
    done.push({ c, out, problems: [...inspect(c, out, sent).problems, ...slips(c, out.cv, out.covered)], wall: (Date.now() - began) / 1000 });
  } catch (e) {
    failed.push(`${c.pair.id}: ${(e as Error).message}`);
  }
  if ((done.length + failed.length) % 20 === 0) console.log(`${done.length} listos, ${failed.length} fallidos, USD ${spent.toFixed(3)}`);
});
done.sort((a, b) => a.c.pair.id.localeCompare(b.c.pair.id));
const problems = done.flatMap((d) => d.problems);
const kinds = [...new Set(problems.map((p) => p.kind))].map((kind) => ({ problema: kind, veces: problems.filter((p) => p.kind === kind).length, ejemplo: problems.filter((p) => p.kind === kind).slice(0, 2).map((p) => `${p.id}: ${p.detail}`).join(" / ").slice(0, 110) }));
const bullets = done.flatMap((d) => d.out.trace.filter((t) => /^b/.test(t.id)));
const scores = done.map((d) => scoreCv(d.c.pair, d.out.cv));
const walls = done.map((d) => d.wall).sort((a, b) => a - b);
// Los que ya decía el CV, los que hay que nombrar por primera vez y, aparte, los que sería exagerado escribir (ahí lo bueno es 0).
const asked = done.flatMap((d, i) => d.c.pair.terms.map((t) => ({ term: t.term, written: !scores[i].missingTerms.includes(t.term), already: t.any.some((p) => new RegExp(p).test(norm(d.c.pair.cv))) })));
const stretched = done.flatMap((d) => d.c.asks.filter((a) => a.fact && STRETCH.has(a.term)).map((a) => ({ written: norm(plainText(d.out.cv)).includes(norm(a.term)) })));
const share = (list: { written: boolean }[]) => `${list.filter((t) => t.written).length}/${list.length}`;
console.table(kinds);
console.log({ casos: done.length, fallidos: failed.length, usd: Number(spent.toFixed(4)), usd_por_cv: Number((spent / (done.length || 1)).toFixed(4)), s_mitad: walls[Math.floor(walls.length / 2)], s_max: walls.at(-1), viñetas: bullets.length, viñetas_originales: bullets.filter((b) => b.how === "original").length, casi_iguales: scores.filter((s) => s.unchanged).length, terminos: `${scores.reduce((n, s) => n + s.terms - s.missingTerms.length, 0)}/${scores.reduce((n, s) => n + s.terms, 0)}`, terminos_ya_dichos: share(asked.filter((t) => t.already)), terminos_nuevos: share(asked.filter((t) => !t.already)), terminos_que_exageran: share(stretched), encaje_no_visto: done.filter((d) => d.c.pair.fit === "no" && d.out.fit === "yes").length });
for (const f of failed) console.log(f);

// Lo que hay que leer: todo texto entregado que no sea copia de su línea.
const reading = done.map((d) => {
  const rows = d.out.trace.filter((t) => !t.from.some((f) => norm(f.text).includes(norm(t.text).replace(/\.$/, ""))) && !/^k/.test(t.id));
  return [`## ${d.c.pair.id} ${d.c.jobs.map((j) => `${j.role} (${j.start} a ${j.end})`).join(", ")} → ${d.c.pair.job.title} [${d.c.pair.fit}/${d.out.fit}] ${d.out.fitReason}`,
    ...rows.map((t) => `- ${t.id} ${t.how === "original" ? "(original) " : ""}«${t.text}» ⇐ ${t.from.map((f) => f.text).join(" ¶ ")}`),
    `- habilidades: ${d.out.cv.skills.join(", ")}`, ...(d.out.cv.extra?.length ? [`- extra: ${d.out.cv.extra.join(" ¶ ")}`] : []), ...(d.out.leftOut.length ? [`- por fuera: ${d.out.leftOut.join(" ¶ ")}`] : []), ""].join("\n");
});
writeFileSync(join(dir, "lectura.md"), reading.join("\n"));
writeFileSync(join(dir, "resultados.json"), JSON.stringify(done.map((d) => ({ id: d.c.pair.id, cv: d.c.pair.cv, job: d.c.pair.job, texto: plainText(d.out.cv), problems: d.problems, wall: d.wall, cv_nuevo: d.out.cv, trace: d.out.trace, leftOut: d.out.leftOut, fit: d.out.fit, covered: d.out.covered })), null, 1));
writeFileSync(join(dir, "problemas.json"), JSON.stringify({ problems, failed }, null, 1));
console.log(`Lectura: ${join(dir, "lectura.md")}`);
// Los mismos casos para quien compara a ciegas y para quien busca mentiras, sin conocer el motor.
const review = join(OUT_DIR, "revision", "banco", arg("label", `desde-${from}`));
writeReview(review, done.map((d) => ({ pair: d.c.pair, result: d.out })));
console.log(`Para revisar: ${review}`);
