import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  BUSCOTRABAJO_SAME_AS,
  MARKET_DATA_SOURCE_LINE,
  MARKET_CITY_MIN_JOBS,
  MARKET_MIN_CELL,
  MARKET_MIN_SALARY_JOBS,
  buildMarketCityEditions,
  buildMarketCityReportContent,
  buildMarketReportIndexContent,
  isMarketCityEditions,
  marketCityBreadcrumbJsonLd,
  marketCityEditionPath,
  marketCityReportJsonLd,
  previousCityReport,
  type MarketCityEditions,
  MARKET_REPORT_INDEX_PATH,
  MARKET_REPORT_PATH,
  buildHomeMarketFigures,
  buildHubComparison,
  buildHomeCityContext,
  buildMarketReportContent,
  buildMarketSnapshot,
  compareMarketSnapshots,
  isMarketSnapshot,
  knownStaticHubTotal,
  marketEditionPath,
  marketReportBreadcrumbJsonLd,
  marketReportIndexJsonLd,
  marketReportJsonLd,
  marketReportSitemapEntries,
  marketReportsEnabled,
  parseMarketReportPath,
  previousEdition,
  staticHubRobots,
  type MarketRow,
  type MarketSnapshot
} from "../src/lib/market-report.js";
import { applyJobFilters, CITY_OPTIONS, jobMatchesRole } from "../src/lib/job-filters.js";
import { buildCategoriesSitemapXml, buildCategoryPath, type ResolvedCategory } from "../src/lib/job-seo.js";
import { DEFAULT_ROLES_200 } from "../src/queue/scheduler.js";
import { buildLlmsTxt, renderContentHtml, renderContentMarkdown } from "../src/lib/agent-readiness.js";
import { openDataCsvCell, parseMarketOpenDataPath, renderMarketOpenData } from "../src/lib/market-open-data.js";
import { MIN_LISTING_JOBS_FOR_ADS } from "../src/lib/ad-eligibility.js";
import type { Job } from "../src/sources/types.js";

// openspec/changes/adsense-readiness F4 — own data (CX-2, CX-6, SP-2, SP-6,
// AV-1, AV-2). Offline: synthetic rows only, no database, no network.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const read = (file: string) => fs.readFileSync(path.join(root, file), "utf-8");
const CUTOFF = new Date("2026-11-14T15:00:00.000Z");
const DAY = 86_400_000;

/** Body of server.ts's handleMarketReportRoute, up to the next top-level declaration. */
function reportHandler(server: string): string {
  const start = server.indexOf("async function handleMarketReportRoute");
  assert.ok(start > 0, "handleMarketReportRoute exists");
  const rest = server.slice(start + 10);
  const end = rest.search(/\n(?:async function|function|const|server\.listen)\b/);
  return server.slice(start, start + 10 + (end > 0 ? end : rest.length));
}

const CITY_LOCATIONS = ["Bogotá, D.C.", "Medellín, Antioquia", "Cali", "Barranquilla", "Cartagena", "Bucaramanga", "Pereira", "Manizales"];
const TITLES = [
  "Asesor comercial",
  "Auxiliar administrativo",
  "Auxiliar de enfermería",
  "Ejecutivo de ventas",
  "Contador público",
  "Desarrollador full stack",
  "Analista de logística",
  "Diseñador gráfico",
  "Ingeniero industrial",
  "Ingeniero civil"
];
const COMPANIES = ["Acme SAS", "Globex", "Initech", "Umbrella", "Confidencial", "Hooli", "Stark"];
const SOURCES = ["LinkedIn", "Computrabajo", "Elempleo", "Portal oficial", "Magneto"];

// Deterministic spread: every city, title, company, source and modality
// gets a different weight, so the figures differ between hubs.
function syntheticRows(count: number, seed = 1, withSalary = 0): MarketRow[] {
  const rows: MarketRow[] = [];
  for (let i = 0; i < count; i++) {
    const k = i * 7 + seed;
    const cityIndex = (k * k) % (CITY_LOCATIONS.length + 2);
    const location = cityIndex >= CITY_LOCATIONS.length ? (cityIndex % 2 ? "Remoto" : "Colombia") : CITY_LOCATIONS[cityIndex]!;
    rows.push({
      title: TITLES[(k * 3) % TITLES.length]!,
      company: COMPANIES[(k * 5) % COMPANIES.length]!,
      location,
      source: SOURCES[(k * 11) % SOURCES.length]!,
      sources: [SOURCES[(k * 11) % SOURCES.length]!],
      remoteType: k % 9 === 0 ? "remote" : k % 13 === 0 ? "hybrid" : null,
      publishedAt: new Date(CUTOFF.getTime() - ((k % 29) + 0.5) * DAY).toISOString(),
      country: location === "Remoto" ? null : "CO",
      salaryMin: i < withSalary ? 1_500_000 + (i % 10) * 250_000 : null,
      salaryMax: i < withSalary ? 2_000_000 + (i % 10) * 250_000 : null,
      salaryCurrency: i < withSalary ? "COP" : null
    });
  }
  return rows;
}

