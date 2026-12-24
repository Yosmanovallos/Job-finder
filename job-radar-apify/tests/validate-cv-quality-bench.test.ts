import assert from "node:assert/strict";
import { test } from "node:test";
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
