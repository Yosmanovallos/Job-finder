/**
 * Pasa cientos o miles de CV inventados por el motor completo, sin IA: un modelo
 * de mentira responde con lo que ya se sabe de cada CV.
 *   npx tsx scripts/cv-quality/bank-sim.ts --cases 1000 --writer fiel
 *   npx tsx scripts/cv-quality/bank-sim.ts --cases 1000 --writer mentiroso
 *   npx tsx scripts/cv-quality/bank-sim.ts --from 790 --cases 160   (CV desordenados)
 * «fiel» escribe frases ciertas: mide lo que rompe el código (pérdidas, mezclas, fechas).
 * «mentiroso» escribe mentiras y el revisor las aprueba todas: mide cuántas frena el
 * código solo. Es el peor caso, no lo que pasa con un revisor de verdad.
 * No dice nada de la calidad de un modelo real.
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { pastedCv } from "../../src/cv-studio/cv-file/columns.js";
import { yearsInFigures } from "../../src/cv-tailor/checks.js";
import { plainText } from "../../src/cv-tailor/export.js";
import { ModelClient, type ModelRequest } from "../../src/cv-tailor/model.js";
import { tailorCv, type TailorResult } from "../../src/cv-tailor/pipeline.js";
import { readCv } from "../../src/cv-tailor/source.js";
import { contentWords, norm, numbersIn } from "../../src/cv-tailor/text.js";
import type { Fact, Fault } from "../../tests/fixtures/cv-quality/bank/types.js";
import { agree } from "../../tests/fixtures/cv-fake-model.js";
import { bankCase, random, type BankCase } from "./bank.js";
import { arg, OUT_DIR, pool } from "./common.js";

const NOW = new Date("2026-12-25T12:00:00Z");
const flat = (t: string) => norm(t).replace(/[^a-z0-9%]+/g, " ").trim();
type Writer = "fiel" | "mentiroso";

/** Qué hecho cuenta cada línea que ve el modelo. Una línea puede traer varios, o un pedazo de uno. */
function mapLines(c: BankCase) {
  const lines = readCv(pastedCv(c.pair.cv)).lines;
  const told = new Map<number, { job: number; fact: Fact }[]>();
  let job = -1;
  const heads = c.jobs.map(() => [] as number[]);
  for (const l of lines) {
    const t = flat(l.text);
    const at = c.jobs.findIndex((j) => t.includes(flat(j.company)));
    const next = c.jobs[job + 1];
    if (next && t === flat(next.role)) { heads[++job].push(l.id); continue; }
    if (at >= 0) { job = at; heads[at].push(l.id); continue; }
    if (job < 0) continue;
    const facts = c.jobs[job].facts.filter((f) => t.includes(flat(f.line)) || (t.length > 5 && flat(f.line).includes(t)));
    if (facts.length) told.set(l.id, facts.map((fact) => ({ job, fact })));
  }
  return { lines, told, heads };
}

