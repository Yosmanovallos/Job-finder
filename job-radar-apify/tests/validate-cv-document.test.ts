import assert from "node:assert/strict";
import test from "node:test";
import { extractDocxText } from "../src/cv-studio/cv-file/cv-docx.js";
import { extractPdfText } from "../src/cv-studio/cv-file/cv-pdf.js";
import { docxOf } from "../src/cv-studio/document/docx.js";
import { fitted } from "../src/cv-studio/document/layout.js";
import { pdfOf } from "../src/cv-studio/document/pdf.js";
import { sheetFor, suggestTemplate, TEMPLATES } from "../src/cv-studio/document/templates.js";
import { beatsOf, opening, pace, waiting, type Scene } from "../src/cv-studio/ui/scene.js";
import { markTerms } from "../src/cv-studio/ui/marks.js";
import { adjustCv, canEdit, setText, type EditableCv } from "../src/cv-tailor/edit.js";
import { ModelClient, type Transport } from "../src/cv-tailor/model.js";
import type { TailoredCv } from "../src/cv-tailor/schema.js";
import type { RunEvent } from "../src/cv-studio/service/runner.js";

// Lo que la persona descarga, lo que puede cambiar y lo que ve en pantalla.

const jobs = (n: number, lines: number) => Array.from({ length: n }, (_, i) => ({
  kind: "job" as const, role: `Técnica ${i} de mantenimiento`, company: `Empresa ${i} & Cía <Sur>`, city: "Ibagué", dates: `ene. 20${10 + i} – dic. 20${10 + i}`,
  bullets: Array.from({ length: lines }, (_, k) => `Reparé el equipo K${i}x${k} de la línea de empaque y dejé el informe al día para el turno siguiente, sin parar la producción`)
}));
const cvOf = (n: number, lines: number): TailoredCv => ({
  lang: "es", name: "Ñusta Muñoz Güiza", contact: ["Ibagué", "300 000 00 00", "nusta.munoz@ejemplo.test"], headline: "Técnica de mantenimiento | Neumática, PLC",
  summary: "Técnica con experiencia en plantas de alimentos. Reparé equipos K0x0 y K0x1 en turnos de noche.",
  experience: jobs(n, lines),
  education: [{ name: "Tecnología en electromecánica", place: "SENA", date: "2009" }], credentials: [{ name: "Trabajo en alturas avanzado", place: "SENA", date: "2023" }],
  skills: ["Neumática", "PLC Siemens S7-1200", "Soldadura MIG"], languages: ["Inglés B1"], extra: ["Moto propia"]
});
const squash = (t: string) => t.normalize("NFC").replace(/[\s\u00ad]+/g, "");
const piecesOf = (cv: TailoredCv) => [
  cv.name, ...cv.contact, cv.summary, ...cv.experience.flatMap((j) => [j.role, j.company, j.dates, ...j.bullets]),
  ...cv.education.flatMap((e) => [e.name, e.place]), ...cv.credentials.map((c) => c.name), ...cv.skills, ...cv.languages, ...(cv.extra ?? [])
];

test("las seis plantillas conservan todo el texto, en orden, en PDF y Word", async () => {
  assert.equal(TEMPLATES.length, 6);
  for (const [cv, name] of [[cvOf(1, 2), "corto"], [cvOf(5, 6), "largo"]] as const) {
    await Promise.all(TEMPLATES.map(async ({ id }) => {
      const sheet = sheetFor(cv, id);
      const laid = fitted(sheet);
      const pdf = await extractPdfText(new Uint8Array(await pdfOf(sheet, { title: cv.name, lang: "es" }, laid)));
      const docx = extractDocxText(docxOf(sheet, { title: cv.name, lang: "es" }));
      for (const file of [pdf, docx]) {
        const said = squash(file.text);
        const where = `${id} ${name} ${file.kind}`;
        for (const piece of piecesOf(cv)) assert.ok(said.includes(squash(piece)), `${where}: falta «${piece}»`);
        assert.ok(said.startsWith(squash(cv.name)), `${where}: no empieza por el nombre`);
        // Las tareas de cada trabajo van después de su cargo y antes del siguiente.
        const at = cv.experience.flatMap((j) => j.bullets.map((b) => said.lastIndexOf(squash(b))));
        if (id !== "habilidades") assert.deepEqual(at, [...at].sort((a, b) => a - b), `${where}: tareas en desorden`);
      }
      assert.ok(laid.pages <= (name === "corto" ? 1 : 3), `${id} ${name}: ${laid.pages} páginas`);
    }));
  }
});

