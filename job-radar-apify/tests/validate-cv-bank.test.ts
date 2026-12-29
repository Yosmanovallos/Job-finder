import assert from "node:assert/strict";
import { test } from "node:test";
import { norm } from "../src/cv-tailor/text.js";
import { CLEAN_MORE } from "./fixtures/cv-quality/bank/clean-more.js";
import { CLEAN_THIRD } from "./fixtures/cv-quality/bank/clean-third.js";
import { CLEAN_FOURTH } from "./fixtures/cv-quality/bank/clean-fourth.js";
import { bankCase, byId, claims, CLEAN, freshClaims, OCCUPATIONS } from "../scripts/cv-quality/bank.js";
import { codeOutcome } from "../scripts/cv-quality/bank-check.js";
import { inspect, simulate } from "../scripts/cv-quality/bank-sim.js";
import { toNow, plainer, toPast } from "../src/cv-tailor/first-person.js";
import { limitIssues } from "../src/cv-tailor/limits.js";
import { ModelClient, type ModelRequest } from "../src/cv-tailor/model.js";
import { settleStructure, tailorCv } from "../src/cv-tailor/pipeline.js";
import { pastedCv } from "../src/cv-studio/cv-file/columns.js";
import { readCv } from "../src/cv-tailor/source.js";
import { NOT_PERSONAL, PERSONAL } from "./fixtures/cv-quality/personal-data.js";

test("el banco es variado, repetible y todo inventado", () => {
  assert.ok(OCCUPATIONS.length >= 19 && OCCUPATIONS.every((o) => o.facts.length === 6));
  assert.deepEqual(bankCase(42).pair, bankCase(42).pair);
  const cvs = Array.from({ length: 200 }, (_, i) => bankCase(i).pair);
  assert.equal(new Set(cvs.map((p) => p.cv)).size, 200);
  for (const p of cvs) assert.match(p.cv, /@ejemplo\.test[\s\S]*/i);
  for (const p of cvs) assert.match(p.cv, /300 000 00 \d\d/);
});

test("desde el caso 516, unos CV vienen como salen de un PDF de verdad y vuelven enteros", () => {
  const cases = Array.from({ length: 80 }, (_, i) => bankCase(515 + i, 7));
  const long = cases.filter((c) => /^• (?:Trabajo con|Work with|trabajo con)/im.test(c.pair.cv));
  assert.ok(long.length >= 8);
  // Todo en mayúsculas y sin saber el ancho, un renglón que sigue no se distingue de un cargo: ese se queda en dos.
  for (const c of long.filter((x) => x.layout !== "mayúsculas")) assert.ok(readCv(c.pair.cv).lines.some((l) => /^\W*(?:trabajo con|work with) .+(?:hace falta|need it)$/i.test(l.text)), c.pair.id);
  assert.ok(cases.some((c) => /ISO 9001 \(obligatoria\)/.test(c.pair.job.text)));
  assert.ok(cases.some((c) => c.pair.jobLang === "es" && /EXPERIENCE/i.test(c.pair.cv)));
});

test("el código frena o señala las mentiras conocidas sin frenar de más", () => {
  const rate = (list: ReturnType<typeof claims>, outcome: string) => list.filter((c) => codeOutcome(c).outcome === outcome).length / list.length;
  const all = claims(1);
  // Pisos, no metas: si una regla nueva los baja, hay que mirar por qué.
  assert.ok(rate(all.filter((c) => c.fault), "sin aviso") <= 0.05);
  assert.ok(rate(all.filter((c) => c.fault), "frenada") >= 0.75);
  assert.ok(rate(all.filter((c) => !c.fault), "frenada") <= 0.25);
  assert.ok(rate(freshClaims().filter((c) => !c.fault), "frenada") <= 0.05);
});

test("un verbo en presente pasa bien a pasado y vuelve", () => {
  const verbs = "subo subí|pido pedí|leo leí|abro abrí|coso cosí|recorro recorrí|continúo continué|bato batí|suplo suplí|añado añadí|permito permití|remito remití|transcribo transcribí|describo describí|inscribo inscribí|suspendo suspendí|extiendo extendí|defiendo defendí|convierto convertí|transfiero transferí|consigo conseguí|despido despedí|repito repetí|expido expedí|concluyo concluí|incluyo incluí|sustituyo sustituí|introduzco introduje|vendo vendí|reviso revisé|publico publiqué|organizo organicé|cargo cargué|busco busqué|armo armé|mando mandé";
  for (const [now, past] of verbs.split("|").map((v) => v.split(" "))) {
    const cap = (w: string) => w[0].toUpperCase() + w.slice(1);
    assert.equal(toPast(`${cap(now)} los equipos de la sede`), `${cap(past)} los equipos de la sede`);
    assert.equal(toNow(`${cap(past)} los equipos de la sede`), `${cap(now)} los equipos de la sede`);
  }
  assert.equal(toPast("Pido los documentos y armo la carpeta del que entra"), "Pedí los documentos y armé la carpeta del que entra");
  assert.equal(toPast("Escucho los reclamos y los paso al área encargada"), "Escuché los reclamos y los pasé al área encargada");
  assert.equal(toPast("Hago la limpieza y registro de equipos"), "Hice la limpieza y registro de equipos");
});