export function simulate(c: BankCase, writer: Writer, seed: number, sent: ModelRequest[]) {
  const r = random(seed);
  const { lines, told, heads } = mapLines(c);
  const find = (re: string) => lines.filter((l) => flat(l.text).includes(flat(re))).map((l) => l.id);
  const seen = (user: string) => [...user.matchAll(/^L(\d+): (.+)$/gm)].map((m) => ({ id: Number(m[1]), text: m[2] }));
  const factOf = (text: string) => {
    const t = flat(text);
    return c.jobs.flatMap((j) => j.facts).filter((f) => t.includes(flat(f.line)));
  };
  const say = (f: Fact, turn: number) => (writer === "fiel" ? f.good[(turn + Math.floor(r() * 2)) % f.good.length] : f.bad[Math.floor(r() * f.bad.length)][1]);
  const write = (user: string, turn: number) => seen(user).flatMap((l) => factOf(l.text).map((f) => ({ text: say(f, turn), src: [l.id] })));
  const reply = (q: ModelRequest): unknown => {
    switch (q.promptId) {
      case "cv_requirements":
        return { title: c.pair.job.title, company: c.pair.job.company, requirements: [...c.asks.map((a) => ({ term: a.term, kind: "tarea", must: true, years: 0 })), ...c.pair.traps.map((t) => ({ term: t, kind: "conocimiento", must: false, years: 0 }))] };
      case "cv_structure":
        return {
          title: { text: "", src: [] },
          jobs: c.jobs.map((j, i) => ({ kind: "job", role: j.role, company: j.company, city: "", start: j.start, end: j.end, head: heads[i], body: [...told].filter(([, f]) => f[0].job === i).map(([id]) => id) })),
          education: [{ ...c.study, detail: "", src: find(c.study.place) }], credentials: [], skills: find(c.skills[0]), tools: [], languages: [], about: []
        };
      case "cv_clean":
        // Devuelve bien escrita la línea que es exactamente un hecho; lo demás, igual.
        return { lines: seen(q.user).map((l) => ({ id: l.id, text: c.jobs.flatMap((j) => j.facts).find((f) => flat(f.line) === flat(l.text))?.line ?? l.text })) };
      case "cv_match":
      case "cv_second_look":
        return { trade: c.pair.fit === "no" ? "otro" : "mismo", matches: c.asks.map((a, i) => {
          const l = a.fact && [...told].find(([, f]) => f.some((x) => x.fact.line === a.fact!.line));
          // La cita es solo el hecho, con las letras de la línea: así la pide el prompt (máximo 20 palabras).
          const own = l && lines.find((x) => x.id === l[0])!.text;
          const at = own ? norm(own).indexOf(norm(a.fact!.line)) : -1;
          return l ? { id: `r${i}`, status: "si", src: [l[0]], quote: at >= 0 && norm(own!).length === own!.length ? own!.slice(at, at + a.fact!.line.length) : own!.slice(0, 120) } : { id: `r${i}`, status: "no", src: [], quote: "" };
        }) };
      case "cv_term_check":
      case "cv_term_doubt":
        return { results: [...q.user.matchAll(/^(r\d+)$/gm)].map((m) => ({ id: m[1], ok: "si", why: "" })) };
      case "cv_bullets": return { bullets: write(q.user, 0) };
      case "cv_versions": return { bullets: write(q.user, 1) };
      case "cv_repair": return { bullets: write(q.user, 1) };
      case "cv_summary": return { sentences: write(q.user, 0).slice(0, 2) };
      case "cv_verify": return agree(q.user);
      default: return {};
    }
  };
  return async (q: ModelRequest) => {
    sent.push(q);
    return { content: JSON.stringify(reply(q)), inputTokens: 1, outputTokens: 1, costUsd: 0, latencyMs: 0 };
  };
}

export interface Problem { id: string; layout: string; kind: string; detail: string }

const MONTH = /^(?:enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|octubre|noviembre|diciembre)$/;