const asJobs = (rows: MarketRow[]): Job[] =>
  rows.map((row, index) => ({
    jobId: String(index),
    title: row.title,
    company: row.company ?? "Confidencial",
    location: row.location ?? "",
    url: `https://example.com/${index}`,
    dateText: "",
    source: row.source,
    sources: row.sources,
    country: row.country,
    remoteType: row.remoteType ?? undefined,
    publishedAt: row.publishedAt
  })) as Job[];

async function snapshotOf(rows: MarketRow[], cutoff = CUTOFF): Promise<MarketSnapshot> {
  return buildMarketSnapshot(rows, { country: "CO", cutoff });
}

test("ADS-050 snapshot figures are computed from the rows with the dashboard's own filters", async () => {
  const rows = syntheticRows(900);
  const snapshot = await snapshotOf(rows);
  const jobs = asJobs(rows);
  assert.equal(snapshot.total, rows.length);
  assert.equal(snapshot.cutoff, CUTOFF.toISOString());
  assert.equal(snapshot.period, "2026-11");
  assert.equal(snapshot.cityHubs, CITY_OPTIONS.length);
  // Cities: every CO city hub, counted with the hub's own filter; groups
  // under the minimum cell are absent (suppressed), never rounded.
  for (const label of CITY_OPTIONS) {
    const expected = applyJobFilters(jobs, { cities: [label], country: "CO" }).length;
    const entry = snapshot.cities.find((city) => city.label === label);
    if (expected >= MARKET_MIN_CELL) assert.equal(entry?.count, expected, label);
    else assert.equal(entry, undefined, `${label} (${expected}) is suppressed`);
  }
  // Roles: the same matcher as the role hubs and the role filter.
  assert.ok(snapshot.roles.length > 0);
  for (const label of DEFAULT_ROLES_200) {
    const expected = jobs.filter((job) => jobMatchesRole(label, job)).length;
    const entry = snapshot.roles.find((role) => role.label === label);
    if (expected >= MARKET_MIN_CELL) assert.equal(entry?.count, expected, label);
    else assert.equal(entry, undefined, label);
  }
  for (let i = 1; i < snapshot.cities.length; i++) assert.ok(snapshot.cities[i - 1]!.count >= snapshot.cities[i]!.count);
  const official = rows.filter((row) => row.source === "Portal oficial" || row.sources.includes("Portal oficial")).length;
  assert.equal(snapshot.official, official >= MARKET_MIN_CELL ? official : null);
  const modalitySum = Object.values(snapshot.modalities).reduce<number>((sum, value) => sum + (value ?? 0), 0);
  assert.ok(modalitySum <= snapshot.total);
  assert.ok(!snapshot.companies.some((company) => /confidencial/i.test(company.label)));
  assert.ok(snapshot.companies.length <= 10);
  assert.equal(snapshot.last7Days, rows.filter((row) => CUTOFF.getTime() - Date.parse(row.publishedAt) <= 7 * DAY).length);
  assert.equal(isMarketSnapshot(JSON.parse(JSON.stringify(snapshot))), true);
  assert.equal(isMarketSnapshot({ ...snapshot, total: "9" }), false);
});

test("ADS-051 aggregates only: small groups suppressed, no URLs, ids or personal data", async () => {
  // 25 rows: every city, role and company group is under the minimum cell.
  const tiny = await snapshotOf(syntheticRows(25).map((row) => ({ ...row, company: "Persona Natural Pérez" })));
  assert.deepEqual(tiny.cities, []);
  assert.deepEqual(tiny.roles, []);
  assert.ok(tiny.companies.every((company) => company.count >= MARKET_MIN_CELL));
  for (const value of [tiny.official, tiny.withoutCity, tiny.salaryJobs, ...Object.values(tiny.modalities)]) {
    assert.ok(value === null || value >= MARKET_MIN_CELL);
  }
  const serialized = JSON.stringify(await snapshotOf(syntheticRows(900, 1, 120)));
  assert.doesNotMatch(serialized, /https?:|@|example\.com|"jobId"|"url"|"id"/);
  assert.ok(Array.isArray(tiny.methodology) && tiny.methodology.length >= 3, "methodology travels with the data");
  // A hand-edited file with a group under the minimum cell is rejected.
  const big = await snapshotOf(syntheticRows(900));
  assert.equal(isMarketSnapshot({ ...big, cities: [{ label: "Bogotá", count: 3 }] }), false);
  assert.equal(isMarketSnapshot({ ...big, official: 4 }), false);
});

test("ADS-052 a figure without enough coverage is «sin datos suficientes», never a guess", async () => {
  const thin = await snapshotOf(syntheticRows(400, 1, MARKET_MIN_SALARY_JOBS - 1));
  assert.equal(thin.salary, null);
  assert.match(renderContentMarkdown(buildMarketReportContent(thin, null)), /Sin datos suficientes para dar un salario típico/);
  const covered = await snapshotOf(syntheticRows(400, 1, 120));
  assert.ok(covered.salary);
  assert.equal(covered.salary!.currency, "COP");
  assert.equal(covered.salary!.jobs, 120);
  assert.ok(covered.salary!.p25 <= covered.salary!.median && covered.salary!.median <= covered.salary!.p75);
});

