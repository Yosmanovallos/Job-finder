// AEO direct answers and page-2 hub enrichment. Offline: no database, no invented counts.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { countWords, salaryRangeFromJobs, buildLiveFactRows } from "../src/lib/aeo-direct-answer.js";
import {
  buildIntentAnswer,
  intentFaqItems,
  listIntentCategories,
  renderIntentAnswerHtml
} from "../src/lib/intent-pages.js";
import { faqPageJsonLd } from "../src/lib/aeo-direct-answer.js";
import {
  guideDirectAnswer,
  guideDirectAnswerSlugs,
  guideVisibleFaqs
} from "../src/lib/guide-direct-answers.js";
import { renderGuideBodyHtml } from "../src/lib/guides.js";
import { loadGuidesFrom, GUIDES_CONTENT_DIR } from "../src/server/guides-store.js";
import { renderGuidePageHtml } from "../src/server/routes/guides.js";
import { hubEnrichmentFor, hubVisibleFaqs, listHubEnrichments, renderHubEnrichmentHtml } from "../src/lib/hub-enrichment.js";
import { TOOL_PAGES, toolFaqJsonLd, toolVisibleFaqs } from "../src/lib/tools-content.js";
import { LABOR_VALUES, formatPesos } from "../src/lib/labor-values.js";
import { renderToolPageHtml } from "../src/server/routes/tools.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const indexHtml = fs.readFileSync(path.join(here, "..", "index.html"), "utf-8");

const TARGET_PATHS = [
  "/empleos/ibague",
  "/empleos/pasto",
  "/empleos/bucaramanga",
  "/empleos/valledupar",
  "/empleos/manizales",
  "/empleos/neiva",
  "/empleos/cucuta",
  "/empleos/santa-marta",
  "/empleos/caracas",
  "/empleos/bogota/sin-experiencia",
  "/empleos/medellin/sin-experiencia",
  "/empleos/ingeniero-civil",
  "/empresas/bancolombia",
  "/empresas/grupo-exito",
  "/empresas/epm"
];

function assertWordBand(label: string, text: string): void {
  const words = countWords(text);
  assert.ok(words >= 40 && words <= 60, `${label} has ${words} words`);
}

test("intent pages open with a question, a 40–60 word answer and no salary", () => {
  for (const category of listIntentCategories()) {
    const answer = buildIntentAnswer(category, 42, [{ company: "Acme", location: "Bogotá" }])!;
    assert.ok(answer.heading.startsWith("¿") && answer.heading.endsWith("?"), answer.heading);
    assertWordBand(answer.heading, answer.lead);
    const html = renderIntentAnswerHtml(answer);
    assert.ok(html.includes(`<h2>${answer.heading}</h2>`), answer.heading);
    assert.ok(html.includes(answer.lead));
    assert.equal(html.includes("Vacantes activas"), true);
    assert.ok(!/COP|\$|salario/i.test(html), html);
    if (category.city) assert.ok(!html.includes("ciudades"), html);
    const faq = faqPageJsonLd(intentFaqItems(answer)) as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    assert.equal(faq.mainEntity[0].name, answer.heading);
    assert.equal(faq.mainEntity[0].acceptedAnswer.text, answer.lead);
    for (const item of answer.items) {
      assert.ok(html.includes(item.question) && html.includes(item.answer));
    }
  }
  assert.equal(buildIntentAnswer(listIntentCategories()[0]!, 0, []), null);
});

test("live fact rows omit salary and companies when the page has no such data", () => {
  const thin = buildLiveFactRows({ total: 4, companyCount: 0, salaryRange: null, updatedLabel: null });
  assert.deepEqual(thin, [{ label: "Vacantes activas", value: "4" }]);
  const jobs = [
    { salaryMin: 1000, salaryMax: 2000, salaryCurrency: "COP" },
    { salaryMin: 1500, salaryMax: 1800, salaryCurrency: "COP" }
  ];
  assert.equal(salaryRangeFromJobs(jobs), null);
  const enough = [
    ...jobs,
    { salaryMin: 1100, salaryMax: 1900, salaryCurrency: "COP" }
  ];
  const range = salaryRangeFromJobs(enough);
  assert.ok(range);
  const rows = buildLiveFactRows({ total: 3, salaryRange: range, includeSalary: true });
  assert.equal(rows.some((row) => row.label === "Rango salarial publicado"), true);
  assert.equal(rows.find((row) => row.label === "Rango salarial publicado")!.value.includes("COP"), true);
  const hidden = buildLiveFactRows({ total: 3, salaryRange: range, includeSalary: false });
  assert.equal(hidden.some((row) => row.label === "Rango salarial publicado"), false);
});

