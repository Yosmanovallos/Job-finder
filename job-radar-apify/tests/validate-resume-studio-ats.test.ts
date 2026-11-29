import assert from "node:assert/strict";
import { test } from "node:test";
import { atsParseChecks, docxXmlText, keywordReport, knockouts, textSimilarity } from "../src/lib/resume-tailor/ats-check.js";
import { analyzeJob } from "../src/lib/resume-tailor/requirements.js";
import { emptyResumeFacts, type ResumeFacts } from "../src/lib/resume-studio.js";
import { buildResumeDocumentXml } from "../src/resume-studio/docx.js";

// R4e — the deterministic ATS checks: parse-back, keywords, knockouts. Synthetic data only.

function cv(): ResumeFacts {
  const f = emptyResumeFacts();
  f.basics.fullName = "Ana Prueba Demo";
  f.basics.email = "ana@example.com";
  f.basics.city = "Bogotá";
  f.basics.headline = "Analista de QA";
  f.summary = "Analista de QA con pruebas manuales y automatizadas. Diseño casos de prueba con Postman.";
  f.experience = [
    { id: "e1", source: "user", sourceSpan: null, role: "Analista de QA", company: "Empresa Demo S.A.S.", city: "Bogotá", startDate: "2021-03", endDate: "", current: true, bullets: [{ id: "b1", source: "user", sourceSpan: null, text: "Diseñé casos de prueba para la API de pagos con Postman." }] }
  ] as any;
  f.education = [{ id: "d1", source: "user", sourceSpan: null, degree: "Ingeniería de Sistemas", institution: "Universidad Demo", city: "Bogotá", startDate: "2015-01", endDate: "2020-12" }] as any;
  f.skills = [{ id: "s1", source: "user", sourceSpan: null, name: "Postman" }, { id: "s2", source: "user", sourceSpan: null, name: "SQL" }] as any;
  f.languages = [{ id: "l1", source: "user", sourceSpan: null, name: "Inglés", level: "B2" }] as any;
  return f;
}

test("ATS-PARSE: the real DOCX builder's text passes every parse check", () => {
  const f = cv();
  const text = docxXmlText(buildResumeDocumentXml(f, "clasica"));
  const failed = atsParseChecks(f, text).filter((c) => !c.ok);
  assert.deepEqual(failed, []);
});

test("ATS-PARSE: a lost job, a lost bullet and a missing heading are caught", () => {
  const f = cv();
  const text = docxXmlText(buildResumeDocumentXml(f, "clasica")).replace("Empresa Demo S.A.S.", "").replace(/Diseñé casos de prueba/g, "").replace(/^HABILIDADES$/im, "");
  const ids = atsParseChecks(f, text).filter((c) => !c.ok).map((c) => c.id);
  assert.ok(ids.includes("jobs"));
  assert.ok(ids.includes("bullets"));
  assert.ok(ids.includes("headings"));
});

test("ATS-PARSE: a heading word inside a sentence is not a section; camel-case the CV spells is not glued", () => {
  const f = cv();
  f.summary = "Perfil orientado a TypeScript y calidad.";
  f.skills.push({ id: "s3", source: "user", sourceSpan: null, name: "TypeScript" } as any);
  const text = docxXmlText(buildResumeDocumentXml(f, "clasica"));
  assert.deepEqual(atsParseChecks(f, text).filter((c) => !c.ok), []);
  const ids = atsParseChecks(f, `${text}\nExperienciaAnalista`).filter((c) => !c.ok).map((c) => c.id);
  assert.deepEqual(ids, ["layout"]);
});

test("ATS-KEYWORDS: truthful skills must show; skills the person lacks are gaps, never written", () => {
  const job = analyzeJob({ title: "QA Engineer", description: "Requisitos:\n- Experiencia con Postman y SQL\n- Experiencia con Selenium\n" });
  const original = "Analista de QA. Usé Postman y SQL en pruebas.";
  const f = cv();
  const r = keywordReport(job, "QA Engineer", original, [], f);
  assert.ok(r.truthful.includes("Postman") && r.truthful.includes("SQL"));
  assert.deepEqual(r.missedTruthful, []);
  assert.ok(r.gaps.includes("Selenium"));
  assert.deepEqual(r.unsupported, []);
  // The final CV dropped SQL: a truthful keyword lost = adaptation bug.
  const lost = cv();
  lost.skills = lost.skills.filter((s) => s.name !== "SQL");
  assert.deepEqual(keywordReport(job, "QA Engineer", original, [], lost).missedTruthful, ["SQL"]);
  // The final CV shows Selenium with no source: unsupported.
  const added = cv();
  added.skills.push({ id: "s9", source: "user", sourceSpan: null, name: "Selenium" } as any);
  assert.deepEqual(keywordReport(job, "QA Engineer", original, [], added).unsupported, ["Selenium"]);
});

test("ATS-KNOCKOUT: years, English level and degree are reported, not hidden", () => {
  const f = cv();
  const now = new Date("2026-11-28T00:00:00Z");
  const k = knockouts("Requisitos: 3 años de experiencia en QA. Inglés B2 o superior. Título profesional en ingeniería.", "Analista de QA", f, now);
  const by = Object.fromEntries(k.map((x) => [x.id, x.result]));
  assert.equal(by.years, "met");
  assert.equal(by.english, "met");
  assert.equal(by.degree, "met");
  const k2 = knockouts("Minimum 8 years of experience in QA. English C1.", "QA Analyst", f, now);
  const by2 = Object.fromEntries(k2.map((x) => [x.id, x.result]));
  assert.equal(by2.years, "not_met");
  assert.equal(by2.english, "not_met");
});

test("ATS-TEMPLATE: similarity separates a copied summary from a tailored one", () => {
  const a = "Analista de QA con pruebas de API en Postman para pagos.";
  assert.equal(textSimilarity(a, a), 1);
  assert.ok(textSimilarity(a, "Ejecutivo comercial con prospección de clientes y cierre de ventas.") < 0.2);
});
