// Wave 3 SEO/AEO/GEO growth tests: offline, deterministic, fixed clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CITY_INTENTS,
  GUARDED_CITY_HUBS,
  SITE_URL,
  buildCategoryBreadcrumbList,
  buildCategoryMeta,
  buildCategoryPath,
  isGuardedCityHub,
  resolveCategoryPath,
  resolveCategorySlug,
  slugify
} from "../src/lib/job-seo.js";
import {
  INTENT_PAGE_CACHE_ENTRIES,
  buildIntentHreflangTags,
  intentFilters,
  intentRobots,
  listIntentCategories
} from "../src/lib/intent-pages.js";
import { buildFaqItems, buildFaqPageJsonLd } from "../src/lib/faq-content.js";
import { buildLlmsTxt, injectRouteMeta } from "../src/lib/agent-readiness.js";
import { ROUTE_META } from "../src/lib/page-meta.js";
import { withServerText } from "../src/lib/route-server-text.js";
import { COLOMBIA_HOLIDAYS_2027, LABOR_VALUES } from "../src/lib/labor-values.js";
import { computePrimaServicios, nextColombiaHoliday } from "../src/lib/labor-calculators.js";
import {
  HOLIDAYS_2027_TOOL,
  PRIMA_TOOL,
  TOOL_PAGES,
  toolFaqJsonLd,
  toolPublicContent,
  toolVisibleFaqs
} from "../src/lib/tools-content.js";
import { renderToolPageHtml } from "../src/server/routes/tools.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf-8");

test("Wave 3 guarded city hubs include metro CO cities and scale cache cleanly", () => {
  for (const label of ["Itagüí", "Envigado", "Bello", "Sabaneta", "Cajicá", "Floridablanca", "Mosquera", "Funza", "Dosquebradas"]) {
    const resolved = resolveCategorySlug(slugify(label), "CO");
    assert.ok(resolved, `${label} resolves`);
    assert.equal(resolved.kind, "ciudad");
    assert.equal(resolved.country, "CO");
    assert.equal(isGuardedCityHub(resolved), true);
  }
  assert.equal(intentRobots(9), "noindex,follow");
  assert.equal(intentRobots(10), null);
  assert.ok(INTENT_PAGE_CACHE_ENTRIES >= listIntentCategories().length + GUARDED_CITY_HUBS.length);
});

test("Wave 3 city x intent matrix expands cleanly without altering existing routes", () => {
  assert.ok(CITY_INTENTS.length >= 20);
  const expected: Array<[string[], string, string]> = [
    [["bogota", "sin-experiencia"], "CO", "/empleos/bogota/sin-experiencia"],
    [["barranquilla", "sin-experiencia"], "CO", "/empleos/barranquilla/sin-experiencia"],
    [["bucaramanga", "remoto"], "CO", "/empleos/bucaramanga/remoto"],
    [["medellin", "fines-de-semana"], "CO", "/empleos/medellin/fines-de-semana"],
    [["cali", "medio-tiempo"], "CO", "/empleos/cali/medio-tiempo"],
    [["bogota", "temporada"], "CO", "/empleos/bogota/temporada"],
    [["caracas", "sin-experiencia"], "VE", "/empleos/caracas/sin-experiencia"]
  ];
  for (const [segments, country, expectedPath] of expected) {
    const resolved = resolveCategoryPath(segments, country);
    assert.ok(resolved, expectedPath);
    assert.equal(resolved.kind, "intencion");
    assert.equal(resolved.country, country);
    assert.equal(buildCategoryPath(resolved), expectedPath);
    assert.equal(buildIntentHreflangTags(resolved, { CO: 100, VE: 100 }), "");
    assert.equal(intentFilters(resolved).country, country);
  }
});

test("Wave 3 category BreadcrumbList links up to /empleos and /ve/empleos", () => {
  const coCity = resolveCategorySlug("bucaramanga", "CO")!;
  const coCrumb = buildCategoryBreadcrumbList(buildCategoryMeta(coCity, 50), coCity) as {
    itemListElement: Array<{ position: number; item: string }>;
  };
  assert.equal(coCrumb.itemListElement.length, 3);
  assert.equal(coCrumb.itemListElement[0].item, SITE_URL);
  assert.equal(coCrumb.itemListElement[1].item, `${SITE_URL}/empleos`);
  assert.equal(coCrumb.itemListElement[2].item, `${SITE_URL}/empleos/bucaramanga`);

  const veRole = resolveCategorySlug("asesor-comercial", "VE")!;
  const veCrumb = buildCategoryBreadcrumbList(buildCategoryMeta(veRole, 20), veRole) as {
    itemListElement: Array<{ position: number; item: string }>;
  };
  assert.equal(veCrumb.itemListElement.length, 3);
  assert.equal(veCrumb.itemListElement[0].item, `${SITE_URL}/ve`);
  assert.equal(veCrumb.itemListElement[1].item, `${SITE_URL}/ve/empleos`);
  assert.equal(veCrumb.itemListElement[2].item, `${SITE_URL}/ve/empleos/asesor-comercial`);

  const cityIntent = resolveCategoryPath(["bogota", "sin-experiencia"], "CO")!;
  const cityIntentCrumb = buildCategoryBreadcrumbList(buildCategoryMeta(cityIntent, 80), cityIntent) as {
    itemListElement: Array<{ position: number; item: string }>;
  };
  assert.equal(cityIntentCrumb.itemListElement.length, 4);
  assert.equal(cityIntentCrumb.itemListElement[2].item, `${SITE_URL}/empleos/bogota`);
  assert.equal(cityIntentCrumb.itemListElement[3].item, `${SITE_URL}/empleos/bogota/sin-experiencia`);
});

