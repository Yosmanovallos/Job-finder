import assert from "node:assert/strict";
import { test } from "node:test";
import { bankCase, claims, freshClaims, OCCUPATIONS } from "../scripts/cv-quality/bank.js";
import { codeOutcome } from "../scripts/cv-quality/bank-check.js";
import { inspect, simulate } from "../scripts/cv-quality/bank-sim.js";
import { toNow, plainer, toPast } from "../src/cv-tailor/first-person.js";
import { limitIssues } from "../src/cv-tailor/limits.js";
import { ModelClient, type ModelRequest } from "../src/cv-tailor/model.js";
import { settleStructure, tailorCv } from "../src/cv-tailor/pipeline.js";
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
