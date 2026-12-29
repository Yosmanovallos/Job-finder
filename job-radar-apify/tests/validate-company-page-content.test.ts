// openspec/changes/company-page-content: pure, offline checks. Fixed clock.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  buildCompanyBreadcrumbList,
  buildCompanyInsights,
  renderCompanyInsightsHtml,
  renderCompanyNotFoundHtml
} from "../src/lib/company-insights.js";
import { buildCompaniesSitemapXml, companySitemapEnabled, companySitemapUrls, isSitemapCompany } from "../src/lib/company-sitemap.js";
import { buildHubIntentLinks, listIntentCategories } from "../src/lib/intent-pages.js";
import { buildCategoryPath, buildCompanyUrl, type SeoJob } from "../src/lib/job-seo.js";
import { LIQUIDATION_TOOL } from "../src/lib/tools-content.js";

const AS_OF = new Date("2026-12-23T15:00:00.000Z");
const indexHtml = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "index.html"), "utf-8");
const job = (n: number, over: Partial<SeoJob> = {}): SeoJob =>
  ({
    jobId: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
    title: "Analista de cartera",
    company: "Acme",
    location: "Bogotá, D.C.",
    country: "CO",
    source: "Computrabajo",
    url: `https://example.com/${n}`,
    publishedAt: "2026-12-20T12:00:00.000Z",
    ...over
  }) as SeoJob;

test("CPC-01 facts come only from the listed jobs", () => {
  const insights = buildCompanyInsights(
    "Acme",
    4,
    [job(1), job(2), job(3, { location: "Magangué, Bolívar" }), job(4, { location: "Colombia" })],
    "CO",
    AS_OF
  )!;
  const cities = insights.facts.find((fact) => fact.label === "Ciudades")!;
  assert.deepEqual(cities.items, [
    { label: "Bogotá", count: 2, href: "/empleos/bogota" },
    // A real place without a hub is text, and a country is not a city.
    { label: "Magangué", count: 1 }
  ]);
  assert.match(insights.summary, /^Acme tiene 4 vacantes activas en Colombia\. Las encontramos en Computrabajo\.$/);
  assert.ok(!JSON.stringify(insights).includes("Sin especificar"));
  assert.match(insights.basis, /todas las vacantes/);
  assert.equal(buildCompanyInsights("Acme", 0, [], "CO", AS_OF), null);
});

test("CPC-02 a capped list says it is a sample", () => {
  const jobs = Array.from({ length: 60 }, (_, n) => job(n));
  const insights = buildCompanyInsights("Acme", 253, jobs, "CO", AS_OF)!;
  assert.match(insights.summary, /253 vacantes activas/);
  assert.match(insights.basis, /las 60 vacantes más recientes/);
});

test("CPC-03 source text is escaped", () => {
  const html = renderCompanyInsightsHtml(buildCompanyInsights("<b>Acme</b>", 1, [job(1, { location: "<img src=x>" })], "CO", AS_OF));
  assert.ok(!html.includes("<img") && !html.includes("<b>Acme"));
  assert.equal(renderCompanyInsightsHtml(null), "");
});

test("CPC-04 breadcrumb matches the visible trail of each country", () => {
  const ve = buildCompanyBreadcrumbList("Acme", "VE") as { itemListElement: Array<{ item: string }> };
  assert.deepEqual(ve.itemListElement.map((item) => item.item), ["https://buscotrabajo.co/ve/empresas", buildCompanyUrl("Acme", "VE")]);
});

test("CPC-05 the 404 page is noindex, has no canonical and never repeats the slug as a name", () => {
  const html = renderCompanyNotFoundHtml(indexHtml, "</script><i>x", "VE");
  assert.match(html, /<meta name="robots" content="noindex">/);
  assert.ok(!/rel="canonical"/.test(html));
  assert.ok(!html.includes("</script><i>x"));
  for (const href of ["/ve/dashboard", "/ve/empresas", "/ve/empleos"]) assert.ok(html.includes(`href="${href}"`), href);
  assert.ok(html.includes('"notFound":true'));
});

test("CPC-06 the sitemap lists only useful company pages, once", () => {
  assert.equal(isSitemapCompany("TP", 75), true);
  for (const name of ["J.", "M. M.", "A. S.", "Magneto empleos", "Magneto", "ReliefWeb", "Universia Brasil", "Computrabajo", "Jobgether", "Empresa Confidencial"]) {
    assert.equal(isSitemapCompany(name, 500), false, name);
  }
  assert.equal(isSitemapCompany("Banco Agrario", 9), false);
  const urls = companySitemapUrls({
    CO: [{ company: "BairesDev", count: 253 }, { company: "Banco Agrario", count: 10 }],
    VE: [{ company: "BairesDev", count: 241 }, { company: "Empresas Polar", count: 31 }]
  });
  assert.deepEqual(urls, [
    "https://buscotrabajo.co/empresas/bairesdev",
    "https://buscotrabajo.co/empresas/banco-agrario",
    "https://buscotrabajo.co/ve/empresas/empresas-polar"
  ]);
  assert.equal(buildCompaniesSitemapXml(urls).match(/<loc>/g)?.length, 3);
  assert.equal(companySitemapEnabled({}), true);
  assert.equal(companySitemapEnabled({ COMPANY_SITEMAP_ENABLED: "false" }), false);
});

test("CPC-07 «sin experiencia» links its city versions that pass the guard", () => {
  const pages = listIntentCategories();
  const national = pages.find((page) => buildCategoryPath(page) === "/empleos/sin-experiencia")!;
  const totals = new Map([["/empleos/bogota/sin-experiencia", 80], ["/empleos/medellin/sin-experiencia", 29], ["/empleos/cali/sin-experiencia", 7]]);
  assert.deepEqual(
    buildHubIntentLinks(national, (page) => totals.get(buildCategoryPath(page))).map((link) => link.href).sort(),
    ["/empleos/bogota/sin-experiencia", "/empleos/medellin/sin-experiencia"]
  );
  assert.deepEqual(buildHubIntentLinks(national, () => undefined), []);
  for (const page of pages.filter((entry) => entry.city)) {
    assert.deepEqual(buildHubIntentLinks(page, () => 100), [], buildCategoryPath(page));
  }
});

test("national intent links respect the country, intent and known job threshold", () => {
  const pages = listIntentCategories();
  for (const parent of pages.filter((page) => !page.city)) {
    const children = pages.filter((page) => page.city && page.intent === parent.intent && page.country === parent.country);
    const links = buildHubIntentLinks(parent, () => 10);
    assert.deepEqual(links.map((link) => link.href), children.map((child) => buildCategoryPath(child)), buildCategoryPath(parent));
    assert.equal(new Set(links.map((link) => link.href)).size, links.length);
    assert.deepEqual(buildHubIntentLinks(parent, () => 9), []);
    assert.deepEqual(buildHubIntentLinks(parent, () => undefined), []);
  }
  const remote = pages.find((page) => buildCategoryPath(page) === "/empleos/remoto")!;
  assert.deepEqual(buildHubIntentLinks(remote, (page) => page.city === "Cali" ? 10 : 9), [
    { href: "/empleos/cali/remoto", label: "Trabajo remoto en Cali" }
  ]);
});

test("CPC-08 the calculator says it is not the Ministry's", () => {
  assert.ok(LIQUIDATION_TOOL.introduction.some((line) => /independiente/.test(line) && /no es la calculadora del Ministerio del Trabajo/.test(line)));
  assert.ok(!/ministerio/i.test(LIQUIDATION_TOOL.title + LIQUIDATION_TOOL.description));
});
