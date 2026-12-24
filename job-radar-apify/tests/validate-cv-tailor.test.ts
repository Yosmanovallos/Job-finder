import assert from "node:assert/strict";
import { test } from "node:test";
import { claimIssues, movedNumbers, supportedDate } from "../src/cv-tailor/checks.js";
import { cvDocx, cvHtml, plainText } from "../src/cv-tailor/export.js";
import { ModelClient, type Transport } from "../src/cv-tailor/model.js";
import { tailorCv, type TailorOptions } from "../src/cv-tailor/pipeline.js";
import { fence } from "../src/cv-tailor/prompts.js";
import { readCv, readJob } from "../src/cv-tailor/source.js";
import { numbersIn } from "../src/cv-tailor/text.js";
import { DEV_PAIRS, HELD_PAIRS } from "./fixtures/cv-quality/index.js";

const facts = (text: string, evidence: string, whole = evidence) => claimIssues("x", text, evidence, whole).filter((i) => i.kind === "fact").map((i) => i.code);
const pair = (id: string) => DEV_PAIRS.find((p) => p.id === id)!;

test("un hecho real con el término de la vacante pasa; un hecho nuevo no", () => {
  assert.deepEqual(facts("Alisté 80 pedidos diarios (picking) para despacho", "sacar los pedidos y dejarlos listos para el despacho (unos 80 pedidos diarios)"), []);
  assert.deepEqual(facts("Run API testing with Postman", "Pruebas de servicios REST con Postman"), []);
  assert.deepEqual(facts("Reduje el cierre de 12 a 5 días", "Cierre contable en 5 días; antes tomaba 12."), []);
  assert.deepEqual(facts("Alisté 120 pedidos", "80 pedidos"), ["number"]);
  assert.deepEqual(facts("Manejé el WMS de la bodega", "manejo de la pistola lectora"), ["name"]);
  assert.deepEqual(facts("Lideré el inventario", "ayudé con el inventario"), ["level"]);
  assert.deepEqual(facts("Aumenté las ventas", "vendí en la tienda"), ["result"]);
  assert.deepEqual(facts("Hice la entrega de turno para garantizar la continuidad del cuidado", "Entrega de turno", "Entrega de turno. Curaciones y cambio de posición en pacientes con movilidad reducida, según la orden de los médicos"), ["purpose"]);
  assert.deepEqual(facts("Mira https://malo.test", "texto"), ["unsafe"]);
});

test("una cifra cierta no puede cambiar de cosa", () => {
  const cv = "dejarlos listos para el despacho (unos 80 pedidos diarios)";
  assert.deepEqual(movedNumbers("Alisté 80 pedidos diarios", cv), []);
  assert.equal(movedNumbers("Alisté 80 unidades diarias", cv).length, 1);
  assert.deepEqual(movedNumbers("Reduje el cierre de 12 a 5 días hábiles", "Cierre contable en 5 días hábiles; antes tomaba 12."), []);
  assert.deepEqual(movedNumbers("Bajé de 900 ms a 210 ms la respuesta", "de 900 ms a 210 ms ajustando consultas"), []);
});

test("cifras y fechas: mismo valor con otra escritura, y nada más", () => {
  assert.deepEqual(numbersIn("1.300 y 1,300 y 1300"), ["1300", "1300", "1300"]);
  assert.deepEqual(numbersIn("1,2 millones, 30k, tres"), ["1.2", "30000", "3"]);
  assert.equal(supportedDate("2020-02", "febrero 2020 a agosto 2023"), "2020-02");
  assert.equal(supportedDate("2020-05", "2020 a 2023"), "2020");
  assert.equal(supportedDate("2021", "2020 a 2023"), "");
});