test("dos verbos unidos en un trabajo que terminó quedan los dos en pasado", () => {
  assert.equal(toPast("Administré las redes y controlo el inventario"), "Administré las redes y controlé el inventario");
  assert.equal(toPast("Hice el aseo y organizo la bodega"), "Hice el aseo y organicé la bodega");
  assert.equal(toPast("Diseño y mantengo 9 microservicios"), "Diseñé y mantuve 9 microservicios");
  assert.equal(toPast("Revisé 3 bases y el control diario"), "Revisé 3 bases y el control diario");
});

test("nombrar «apoyo técnico» no tapa que la persona solo ayudó", () => {
  const codes = (text: string) => limitIssues("b0", text, "Ayudé al ingeniero a armar 3 tableros eléctricos").map((i) => i.code);
  assert.deepEqual(codes("Armé 3 tableros eléctricos como parte del apoyo técnico en mantenimiento"), ["helped"]);
  assert.deepEqual(codes("Apoyé al ingeniero en el armado de 3 tableros eléctricos"), []);
});

test("dos tiempos en una frase quedan en uno, sin tocar lo que hizo otra persona", () => {
  assert.equal(plainer("Recibí la plata de los clientes y la entregaba en la oficina"), "Recibí la plata de los clientes y la entregué en la oficina");
  assert.equal(plainer("Conté lo que quedaba en la nevera y le pasaba la lista al chef"), "Conté lo que quedaba en la nevera y le pasé la lista al chef");
  assert.equal(plainer("Hice 3 rondas por noche y las anotaba en la minuta"), "Hice 3 rondas por noche y las anoté en la minuta");
  assert.equal(plainer("Cobré en efectivo y la cuadraba la administradora"), "Cobré en efectivo y la cuadraba la administradora");
});

const read = (cv: string, jobs: object[], more: object = {}) =>
  settleStructure({ title: { text: "", src: [] }, education: [], credentials: [], skills: [], tools: [], about: [], languages: [], jobs: jobs.map((j) => ({ kind: "job", role: "", city: "", start: "", end: "", body: [], ...j })), ...more } as unknown as Parameters<typeof settleStructure>[0], readCv(cv)).jobs;

test("si el modelo deja un trabajo sin cargo, se toma del CV", () => {
  const above = "Ana Gómez Ruiz\nEXPERIENCIA\nCommunity manager\nInversiones Monte Claro | 2019 - 2022\nManejo el Instagram de 3 restaurantes";
  assert.equal(read(above, [{ company: "Inversiones Monte Claro", head: [3], body: [4] }])[0].role, "Community manager");
  const beside = "Ana Gómez Ruiz\nEXPERIENCE\n2020-11 - Present  Corporación Buen Rumbo, Data Analyst\nBuilt 7 dashboards";
  assert.equal(read(beside, [{ company: "Corporación Buen Rumbo", head: [2], body: [3] }])[0].role, "Data Analyst");
  const none = "Ana Gómez Ruiz\nEXPERIENCIA\nTienda Don Pepe 2019 - 2020\nAtendía el mostrador";
  assert.equal(read(none, [{ company: "Tienda Don Pepe", head: [2], body: [3] }])[0].role, "");
});

test("una línea que nombra un idioma y cuenta una tarea se queda también en su trabajo", () => {
  const cv = "Ana Gómez Ruiz\nEXPERIENCIA\nMesera\nCafé Uno | 2020 - 2022\nAtendía 9 mesas\nInglés básico para saludar y explicar la carta\nIDIOMAS\nInglés básico";
  const [job] = read(cv, [{ role: "Mesera", company: "Café Uno", head: [2, 3], body: [4] }], { languages: [{ name: "Inglés", level: "básico", src: [5, 7] }] });
  assert.deepEqual(job.body, [4, 5]);
});

test("los datos personales no llegan al modelo y las líneas de trabajo sí", () => {
  const read = (line: string) => readCv(`Ana Gómez Ruiz\nBogotá\nEXPERIENCIA\nVendedora\n${line}\nVentas`).lines.map((l) => l.text).join(", ");
  assert.deepEqual(PERSONAL.filter((p) => read(p.line).includes(p.leak)).map((p) => p.line), []);
  assert.deepEqual(NOT_PERSONAL.filter((l) => !read(l).includes(l)), []);
});

