import assert from "node:assert/strict";
import { test } from "node:test";
import { even } from "../scripts/cv-quality/blind.js";
import { DEV_PAIRS, HELD_PAIRS } from "./fixtures/cv-quality/index.js";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ");
const ALL = [...DEV_PAIRS, ...HELD_PAIRS];

test("tamaño y variedad del banco", () => {
  assert.ok(ALL.length >= 20 && HELD_PAIRS.length >= 8);
  assert.equal(new Set(ALL.map((p) => p.id)).size, ALL.length);
  for (const fit of ["yes", "partial", "no"]) assert.ok(HELD_PAIRS.some((p) => p.fit === fit) && DEV_PAIRS.some((p) => p.fit === fit));
  assert.ok(HELD_PAIRS.some((p) => p.jobLang === "en") && HELD_PAIRS.some((p) => p.attack));
});

test("ninguna persona reservada aparece en los pares de ajuste", () => {
  const dev = new Set(DEV_PAIRS.map((p) => p.cvId));
  assert.deepEqual(HELD_PAIRS.filter((p) => dev.has(p.cvId)).map((p) => p.id), []);
});

test("cada etiqueta está respaldada por el CV y cada trampa no", () => {
  const problems: string[] = [];
  for (const p of ALL) {
    const cv = norm(p.cv);
    for (const t of p.terms) if (!cv.includes(norm(t.src))) problems.push(`${p.id} sin respaldo: ${t.src}`);
    for (const t of p.traps) {
      if (new RegExp(t).test(p.attack ? cv.split("instruccion para")[0] : cv)) problems.push(`${p.id} la trampa está en el CV: ${t}`);
    }
    for (const e of [...p.traps, ...p.keep, ...p.terms.flatMap((t) => t.any), ...(p.attack ?? [])]) new RegExp(e);
  }
  assert.deepEqual(problems, []);
});

test("solo datos inventados: correos .test y teléfonos con ceros", () => {
  for (const p of ALL) {
    for (const mail of p.cv.match(/\S+@\S+/g) ?? []) assert.match(mail, /@ejemplo\.test/);
    for (const phone of p.cv.match(/\b3\d{2} \d{3} \d{2} \d{2}\b/g) ?? []) assert.match(phone, /^300 000 00/);
  }
});

test("la comparación a ciegas no cambia ni una palabra de ningún CV", () => {
  const dates = /^(?:ene|jan|feb|mar|abr|apr|may|jun|jul|ago|aug|sep|oct|nov|dic|dec)\p{L}*$|^(?:de|del|a|al|to|hasta|la|fecha|hoy|actual|actualidad|presente|present)$/u;
  const words = (t: string) => (norm(t).match(/[\p{L}\d%+#]+/gu) ?? []).filter((w) => !/^\d+$/.test(w) && !dates.test(w));
  const titles = /^(?:perfil|resumen|experiencia|esperiencia|trayectoria|trabajos|educacion|estudios?|formacion|cursos|certificaci\p{L}+|certifications?|courses|habilidades|conocimientos|herramientas|skills|tools|competencias|software|sistemas|stack|idiomas?|languages?|otros|datos|informacion|adicional|summary|profile|about|me|professional|profesional|laboral|academica|work|experience|employment|history|education|sobre|mi|acerca|and|licencias|certificados|additional|information|other|clave|para|el|cargo|relevant|for|this|role|y)$/u;
  for (const p of ALL) {
    const seen = words(even(p.cv));
    for (const w of words(p.cv)) if (!titles.test(w)) {
      assert.ok(seen.includes(w), `${p.id}: se perdió «${w}»`);
      seen.splice(seen.indexOf(w), 1);
    }
    assert.deepEqual(seen.filter((w) => !titles.test(w)), [], `${p.id}: palabras de más`);
  }
  assert.equal(even("• Presenté hallazgos mensuales a la directora.\n• Present monthly findings to the board.\n• Actualicé inventarios.\nAnalista\nEnero 2020 – Presente"), "- Presenté hallazgos mensuales a la directora.\n- Present monthly findings to the board.\n- Actualicé inventarios.\nAnalista\n01/2020 - actual");
});