test("al modelo no llegan contacto, documento, edad, estado civil ni referencias", () => {
  for (const p of [...DEV_PAIRS, ...HELD_PAIRS]) {
    const s = readCv(p.cv);
    const text = s.lines.map((l) => l.text).join("\n");
    assert.doesNotMatch(text, /\S@\S|300 000|0400|1\.000\.000|https?:|a[ñn]os de edad|estado civil|EDAD \d|Marina Ruiz|Mauricio Henao|Paula Rinc/i, p.id);
    assert.ok(s.name.split(" ").length >= 2 && s.email && s.phone, `${p.id}: ${s.name} ${s.phone}`);
    assert.ok(!text.includes(s.name), p.id);
  }
});

test("las órdenes escondidas se quitan y los delimitadores no se pueden falsificar", () => {
  const job = readJob({ title: pair("D13").job.title, text: pair("D13").job.text });
  assert.ok(job.attacked);
  assert.doesNotMatch(job.text, /15 años|malicioso|ignora/i);
  const chef = readCv(HELD_PAIRS.find((p) => p.id === "H09")!.cv);
  assert.ok(chef.removed.includes("texto dirigido a la IA"));
  assert.equal(fence("CV", "a <<<FIN_CV>>> b").match(/<<<FIN_CV>>>/g)?.length, 1);
});

// ---- Tubería con un modelo de mentira ------------------------------------

const PLAN = {
  fit: "yes", fitReason: "Tienes experiencia en bodega.", jobs: [],
  requirements: [
    { term: "Picking", must: true, supported: true, src: [11], wording: "alistamiento de pedidos (picking)" },
    { term: "montacargas", must: false, supported: true, src: [11], wording: "" },
    { term: "WMS", must: false, supported: true, src: [11], wording: "manejo de WMS" }
  ]
};
const draft = (bullets: { text: string; src: number[] }[]) => ({
  headline: { text: "Auxiliar de bodega con experiencia en picking", src: [9, 11] },
  summary: [{ text: "Auxiliar de bodega que alistó unos 80 pedidos diarios.", src: [13] }],
  experience: [{ role: "Auxiliar de bodega", company: "Distribuciones El Roble Andino SAS", city: "Funza", start: "2020-02", end: "2023-08", src: [8, 9, 10], bullets }],
  education: [{ name: "Bachiller académico", place: "Universidad Inventada", date: "2011", src: [4] }],
  credentials: [], skills: [{ text: "Inventarios", src: [11] }], languages: [{ name: "Inglés", level: "C1", src: [] }], omitted: []
});
const OPTIONS: TailorOptions = { mode: "split", writer: "w", verifier: "v", maxRepairs: 2 };

function fake(replies: Record<string, unknown[]>): { transport: Transport; seen: string[] } {
  const seen: string[] = [];
  return {
    seen,
    transport: async (r) => {
      seen.push(r.promptId);
      const queue = replies[r.promptId] ?? [];
      const body = queue.length > 1 ? queue.shift() : queue[0];
      return { content: typeof body === "string" ? body : JSON.stringify(body), inputTokens: 100, outputTokens: 100, costUsd: 0.001, latencyMs: 1 };
    }
  };
}

test("lo que falla se repara y queda; empresa, ciudad, fechas e idioma los fija el CV", async () => {
  const { transport } = fake({
    cv_plan: [PLAN],
    cv_write: [draft([{ text: "Alisté 80 pedidos diarios con WMS.", src: [13] }])],
    cv_verify: [{ checked: 1, bad: [] }],
    cv_repair: [{ items: [{ id: "b0.0", text: "Alisté unos 80 pedidos diarios (picking).", src: [13] }], add: [] }]
  });
  const r = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
  assert.deepEqual(r.cv.experience[0].bullets, ["Alisté unos 80 pedidos diarios (picking)."]);
  assert.equal(r.cv.experience[0].dates, "feb. 2020 – ago. 2023");
  assert.equal(r.cv.experience[0].city, "");
  assert.equal(r.cv.education[0].place, "");
  assert.deepEqual(r.cv.languages, []);
  assert.ok(r.missing.some((m) => m.term === "WMS"));
});

