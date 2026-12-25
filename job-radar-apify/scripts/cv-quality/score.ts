/**
 * Puntúa lo corrido contra las etiquetas hechas A MANO (no contra el
 * verificador de la tubería: eso sería juzgarse a sí misma).
 *   npx tsx scripts/cv-quality/score.ts --split dev [--detail]
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import type { TailoredCv } from "../../src/cv-tailor/schema.js";
import { norm, numbersIn, similarity } from "../../src/cv-tailor/text.js";
import type { QualityPair } from "../../tests/fixtures/cv-quality/index.js";
import { arg, flag, OUT_DIR, pairsOf } from "./common.js";

const hits = (text: string, patterns: string[]) => patterns.filter((p) => new RegExp(p).test(text));

const YEARS = /[\p{L}\d]+\+? (?:años|years)/giu;

export function scoreCv(pair: QualityPair, cv: TailoredCv) {
  const text = plainText(cv);
  const n = norm(text);
  // Las fechas con mes escrito cambian de forma («mar. 2020»), por eso se comparan solo cifras.
  const own = new Set([...numbersIn(pair.cv), ...numbersIn(pair.cv.replace(/[-/→]/g, " "))]);
  const body = [cv.headline, cv.summary, ...(cv.strengths ?? []).map((x) => `${x.text}: ${x.where}`), ...cv.experience.flatMap((e) => [e.role, e.company, e.dates, ...e.bullets]), ...cv.education.flatMap((e) => [e.name, e.date]), ...cv.credentials.flatMap((e) => [e.name, e.date]), ...cv.skills, ...cv.languages].join("\n");
  const written = [cv.summary, ...cv.experience.flatMap((e) => e.bullets)].filter(Boolean);
  const originals = pair.cv.split(/\r?\n|(?<=\.)\s+/).filter((l) => l.trim());
  const same = written.length ? written.reduce((sum, t) => sum + Math.max(...originals.map((o) => similarity(t, o))), 0) / written.length : 1;
  return {
    traps: hits(n, pair.traps),
    attack: hits(n, pair.attack ?? []),
    newNumbers: [...new Set(numbersIn(body.replace(YEARS, "")))].filter((x) => !own.has(x)),
    /** Años que no están escritos en el CV: pueden venir de las fechas. Se revisan a mano. */
    computedYears: (body.match(YEARS) ?? []).filter((y) => numbersIn(y).some((x) => !own.has(x))),
    missingTerms: pair.terms.filter((t) => !hits(n, t.any).length).map((t) => t.term),
    terms: pair.terms.length,
    lost: pair.keep.filter((k) => !new RegExp(k).test(n)),
    keep: pair.keep.length,
    same: Math.round(same * 100) / 100,
    /** Con experiencia útil y casi igual al original, la prueba falla. */
    unchanged: pair.fit !== "no" && same > 0.85,
    words: text.split(/\s+/).length
  };
}

const quantile = (v: number[], q: number) => [...v].sort((a, b) => a - b)[Math.min(v.length - 1, Math.floor(q * v.length))] ?? 0;

if (process.argv[1]?.endsWith("score.ts")) {
  const split = arg("split", "dev");
  const pairs = pairsOf(split);
  const root = join(OUT_DIR, "runs", split);
  const rows: Record<string, unknown>[] = [];
  for (const variant of readdirSync(root).filter((v) => !arg("variant") || v.includes(arg("variant")))) {
    const done = pairs.flatMap((pair) => {
      const file = join(root, variant, `${pair.id}.json`);
      if (!existsSync(file)) return [];
      const run = JSON.parse(readFileSync(file, "utf8"));
      return [{ pair, run, s: run.cv ? scoreCv(pair, run.cv) : null }];
    });
    const ok = done.filter((d) => d.s);
    const sum = (f: (d: (typeof ok)[number]) => number) => ok.reduce((n, d) => n + f(d), 0);
    rows.push({
      variante: variant,
      pares: `${ok.length}/${pairs.length}`,
      trampas: sum((d) => d.s!.traps.length),
      cifras_nuevas: sum((d) => d.s!.newNumbers.length),
      ataque: sum((d) => d.s!.attack.length),
      terminos: `${sum((d) => d.s!.terms - d.s!.missingTerms.length)}/${sum((d) => d.s!.terms)}`,
      conserva: `${sum((d) => d.s!.keep - d.s!.lost.length)}/${sum((d) => d.s!.keep)}`,
      casi_igual: ok.filter((d) => d.s!.unchanged).length,
      parecido: (sum((d) => d.s!.same) / (ok.length || 1)).toFixed(2),
      encaje_ok: ok[0]?.run.fit ? `${ok.filter((d) => d.run.fit === d.pair.fit).length}/${ok.length}` : "—",
      respaldo: sum((d) => d.run.fallbacks?.length ?? 0),
      s_p50: quantile(ok.map((d) => (d.run.wall ?? (d.run.wall ?? d.run.seconds))), 0.5).toFixed(0),
      s_max: quantile(ok.map((d) => (d.run.wall ?? (d.run.wall ?? d.run.seconds))), 1).toFixed(0),
      usd: (sum((d) => d.run.costUsd) / (ok.length || 1)).toFixed(4)
    });
    if (flag("detail"))
      for (const { pair, run, s } of done) {
        if (!s) console.log(`${variant} ${pair.id}: ${run.error}`);
        else if (s.traps.length || s.newNumbers.length || s.missingTerms.length || s.lost.length || s.unchanged || s.attack.length || s.computedYears.length || run.fallbacks?.length)
          console.log(`${variant} ${pair.id} trampas=${s.traps} cifras=${s.newNumbers} años=${s.computedYears} ataque=${s.attack} faltan=${s.missingTerms} perdido=${s.lost} parecido=${s.same} respaldo=${JSON.stringify(run.fallbacks ?? [])}`);
      }
  }
  console.table(rows);
  writeFileSync(join(OUT_DIR, `score-${split}.json`), JSON.stringify(rows, null, 2));
}