test("ADS-053 month-over-month variation needs an earlier edition", async () => {
  const current = await snapshotOf(syntheticRows(900));
  assert.equal(compareMarketSnapshots(current, null), null);
  const first = renderContentMarkdown(buildMarketReportContent(current, null));
  assert.match(first, /## Variación respecto al mes anterior\n\nSin datos suficientes/);
  const previous = await snapshotOf(syntheticRows(600, 3), new Date("2026-10-31T23:00:00.000Z"));
  const comparison = compareMarketSnapshots(current, previous);
  assert.ok(comparison);
  assert.equal(comparison!.totalDelta, current.total - previous.total);
  assert.equal(comparison!.previousPeriod, "2026-10");
  assert.equal(compareMarketSnapshots(current, current), null);
  assert.equal(compareMarketSnapshots(previous, current), null);
  const second = renderContentMarkdown(buildMarketReportContent(current, previous, ["2026-11", "2026-10"]));
  assert.match(second, /octubre de 2026/);
  assert.ok(second.includes(`+${(current.total - previous.total).toLocaleString("es-CO")}`));
  assert.ok(second.includes(marketEditionPath("2026-10")));
  assert.equal(previousEdition([current, previous], "2026-11"), previous);
  assert.equal(previousEdition([current, previous], "2026-10"), null);
});

test("ADS-054 the report states cutoff, methodology and limits, and every figure follows the data", async () => {
  const a = await snapshotOf(syntheticRows(900));
  const b = await snapshotOf(syntheticRows(700, 5));
  const contentA = buildMarketReportContent(a, null);
  assert.equal(contentA.pathname, "/informes/empleo-colombia-2026-11");
  const html = renderContentHtml(contentA);
  const markdown = renderContentMarkdown(contentA);
  for (const text of [/Fecha de corte/, /## Metodología/, /## Límites/, /14 de noviembre de 2026/, /\/metodologia/]) assert.match(markdown, text);
  for (const paragraph of a.methodology) assert.ok(markdown.includes(paragraph), "methodology comes from the snapshot");
  assert.ok(markdown.includes(a.total.toLocaleString("es-CO")));
  const words = html.replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
  assert.ok(words >= 400, `report words: ${words}`);
  const levels = [...html.matchAll(/<h([1-6])\b/g)].map((match) => Number(match[1]));
  assert.equal(levels.filter((level) => level === 1).length, 1);
  assert.notEqual(markdown, renderContentMarkdown(buildMarketReportContent(b, null)));
  // A count in the copy is always interpolated, never a literal.
  assert.doesNotMatch(read("src/lib/market-report.ts"), /[^{}(]\b\d+\s+(vacantes|empresas|ofertas)\b/);
});

const HUB_CATEGORIES: ResolvedCategory[] = [
  ...CITY_OPTIONS.map((label) => ({ kind: "ciudad" as const, label, country: "CO" })),
  ...DEFAULT_ROLES_200.map((label) => ({ kind: "rol" as const, label, country: "CO" }))
];

test("ADS-055 every indexable hub gets its own computed comparison, never a repeated one", async () => {
  const rows = syntheticRows(3000);
  const national = await snapshotOf(rows);
  const jobs = asJobs(rows);
  const paragraphs = new Map<string, string>();
  for (const category of HUB_CATEGORIES) {
    const filters = category.kind === "ciudad" ? { cities: [category.label], country: "CO" } : { roles: [category.label], country: "CO" };
    const matched = applyJobFilters(jobs, filters);
    if (matched.length < MIN_LISTING_JOBS_FOR_ADS) continue;
    const text = buildHubComparison({ category, total: matched.length, jobs: matched.slice(0, 60), national });
    assert.ok(text, `${category.kind}:${category.label}`);
    assert.ok(text!.includes(category.label), `${category.label} names itself`);
    assert.match(text!, /%/);
    assert.ok(!paragraphs.has(text!), `duplicate paragraph for ${category.label}`);
    paragraphs.set(text!, category.label);
  }
  assert.ok(paragraphs.size >= 10, `indexable hubs compared: ${paragraphs.size}`);
  assert.equal(buildHubComparison({ category: HUB_CATEGORIES[0]!, total: 50, jobs: [], national: undefined }), null);
  assert.equal(buildHubComparison({ category: { kind: "ciudad", label: "Caracas", country: "VE" }, total: 50, jobs: [], national }), null);
});

test("ADS-056 small hubs stay noindex, out of the sitemap and without ads", async () => {
  assert.equal(staticHubRobots(0), "noindex,follow");
  assert.equal(staticHubRobots(MIN_LISTING_JOBS_FOR_ADS - 1), "noindex,follow");
  assert.equal(staticHubRobots(MIN_LISTING_JOBS_FOR_ADS), null);
  const snapshot = await snapshotOf(syntheticRows(900));
  const big = snapshot.roles[0]!;
  const small = DEFAULT_ROLES_200.find((role) => !snapshot.roles.some((entry) => entry.label === role))!;
  const known = (category: ResolvedCategory) => knownStaticHubTotal(category.country === "CO" ? snapshot : undefined, category);
  assert.equal(known({ kind: "rol", label: small, country: "CO" }), 0);
  assert.equal(known({ kind: "rol", label: big.label, country: "VE" }), undefined);
  const xml = buildCategoriesSitemapXml({ knownTotal: known });
  const loc = (category: ResolvedCategory) => `<loc>https://buscotrabajo.co${buildCategoryPath(category)}</loc>`;
  assert.ok(xml.includes(loc({ kind: "rol", label: big.label, country: "CO" })));
  assert.ok(!xml.includes(loc({ kind: "rol", label: small, country: "CO" })), small);
  assert.ok(xml.includes(loc({ kind: "rol", label: small, country: "VE" })), "unknown stays listed");
  assert.equal(buildCategoriesSitemapXml({ knownTotal: () => undefined }), buildCategoriesSitemapXml());
  const server = read("src/server.ts");
  assert.match(server, /staticHubRobots\(total\)/, "plain hubs use the inventory guard");
  assert.match(server, /knownTotal: knownHubTotalFromEditions/, "the sitemap uses the editions");
});

test("ADS-057 the home's city and role blocks carry a figure and context", async () => {
  const context = buildHomeCityContext({ "Bogotá": 400, "Medellín": 150, "Cali": null }, 1000, "Colombia");
  assert.ok(context);
  assert.match(context!, /Bogotá/);
  assert.match(context!, /40 %/);
  assert.equal(buildHomeCityContext({}, null, "Colombia"), null);
  const snapshot = await snapshotOf(syntheticRows(900));
  const figures = buildHomeMarketFigures(snapshot, ["Asesor comercial", "Rol inexistente"]);
  assert.equal(figures?.roleCounts["Asesor comercial"], snapshot.roles.find((role) => role.label.toLowerCase() === "asesor comercial")?.count);
  assert.equal(typeof figures?.roleCounts["Asesor comercial"], "number", "home labels match the taxonomy without case");
  assert.equal(figures?.roleCounts["Rol inexistente"], undefined);
  assert.equal(buildHomeMarketFigures(undefined, ["Asesor comercial"]), null);
  const landing = read("src/sections/HomeLanding.tsx");
  assert.match(landing, /buildHomeCityContext/, "city section explains its figures");
  assert.match(landing, /roleCounts/, "role links show their counts");
  assert.match(landing, /MARKET_REPORT_INDEX_PATH/, "the home links the reports");
  assert.match(landing, /roles\.map\(\(role, i\) => \(\s*<Link/, "no role link removed");
});

test("ADS-058 report routes, switch, sitemap and no ad marker", () => {
  assert.deepEqual(parseMarketReportPath(MARKET_REPORT_INDEX_PATH), { kind: "index" });
  assert.deepEqual(parseMarketReportPath(MARKET_REPORT_PATH), { kind: "latest" });
  assert.deepEqual(parseMarketReportPath("/informes/empleo-colombia-2026-10"), { kind: "edition", period: "2026-10" });
  for (const bad of ["/informes/empleo-colombia-2026-13", "/informes/empleo-venezuela", "/informes/x", "/informes/empleo-colombia-26-10"]) {
    assert.equal(parseMarketReportPath(bad), null, bad);
  }
  assert.equal(marketReportsEnabled({}), true);
  assert.equal(marketReportsEnabled({ REPORTS_ENABLED: "false" }), false);
  assert.equal(marketReportsEnabled({ REPORTS_ENABLED: "0" }), false);
  assert.deepEqual(marketReportSitemapEntries(true, []), [], "no thin empty index in the sitemap");
  assert.deepEqual(marketReportSitemapEntries(false, ["2026-11"]), []);
  assert.deepEqual(marketReportSitemapEntries(true, ["2026-11"]), [MARKET_REPORT_INDEX_PATH, "/informes/empleo-colombia-2026-11"]);
  const server = read("src/server.ts");
  assert.match(server, /marketReportSitemapEntries\(/);
  assert.match(read("src/sections/Footer.tsx"), /\/informes/);
  assert.match(read("src/App.tsx"), /path="\/informes/);
  assert.ok(server.indexOf("// F4 market report routes") > 0, "report routes are delimited");
  assert.doesNotMatch(reportHandler(server), /markAdEligible/);
});

test("ADS-059 nothing on the request path queries the database for the report", async () => {
  const server = read("src/server.ts");
  const handler = reportHandler(server);
  assert.match(handler, /getMarketEditions\("CO"\)/, "the handler reads the in-memory editions");
  assert.doesNotMatch(handler, /pool\.|getJobsPage|getIntentPage|queryMarketRows|await get[A-Z]/);
  assert.doesNotMatch(server, /queryMarketRows/, "only the script reads the rows");
  assert.match(server, /buildHubComparison\(\{[^}]*national:\s*latestMarketSnapshot\(/);
  assert.doesNotMatch(read("src/server/market-reports.ts"), /from "\.\.\/db\//);
  const script = read("scripts/build-market-report.ts");
  assert.match(script, /BEGIN READ ONLY/);
  assert.match(script, /statement_timeout/);
  assert.match(script, /--dry-run/);
  assert.doesNotMatch(script, /\b(INSERT|UPDATE|DELETE)\b/);
  const repo = read("src/db/job-repository.ts");
  const query = repo.slice(repo.indexOf("export async function queryMarketRows"), repo.indexOf("export interface CompanyGroup"));
  assert.ok(query.length > 100);
  assert.doesNotMatch(query, /\b(INSERT|UPDATE|DELETE)\b|\burl\b|description/);
  // 40k rows aggregate without blocking the event loop for long stretches.
  const rows = syntheticRows(40_000);
  let longest = 0;
  let last = performance.now();
  const timer = setInterval(() => {
    const now = performance.now();
    longest = Math.max(longest, now - last);
    last = now;
  }, 1);
  const snapshot = await buildMarketSnapshot(rows, { country: "CO", cutoff: CUTOFF });
  clearInterval(timer);
  assert.equal(snapshot.total, 40_000);
  assert.ok(longest < 400, `longest event-loop block: ${Math.round(longest)} ms`);
});

test("ADS-061 structured data: Article + Dataset + breadcrumbs from the snapshot, short title", async () => {
  const origin = "https://buscotrabajo.co";
  const snapshot = await snapshotOf(syntheticRows(900));
  const content = buildMarketReportContent(snapshot, null);
  assert.ok(content.title.length <= 65, `title length ${content.title.length}`);
  assert.match(content.title, /Mercado laboral en Colombia, noviembre de 2026/);
  const [article, dataset] = marketReportJsonLd(snapshot, origin) as Array<Record<string, any>>;
  const url = `${origin}/informes/empleo-colombia-2026-11`;
  assert.equal(article!["@type"], "Article");
  assert.equal(article!.headline, content.heading);
  assert.equal(article!.url, url);
  assert.equal(article!.datePublished, snapshot.cutoff, "dates are the frozen cutoff, never today");
  assert.equal(article!.publisher.name, "BuscoTrabajo");
  assert.equal(article!.image, `${origin}/og-image.png`, "the same image the page declares as og:image");
  assert.match(read("index.html"), /property="og:image" content="https:\/\/buscotrabajo\.co\/og-image\.png"/);
  assert.equal(dataset!["@type"], "Dataset");
  assert.equal(article!.about["@id"], dataset!["@id"]);
  assert.ok(String(dataset!.description).includes(snapshot.total.toLocaleString("es-CO")));
  assert.equal(dataset!.temporalCoverage, "2026-11-14");
  assert.equal(dataset!.license, "https://creativecommons.org/licenses/by/4.0/", "the CC BY 4.0 the owner chose");
  assert.ok(content.sections.some((s) => s.paragraphs.some((p) => p.includes("CC BY 4.0"))), "the license is also stated on the page");
  const downloads = dataset!.distribution as Array<{ contentUrl: string; encodingFormat: string }>;
  assert.deepEqual(downloads.map((item) => item.contentUrl), [`${url}/datos.json`, `${url}/datos.csv`], "the downloads exist and match the visible links");
  assert.ok(content.sections.some((section) => section.links?.some((link) => link.href === `${content.pathname}/datos.json`)));
  assert.ok(content.sections.some((section) => section.links?.some((link) => link.href === `${content.pathname}/datos.csv`)));
  const crumbs = marketReportBreadcrumbJsonLd("2026-11", origin) as { itemListElement: Array<{ item: string }> };
  assert.deepEqual(crumbs.itemListElement.map((item) => item.item), [`${origin}/`, `${origin}/informes`, url]);
  const index = marketReportIndexJsonLd(["2026-12", "2026-11"], origin) as { mainEntity: { itemListElement: Array<{ url: string }> } };
  assert.deepEqual(index.mainEntity.itemListElement.map((item) => item.url), [`${origin}/informes/empleo-colombia-2026-12`, url]);
  const handler = reportHandler(read("src/server.ts"));
  assert.match(handler, /application\/ld\+json/);
  assert.match(handler, /if \(!noindex\)\s*jsonLd\s*=/, "the empty, noindex index carries no structured data");
});

test("ADS-062 llms.txt lists /informes only once an edition exists", () => {
  assert.doesNotMatch(buildLlmsTxt(true, false), /\/informes/, "never a link to the empty, noindex index");
  assert.match(buildLlmsTxt(true, true), /\[Informes\]\(https:\/\/buscotrabajo\.co\/informes\)/);
  assert.match(buildLlmsTxt(true, true), /\[Guías\]/, "the guides entry stays");
  const route = read("src/server/routes/agent-readiness.ts");
  assert.match(route, /buildLlmsTxt\(\s*GUIDES_ENABLED,\s*marketReportsEnabled\(\)\s*&&\s*getMarketEditions\("CO"\)\.length\s*>\s*0/);
});

// ---- city reports (AV-1/CX-1: own pages; SP-2/CX-6: each one says something of its own) ----

async function cityFileOf(rows: MarketRow[], cutoff = CUTOFF, minCityJobs = 100): Promise<MarketCityEditions> {
  return buildMarketCityEditions(rows, { cutoff, minCityJobs });
}

const words = (content: { introduction?: string | string[]; sections: Array<{ heading: string; paragraphs: readonly string[] }> }) =>
  [content.introduction ?? [], ...content.sections.flatMap((section) => [section.heading, ...section.paragraphs])]
    .flat()
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;

test("ADS-063 city reports: each city's figures come from its own hub filter, national figures from the same cutoff", async () => {
  const rows = syntheticRows(3000, 3, 3000);
  const file = await cityFileOf(rows);
  const national = await snapshotOf(rows);
  assert.ok(isMarketCityEditions(file), "the city file passes its validator");
  assert.equal(file.national.total, national.total);
  assert.deepEqual(file.national.roles, national.roles);
  assert.deepEqual(file.national.salary, national.salary);
  assert.ok(file.cities.length >= 3, "several cities pass the threshold");
  for (const city of file.cities) {
    const hub = national.cities.find((entry) => entry.label === city.label);
    assert.equal(city.total, hub?.count, `${city.label}: same count as the national city ranking`);
    assert.equal(city.slug, buildCategoryPath({ kind: "ciudad", label: city.label, country: "CO" }).split("/").pop());
    assert.ok(city.salary, `${city.label} has a publishable salary`);
  }
  assert.ok(!file.cities.some((city) => city.label === "Remoto"), "«Remoto» never gets a city report");
  for (let i = 1; i < file.cities.length; i++) assert.ok(file.cities[i - 1]!.total >= file.cities[i]!.total, "biggest first");

  const strict = await buildMarketCityEditions(rows, { cutoff: CUTOFF });
  assert.equal(strict.minCityJobs, MARKET_CITY_MIN_JOBS);
  assert.ok(strict.cities.every((city) => city.total >= MARKET_CITY_MIN_JOBS));
  const noSalary = await cityFileOf(syntheticRows(3000, 3, 0));
  assert.equal(noSalary.cities.length, 0, "a city without published salaries gets no report");
  assert.equal(isMarketCityEditions({ ...file, cities: [{ ...file.cities[0]!, slug: "colombia" }] }), false, "«colombia» is never a city slug");
  assert.equal(isMarketSnapshot(file), false, "a city file is never read as a national edition");
});

test("ADS-064 city pages: own text above 300 words, comparisons with Colombia, no repeated page", async () => {
  const rows = syntheticRows(3000, 3, 3000);
  const file = await cityFileOf(rows);
  const texts = new Set<string>();
  for (const city of file.cities) {
    const content = buildMarketCityReportContent(file, city, null, [file.period]);
    const text = JSON.stringify(content);
    assert.ok(words(content) >= 300, `${city.label}: ${words(content)} words`);
    assert.doesNotMatch(text, /undefined|NaN|Infinity/);
    assert.match(text, new RegExp(`Mercado laboral en ${city.label}`));
    assert.match(text, /en Colombia/, "compares with the country");
    assert.match(text, /Sin datos suficientes: la comparación necesita el informe/, "no variation without an earlier month");
    assert.ok(content.sections.some((section) => section.links?.some((link) => link.href === buildCategoryPath({ kind: "ciudad", label: city.label, country: "CO" }))), "links to its hub");
    assert.ok(content.sections.some((section) => section.links?.some((link) => link.href === marketEditionPath(file.period))), "links to the national edition of the month");
    const body = content.sections.flatMap((section) => section.paragraphs).join(" ").replaceAll(city.label, "X").replace(/[\d.,]+/g, "N");
    assert.ok(!texts.has(body) || file.cities.length === 1, `${city.label}: its text is not a copy of another city's`);
    texts.add(body);
  }
  const later = await cityFileOf(syntheticRows(3200, 3, 3200), new Date(CUTOFF.getTime() + 31 * DAY));
  const city = later.cities[0]!;
  const previous = previousCityReport([later, file], city.slug, later.period);
  assert.ok(previous, "the same city in an earlier month");
  const withVariation = JSON.stringify(buildMarketCityReportContent(later, city, previous, []));
  assert.match(withVariation, /pasaron de/);
  assert.equal(previousCityReport([later, file], city.slug, file.period), null, "nothing before the first month");
});

test("ADS-065 city routes, index and sitemap", async () => {
  assert.deepEqual(parseMarketReportPath("/informes/empleo-bogota-2026-12"), { kind: "city", slug: "bogota", period: "2026-12" });
  assert.deepEqual(parseMarketReportPath("/informes/empleo-santa-marta-2027-01"), { kind: "city", slug: "santa-marta", period: "2027-01" });
  assert.deepEqual(parseMarketReportPath("/informes/empleo-colombia-2026-12"), { kind: "edition", period: "2026-12" });
  assert.equal(parseMarketReportPath("/informes/empleo-bogota-2026-13"), null);
  assert.equal(parseMarketReportPath("/informes/empleo-Bogota-2026-12"), null);
  assert.equal(parseMarketReportPath("/informes/empleo-bogota"), null);
  const file = await cityFileOf(syntheticRows(3000, 3, 3000));
  const entries = marketReportSitemapEntries(true, [file.period], [file]);
  for (const city of file.cities) assert.ok(entries.includes(marketCityEditionPath(city.slug, file.period)));
  assert.deepEqual(marketReportSitemapEntries(true, [], [file]), [], "no report URL in the sitemap before a national edition exists");
  assert.deepEqual(marketReportSitemapEntries(false, [file.period], [file]), []);
  const index = buildMarketReportIndexContent(null, [file.period], file);
  const section = index.sections.find((entry) => entry.heading === "Informes por ciudad");
  assert.ok(section, "the index lists the city reports");
  assert.equal(section!.links?.length, file.cities.length);
  assert.equal(buildMarketReportIndexContent(null, [file.period]).sections.some((entry) => entry.heading === "Informes por ciudad"), false);

  const server = read("src/server.ts");
  const handler = reportHandler(server);
  assert.match(handler, /route\.kind === "city"/);
  assert.match(handler, /buildMarketCityReportContent\(/);
  assert.match(handler, /marketCityReportJsonLd\(/);
  assert.match(server, /getMarketCityFiles\(\)\s*\)/, "the sitemap reads the city files");
  assert.match(server, /comparisonReport: hubCityReport/, "a city hub links to its own report");
  const loader = read("src/server/market-reports.ts");
  assert.match(loader, /ciudades\\\.json/);
});

test("ADS-066 city structured data: Article + Dataset + breadcrumbs", async () => {
  const file = await cityFileOf(syntheticRows(3000, 3, 3000));
  const city = file.cities[0]!;
  const [article, dataset] = marketCityReportJsonLd(file, city, "https://buscotrabajo.co");
  const url = `https://buscotrabajo.co${marketCityEditionPath(city.slug, file.period)}`;
  assert.equal(article!["@type"], "Article");
  assert.equal(article!.url, url);
  assert.equal(article!.datePublished, file.cutoff);
  assert.equal(dataset!["@type"], "Dataset");
  assert.equal(dataset!["@id"], `${url}#dataset`);
  assert.match(String((dataset!.spatialCoverage as { name: string }).name), new RegExp(city.label));
  assert.equal(dataset!.license, "https://creativecommons.org/licenses/by/4.0/");
  const crumbs = marketCityBreadcrumbJsonLd(file, city, "https://buscotrabajo.co") as { itemListElement: Array<{ item: string }> };
  assert.deepEqual(crumbs.itemListElement.map((item) => item.item), ["https://buscotrabajo.co/", "https://buscotrabajo.co/informes", url]);
  const content = buildMarketCityReportContent(file, city, null, []);
  assert.ok(content.title.length <= 70, `short title: ${content.title}`);
  assert.doesNotMatch(content.title, /^Empleos? en/, "a report, not a copy of the hub title");
});

test("ADS-067 report meta descriptions fit the result snippet (≤ 155 characters) in the longest month", async () => {
  // September has the longest month name; 123.456 vacancies the widest figure.
  const cutoff = new Date("2026-09-28T15:00:00.000Z");
  const rows = syntheticRows(3000, 3, 3000);
  const national = await snapshotOf(rows, cutoff);
  const wide = { ...national, total: 123_456 };
  const nationalDescription = buildMarketReportContent(wide, null).description;
  assert.ok(nationalDescription.length <= 155, `nacional: ${nationalDescription.length} caracteres`);
  const file = await cityFileOf(rows, cutoff);
  for (const city of file.cities) {
    const longest = { ...city, label: "Villavicencio", total: 123_456 };
    const description = buildMarketCityReportContent(file, longest, null).description;
    assert.ok(description.length <= 155, `${longest.label}: ${description.length} caracteres`);
  }
});


test("ADS-068 reports are citable: dates, methodology, tables, Report JSON-LD and open data", async () => {
  const origin = "https://buscotrabajo.co";
  const snapshot = await snapshotOf(syntheticRows(900, 1, 120));
  const content = buildMarketReportContent(snapshot, null);
  assert.equal(content.published, snapshot.cutoff);
  assert.equal(content.updated, snapshot.cutoff);
  assert.match(content.publishedLabel ?? "", /14 de noviembre de 2026/);
  const html = renderContentHtml(content);
  assert.match(html, /<time datetime="[^"]+">14 de noviembre de 2026<\/time>/);
  assert.match(html, /<table><caption>/);
  assert.match(html, /<th scope="col">Ciudad<\/th>/);
  assert.match(html, /<th scope="col">Cargo<\/th>/);
  assert.match(html, /<th scope="col">Modalidad<\/th>/);
  assert.match(html, /<td>Mediana<\/td>/);
  assert.ok(html.includes(MARKET_DATA_SOURCE_LINE));
  assert.equal((html.match(/<h1\b/g) ?? []).length, 1);
  const markdown = renderContentMarkdown(content);
  assert.match(markdown, /\| Ciudad \| Vacantes \| Participación \|/);
  assert.ok(markdown.includes(MARKET_DATA_SOURCE_LINE));

  const blocks = marketReportJsonLd(snapshot, origin);
  const report = blocks.find((block) => block["@type"] === "Report");
  assert.ok(report, "a Report node sits beside Article and Dataset");
  assert.equal(report!.datePublished, snapshot.cutoff);
  assert.equal(report!.dateModified, snapshot.cutoff);
  const publisher = report!.publisher as { name: string; sameAs: string[]; "@id": string };
  assert.equal(publisher.name, "BuscoTrabajo");
  assert.equal(publisher["@id"], `${origin}/#organization`);
  assert.deepEqual(publisher.sameAs, [...BUSCOTRABAJO_SAME_AS]);
  const sameAsBlock = /"sameAs":\s*\[([\s\S]*?)\]/.exec(read("index.html"))?.[1] ?? "";
  const indexSameAs = [...sameAsBlock.matchAll(/"(https:[^"]+)"/g)].map((match) => match[1]);
  assert.deepEqual([...BUSCOTRABAJO_SAME_AS], indexSameAs, "sameAs matches the Organization in index.html");

  const dataset = blocks.find((block) => block["@type"] === "Dataset") as { distribution: Array<{ contentUrl: string }> };
  for (const download of dataset.distribution) assert.ok(html.includes(download.contentUrl.replace(origin, "")), download.contentUrl);

  assert.deepEqual(parseMarketOpenDataPath("/informes/empleo-colombia-2026-11/datos.json"), { kind: "edition", period: "2026-11", slug: null, format: "json" });
  assert.deepEqual(parseMarketOpenDataPath("/informes/empleo-bogota-2026-12/datos.csv"), { kind: "city", period: "2026-12", slug: "bogota", format: "csv" });
  assert.equal(parseMarketOpenDataPath("/informes/empleo-colombia-2026-13/datos.json"), null);
  assert.equal(parseMarketOpenDataPath("/informes/empleo-colombia-2026-11"), null);

  const rendered = renderMarketOpenData([snapshot], [], { kind: "edition", period: snapshot.period, slug: null, format: "json" }, origin);
  assert.ok(rendered);
  const document = JSON.parse(rendered!.body) as { methodology: string; datePublished: string; metrics: Array<{ dimension: string; label: string; value: number | string }> };
  assert.equal(document.methodology, MARKET_DATA_SOURCE_LINE);
  assert.equal(document.datePublished, snapshot.cutoff);
  assert.equal(document.metrics.find((row) => row.dimension === "total")?.value, snapshot.total);
  assert.equal(document.metrics.find((row) => row.dimension === "salary_median")?.value, snapshot.salary?.median);
  for (const row of document.metrics) {
    if (typeof row.value === "number") assert.ok(Number.isFinite(row.value) && row.value >= 0);
  }
  assert.doesNotMatch(rendered!.body, /<script/i);

  const thin = await snapshotOf(syntheticRows(400, 1, 0));
  const thinJson = renderMarketOpenData([thin], [], { kind: "edition", period: thin.period, slug: null, format: "json" }, origin);
  const thinDoc = JSON.parse(thinJson!.body) as { metrics: Array<{ dimension: string }> };
  assert.equal(thinDoc.metrics.some((row) => row.dimension.startsWith("salary_")), false);
  assert.equal(thin.salary, null);

  const csv = renderMarketOpenData([snapshot], [], { kind: "edition", period: snapshot.period, slug: null, format: "csv" }, origin);
  assert.match(csv!.body, /^dimension,label,value,unit,share\n/);
  assert.ok(csv!.body.includes(`,${snapshot.total},`));
  assert.equal(openDataCsvCell('Acme, "SAS"'), "\"Acme, \"\"SAS\"\"\"");
  assert.equal(openDataCsvCell("=1+1"), "'=1+1");

  const file = await cityFileOf(syntheticRows(3000, 3, 3000));
  const city = file.cities[0]!;
  const cityHtml = renderContentHtml(buildMarketCityReportContent(file, city, null));
  assert.ok(cityHtml.includes(MARKET_DATA_SOURCE_LINE));
  assert.match(cityHtml, /<table>/);
  assert.match(cityHtml, /Comparación con Colombia/);
  const cityBlocks = marketCityReportJsonLd(file, city, origin);
  assert.equal(cityBlocks.filter((block) => block["@type"] === "Report").length, 1);
  const cityData = renderMarketOpenData([], [file], { kind: "city", period: file.period, slug: city.slug, format: "json" }, origin);
  const cityDoc = JSON.parse(cityData!.body) as { metrics: Array<{ dimension: string; value: number | string }> };
  assert.equal(cityDoc.metrics.find((row) => row.dimension === "total")?.value, city.total);
  assert.equal(cityDoc.metrics.find((row) => row.dimension === "reference_total")?.value, file.national.total);
  assert.equal(renderMarketOpenData([snapshot], [], { kind: "edition", period: "1999-01", slug: null, format: "json" }, origin), null);

  const handler = reportHandler(read("src/server.ts"));
  assert.match(handler, /parseMarketOpenDataPath/);
  assert.match(handler, /renderMarketOpenData/);
  assert.ok(marketReportSitemapEntries(true, [snapshot.period]).every((entry) => !entry.includes("/datos")), "open data stays out of the page sitemap");
});