test("calculators show a direct answer whose FAQPage matches the visible copy", () => {
  for (const tool of TOOL_PAGES) {
    assertWordBand(tool.path, tool.directAnswer.answer);
    assert.ok(tool.directAnswer.question.startsWith("¿"));
    const visible = toolVisibleFaqs(tool);
    const schema = toolFaqJsonLd(tool) as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    assert.equal(schema.mainEntity.length, visible.length);
    const html = renderToolPageHtml(indexHtml, tool, []);
    for (let i = 0; i < visible.length; i += 1) {
      assert.equal(schema.mainEntity[i].name, visible[i].question);
      assert.equal(schema.mainEntity[i].acceptedAnswer.text, visible[i].answer);
      assert.ok(html.includes(visible[i].question), tool.path);
      assert.ok(html.includes(visible[i].answer), tool.path);
    }
    assert.ok(html.includes("data-aeo-direct"), tool.path);
  }
  const liquidation = TOOL_PAGES.find((tool) => tool.slug === "calculadora-de-liquidacion")!;
  const wage = liquidation.directAnswer.facts?.find((row) => row.label.startsWith("Salario mínimo"));
  assert.equal(wage?.value, formatPesos(LABOR_VALUES.minimumWage));
});

test("every published guide has a direct answer aligned with FAQPage", () => {
  const guides = loadGuidesFrom(GUIDES_CONTENT_DIR);
  assert.ok(guides.length >= 20);
  const slugs = new Set(guideDirectAnswerSlugs());
  for (const guide of guides) {
    assert.ok(slugs.has(guide.meta.slug), guide.meta.slug);
    const block = guideDirectAnswer(guide.meta.slug)!;
    assertWordBand(guide.meta.slug, block.answer);
    assert.ok(!/\d{3,}|\$|%/.test(block.answer), `${guide.meta.slug} answer invents no figure`);
    const body = renderGuideBodyHtml(guide);
    assert.ok(body.startsWith("<section data-guide-aeo>"), guide.meta.slug);
    assert.ok(body.includes(block.question) && body.includes(block.answer));
    const page = renderGuidePageHtml(indexHtml, guide);
    const blocks = [...page.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((match) =>
      JSON.parse(match[1]!)
    );
    const faq = blocks.find((item) => item["@type"] === "FAQPage");
    assert.ok(faq, guide.meta.slug);
    const visible = guideVisibleFaqs(block);
    assert.equal(faq.mainEntity.length, visible.length);
    for (let i = 0; i < visible.length; i += 1) {
      assert.equal(faq.mainEntity[i].name, visible[i].question);
      assert.equal(faq.mainEntity[i].acceptedAnswer.text, visible[i].answer);
      assert.ok(page.includes(visible[i].question));
      assert.ok(page.includes(visible[i].answer));
    }
  }
  const sena = guideDirectAnswer("agencia-publica-de-empleo-sena")!;
  assert.equal(sena.tips?.length, 3);
  assert.ok((sena.faqs?.length ?? 0) >= 3 && (sena.faqs?.length ?? 0) <= 4);
});

test("page-2 hubs have unique copy, tips and FAQs, and the table uses only given facts", () => {
  assert.deepEqual(
    listHubEnrichments().map((hub) => hub.path).sort(),
    [...TARGET_PATHS].sort()
  );
  const answers = new Set<string>();
  const windows = new Map<string, string>();
  for (const path of TARGET_PATHS) {
    const hub = hubEnrichmentFor(path);
    assert.ok(hub, path);
    assert.equal(hub.path, path);
    assertWordBand(path, hub.answer);
    assert.equal(hub.tips.length, 3);
    assert.ok(hub.faqs.length >= 3 && hub.faqs.length <= 4, path);
    const prose = [hub.answer, ...hub.tips, ...hub.faqs.map((item) => `${item.question} ${item.answer}`)].join(" ");
    assert.ok(!/\d/.test(prose), `${path} copy has no invented figure`);
    assert.ok(!answers.has(hub.answer), path);
    answers.add(hub.answer);
    const words = hub.answer.split(/\s+/);
    for (let i = 0; i <= words.length - 8; i += 1) {
      const window = words.slice(i, i + 8).join(" ");
      const owner = windows.get(window);
      assert.ok(!owner || owner === path, `${path} repeats "${window}" from ${owner}`);
      windows.set(window, path);
    }
    const html = renderHubEnrichmentHtml(hub, [{ label: "Vacantes activas", value: "12" }]);
    assert.ok(html.includes(hub.question) && html.includes(hub.answer));
    assert.ok(html.includes("<td>12</td>"));
    assert.ok(!html.includes("<td>99</td>"));
    const faq = faqPageJsonLd(hubVisibleFaqs(hub)) as {
      mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }>;
    };
    assert.equal(faq.mainEntity[0].name, hub.question);
    assert.equal(faq.mainEntity[0].acceptedAnswer.text, hub.answer);
    assert.equal(faq.mainEntity.length, 1 + hub.faqs.length);
  }
  assert.equal(hubEnrichmentFor("/empleos/bogota"), null);
  assert.equal(hubEnrichmentFor("/dashboard"), null);
});