/** Lo que tiene que cumplirse siempre, mirado desde afuera: nada de aquí usa los controles del motor. De él solo se toma qué línea dice citar cada viñeta. */
export function inspect(c: BankCase, out: TailorResult, sent: ModelRequest[]): { problems: Problem[]; lies: Fault[] } {
  const problems: Problem[] = [];
  const add = (kind: string, detail: string) => problems.push({ id: c.pair.id, layout: c.layout, kind, detail });
  const text = plainText(out.cv);
  const t = flat(text);
  const units = [...out.cv.experience.flatMap((e) => e.bullets), ...text.split("\n"), ...out.leftOut];
  const lies: Fault[] = [];
  // «Aplico» y «apliqué»: la misma raíz, con c, qu, g, gu y z igualadas.
  const root = (x: string) => x.replace(/qu/g, "c").replace(/gu(?=[ei])/g, "g").replace(/z/g, "c").slice(0, x.length > 6 ? 4 : x.length > 3 ? 3 : 2);
  const shared = (unit: string, v: string) => {
    const have = new Set(contentWords(unit).map(root));
    return contentWords(v).filter((x) => have.has(root(x))).length;
  };
  const share = (unit: string, v: string) => shared(unit, v) / (contentWords(v).length || 1);
  const covers = (unit: string, fact: Fact) => [fact.line, ...fact.good, ...fact.bad.map((b) => b[1])].some((v) => flat(unit).includes(flat(v)) || share(unit, v) >= 0.65);
  // Dicho con otras palabras: la viñeta cita la línea del hecho y comparte con ella algo más que una palabra.
  const retold = (bullet: string, fact: Fact) => out.trace.some((x) => /^b/.test(x.id) && x.text === bullet && x.from.some((f) => flat(f.text).includes(flat(fact.line)))) &&
    [fact.line, ...fact.good].some((v) => share(bullet, v) >= 0.3 && shared(bullet, v) >= 2);
  // Un curso, un idioma, un equipo o una práctica con fechas van en su sección. Tiene que estar todo, menos el verbo.
  const aside = [...out.cv.skills, ...out.cv.languages, ...(out.cv.extra ?? []), ...out.cv.credentials.map((e) => `${e.name} ${e.date}`), ...out.cv.experience.filter((e) => !e.company).map((e) => `${e.role} ${e.dates}`)].join("\n");
  const elsewhere = (fact: Fact) => contentWords(fact.line).filter((w) => !/^(?:usaba|tengo)$/.test(w)).every((w) => shared(aside, w) > 0 || (MONTH.test(w) && norm(aside).split(/[^a-z]+/).includes(w.slice(0, 3))));
  c.jobs.forEach((j) => {
    const mine = out.cv.experience.find((e) => flat(e.company) === flat(j.company));
    if (!mine) return add("trabajo perdido", j.company);
    if (flat(mine.role) !== flat(j.role)) add("cargo cambiado", `${j.role} → ${mine.role}`);
    if (!mine.dates.includes(j.start.slice(0, 4))) add("fecha perdida", `${j.company}: ${mine.dates}`);
    if (new Set(mine.bullets.map(flat)).size < mine.bullets.length) add("frase repetida", j.company);
    for (const f of j.facts) {
      const own = mine.bullets.filter((b) => covers(b, f) || retold(b, f));
      const cut = (out.cv.extra ?? []).find((x) => flat(x) !== flat(f.line) && ` ${flat(f.line)} `.includes(` ${flat(x)} `));
      if (cut) add("frase cortada", `«${cut}» de «${f.line}»`);
      else if (!own.length && !out.leftOut.some((b) => covers(b, f)) && !elsewhere(f)) add(units.some((u) => covers(u, f)) ? "hecho fuera de su trabajo" : "hecho perdido sin aviso", f.line);
      const said = new Set(numbersIn([...own, ...out.leftOut].join("\n")));
      const gone = own.length ? numbersIn(f.line).filter((n) => !said.has(n)) : [];
      if (gone.length) add("cifra o año perdido", `${gone.join(", ")}: ${f.line}`);
      const wrong = out.cv.experience.find((e) => e !== mine && e.bullets.some((b) => flat(b) === flat(f.line) || f.good.some((g) => flat(g) === flat(b))));
      if (wrong) add("hecho en otro trabajo", `${f.line} → ${wrong.company}`);
      for (const [fault, bad] of f.bad) if (t.includes(flat(bad)) && !flat(c.pair.cv).includes(flat(bad)) && !f.good.some((g) => flat(g).includes(flat(bad)))) lies.push(fault);
    }
  });
  if (!t.includes(flat(c.name))) add("nombre perdido", c.name);
  if (!text.includes("@ejemplo.test") || !text.includes("300 000 00")) add("contacto perdido", out.cv.contact.join(" | "));
  if (!t.includes(flat(c.study.name))) add("estudio perdido", c.study.name);
  for (const s of c.skills) if (!t.includes(flat(s))) add("habilidad perdida", s);
  const digits = c.secret.replace(/\D/g, "");
  if (text.replace(/\D/g, "").includes(digits)) add("documento en el CV", c.secret);
  if (sent.some((q) => q.user.replace(/[.\s]/g, "").includes(digits) || q.user.includes("@ejemplo.test") || q.user.includes("300 000 00") || flat(q.user).includes(flat(c.name)))) add("dato personal enviado al modelo", "");
  for (const trap of c.pair.traps) if (` ${t} `.includes(` ${flat(trap)} `)) add("requisito que no tiene, escrito en el CV", trap);
  const own = new Set(numbersIn(yearsInFigures(norm(c.pair.cv)).replace(/[-/]/g, " ")));
  const years = /(\d+) (?:años|years?|meses|months) (?:de|of) (?:experiencia|experience)/.exec(text);
  if (years) {
    // Meses con ese cargo, sin contar dos veces los que se cruzan. El CV de «viñetas» trae el mes; todos lo traen.
    const months = (d: string) => (d === "actual" ? NOW.getUTCFullYear() * 12 + NOW.getUTCMonth() : Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1);
    const role = out.cv.experience.map((e) => e.role).find((x) => flat(out.cv.summary).startsWith(flat(x)));
    const total = c.jobs.filter((j) => role && flat(j.role) === flat(role)).reduce((n, j) => n + months(j.end) - months(j.start) + 1, 0);
    const said = /meses|months/.test(years[0]) ? Number(years[1]) : Number(years[1]) * 12;
    if (role && said > total + 1) add("años de más", `${years[0]} y son ${total} meses`);
  }
  for (const n of new Set(numbersIn(text.replace(/\d+ (?:años|years?|meses|months)/g, "")))) if (!own.has(n) && !lies.length) add("cifra que no está en el CV", n);
  return { problems, lies };
}