test("las plantillas se distinguen por estructura, no solo por color", () => {
  const cv = cvOf(3, 3);
  const shape = (id: (typeof TEMPLATES)[number]["id"]) => JSON.stringify(fitted(sheetFor(cv, id)).blocks.map((b) => [Math.round(b.ops[0]?.x ?? 0), b.id ?? ""]).slice(0, 60));
  assert.equal(new Set(TEMPLATES.map((t) => shape(t.id))).size, 6);
  assert.ok(TEMPLATES.some((t) => t.id === suggestTemplate(cv, "no")));
});

const doc = (): EditableCv => ({
  cv: { ...cvOf(1, 0), experience: [{ role: "Auxiliar", company: "Bodega", city: "", dates: "2020", bullets: ["Conté mercancía cada mes", "Alisté 80 pedidos diarios"] }] },
  trace: [
    { id: "b0.0", text: "Conté mercancía cada mes", from: [{ line: 1, text: "contar la mercancia cada mes" }], terms: [], how: "adapted" },
    { id: "b0.1", text: "Alisté 80 pedidos diarios", from: [{ line: 2, text: "sacar 80 pedidos diarios" }], terms: [], how: "adapted" }
  ]
});

test("editar a mano cambia solo esa pieza y borrar no mueve las demás", () => {
  const before = doc();
  const gone = setText(before, "b0.0", "")!;
  assert.deepEqual(gone.cv.experience[0].bullets, ["", "Alisté 80 pedidos diarios"]);
  assert.equal(gone.trace[1].id, "b0.1");
  const mine = setText(gone, "b0.1", "  Alisté 90\npedidos ")!;
  assert.equal(mine.cv.experience[0].bullets[1], "Alisté 90 pedidos");
  assert.equal(mine.trace[1].how, "yours");
  assert.deepEqual(before, doc(), "el original no se toca");
  assert.equal(setText(before, "b9.0", "x"), null);
  assert.equal(setText(before, "name", " "), null);
  for (const bad of ["__proto__", "lang", "b1", "b0.0.1"]) assert.equal(canEdit(bad), false);
});

/** El modelo propone siempre lo mismo y el juez nunca objeta: lo que se frena, lo frena el código. */
const chat = (items: { id: string; text: string }[]): Transport => async (request) => ({
  content: JSON.stringify(request.promptId === "cv_adjust" ? { items, reply: "Listo." } : { words: [], bad: [] }), inputTokens: 1, outputTokens: 1, costUsd: 0, latencyMs: 1
});
const ask = (t: Transport) => adjustCv(doc(), "más corto", new ModelClient(t, 1), { writer: "qwen3.8-flash", judge: "qwen3.8-flash" });

test("un pedido por chat pasa por las mismas pruebas que el resto", async () => {
  const good = await ask(chat([{ id: "b0.0", text: "Conté mercancía" }]));
  assert.deepEqual(good.changed, ["b0.0"]);
  const invented = await ask(chat([{ id: "b0.1", text: "Alisté 300 pedidos diarios" }]));
  assert.deepEqual(invented.changed, []);
  assert.deepEqual(invented.refused, ["Alisté 300 pedidos diarios"]);
  assert.match(invented.reply, /no lo escribí/);
  const doubtful = await ask(chat([{ id: "b0.0", text: "Conté mercancía refrigerada" }]));
  assert.deepEqual(doubtful.changed, [], "una palabra nueva sin prueba no entra");
});

