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

// R4e — «✨ Que la IA lo redacte» rewrites the bullet that proves the requirement; never a duplicate.
import { applyDraft, rephraseProblem, rephraseSource } from "../src/lib/resume-tailor/cards.js";

test("R4E-DRAFT: a rephrase REPLACES its source bullet and moves it to the top (no duplicate)", () => {
  const f = cv();
  f.experience[0].bullets.push({ id: "b2", source: "user", sourceSpan: null, text: "Analicé logs del sistema en AWS EC2 para diagnosticar fallas de los scripts." } as any);
  const rewrite = "Validé defectos analizando logs del sistema en AWS EC2 para diagnosticar fallas de los scripts.";
  assert.equal(rephraseSource(f, "e1", rewrite)?.bulletId, "b2");
  const next = applyDraft(f, "e1", rewrite);
  assert.equal(next.experience[0].bullets.length, 2);
  assert.equal(next.experience[0].bullets[0].text, rewrite);
  assert.equal(next.experience[0].bullets[0].id, "b2");
  assert.equal(next.experience[0].bullets[0].sourceSpan, null);
  assert.ok(!next.experience[0].bullets.some((b) => b.text.startsWith("Analicé logs")));
});

test("R4E-DRAFT: losing a tool or number, or adding a tool, is caught; such a text is ADDED, never swapped in", () => {
  const src = "Diseñé 40 casos de prueba para la API de pagos con Postman.";
  assert.equal(rephraseProblem(src, "Diseñé 40 casos de prueba de API de pagos."), "lost_tool");
  assert.equal(rephraseProblem(src, "Diseñé casos de prueba para la API de pagos con Postman."), "lost_number");
  assert.equal(rephraseProblem(src, "Diseñé 40 casos de prueba para la API de pagos con Postman y Jenkins."), "new_tool");
  assert.equal(rephraseProblem(src, "Validé la API de pagos con 40 casos de prueba diseñados en Postman."), null);
  const f = cv();
  const next = applyDraft(f, "e1", "Diseñé casos de prueba para la API de pagos con Postman y Jenkins.");
  assert.equal(next.experience[0].bullets.length, 2, "a text that adds a tool is not swapped for the original bullet");
});

test("R4E-DRAFT: an unrelated text is not taken for a rephrase", () => {
  assert.equal(rephraseSource(cv(), "e1", "Coordiné la logística de eventos corporativos."), null);
});

// R4e — years of experience may only be attached to the area the CV says.
import { validateProposal, yearsScopeClaims } from "../src/lib/resume-tailor/factuality.js";

test("R4E-YEARS «4 years in technical support» when the CV says «4 years in testing» is caught; the CV's own wording passes", () => {
  const cvProfile = "QA Engineer and Automation with over 4 years of experience in manual and automated testing for web and mobile applications.";
  assert.deepEqual(yearsScopeClaims("QA Engineer with over 4 years of experience in manual and automated testing for web applications.", [cvProfile]), []);
  const bad = yearsScopeClaims("QA Engineer with over 4 years of experience working in technical support and troubleshooting.", [cvProfile]);
  assert.equal(bad.length, 1);
  assert.notEqual(validateProposal({ after: "QA Engineer with over 4 years of experience working in technical support.", sources: [cvProfile] }).verdict, "accept");
  // Spanish too.
  const es = "Analista con 3 años de experiencia en pruebas de software.";
  assert.deepEqual(yearsScopeClaims("Analista con 3 años de experiencia en pruebas de software web.", [es]).length, 1);
  assert.deepEqual(yearsScopeClaims("Analista con 3 años de experiencia en pruebas de software.", [es]), []);
});

import { guardedDraft, KEPT_ORIGINAL_WHY } from "../src/lib/resume-tailor/cards.js";

test("R4E-GUARD a rewrite that would LOWER the score shows the original bullet instead; one that doesn't is kept", () => {
  const f = cv();
  const original = f.experience[0].bullets[0].text; // «Diseñé casos de prueba para la API de pagos con Postman.»
  const rewrite = "Diseñé casos de prueba de la API con Postman.";
  // A score that rewards the word «pagos»: dropping it lowers the score.
  const score = (x: typeof f) => (x.experience[0].bullets.some((b) => /pagos/.test(b.text)) ? 10 : 5);
  assert.deepEqual(guardedDraft(f, "e1", rewrite, score), { text: original, kept: true });
  assert.deepEqual(guardedDraft(f, "e1", rewrite, () => 7), { text: rewrite, kept: false });
  assert.ok(KEPT_ORIGINAL_WHY.length > 20);
});

import { vacancyEcho } from "../src/lib/resume-tailor/factuality.js";

test("R4E-ECHO phrases copied from the vacancy that the CV never says are caught; the CV's own words and neutral words pass", () => {
  const cvText = ["Executed complex SQL queries and validated Power BI reports to guarantee data integrity and accuracy."];
  const req = "Proven experience in data analysis, specifically in extracting actionable insights from raw data.";
  assert.deepEqual(vacancyEcho("Executed complex SQL queries and validated Power BI reports, extracting actionable insights from raw data.", cvText, req).sort(), ["actionable", "extracting", "insight", "raw"].sort());
  assert.deepEqual(vacancyEcho("Validated Power BI reports by executing complex SQL queries to guarantee data integrity.", cvText, req), []);
  assert.deepEqual(vacancyEcho("Bilingual professional who validated Power BI reports.", cvText, "Recruiting professional"), []);
});

import { bestExperienceFor } from "../src/lib/resume-tailor/cards.js";
import { realRelation } from "../src/resume-studio/ai/tailor-service.js";

test("R4E-RELATION a bullet must share a real (non-generic) word root with the requirement; the best-matching job is suggested", () => {
  assert.equal(realRelation("You have built AI tooling others rely on: agents, evals or multi-step workflows.", "Designed end-to-end RPA workflows using Power Automate."), 0);
  assert.ok(realRelation("Coding experience — scripting, debugging, or log analysis", "Analyzed system logs to diagnose issues with executed scripts.") >= 2);
  const f = cv();
  f.experience.push({ id: "e2", source: "user", sourceSpan: null, role: "QA", company: "Otra S.A.S.", city: "", startDate: "2019-01", endDate: "2020-12", current: false, bullets: [{ id: "b9", source: "user", sourceSpan: null, text: "Analyzed business requirements to define scope and design test plans." }] } as any);
  assert.equal(bestExperienceFor("Experience analyzing business requirements and translating them into test plans.", f)?.experienceId, "e2");
});