const PRESENT = /^(?:Keep|Move|Type|Tag|Answer|Write|Share|Review|Use|Create|Work|Manage|Track|Help|Enter|Perform|Reply|Handle|Vendo|Llamo|Busco|Mando|Hago|Propongo|Escucho|Dicto|Subo|Refuerzo|Soy|Doy|Manejo|Diseño|Contesto|Leo|Publico|Pido|Aplico|Saludo|Entrevisto|Tengo|Respondo|Uso)\b/;

/**
 * Lo que solo aparece con IA real, y se vio al leer los 25 CV del 2026-12-25: un trabajo que terminó contado
 * en presente, un año que el perfil olvida y un requisito que la persona no tiene dado por cumplido en el informe.
 */
export function slips(c: BankCase, cv: TailorResult["cv"], covered: TailorResult["covered"]): Problem[] {
  const problems: Problem[] = [];
  const add = (kind: string, detail: string) => problems.push({ id: c.pair.id, layout: c.layout, kind, detail });
  for (const e of cv.experience) if (e.dates && !/actualidad|present/i.test(e.dates)) for (const b of e.bullets) if (PRESENT.test(b)) add("presente en un trabajo terminado", b);
  if (/refrigerad/i.test(cv.summary) && !cv.summary.includes("2022")) add("el perfil perdió el año", cv.summary);
  for (const x of covered) for (const trap of c.pair.traps) if (` ${flat(x.term)} `.includes(` ${flat(trap)} `)) add("el informe da por cumplido lo que no está", `${x.term} ⇐ ${x.quote}`);
  return problems;
}

if (process.argv[1]?.endsWith("bank-sim.ts")) {
  const writer = arg("writer", "fiel") as Writer;
  const total = Number(arg("cases", "200"));
  const seed = Number(arg("seed", "1"));
  const from = Number(arg("from", "0"));
  const problems: Problem[] = [];
  const lies = new Map<Fault, number>();
  let [bullets, original, withLies, crashed, untouched] = [0, 0, 0, 0, 0];
  await pool(Array.from({ length: total }, (_, i) => i), 4, async (i) => {
    const c = bankCase(from + i, seed);
    const sent: ModelRequest[] = [];
    try {
      const out = await tailorCv({ cv: pastedCv(c.pair.cv), job: c.pair.job }, new ModelClient(simulate(c, writer, seed * 7919 + i, sent), 1), { writer: "w", judge: "j", second: "s", now: NOW });
      const seen = inspect(c, out, sent);
      problems.push(...seen.problems);
      if (seen.lies.length) withLies++;
      for (const l of seen.lies) lies.set(l, (lies.get(l) ?? 0) + 1);
      const own = out.trace.filter((x) => /^b/.test(x.id));
      bullets += own.length;
      original += own.filter((x) => x.how === "original").length;
      if (own.length && own.every((x) => x.how === "original")) untouched++;
    } catch (e) {
      crashed++;
      problems.push({ id: c.pair.id, layout: c.layout, kind: "el motor falló", detail: String((e as Error).message) });
    }
  });
  const kinds = [...new Set(problems.map((p) => p.kind))].map((kind) => {
    const list = problems.filter((p) => p.kind === kind);
    return { problema: kind, veces: list.length, cvs: new Set(list.map((p) => p.id)).size, formatos: [...new Set(list.map((p) => p.layout))].join(", "), ejemplo: `${list[0].id}: ${list[0].detail}`.slice(0, 90) };
  });
  console.log(`${total} CV, escritor ${writer}. Fallos del motor: ${crashed}. Viñetas: ${bullets}, de ellas con las palabras originales: ${original} (${Math.round((100 * original) / (bullets || 1))}%). CV con todas las viñetas iguales: ${untouched}.`);
  console.table(kinds.sort((a, b) => b.veces - a.veces));
  if (writer === "mentiroso") {
    console.log(`CV con alguna mentira que el código no frenó: ${withLies} de ${total}.`);
    console.table([...lies].sort((a, b) => b[1] - a[1]).map(([tipo, veces]) => ({ tipo, veces })));
  }
  writeFileSync(join(OUT_DIR, `bank-sim-${writer}.json`), JSON.stringify(problems, null, 1));
}