test("la pantalla solo cuenta lo que el servidor contó, y nunca se queda atrás", () => {
  const events: RunEvent[] = [
    { type: "started" },
    { type: "job", title: "Auxiliar", company: "Bodega", needs: [{ term: "picking", must: true }, { term: "WMS", must: false }] },
    { type: "cv", name: "Ana", lines: [{ id: 1, text: "Aux" }, { id: 2, text: "sacar pedidos" }, { id: 3, text: "Bachiller" }], jobs: [{ role: "Aux", company: "", lines: [1, 2] }], education: 1, removed: [] },
    { type: "match", fit: "yes", covered: [{ term: "picking", line: 2, quote: "sacar pedidos" }], near: [], missing: ["WMS"] },
    { type: "bullets", job: 0, role: "Auxiliar", bullets: [{ id: "b0.0", text: "Alisté pedidos (picking)", from: [{ line: 2, text: "sacar pedidos" }], terms: ["picking"], how: "adapted" }] },
    { type: "failed", why: "busy" }
  ] as RunEvent[];
  const last = events.flatMap(beatsOf).reduce<Scene>((s, b) => b.apply(s), opening);
  assert.deepEqual(last.needs.map((n) => n.state), ["yes", "no"]);
  assert.deepEqual(last.rest.map((l) => l.id), [3]);
  assert.equal(last.jobs[0].bullets[0].text, "Alisté pedidos (picking)");
  assert.equal(last.failed, "busy");
  const many = Array.from({ length: 40 }, () => ({ ms: 1000, apply: (s: Scene) => s }));
  assert.ok(40_000 * pace(many, true) <= 6_500);
  assert.equal(pace(many.slice(0, 2), false), 1);
});

test("resaltar un término no cambia ni una letra", () => {
  const text = "Verificación de mercancía: verificación y reverificación";
  const marks = markTerms(text, ["verificacion", "verificación de mercancía"]);
  assert.equal(marks.map((m) => m.t).join(""), text);
  assert.deepEqual(marks.filter((m) => m.term).map((m) => m.t), ["Verificación de mercancía", "verificación"]);
});

test("mientras se compara, la pantalla dice qué punto busca, y calla cuando ya hay respuesta", () => {
  const needs = [{ term: "RETHUS", must: true, state: "new" as const }, { term: "Curaciones", must: true, state: "new" as const }];
  assert.equal(waiting(opening, 0), null);
  const ready: Scene = { ...opening, name: "Ana Prueba", needs };
  assert.deepEqual([0, 1, 2].map((n) => waiting(ready, n)!.apply(ready).dock.title), ["Busco en tu CV: RETHUS", "Busco en tu CV: Curaciones", "Busco en tu CV: RETHUS"]);
  assert.equal(waiting({ ...ready, needs: [{ ...needs[0], state: "yes" }, needs[1]] }, 0), null);
});

test("los puntos de la vacante suman lo mismo mientras trabaja y en el resultado", () => {
  const needs = [{ term: "curaciones", must: true, state: "new" as const }, { term: "trabajar en Ibagué", must: true, state: "new" as const }];
  const beats = beatsOf({ type: "match", final: true, fit: "yes", covered: [{ term: "curaciones", quote: "Curaciones", line: 3 }, { term: "RETHUS", quote: "RETHUS vigente", line: 1 }], near: [{ term: "BLS vigente", quote: "BLS, 2023" }], missing: ["gastrostomía"], confirm: ["turnos de 12 horas"] });
  const scene = beats.reduce<Scene>((s, b) => b.apply(s), { ...opening, needs });
  assert.deepEqual(scene.needs.map((n) => [n.term, n.state]), [["curaciones", "yes"], ["RETHUS", "yes"], ["BLS vigente", "near"], ["gastrostomía", "no"], ["turnos de 12 horas", "ask"]]);
});