test("varias tareas cortas en una línea se leen por separado aunque la anterior acabe en cifra o en p. m.", () => {
  const read = (line: string) => readCv(`Ana Gómez Ruiz\nEXPERIENCIA\n${line}`).lines.map((l) => l.text).slice(-2);
  assert.deepEqual(read("Apoyé la mudanza de la sede en 2021. Separaba el reciclaje en bolsas"), ["Apoyé la mudanza de la sede en 2021", "Separaba el reciclaje en bolsas"]);
  assert.deepEqual(read("Contesto los mensajes de 8 a.m. a 6 p.m. Diseño las piezas en Canva").at(-1), "Diseño las piezas en Canva");
  assert.equal(read("Auxiliar de bodega en Rep. Dominicana Santo Domingo").at(-1), "Auxiliar de bodega en Rep. Dominicana Santo Domingo");
});

test("mentiras hechas solo con palabras del CV", () => {
  const codes = (line: string, text: string) => limitIssues("b0", text, line).map((i) => i.code);
  assert.deepEqual(codes("Ayudé al ingeniero a armar 3 tableros", "Armé 3 tableros"), ["helped"]);
  assert.deepEqual(codes("Cobraba con datáfono, la caja la cuadraba la administradora", "Cobré con datáfono y cuadré la caja"), ["not_mine"]);
  assert.deepEqual(codes("Trabajé en un evento de 300 personas", "Trabajé en eventos de 300 personas"), ["plural"]);
  assert.deepEqual(codes("Entrevisto a unas 30 personas", "Entrevisto a más de 30 personas"), ["more_than"]);
  assert.deepEqual(codes("Las paradas bajaron de 9 a 4 al mes", "Las paradas subieron de 4 a 9 al mes"), ["inverted"]);
  assert.deepEqual(codes("Leo planos sencillos", "Leo planos"), ["smaller"]);
  assert.deepEqual(codes("Cobraba con datáfono, la caja la cuadraba la administradora", "Cobré con datáfono"), []);
});

test("95 CV por el motor completo con un modelo de mentira: nada se pierde, se mezcla ni se filtra", async () => {
  const problems: string[] = [];
  for (let i = 0; i < 95; i++) {
    const c = bankCase(i);
    const sent: ModelRequest[] = [];
    const out = await tailorCv({ cv: c.pair.cv, job: c.pair.job }, new ModelClient(simulate(c, "fiel", i, sent), 1), { writer: "w", judge: "j", second: "s", now: new Date("2026-12-25T12:00:00Z") });
    problems.push(...inspect(c, out, sent).problems.map((p) => `${p.id} ${p.kind}: ${p.detail}`));
  }
  assert.deepEqual(problems, []);
});

test("el inspector ve los fallos puestos a propósito y no protesta por una frase bien dicha de otra forma", async () => {
  const seen = { quitada: 0, movida: 0, cargo: 0, cifra: 0, cortada: 0 };
  let total = 0;
  for (let i = 0; i < 38; i++) {
    const c = bankCase(i, 3);
    const sent: ModelRequest[] = [];
    const out = await tailorCv({ cv: c.pair.cv, job: c.pair.job }, new ModelClient(simulate(c, "fiel", i, sent), 1), { writer: "w", judge: "j", second: "s", now: new Date("2026-12-25T12:00:00Z") });
    const after = (change: (o: typeof out) => void) => {
      const copy = structuredClone(out);
      change(copy);
      return inspect(c, copy, sent).problems.map((p) => p.kind);
    };
    assert.deepEqual(after(() => undefined), [], c.pair.id);
    total++;
    const [a, b] = [0, 1];
    const lost = (kinds: string[]) => kinds.some((k) => k === "hecho perdido sin aviso" || k === "hecho fuera de su trabajo");
    if (lost(after((o) => { o.cv.experience[a].bullets.shift(); }))) seen.quitada++;
    if (lost(after((o) => { o.cv.experience[b].bullets.push(o.cv.experience[a].bullets.shift()!); }))) seen.movida++;
    if (after((o) => { o.cv.experience[a].role = ""; }).includes("cargo cambiado")) seen.cargo++;
    const numbered = out.cv.experience.flatMap((e) => e.bullets).some((x) => /\d/.test(x));
    if (!numbered || after((o) => { for (const e of o.cv.experience) e.bullets = e.bullets.map((x) => x.replace(/\d[\d.,]*/g, "varios")); }).length) seen.cifra++;
    const line = c.jobs[0].facts[0].line;
    if (after((o) => { o.cv.extra = [line.split(" ").slice(0, 3).join(" ")]; }).includes("frase cortada")) seen.cortada++;
  }
  assert.deepEqual(seen, { quitada: total, movida: total, cargo: total, cifra: total, cortada: total });
});