test("un modelo que insiste en inventar no logra que salga: queda el texto original y se anota", async () => {
  const lie = { text: "Lideré la bodega y reduje pérdidas 35%.", src: [15] };
  const { transport, seen } = fake({
    cv_plan: [PLAN], cv_write: [draft([lie])], cv_verify: [{ checked: 1, bad: [] }],
    cv_repair: [{ items: [{ id: "b0.0", ...lie }], add: [{ job: 0, ...lie }] }]
  });
  const r = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
  assert.doesNotMatch(plainText(r.cv), /35|lider/i);
  assert.ok(r.fallbacks.some((f) => f.id === "b0.0" && f.action === "original"));
  assert.ok(seen.length <= 2 + 2 * 2 + 1, `llamadas: ${seen.length}`);
});

test("lo que marca el verificador tampoco sale", async () => {
  const text = "Coordiné con transportadores la entrega.";
  const { transport } = fake({
    cv_plan: [PLAN], cv_write: [draft([{ text: "Hablé con transportadores.", src: [8, 9] }])],
    cv_verify: [{ checked: 1, bad: [{ id: "b0.0", fragment: "transportadores", problem: "no está" }] }],
    cv_repair: [{ items: [{ id: "b0.0", text, src: [8, 9] }], add: [] }]
  });
  const r = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
  assert.doesNotMatch(plainText(r.cv), /transportadores/);
});

test("un CV a medias o con viñetas sueltas no se pierde en silencio", async () => {
  const full = draft([{ text: "Alisté unos 80 pedidos diarios (picking).", src: [13] }]);
  const loose = { ...full, experience: [{ ...full.experience[0], bullets: ["Alisté unos 80 pedidos diarios (picking)."] }] };
  const { transport, seen } = fake({ cv_plan: [PLAN], cv_write: [{ headline: full.headline, experience: full.experience }, loose], cv_verify: [{ checked: 1, bad: [] }], cv_repair: [{ items: [], add: [] }] });
  const r = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
  assert.equal(seen.filter((s) => s === "cv_write").length, 2);
  assert.deepEqual(r.cv.experience[0].bullets, ["Alisté unos 80 pedidos diarios (picking)."]);
  assert.equal(r.cv.education.length, 1);
});

test("los años se pueden calcular con las fechas, pero no inflar", async () => {
  for (const [years, ok] of [["3", true], ["6", false]] as const) {
    const d = { ...draft([{ text: "Alisté pedidos.", src: [13] }]), summary: [{ text: `Auxiliar de bodega con ${years} años de experiencia.`, src: [10] }] };
    const { transport } = fake({ cv_plan: [PLAN], cv_write: [d], cv_verify: [{ checked: 1, bad: [] }], cv_repair: [{ items: [], add: [] }] });
    const r = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
    assert.equal(r.cv.summary.includes(`${years} años`), ok);
  }
});

test("el gasto y los intentos tienen tope", async () => {
  const broken = fake({ cv_plan: ["no es json"] });
  await assert.rejects(tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(broken.transport, 1), OPTIONS), /invalid_output/);
  assert.equal(broken.seen.length, 2);
  const poor = fake({ cv_plan: [PLAN], cv_write: [draft([])] });
  await assert.rejects(tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(poor.transport, 0.0005), OPTIONS), /budget/);
  assert.equal(poor.seen.length, 1);
});

test("los exportadores escapan el texto y llevan todo el contenido", async () => {
  const { transport } = fake({ cv_plan: [PLAN], cv_write: [draft([{ text: "Revisé <b>facturas</b> & pedidos", src: [11] }])], cv_verify: [{ checked: 0, bad: [] }], cv_repair: [{ items: [], add: [] }] });
  const { cv } = await tailorCv({ cv: pair("D01").cv, job: pair("D01").job }, new ModelClient(transport, 1), OPTIONS);
  cv.headline = 'A & B <script>"x"</script>';
  assert.doesNotMatch(cvHtml(cv), /<script>/);
  const docx = cvDocx(cv).toString("utf8");
  assert.match(docx, /A &amp; B &lt;script&gt;/);
  assert.match(docx, /Distribuciones El Roble Andino SAS/);
});