test("Wave 3 FAQPage JSON-LD matches visible Q&As on /preguntas and /herramientas/*", () => {
  const faqSchema = buildFaqPageJsonLd("CO") as { "@type": string; mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
  const visibleFaq = buildFaqItems("CO");
  assert.equal(faqSchema["@type"], "FAQPage");
  assert.equal(faqSchema.mainEntity.length, visibleFaq.length);
  for (let i = 0; i < visibleFaq.length; i += 1) {
    assert.equal(faqSchema.mainEntity[i].name, visibleFaq[i].question);
    assert.equal(faqSchema.mainEntity[i].acceptedAnswer.text, visibleFaq[i].answer);
  }
  const preguntasHtml = injectRouteMeta(indexHtml, "/preguntas", {
    ...withServerText("/preguntas", ROUTE_META["/preguntas"]!),
    extraJsonLd: [faqSchema]
  });
  assert.ok(preguntasHtml.includes('"@type":"FAQPage"'));

  for (const tool of TOOL_PAGES) {
    const html = renderToolPageHtml(indexHtml, tool, []);
    assert.ok(html.includes('"@type":"FAQPage"'), `${tool.path} emits FAQPage JSON-LD`);
    const schema = toolFaqJsonLd(tool) as { mainEntity: Array<{ name: string; acceptedAnswer: { text: string } }> };
    const content = toolPublicContent(tool);
    const faqSection = content.sections.find((section) => section.heading === "Preguntas frecuentes");
    assert.ok(faqSection, `${tool.path} includes visible FAQ section`);
    const visible = toolVisibleFaqs(tool);
    assert.equal(schema.mainEntity.length, visible.length);
    for (let i = 0; i < visible.length; i += 1) {
      assert.equal(schema.mainEntity[i].name, visible[i].question);
      assert.equal(schema.mainEntity[i].acceptedAnswer.text, visible[i].answer);
      assert.ok(html.includes(visible[i].question), `${tool.path} renders question in HTML`);
      assert.ok(html.includes(visible[i].answer), `${tool.path} renders answer in HTML`);
    }
  }
});

test("Wave 3 computePrimaServicios follows CST art. 306 and rejects salario integral", () => {
  const smmlv = LABOR_VALUES.minimumWage;
  const aux = LABOR_VALUES.transportAllowance;

  const full = computePrimaServicios({ salary: smmlv, salaryType: "ordinario", transportAllowance: true, daysWorked: 180 });
  assert.ok(!("error" in full));
  assert.equal(full.base, smmlv + aux);
  assert.equal(full.amount, 1_000_000);

  const aboveTwo = computePrimaServicios({ salary: 4_000_000, salaryType: "ordinario", transportAllowance: true, daysWorked: 180 });
  assert.ok(!("error" in aboveTwo));
  assert.equal(aboveTwo.transport, 0);
  assert.equal(aboveTwo.amount, 2_000_000);

  const partial = computePrimaServicios({ salary: 2_500_000, salaryType: "ordinario", transportAllowance: true, daysWorked: 90 });
  assert.ok(!("error" in partial));
  assert.equal(partial.base, 2_500_000 + aux);
  assert.equal(partial.amount, Math.round(((2_500_000 + aux) * 90) / 360));

  const integral = computePrimaServicios({ salary: 13 * smmlv, salaryType: "integral", transportAllowance: false, daysWorked: 180 });
  assert.ok("error" in integral);

  const badDays = computePrimaServicios({ salary: smmlv, salaryType: "ordinario", transportAllowance: true, daysWorked: 200 });
  assert.ok("error" in badDays);
});

test("Wave 3 Colombia 2027 holiday calendar verifies all 19 dates and UTC weekdays", () => {
  assert.equal(COLOMBIA_HOLIDAYS_2027.length, 19);
  const weekdayByUtcDay = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"] as const;
  const seen = new Set<string>();
  for (const holiday of COLOMBIA_HOLIDAYS_2027) {
    assert.ok(!seen.has(holiday.isoDate), `unique date ${holiday.isoDate}`);
    seen.add(holiday.isoDate);
    const utcDay = new Date(`${holiday.isoDate}T12:00:00Z`).getUTCDay();
    assert.equal(holiday.weekday, weekdayByUtcDay[utcDay], `${holiday.isoDate} weekday`);
    assert.equal(holiday.isMondayBridge, holiday.weekday === "Lunes", `${holiday.isoDate} bridge flag`);
  }
  const chiquinquira = COLOMBIA_HOLIDAYS_2027.find((h) => h.isoDate === "2027-07-12");
  assert.ok(chiquinquira, "Ley 2578 de 2026 holiday (Jul 9 -> Mon Jul 12 2027) present");
  assert.equal(chiquinquira.rule, "Ley 2578 de 2026 + Ley Emiliani");

  const next = nextColombiaHoliday("2027-07-06");
  assert.ok(next);
  assert.equal(next.holiday.isoDate, "2027-07-12");
  assert.equal(next.daysRemaining, 6);
  assert.equal(nextColombiaHoliday("2027-12-26"), null);
});

test("Wave 3 discovery: static/sitemap.xml and llms.txt include new assets", () => {
  const sitemap = fs.readFileSync(path.join(root, "static/sitemap.xml"), "utf-8");
  assert.ok(sitemap.includes(`<loc>${SITE_URL}${PRIMA_TOOL.path}</loc>`));
  assert.ok(sitemap.includes(`<loc>${SITE_URL}${HOLIDAYS_2027_TOOL.path}</loc>`));
  assert.ok(sitemap.includes(`<loc>${SITE_URL}/dashboard</loc>`));

  const llms = buildLlmsTxt(true, true);
  assert.ok(llms.includes(`${SITE_URL}/empresas-oficiales`));
  assert.ok(llms.includes("festivos 2027"));
});