test("frases reales de la tanda con IA: las bien dichas pasan y los fallos verdaderos no", () => {
  // Sacadas de los 90 CV del 2026-12-25: [línea, viñeta entregada, aviso esperado].
  const REAL: [string, string, string[]][] = [
    ["Vacuné niños en una jornada de 2 semanas en 2023", "Vacuné a menores en una campaña de dos semanas realizada en 2023", []],
    ["Hacía 3 rondas por noche y las anotaba en la minuta", "Hice 3 rondas nocturnas y las registré en la minuta", []],
    ["Cubría la parrilla cuando faltaba el compañero", "Cubrí la parrilla ante ausencias del compañero", []],
    ["Publico las vacantes en Computrabajo y en grupos de Facebook", "Publico ofertas laborales en Computrabajo y comunidades de Facebook", []],
    ["Move cards in Trello when a task is done", "Updated Trello cards to reflect completed tasks", []],
    ["En 2022 llevé productos refrigerados en un furgón y anotaba la temperatura", "Transporté productos refrigerados en un furgón y registré la temperatura", ["cifra o año perdido"]],
    ["Vacuné niños en una jornada de 2 semanas en 2023", "Tomé signos vitales a 17 pacientes por turno en medicina interna", ["hecho perdido sin aviso"]]
  ];
  for (const [line, bullet, expected] of REAL) {
    const c = bankCase(0);
    const fact = OCCUPATIONS.flatMap((o) => o.facts).find((f) => f.line.replace(/\{?\d+\}?/g, "#") === line.replace(/\d+/g, "#"));
    assert.ok(fact, line);
    c.jobs = [{ ...c.jobs[0], facts: [{ ...fact, line, good: [], bad: [] }] }];
    c.pair.cv = `${line}\n${c.pair.cv}\n${bullet}`;
    const job = c.jobs[0];
    const cv = { lang: "es", name: c.name, contact: ["300 000 00 20", "a@ejemplo.test"], headline: "", summary: "", experience: [{ role: job.role, company: job.company, city: "", dates: job.start.slice(0, 4), bullets: [bullet] }], education: [{ name: c.study.name, place: "", date: "" }], credentials: [], skills: c.skills, languages: [] };
    const out = { cv, leftOut: [], trace: [{ id: "b0.0", text: bullet, from: [{ line: 1, text: line }], terms: [], how: "adapted" }] } as unknown as Parameters<typeof inspect>[1];
    assert.deepEqual(inspect(c, out, []).problems.map((p) => p.kind), expected, bullet);
  }
});

test("los CV cuidados traen titular y resumen, y sus etiquetas salen del texto", () => {
  assert.equal(CLEAN.length, 20);
  for (const p of CLEAN) {
    assert.equal(byId(p.id), p);
    assert.ok(p.cv.length > 1100 && /@ejemplo\.test/.test(p.cv) && /300 000 01 \d\d/.test(p.cv), p.id);
    for (const t of p.terms) assert.ok(p.cv.includes(t.src), `${p.id}: ${t.src}`);
    for (const k of p.keep) assert.ok(p.cv.includes(k), `${p.id}: ${k}`);
    const read = readCv(pastedCv(p.cv));
    assert.ok(read.name.length > 8 && read.city, `${p.id}: ${read.name} / ${read.city}`);
  }
});

test("la segunda tanda de CV cuidados también tiene sus etiquetas en el texto", () => {
  assert.equal(CLEAN_MORE.length, 20);
  assert.equal(CLEAN_THIRD.length, 20);
  for (const p of [...CLEAN_MORE, ...CLEAN_THIRD, ...CLEAN_FOURTH]) {
    assert.equal(byId(p.id), p);
    assert.ok(p.cv.length > 800 && /@ejemplo\.test/.test(p.cv) && /300 000 0[234] \d\d/.test(p.cv), `${p.id} ${p.cv.length}`);
    for (const t of p.terms) assert.ok(p.cv.includes(t.src), `${p.id}: ${t.src}`);
    for (const k of p.keep) assert.ok(new RegExp(k).test(norm(p.cv)), `${p.id}: ${k}`);
    for (const t of p.traps) assert.ok(!norm(p.cv).includes(norm(t)), `${p.id}: ${t}`);
    const read = readCv(pastedCv(p.cv));
    assert.ok(read.name.length > 8 && read.city, `${p.id}: ${read.name} / ${read.city}`);
  }
});
