// Own data (openspec/changes/adsense-readiness F4): the monthly labour-market
// report and the computed comparisons on hubs and on the home page.
//
// Every figure comes from a frozen snapshot of the live, deduplicated corpus,
// aggregated with the same filters the dashboard and the hubs apply
// (applyJobFilters, the role matcher, classifyModality). The snapshot is made
// by scripts/build-market-report.ts in a READ ONLY transaction and committed
// to data/market-reports/; the server reads those files at startup and never
// queries the database for them. Nothing is typed by hand: the copy is a
// template over the numbers. A group under MARKET_MIN_CELL vacancies is
// suppressed (aggregates only, nothing that singles out a job or employer),
// and a figure without enough coverage reads «sin datos suficientes».
// No LLM is involved.
//
// Pure module (no DB, no fs): shared by server, script and client.

import type { PublicContent, PublicTable } from "./agent-readiness.js";
import { applyJobFilters, CITY_OPTIONS, roleTitleMatcher } from "./job-filters.js";
import { classifyModality, type JobModality } from "./job-modality.js";
import { companyKey, isPlaceholderEmployer } from "./company-key.js";
import { buildCategoryPath, type ResolvedCategory } from "./job-seo.js";
import { cityHubFilters } from "./job-internal-links.js";
import { getCountryConfig } from "../countries/index.js";
import { DEFAULT_ROLES_200 } from "../queue/scheduler.js";
import type { Job } from "../sources/types.js";

export const MARKET_REPORT_INDEX_PATH = "/informes";
/** Always the newest edition (302); each edition lives at its own month URL. */
export const MARKET_REPORT_PATH = "/informes/empleo-colombia";
const EDITION_PATH = /^\/informes\/empleo-colombia-(\d{4})-(\d{2})$/;

/** Smallest group the snapshot publishes: fewer vacancies than this is «menos de 10». */
export const MARKET_MIN_CELL = 10;
/** Owner's choice (2026-12-06): the report figures are CC BY 4.0. */
export const MARKET_REPORT_LICENSE_URL = "https://creativecommons.org/licenses/by/4.0/";
export const MARKET_REPORT_LICENSE_TEXT =
  "Licencia: puedes reutilizar estas cifras bajo Creative Commons Atribución 4.0 (CC BY 4.0), citando a BuscoTrabajo y enlazando este informe.";
/** Visible source line on every report. The figures are the verified live corpus, never an estimate. */
export const MARKET_DATA_SOURCE_LINE =
  "Metodología y fuente de datos: vacantes activas verificadas en BuscoTrabajo.co.";
/**
 * Same profiles as Organization.sameAs in index.html. Report JSON-LD points at
 * this entity. index.html itself is not edited.
 */
export const BUSCOTRABAJO_SAME_AS = [
  "https://x.com/Buscotrabajoco",
  "https://www.tiktok.com/@busco.trabajo09",
  "https://www.instagram.com/buscotrabajocolombia.co/",
  "https://www.youtube.com/@buscotrabajo-d5n",
  "https://www.linkedin.com/company/buscotrabajo-co/",
  "https://www.crunchbase.com/organization/buscotrabajo"
] as const;

/** The BuscoTrabajo organization already described in index.html, with a stable @id. */
export function buscoTrabajoOrganization(origin: string): Record<string, unknown> {
  const base = origin.replace(/\/$/, "");
  return {
    "@type": "Organization",
    "@id": `${base}/#organization`,
    name: "BuscoTrabajo",
    url: `${base}/`,
    sameAs: [...BUSCOTRABAJO_SAME_AS]
  };
}
/** Minimum vacancies with a published salary (in one currency) before any salary figure is shown. */
export const MARKET_MIN_SALARY_JOBS = 30;
/** Same as the hub inventory guard (MIN_LISTING_JOBS_FOR_ADS / intentRobots). */
export const MIN_INDEXABLE_HUB_JOBS = 10;
const OFFICIAL_SOURCE = "Portal oficial";
const TOP_ROLES = 15;
const TOP_COMPANIES = 10;
const TOP_SOURCES = 8;
const DAY_MS = 86_400_000;

/** One canonical live vacancy, only the columns the report reads. Never stored. */
export interface MarketRow {
  title: string;
  company: string | null;
  location: string | null;
  source: string;
  sources: string[];
  remoteType: string | null;
  publishedAt: string;
  country: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  salaryCurrency: string | null;
}

export interface MarketCount {
  label: string;
  count: number;
}

/** A count, or null when the group has fewer than MARKET_MIN_CELL vacancies. */
export type CellCount = number | null;

export interface MarketSnapshot {
  version: 1;
  country: "CO" | "VE";
  /** ISO time the rows were read. */
  cutoff: string;
  /** YYYY-MM of the cutoff in Bogotá time. */
  period: string;
  minCell: number;
  /** How every figure was computed, frozen with the data. */
  methodology: string[];
  total: number;
  last7Days: CellCount;
  /** City hubs with at least minCell vacancies, biggest first. A city hub absent here has fewer. */
  cities: MarketCount[];
  /** How many city hubs the snapshot measured (present or suppressed). */
  cityHubs: number;
  /** Vacancies whose location matches none of the city hubs. */
  withoutCity: CellCount;
  /** Tracked roles with at least minCell vacancies, biggest first. A role absent here has fewer. */
  roles: MarketCount[];
  /** How many tracked roles the snapshot measured. */
  roleHubs: number;
  /** Vacancies whose title matches none of the tracked roles. */
  withoutRole: CellCount;
  modalities: Record<JobModality, CellCount>;
  /** Vacancies whose primary or merged source is the employer's own careers site. */
  official: CellCount;
  sources: MarketCount[];
  /** Employers with at least minCell vacancies (top TOP_COMPANIES). */
  companies: MarketCount[];
  companyCount: number;
  /** Vacancies with any published salary, in any currency. */
  salaryJobs: CellCount;
  /** Null below MARKET_MIN_SALARY_JOBS in the main currency. */
  salary: { currency: string; jobs: number; p25: number; median: number; p75: number } | null;
}

export interface MarketComparison {
  previousPeriod: string;
  previousCutoff: string;
  totalDelta: number;
  totalPct: number | null;
  officialShareDelta: number | null;
  remoteShareDelta: number | null;
  cities: Array<{ label: string; delta: number; current: number; previous: number }>;
}

const MODALITIES: JobModality[] = ["presencial", "hibrido", "remoto", "freelance", "unknown"];
const MODALITY_WORDS: Record<JobModality, string> = {
  presencial: "presenciales",
  hibrido: "híbridas",
  remoto: "remotas",
  freelance: "proyectos freelance",
  unknown: "sin modalidad declarada"
};

export function marketMethodology(countryName: string): string[] {
  return [
    `Se cuentan las vacantes activas en el momento del corte: publicadas en los últimos 30 días, sin plazo vencido y sin cierre confirmado por la fuente. Cada vacante cuenta una sola vez aunque aparezca en varios portales (misma URL normalizada o mismo cargo, empresa y ubicación). Las vacantes remotas sin país se cuentan en ${countryName}, igual que en el buscador.`,
    "La ciudad sale del texto de ubicación, con el mismo filtro que usan las páginas de cada ciudad; el cargo, de las palabras del título, con el mismo criterio que las páginas de cada cargo; la modalidad, de lo que declara la fuente o, si no lo declara, del título y la ubicación. Una vacante es del portal oficial cuando su fuente principal o una de sus fuentes fusionadas es el portal de empleo del propio empleador.",
    `Solo se publican agregados: un grupo (ciudad, cargo, empresa, fuente o modalidad) con menos de ${MARKET_MIN_CELL} vacantes aparece como «menos de ${MARKET_MIN_CELL}». El salario típico exige al menos ${MARKET_MIN_SALARY_JOBS} vacantes con salario publicado en una misma moneda; es la mediana del punto medio de cada rango.`,
    "Todo se calcula por código, en una transacción de solo lectura, sin redacción manual de cifras ni modelos de lenguaje. La edición queda congelada en el repositorio con su fecha de corte y esta metodología."
  ];
}

const yieldToEventLoop = () => new Promise<void>((resolve) => setImmediate(resolve));

function toJob(row: MarketRow, index: number): Job {
  return {
    jobId: String(index),
    title: row.title,
    company: row.company ?? "Confidencial",
    location: row.location ?? "",
    url: "",
    dateText: "",
    source: row.source,
    sources: row.sources,
    country: row.country,
    remoteType: (row.remoteType ?? undefined) as Job["remoteType"],
    publishedAt: row.publishedAt
  } as Job;
}

function bogotaPeriod(date: Date): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit" }).formatToParts(date);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  return `${year}-${month}`;
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const position = (sorted.length - 1) * q;
  const low = Math.floor(position);
  const high = Math.ceil(position);
  return Math.round(sorted[low]! + (sorted[high]! - sorted[low]!) * (position - low));
}

function positive(value: unknown): number | null {
  const number = typeof value === "number" ? value : typeof value === "string" ? Number(value) : NaN;
  return Number.isFinite(number) && number > 0 ? number : null;
}

/** Labels compare without case or accents ("Asesor comercial" = "Asesor Comercial"). */
const labelKey = (label: string) => label.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
const findLabel = <T extends { label: string }>(list: readonly T[], label: string) => list.find((item) => labelKey(item.label) === labelKey(label));
const hasLabel = (list: readonly string[], label: string) => list.some((item) => labelKey(item) === labelKey(label));

const cell = (count: number): CellCount => (count >= MARKET_MIN_CELL ? count : null);
const byCount = (a: MarketCount, b: MarketCount) => b.count - a.count || a.label.localeCompare(b.label, "es");

export function marketCityLabels(country: "CO" | "VE"): string[] {
  return country === "CO" ? [...CITY_OPTIONS] : [...getCountryConfig("VE").cities];
}

/** Figures every report shares (country or city), computed from one set of rows. */
export interface MarketAggregate {
  total: number;
  last7Days: CellCount;
  roles: MarketCount[];
  roleHubs: number;
  withoutRole: CellCount;
  modalities: Record<JobModality, CellCount>;
  official: CellCount;
  sources: MarketCount[];
  companies: MarketCount[];
  companyCount: number;
  salaryJobs: CellCount;
  salary: MarketSnapshot["salary"];
}

async function aggregateMarketRows(rows: readonly MarketRow[], cutoffMs: number): Promise<MarketAggregate> {
  const titleCounts = new Map<string, number>();
  for (const row of rows) titleCounts.set(row.title, (titleCounts.get(row.title) || 0) + 1);
  const titles = [...titleCounts.entries()];
  const matchedTitle = new Set<string>();
  const roles: MarketCount[] = [];
  for (const label of DEFAULT_ROLES_200) {
    const matches = roleTitleMatcher(label);
    let count = 0;
    for (const [title, weight] of titles) {
      if (matches(title)) {
        count += weight;
        matchedTitle.add(title);
      }
    }
    if (count >= MARKET_MIN_CELL) roles.push({ label, count });
    await yieldToEventLoop();
  }
  roles.sort(byCount);
  let withoutRole = 0;
  for (const [title, weight] of titles) if (!matchedTitle.has(title)) withoutRole += weight;

  const modalityCounts = Object.fromEntries(MODALITIES.map((modality) => [modality, 0])) as Record<JobModality, number>;
  const sources = new Map<string, number>();
  const companies = new Map<string, { names: Map<string, number>; count: number }>();
  const salaryByCurrency = new Map<string, number[]>();
  let official = 0;
  let last7Days = 0;
  let salaryJobs = 0;
  for (const row of rows) {
    modalityCounts[classifyModality({ source: row.source, remoteType: row.remoteType, title: row.title, location: row.location })] += 1;
    if (row.source === OFFICIAL_SOURCE || row.sources.includes(OFFICIAL_SOURCE)) official += 1;
    if (row.source) sources.set(row.source, (sources.get(row.source) || 0) + 1);
    if (row.company && !isPlaceholderEmployer(row.company)) {
      const key = companyKey(row.company);
      const entry = companies.get(key) ?? { names: new Map<string, number>(), count: 0 };
      entry.count += 1;
      entry.names.set(row.company.trim(), (entry.names.get(row.company.trim()) || 0) + 1);
      companies.set(key, entry);
    }
    const age = cutoffMs - Date.parse(row.publishedAt);
    if (Number.isFinite(age) && age >= 0 && age <= 7 * DAY_MS) last7Days += 1;
    const currency = row.salaryCurrency?.trim().toUpperCase();
    const low = positive(row.salaryMin) ?? positive(row.salaryMax);
    const high = positive(row.salaryMax) ?? positive(row.salaryMin);
    if (currency && low !== null && high !== null) {
      salaryJobs += 1;
      const values = salaryByCurrency.get(currency) ?? [];
      values.push((low + high) / 2);
      salaryByCurrency.set(currency, values);
    }
  }

  const [mainCurrency] = [...salaryByCurrency.entries()].sort(([a, x], [b, y]) => y.length - x.length || a.localeCompare(b));
  let salary: MarketSnapshot["salary"] = null;
  if (mainCurrency && mainCurrency[1].length >= Math.max(MARKET_MIN_SALARY_JOBS, MARKET_MIN_CELL)) {
    const sorted = [...mainCurrency[1]].sort((a, b) => a - b);
    salary = { currency: mainCurrency[0], jobs: sorted.length, p25: quantile(sorted, 0.25), median: quantile(sorted, 0.5), p75: quantile(sorted, 0.75) };
  }

  const displayName = (names: Map<string, number>) =>
    [...names.entries()].sort(([a, x], [b, y]) => y - x || a.length - b.length || a.localeCompare(b))[0]![0];

  return {
    total: rows.length,
    last7Days: cell(last7Days),
    roles,
    roleHubs: DEFAULT_ROLES_200.length,
    withoutRole: cell(withoutRole),
    modalities: Object.fromEntries(MODALITIES.map((modality) => [modality, cell(modalityCounts[modality])])) as Record<JobModality, CellCount>,
    official: cell(official),
    sources: [...sources.entries()]
      .map(([label, count]) => ({ label, count }))
      .filter((source) => source.count >= MARKET_MIN_CELL)
      .sort(byCount)
      .slice(0, TOP_SOURCES),
    companies: [...companies.values()]
      .map((entry) => ({ label: displayName(entry.names), count: entry.count }))
      .filter((company) => company.count >= MARKET_MIN_CELL)
      .sort(byCount)
      .slice(0, TOP_COMPANIES),
    companyCount: companies.size,
    salaryJobs: cell(salaryJobs),
    salary
  };
}

/**
 * Aggregates the canonical rows of one country into a publishable snapshot.
 * Yields to the event loop between cities and roles (200 matchers over the
 * distinct titles), so even a 40k-row run never blocks for long.
 */
export async function buildMarketSnapshot(
  rows: readonly MarketRow[],
  options: { country: "CO" | "VE"; cutoff: Date }
): Promise<MarketSnapshot> {
  const { country, cutoff } = options;
  const jobs = rows.map(toJob);
  const cutoffMs = cutoff.getTime();

  const cityLabels = marketCityLabels(country);
  const cities: MarketCount[] = [];
  const placed = new Set<Job>();
  for (const label of cityLabels) {
    const matched = applyJobFilters(jobs, cityHubFilters({ kind: "ciudad", label, country }));
    for (const job of matched) placed.add(job);
    if (matched.length >= MARKET_MIN_CELL) cities.push({ label, count: matched.length });
    await yieldToEventLoop();
  }
  cities.sort(byCount);

  const aggregate = await aggregateMarketRows(rows, cutoffMs);
  return {
    version: 1,
    country,
    cutoff: cutoff.toISOString(),
    period: bogotaPeriod(cutoff),
    minCell: MARKET_MIN_CELL,
    methodology: marketMethodology(getCountryConfig(country).name),
    total: aggregate.total,
    last7Days: aggregate.last7Days,
    cities,
    cityHubs: cityLabels.length,
    withoutCity: cell(rows.length - placed.size),
    roles: aggregate.roles,
    roleHubs: aggregate.roleHubs,
    withoutRole: aggregate.withoutRole,
    modalities: aggregate.modalities,
    official: aggregate.official,
    sources: aggregate.sources,
    companies: aggregate.companies,
    companyCount: aggregate.companyCount,
    salaryJobs: aggregate.salaryJobs,
    salary: aggregate.salary
  };
}

/** Shape check for an edition read from disk (data/market-reports). */
export function isMarketSnapshot(value: unknown): value is MarketSnapshot {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const isCell = (item: unknown) => item === null || (Number.isInteger(item) && (item as number) >= MARKET_MIN_CELL);
  const isCountList = (list: unknown) =>
    Array.isArray(list) &&
    list.every((item) => !!item && typeof item === "object" && typeof (item as MarketCount).label === "string" &&
      Number.isInteger((item as MarketCount).count) && (item as MarketCount).count >= MARKET_MIN_CELL);
  return (
    v.version === 1 &&
    (v.country === "CO" || v.country === "VE") &&
    typeof v.cutoff === "string" && Number.isFinite(Date.parse(v.cutoff)) &&
    typeof v.period === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.period) &&
    v.minCell === MARKET_MIN_CELL &&
    Array.isArray(v.methodology) && v.methodology.length > 0 && v.methodology.every((item) => typeof item === "string") &&
    Number.isInteger(v.total) && (v.total as number) >= 0 &&
    Number.isInteger(v.cityHubs) && Number.isInteger(v.roleHubs) && Number.isInteger(v.companyCount) &&
    [v.last7Days, v.withoutCity, v.withoutRole, v.official, v.salaryJobs].every(isCell) &&
    isCountList(v.cities) && isCountList(v.roles) && isCountList(v.companies) && isCountList(v.sources) &&
    !!v.modalities && typeof v.modalities === "object" &&
    MODALITIES.every((modality) => isCell((v.modalities as Record<string, unknown>)[modality])) &&
    (v.salary === null || (!!v.salary && typeof v.salary === "object" && Number.isFinite((v.salary as { median: number }).median)))
  );
}

const share = (part: number, whole: number) => (whole > 0 ? (part / whole) * 100 : 0);
const shareOf = (part: CellCount, whole: number) => (part === null ? null : share(part, whole));

export function compareMarketSnapshots(current: MarketSnapshot, previous: MarketSnapshot | null): MarketComparison | null {
  if (!previous || previous.country !== current.country) return null;
  if (previous.period >= current.period) return null;
  const previousCities = new Map(previous.cities.map((city) => [city.label, city.count]));
  const delta = (a: number | null, b: number | null) => (a === null || b === null ? null : a - b);
  return {
    previousPeriod: previous.period,
    previousCutoff: previous.cutoff,
    totalDelta: current.total - previous.total,
    totalPct: previous.total > 0 ? ((current.total - previous.total) / previous.total) * 100 : null,
    officialShareDelta: delta(shareOf(current.official, current.total), shareOf(previous.official, previous.total)),
    remoteShareDelta: delta(shareOf(current.modalities.remoto, current.total), shareOf(previous.modalities.remoto, previous.total)),
    cities: current.cities
      .filter((city) => previousCities.has(city.label))
      .slice(0, 8)
      .map((city) => ({ label: city.label, current: city.count, previous: previousCities.get(city.label)!, delta: city.count - previousCities.get(city.label)! }))
  };
}

// ---- formatting --------------------------------------------------------

const integer = (value: number) => value.toLocaleString("es-CO");
const percent = (value: number) => `${(Math.round(value * 10) / 10).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
const pct = (part: number, whole: number) => percent(share(part, whole));
const signed = (value: number) => (value > 0 ? `+${integer(value)}` : value < 0 ? `−${integer(-value)}` : "0");
const signedPoints = (value: number | null) => {
  if (value === null) return "sin datos suficientes";
  const rounded = Math.round(value * 10) / 10;
  const text = Math.abs(rounded).toLocaleString("es-CO", { maximumFractionDigits: 1 });
  return rounded > 0 ? `+${text} puntos` : rounded < 0 ? `−${text} puntos` : "sin cambio";
};
const vacancies = (count: number) => (count === 1 ? "1 vacante" : `${integer(count)} vacantes`);
const SMALL = `menos de ${MARKET_MIN_CELL}`;
/** «N vacantes (12,3 %)», or «menos de MIN_CELL vacantes» for a suppressed cell. */
const cellText = (count: CellCount, total: number) =>
  count === null ? `${SMALL} vacantes` : `${vacancies(count)} (${pct(count, total)})`;

export function formatMarketDate(iso: string): string {
  return new Date(iso).toLocaleDateString("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "America/Bogota" });
}

function formatMarketDateTime(iso: string): string {
  return new Date(iso).toLocaleString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "America/Bogota"
  });
}

const MONTHS = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

export function marketPeriodLabel(period: string): string {
  const [year, month] = period.split("-");
  return `${MONTHS[Number(month) - 1] ?? month} de ${year}`;
}

function money(currency: string, value: number): string {
  return currency === "COP" ? `${integer(value)} pesos` : `${integer(value)} ${currency}`;
}

export function marketEditionPath(period: string): string {
  return `${MARKET_REPORT_PATH}-${period}`;
}

const MODALITY_LABELS: Record<JobModality, string> = {
  presencial: "Presenciales",
  hibrido: "Híbridas",
  remoto: "Remotas",
  freelance: "Proyectos freelance",
  unknown: "Sin modalidad declarada"
};

function countTable(caption: string, firstHeader: string, rows: readonly MarketCount[], total: number): PublicTable {
  return {
    caption,
    headers: [firstHeader, "Vacantes", "Participación"],
    rows: rows.map((row) => [row.label, integer(row.count), pct(row.count, total)])
  };
}

function modalityTable(caption: string, modalities: Record<JobModality, CellCount>, total: number): PublicTable {
  return {
    caption,
    headers: ["Modalidad", "Vacantes", "Participación"],
    rows: MODALITIES.map((modality) => {
      const count = modalities[modality];
      return [MODALITY_LABELS[modality], count === null ? SMALL : integer(count), count === null ? "sin dato publicado" : pct(count, total)];
    })
  };
}

function salaryTable(caption: string, salary: NonNullable<MarketSnapshot["salary"]>): PublicTable {
  return {
    caption,
    headers: ["Indicador", "Valor", "Moneda"],
    rows: [
      ["Vacantes con salario publicado", integer(salary.jobs), salary.currency],
      ["Percentil 25", integer(salary.p25), salary.currency],
      ["Mediana", integer(salary.median), salary.currency],
      ["Percentil 75", integer(salary.p75), salary.currency]
    ]
  };
}

function openDataLinks(pathname: string): Array<{ label: string; href: string }> {
  return [
    { label: "Descargar JSON", href: `${pathname}/datos.json` },
    { label: "Descargar CSV", href: `${pathname}/datos.csv` }
  ];
}

function editionDates(cutoff: string): Pick<PublicContent, "published" | "updated" | "publishedLabel" | "updatedLabel"> {
  const label = formatMarketDate(cutoff);
  return { published: cutoff, updated: cutoff, publishedLabel: label, updatedLabel: label };
}

function openDataSection(pathname: string): PublicContent["sections"][number] {
  return {
    heading: "Datos abiertos",
    paragraphs: [
      "Estas cifras se pueden descargar y citar. El archivo trae los mismos agregados de la página: vacantes por grupo, modalidad y salarios publicados. No incluye vacantes individuales ni datos de personas.",
      "Un grupo con menos de diez vacantes no aparece en la descarga. La página lo indica como «menos de 10» en vez de publicar un número."
    ],
    links: openDataLinks(pathname)
  };
}

function cityBenchmarkTable(city: MarketCityReport, national: MarketAggregate): PublicTable {
  const salary = city.salary;
  const countrySalary = salary && national.salary && national.salary.currency === salary.currency ? national.salary : null;
  const cellValue = (count: CellCount) => (count === null ? SMALL : integer(count));
  return {
    caption: `Demanda y salario publicado en ${city.label} y en Colombia`,
    headers: ["Indicador", city.label, "Colombia"],
    rows: [
      ["Vacantes activas", integer(city.total), integer(national.total)],
      ["Remotas", cellValue(city.modalities.remoto), cellValue(national.modalities.remoto)],
      ["Presenciales", cellValue(city.modalities.presencial), cellValue(national.modalities.presencial)],
      ["Híbridas", cellValue(city.modalities.hibrido), cellValue(national.modalities.hibrido)],
      ["Mediana del salario publicado", salary ? integer(salary.median) : "sin datos suficientes", countrySalary ? integer(countrySalary.median) : "sin datos suficientes"]
    ]
  };
}

function reportDistribution(url: string): Record<string, unknown>[] {
  return [
    { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${url}/datos.json` },
    { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${url}/datos.csv` }
  ];
}

function reportJsonLdNode(url: string, content: PublicContent, cutoff: string, organization: Record<string, unknown>, reportNumber: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "Report",
    "@id": `${url}#report`,
    name: content.heading,
    headline: content.heading,
    description: content.description,
    url,
    inLanguage: "es-CO",
    datePublished: cutoff,
    dateModified: cutoff,
    reportNumber,
    license: MARKET_REPORT_LICENSE_URL,
    author: organization,
    publisher: organization,
    about: { "@id": `${url}#dataset` },
    isBasedOn: { "@id": `${url}#dataset` }
  };
}

// ---- report page ------------------------------------------------------

/**
 * The page of one edition. `previous` is the edition of an earlier month
 * (the newest one before it), or null: then the variation reads «sin datos
 * suficientes». `editions` lists every edition, newest first.
 */
export function buildMarketReportContent(
  snapshot: MarketSnapshot,
  previous: MarketSnapshot | null,
  editions: string[] = []
): PublicContent {
  const countryName = getCountryConfig(snapshot.country).name;
  const month = marketPeriodLabel(snapshot.period);
  const cutoffDate = formatMarketDate(snapshot.cutoff);
  const total = snapshot.total;
  const [firstCity, secondCity, thirdCity] = snapshot.cities;
  const topRoles = snapshot.roles.slice(0, TOP_ROLES);
  const comparison = compareMarketSnapshots(snapshot, previous);
  const pathname = marketEditionPath(snapshot.period);
  const declared = MODALITIES.filter((modality) => modality !== "unknown")
    .map((modality) => snapshot.modalities[modality])
    .reduce<number>((sum, value) => sum + (value ?? 0), 0);

  const cityParagraphs = firstCity
    ? [
        `${firstCity.label} concentra ${vacancies(firstCity.count)}, el ${pct(firstCity.count, total)} del total del país en este corte.` +
          (secondCity ? ` Le sigue ${secondCity.label} con ${vacancies(secondCity.count)} (${pct(secondCity.count, total)})` : "") +
          (thirdCity ? ` y ${thirdCity.label} con ${vacancies(thirdCity.count)} (${pct(thirdCity.count, total)}).` : secondCity ? "." : ""),
        `De las ${snapshot.cityHubs} ciudades que seguimos, ${snapshot.cities.length} tienen al menos ${MARKET_MIN_CELL} vacantes. ${cellText(snapshot.withoutCity, total)} no mencionan ninguna de ellas: son de otros municipios, de todo el país o no dicen dónde.`
      ]
    : ["Sin datos suficientes: ninguna de las ciudades que seguimos alcanza el mínimo de vacantes para publicarse."];

  const roleParagraphs = topRoles.length > 0
    ? [
        `El cargo con más vacantes es ${topRoles[0]!.label} (${vacancies(topRoles[0]!.count)}, ${pct(topRoles[0]!.count, total)} del total).` +
          (topRoles[1] ? ` Después vienen ${topRoles.slice(1, 4).map((role) => `${role.label} (${integer(role.count)})`).join(", ")}.` : ""),
        `Una vacante puede contar en más de un cargo si su título encaja en varios. ${cellText(snapshot.withoutRole, total)} no encajan en ninguno de los ${snapshot.roleHubs} cargos que seguimos.`
      ]
    : ["Sin datos suficientes: ningún cargo de los que seguimos alcanza el mínimo de vacantes para publicarse."];

  const modalityParagraphs = [
    `${MODALITIES.filter((modality) => modality !== "unknown").map((modality) => `${MODALITY_WORDS[modality]}: ${cellText(snapshot.modalities[modality], total)}`).join("; ")}.`.replace(/^./, (letter) => letter.toUpperCase()),
    `${cellText(snapshot.modalities.unknown, total)} no dicen si son presenciales, híbridas o remotas.` +
      (snapshot.modalities.remoto !== null && declared > 0
        ? ` Entre las ${integer(declared)} que sí lo dicen, el ${pct(snapshot.modalities.remoto, declared)} son remotas.`
        : "")
  ];

  const sourceParagraphs = [
    `${cellText(snapshot.official, total)} vienen del portal de empleo del propio empleador, la fuente más directa: la publica la empresa para que se difunda. El resto proviene de portales de empleo de terceros, siempre con enlace a la publicación original.`,
    snapshot.sources.length > 0
      ? `Fuente principal de cada vacante: ${snapshot.sources.map((source) => `${source.label} ${integer(source.count)} (${pct(source.count, total)})`).join(", ")}.`
      : "Sin datos suficientes para repartir por fuente."
  ];

  const companiesTotal = snapshot.companies.reduce((sum, company) => sum + company.count, 0);
  const companyParagraphs = [
    `${integer(snapshot.companyCount)} empresas identificadas publican vacantes activas; las ofertas de empleador confidencial no cuentan como empresa.`,
    snapshot.companies.length > 0
      ? `Las que más publican: ${snapshot.companies.map((company) => `${company.label} (${integer(company.count)})`).join(", ")}. Juntas suman ${vacancies(companiesTotal)}, el ${pct(companiesTotal, total)} del total.`
      : `Sin datos suficientes: ninguna empresa alcanza ${MARKET_MIN_CELL} vacantes activas en este corte.`
  ];

  const salaryParagraphs = [
    snapshot.salaryJobs === null
      ? `${SMALL} vacantes publican un salario.`
      : `${vacancies(snapshot.salaryJobs)} de ${integer(total)} (${pct(snapshot.salaryJobs, total)}) publican un salario.`,
    snapshot.salary
      ? `Entre las ${integer(snapshot.salary.jobs)} que lo publican en ${snapshot.salary.currency === "COP" ? "pesos colombianos" : snapshot.salary.currency}, el valor central (mediana del punto medio de cada rango) es ${money(snapshot.salary.currency, snapshot.salary.median)}; la mitad de esas ofertas está entre ${money(snapshot.salary.currency, snapshot.salary.p25)} y ${money(snapshot.salary.currency, snapshot.salary.p75)}. Es el valor tal como lo publica la fuente: no siempre dice si es mensual ni si incluye prestaciones.`
      : `Sin datos suficientes para dar un salario típico: hacen falta al menos ${MARKET_MIN_SALARY_JOBS} vacantes con salario publicado en una misma moneda.`
  ];

  const variationParagraphs = comparison
    ? [
        `Frente al corte del ${formatMarketDate(comparison.previousCutoff)} (${marketPeriodLabel(comparison.previousPeriod)}), las vacantes activas pasaron de ${integer(total - comparison.totalDelta)} a ${integer(total)}: ${signed(comparison.totalDelta)}${comparison.totalPct === null ? "" : ` (${comparison.totalPct >= 0 ? "+" : "−"}${percent(Math.abs(comparison.totalPct))})`}.`,
        `Cuota del portal oficial del empleador: ${signedPoints(comparison.officialShareDelta)}. Cuota de vacantes remotas: ${signedPoints(comparison.remoteShareDelta)}.`,
        ...(comparison.cities.length > 0
          ? [`Por ciudad: ${comparison.cities.map((city) => `${city.label} ${signed(city.delta)} (de ${integer(city.previous)} a ${integer(city.current)})`).join(", ")}.`]
          : [])
      ]
    : ["Sin datos suficientes: la comparación necesita la edición de un mes anterior, y todavía no existe. Aparecerá aquí desde la siguiente edición."];

  const otherEditions = editions.filter((period) => period !== snapshot.period).slice(0, 6);
  const cityTable = snapshot.cities.length ? countTable(`Vacantes activas por ciudad en ${countryName}, ${month}`, "Ciudad", snapshot.cities, total) : undefined;
  const roleTable = topRoles.length ? countTable(`Vacantes activas por cargo en ${countryName}, ${month}`, "Cargo", topRoles, total) : undefined;

  return {
    pathname,
    ...editionDates(snapshot.cutoff),
    // ~60 characters so the result title is not cut; ciudad/cargo live in the description and H2s.
    title: `Mercado laboral en ${countryName}, ${month} | BuscoTrabajo`,
    // ≤ 155 characters so the result snippet is not cut (test ADS-067).
    description: `${vacancies(total)} activas en ${countryName} al ${cutoffDate}: reparto por ciudad, cargo, modalidad y fuente, salarios publicados y metodología.`,
    heading: `Mercado laboral en ${countryName}: informe de ${month}`,
    introduction: [
      `Fecha de corte: ${formatMarketDateTime(snapshot.cutoff)} (hora de Colombia). En ese momento había ${vacancies(total)} activas y sin duplicados en ${countryName}, de ${integer(snapshot.companyCount)} empresas identificadas; ${snapshot.last7Days === null ? `${SMALL}` : `${integer(snapshot.last7Days)} (${pct(snapshot.last7Days, total)})`} se publicaron en los 7 días anteriores.`,
      `Esta edición está congelada: sus cifras no cambian aunque cambie el corpus. Ningún portal individual puede dar estas cifras: salen de cruzar y deduplicar las vacantes de todos los portales que reúne BuscoTrabajo.`
    ],
    sections: [
      {
        heading: "Vacantes por ciudad",
        paragraphs: cityParagraphs,
        ...(cityTable ? { table: cityTable } : {}),
        links: snapshot.cities.slice(0, 12).map((city) => ({
          label: `${city.label}: ${vacancies(city.count)} (${pct(city.count, total)})`,
          href: buildCategoryPath({ kind: "ciudad", label: city.label, country: snapshot.country })
        }))
      },
      {
        heading: "Cargos con más vacantes",
        paragraphs: roleParagraphs,
        ...(roleTable ? { table: roleTable } : {}),
        links: topRoles.map((role) => ({ label: `${role.label}: ${vacancies(role.count)}`, href: buildCategoryPath({ kind: "rol", label: role.label, country: snapshot.country }) }))
      },
      { heading: "Modalidad de trabajo", paragraphs: modalityParagraphs, table: modalityTable(`Vacantes por modalidad en ${countryName}, ${month}`, snapshot.modalities, total) },
      { heading: "De dónde vienen las vacantes", paragraphs: sourceParagraphs },
      { heading: "Empresas que más publican", paragraphs: companyParagraphs },
      { heading: "Salarios publicados", paragraphs: salaryParagraphs, ...(snapshot.salary ? { table: salaryTable(`Distribución de salarios publicados en ${countryName}, ${month}`, snapshot.salary) } : {}) },
      { heading: "Variación respecto al mes anterior", paragraphs: variationParagraphs },
      { heading: "Metodología", paragraphs: [MARKET_DATA_SOURCE_LINE, ...snapshot.methodology, MARKET_REPORT_LICENSE_TEXT], links: [{ label: "Metodología de BuscoTrabajo", href: "/metodologia" }] },
      openDataSection(pathname),
      {
        heading: "Límites de estos datos",
        paragraphs: [
          "Es una foto de las vacantes publicadas en internet en los portales que reunimos, no una estadística oficial de empleo ni de desempleo: para eso están el DANE y el Servicio Público de Empleo. Muchas contrataciones no pasan por un portal.",
          "Mide el inventario vivo en la fecha de corte, no cuántas vacantes se publicaron en todo el mes: una oferta que se cerró antes del corte no aparece.",
          `El salario y la modalidad dependen de lo que publique cada fuente${snapshot.salaryJobs === null ? "" : `; el ${pct(snapshot.salaryJobs, total)} publica salario`}${snapshot.modalities.unknown === null ? "" : ` y el ${pct(snapshot.modalities.unknown, total)} no declara modalidad`}. Cuando una cifra no tiene cobertura suficiente se indica «sin datos suficientes» o «${SMALL}» en lugar de estimarla.`
        ]
      },
      {
        heading: "Otras ediciones",
        paragraphs: [otherEditions.length > 0 ? "Cada mes conserva su edición en su propia dirección para comparar en el tiempo." : "Esta es la primera edición; cada mes nuevo tendrá la suya en su propia dirección."],
        links: [
          { label: "Todos los informes", href: MARKET_REPORT_INDEX_PATH },
          ...otherEditions.map((period) => ({ label: `Edición de ${marketPeriodLabel(period)}`, href: marketEditionPath(period) }))
        ]
      }
    ]
  };
}

export function buildMarketReportIndexContent(
  latest: MarketSnapshot | null,
  editions: string[],
  latestCities: MarketCityEditions | null = null
): PublicContent {
  return {
    pathname: MARKET_REPORT_INDEX_PATH,
    ...(latest ? editionDates(latest.cutoff) : {}),
    title: "Informes del mercado laboral en Colombia | BuscoTrabajo",
    description: "Informes mensuales con datos propios de BuscoTrabajo: vacantes activas por ciudad, cargo, modalidad y fuente, con fecha de corte, metodología y límites.",
    heading: MARKET_INDEX_NAME,
    introduction: [
      "Cada mes publicamos un informe con las vacantes activas en Colombia que reúne BuscoTrabajo: cuántas hay por ciudad y por cargo, qué parte es remota, cuántas vienen del portal oficial del empleador, qué empresas publican más y qué salarios se publican.",
      "Las cifras se calculan por código con el corpus deduplicado, llevan su fecha de corte y dicen qué no miden. Cuando una cifra no tiene cobertura suficiente, el informe lo dice en vez de estimarla."
    ],
    sections: [
      {
        heading: "Ediciones",
        paragraphs: [
          latest
            ? `La edición más reciente es la de ${marketPeriodLabel(latest.period)}, con corte del ${formatMarketDate(latest.cutoff)}: ${vacancies(latest.total)} activas en ${getCountryConfig(latest.country).name}.`
            : "Todavía no hay ediciones publicadas."
        ],
        links: editions.map((period) => ({ label: `Informe de ${marketPeriodLabel(period)}`, href: marketEditionPath(period) }))
      },
      ...(latest && latest.cities.length > 0
        ? [{
            heading: "Cifras de la edición más reciente",
            paragraphs: [`Vacantes activas por ciudad en la edición de ${marketPeriodLabel(latest.period)}, con corte del ${formatMarketDate(latest.cutoff)}. El informe de ese mes trae el resto de las tablas, la metodología y la descarga.`],
            table: countTable(`Vacantes activas por ciudad, ${marketPeriodLabel(latest.period)}`, "Ciudad", latest.cities, latest.total),
            links: [{ label: `Informe de ${marketPeriodLabel(latest.period)}`, href: marketEditionPath(latest.period) }, ...openDataLinks(marketEditionPath(latest.period))]
          }]
        : []),
      ...(latestCities && latestCities.cities.length > 0
        ? [
            {
              heading: "Informes por ciudad",
              paragraphs: [
                `Las ciudades con al menos ${integer(latestCities.minCityJobs)} vacantes activas y salarios publicados suficientes tienen su propio informe: cargos que más piden, empresas, modalidad y salario publicado, comparados con Colombia. Edición de ${marketPeriodLabel(latestCities.period)}, con corte del ${formatMarketDate(latestCities.cutoff)}.`
              ],
              links: latestCities.cities.map((city) => ({
                label: `${city.label}: ${vacancies(city.total)}`,
                href: marketCityEditionPath(city.slug, latestCities.period)
              }))
            }
          ]
        : []),
      {
        heading: "Cómo se calculan",
        paragraphs: [MARKET_DATA_SOURCE_LINE, "Con las mismas reglas de deduplicación, vigencia y filtros que el buscador y las páginas de ciudad y cargo. Solo se publican agregados de al menos diez vacantes. El detalle está en la sección de metodología de cada informe y en la página de metodología del sitio."],
        links: [{ label: "Metodología de BuscoTrabajo", href: "/metodologia" }]
      }
    ]
  };
}

// ---- structured data (JSON-LD) -----------------------------------------

const MARKET_INDEX_NAME = "Informes del mercado laboral";

/** Inicio › Informes › <edición>, matching the page's own «Todos los informes» link. */
export function marketReportBreadcrumbJsonLd(period: string | null, origin: string): Record<string, unknown> {
  const items: Array<{ name: string; url: string }> = [
    { name: "Inicio", url: `${origin}/` },
    { name: "Informes", url: `${origin}${MARKET_REPORT_INDEX_PATH}` }
  ];
  if (period) items.push({ name: `Informe de ${marketPeriodLabel(period)}`, url: `${origin}${marketEditionPath(period)}` });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url }))
  };
}

/**
 * One edition as an Article (the page) about a Dataset (the frozen figures).
 * Dates are the edition's cutoff: the figures never change after it. Only
 * facts the snapshot holds. Downloads are this edition's open-data files.
 * The license is the owner's CC BY 4.0 choice, also stated on the page.
 */
export function marketReportJsonLd(snapshot: MarketSnapshot, origin: string): Record<string, unknown>[] {
  const content = buildMarketReportContent(snapshot, null);
  const url = `${origin}${marketEditionPath(snapshot.period)}`;
  const countryName = getCountryConfig(snapshot.country).name;
  const organization = buscoTrabajoOrganization(origin);
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: content.heading,
      description: content.description,
      inLanguage: "es-CO",
      url,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      // The page's own share image (og:image in index.html, 1200×630).
      image: `${origin}/og-image.png`,
      datePublished: snapshot.cutoff,
      dateModified: snapshot.cutoff,
      author: organization,
      publisher: organization,
      about: { "@id": `${url}#dataset` },
      isPartOf: { "@type": "CollectionPage", name: MARKET_INDEX_NAME, url: `${origin}${MARKET_REPORT_INDEX_PATH}` }
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      "@id": `${url}#dataset`,
      name: `Vacantes activas en ${countryName}: ${marketPeriodLabel(snapshot.period)}`,
      description: `Agregados de ${integer(snapshot.total)} vacantes activas y deduplicadas en ${countryName} con corte del ${formatMarketDate(snapshot.cutoff)}: por ciudad, cargo, modalidad, fuente, empresa y salario publicado. Se suprimen los grupos de menos de ${MARKET_MIN_CELL} vacantes.`,
      url,
      inLanguage: "es-CO",
      isAccessibleForFree: true,
      license: MARKET_REPORT_LICENSE_URL,
      creator: organization,
      publisher: organization,
      datePublished: snapshot.cutoff,
      dateModified: snapshot.cutoff,
      distribution: reportDistribution(url),
      temporalCoverage: snapshot.cutoff.slice(0, 10),
      spatialCoverage: { "@type": "Place", name: countryName },
      measurementTechnique: "Inventario vivo y deduplicado de portales de empleo en la fecha de corte, con los mismos filtros que el buscador.",
      variableMeasured: ["Vacantes por ciudad", "Vacantes por cargo", "Modalidad de trabajo", "Fuente de la vacante", "Empresas que más publican", "Salarios publicados"]
    },
    reportJsonLdNode(url, content, snapshot.cutoff, organization, snapshot.period)
  ];
}

/** /informes as a CollectionPage listing the editions, newest first. */
export function marketReportIndexJsonLd(editions: string[], origin: string, modified?: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: MARKET_INDEX_NAME,
    url: `${origin}${MARKET_REPORT_INDEX_PATH}`,
    inLanguage: "es-CO",
    ...(modified ? { dateModified: modified } : {}),
    publisher: buscoTrabajoOrganization(origin),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: editions.length,
      itemListElement: editions.map((period, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${origin}${marketEditionPath(period)}`,
        name: `Informe de ${marketPeriodLabel(period)}`
      }))
    }
  };
}

// ---- hubs -------------------------------------------------------------

/** Robots of a plain city/role hub: below the inventory guard it stays out of the index. */
export function staticHubRobots(total: number): string | null {
  return total < MIN_INDEXABLE_HUB_JOBS ? "noindex,follow" : null;
}

/**
 * The snapshot's count for a static city/role hub (sitemap guard). A hub the
 * snapshot measured but suppressed has fewer than minCell vacancies (0 here,
 * i.e. below the guard). Undefined when there is no snapshot of that country
 * or the hub isn't one it measures, so an unknown hub stays listed.
 */
export function knownStaticHubTotal(snapshot: MarketSnapshot | undefined, category: ResolvedCategory): number | undefined {
  if (!snapshot || snapshot.country !== category.country) return undefined;
  if (category.kind === "ciudad") {
    if (!hasLabel(marketCityLabels(snapshot.country), category.label)) return undefined;
    return findLabel(snapshot.cities, category.label)?.count ?? 0;
  }
  if (category.kind === "rol") {
    if (!hasLabel(DEFAULT_ROLES_200, category.label)) return undefined;
    return findLabel(snapshot.roles, category.label)?.count ?? 0;
  }
  return undefined;
}

type HubJob = Pick<Job, "title" | "company" | "location" | "source"> & { sources?: string[]; remoteType?: string | null };

/**
 * One paragraph comparing a hub with the country, from the hub's own total
 * and rows and the newest national edition. Null without an edition of the
 * hub's country (never a guess).
 */
export function buildHubComparison(input: {
  category: ResolvedCategory;
  total: number;
  jobs: readonly HubJob[];
  national: MarketSnapshot | undefined;
}): string | null {
  const { category, total, jobs, national } = input;
  if (!national || national.country !== category.country || national.total <= 0 || total <= 0) return null;
  const countryName = getCountryConfig(category.country).name;
  const subject =
    category.kind === "ciudad"
      ? category.label === "Remoto" ? "Remoto (sin ciudad fija)" : category.label
      : category.kind === "rol"
        ? `El cargo ${category.label}`
        : category.label;
  const month = marketPeriodLabel(national.period);
  const sentences: string[] = [
    `${subject} tiene hoy ${vacancies(total)} activas. En el informe de ${month} (corte del ${formatMarketDate(national.cutoff)}), ${countryName} sumaba ${vacancies(national.total)}${total <= national.total ? `: esta página equivale al ${pct(total, national.total)} de esa cifra` : ""}.`
  ];
  const ranking = category.kind === "ciudad" ? national.cities : category.kind === "rol" ? national.roles : [];
  const rank = ranking.findIndex((entry) => labelKey(entry.label) === labelKey(category.label));
  if (rank >= 0) {
    sentences.push(
      category.kind === "ciudad"
        ? `En ese corte ocupaba el puesto ${rank + 1} entre las ${ranking.length} ciudades con al menos ${MARKET_MIN_CELL} vacantes.`
        : `En ese corte era el número ${rank + 1} entre los ${ranking.length} cargos con al menos ${MARKET_MIN_CELL} vacantes.`
    );
  }
  if (jobs.length > 0) {
    const sample = jobs.length;
    const remote = jobs.filter((job) => classifyModality({ source: job.source, remoteType: job.remoteType, title: job.title, location: job.location }) === "remoto").length;
    const official = jobs.filter((job) => job.source === OFFICIAL_SOURCE || (job.sources ?? []).includes(OFFICIAL_SOURCE)).length;
    const scope = sample < total ? `En las ${integer(sample)} vacantes más recientes de esta página` : `En ${sample === 1 ? "la vacante" : `las ${integer(sample)} vacantes`} de esta página`;
    const nationalRemote = national.modalities.remoto === null ? "" : ` (${pct(national.modalities.remoto, national.total)} en el país)`;
    const nationalOfficial = national.official === null ? "" : ` (${pct(national.official, national.total)} en el país)`;
    sentences.push(`${scope}, el ${pct(remote, sample)} es remoto${nationalRemote} y el ${pct(official, sample)} viene del portal oficial del empleador${nationalOfficial}.`);
    const companies = new Map<string, { label: string; count: number }>();
    for (const job of jobs) {
      if (!job.company || isPlaceholderEmployer(job.company)) continue;
      const key = companyKey(job.company);
      const entry = companies.get(key) ?? { label: job.company.trim(), count: 0 };
      entry.count += 1;
      companies.set(key, entry);
    }
    const top = [...companies.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es"))[0];
    if (top && top.count > 1) {
      sentences.push(`${top.label} es la empresa con más ofertas en esa muestra: ${integer(top.count)} de ${integer(sample)} (${pct(top.count, sample)}).`);
    } else if (companies.size > 1) {
      sentences.push(`Ninguna empresa repite en esa muestra: ${integer(companies.size)} empresas distintas.`);
    }
  }
  return sentences.join(" ");
}

// ---- home -------------------------------------------------------------

/** Context sentence of the home's city cards, from the figures they already show. */
export function buildHomeCityContext(
  cityCounts: Record<string, number | null>,
  totalJobs: number | null,
  countryName: string
): string | null {
  if (!totalJobs || totalJobs <= 0) return null;
  const known = Object.entries(cityCounts)
    .filter((entry): entry is [string, number] => typeof entry[1] === "number" && entry[1] > 0)
    .sort((a, b) => b[1] - a[1]);
  const [first, second, third] = known;
  if (!first) return null;
  let text = `${first[0]} concentra el ${pct(first[1], totalJobs)} de las ${integer(totalJobs)} vacantes activas en ${countryName}`;
  if (second) text += third ? `; le siguen ${second[0]} (${pct(second[1], totalJobs)}) y ${third[0]} (${pct(third[1], totalJobs)})` : `; le sigue ${second[0]} (${pct(second[1], totalJobs)})`;
  return `${text}. Cada ciudad tiene su página con las empresas que más contratan, los cargos más pedidos y los salarios publicados.`;
}

/** Share label for a city card ("12,4 % del país"), or null. */
export function homeShareLabel(count: number | null | undefined, totalJobs: number | null): string | null {
  if (typeof count !== "number" || !totalJobs || totalJobs <= 0) return null;
  return `${pct(count, totalJobs)} del país`;
}

/** What the home shows from the newest edition: role counts and where they come from. */
export interface HomeMarketFigures {
  period: string;
  cutoff: string;
  roleCounts: Record<string, number>;
}

export function buildHomeMarketFigures(snapshot: MarketSnapshot | undefined, roles: readonly string[]): HomeMarketFigures | null {
  if (!snapshot) return null;
  const roleCounts: Record<string, number> = {};
  for (const role of roles) {
    const entry = findLabel(snapshot.roles, role);
    if (entry) roleCounts[role] = entry.count;
  }
  return { period: snapshot.period, cutoff: snapshot.cutoff, roleCounts };
}

export function homeRolesContext(figures: HomeMarketFigures | null | undefined): string | null {
  if (!figures) return null;
  return `Cifras del informe del mercado laboral de ${marketPeriodLabel(figures.period)} (corte del ${formatMarketDate(figures.cutoff)}). Los cargos sin cifra tenían menos de ${MARKET_MIN_CELL} vacantes en ese corte.`;
}

// ---- city reports -----------------------------------------------------
//
// One frozen file per month (data/market-reports/CO-AAAA-MM-ciudades.json)
// with a report for every city that has enough data, built from the same
// rows and the same aggregation as the national edition. The national figures
// it compares against are computed in the same run (same cutoff), so the
// city/country comparisons never mix two dates. The national edition file is
// never touched.

/** A city gets its own report only with at least this many active vacancies (and a publishable salary). */
export const MARKET_CITY_MIN_JOBS = 500;
const capitalize = (text: string) => text.replace(/^./, (letter) => letter.toUpperCase());
const companiesText = (count: number) => (count === 1 ? "1 empresa identificada" : `${integer(count)} empresas identificadas`);

/** A role «pesa más» in a city when its share there is at least this many times its national share. */
const CITY_ROLE_OVERWEIGHT = 1.5;

export interface MarketCityReport extends MarketAggregate {
  label: string;
  slug: string;
}

export interface MarketCityEditions {
  version: 1;
  kind: "cities";
  country: "CO";
  cutoff: string;
  period: string;
  minCell: number;
  minCityJobs: number;
  methodology: string[];
  /** The whole country at the same cutoff: what every city is compared with. */
  national: MarketAggregate;
  /** Biggest first. */
  cities: MarketCityReport[];
}

/** Same slug as the city hub (/empleos/<slug>). */
export function marketCitySlug(label: string): string {
  const hubPath = buildCategoryPath({ kind: "ciudad", label, country: "CO" });
  return hubPath.slice(hubPath.lastIndexOf("/") + 1);
}

export function marketCityEditionPath(slug: string, period: string): string {
  return `${MARKET_REPORT_INDEX_PATH}/empleo-${slug}-${period}`;
}

export function marketCityMethodology(minCityJobs: number): string[] {
  return [
    ...marketMethodology("Colombia"),
    `Un informe de ciudad cuenta las vacantes que pasan el mismo filtro de ubicación que la página de empleos de esa ciudad. Solo tienen informe propio las ciudades con al menos ${integer(minCityJobs)} vacantes activas y al menos ${MARKET_MIN_SALARY_JOBS} con salario publicado en una misma moneda. Las cifras de Colombia con las que se compara cada ciudad son del mismo corte.`
  ];
}

/**
 * City reports of one cutoff. `minCityJobs` only changes in tests (the seeded
 * corpus is small); production always uses MARKET_CITY_MIN_JOBS.
 */
export async function buildMarketCityEditions(
  rows: readonly MarketRow[],
  options: { cutoff: Date; minCityJobs?: number }
): Promise<MarketCityEditions> {
  const minCityJobs = options.minCityJobs ?? MARKET_CITY_MIN_JOBS;
  const cutoffMs = options.cutoff.getTime();
  const national = await aggregateMarketRows(rows, cutoffMs);
  const jobs = rows.map(toJob);
  const cities: MarketCityReport[] = [];
  for (const label of marketCityLabels("CO")) {
    // «Remoto» is not a place: it has its own hub, not a city report.
    if (labelKey(label) === "remoto") continue;
    const matched = applyJobFilters(jobs, cityHubFilters({ kind: "ciudad", label, country: "CO" }));
    if (matched.length < minCityJobs) continue;
    const cityRows = matched.map((job) => rows[Number(job.jobId)]!);
    const aggregate = await aggregateMarketRows(cityRows, cutoffMs);
    if (aggregate.salary) cities.push({ label, slug: marketCitySlug(label), ...aggregate });
    await yieldToEventLoop();
  }
  cities.sort((a, b) => b.total - a.total || a.label.localeCompare(b.label, "es"));
  return {
    version: 1,
    kind: "cities",
    country: "CO",
    cutoff: options.cutoff.toISOString(),
    period: bogotaPeriod(options.cutoff),
    minCell: MARKET_MIN_CELL,
    minCityJobs,
    methodology: marketCityMethodology(minCityJobs),
    national,
    cities
  };
}

function isMarketAggregate(value: unknown): value is MarketAggregate {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  const isCell = (item: unknown) => item === null || (Number.isInteger(item) && (item as number) >= MARKET_MIN_CELL);
  const isCountList = (list: unknown) =>
    Array.isArray(list) &&
    list.every((item) => !!item && typeof item === "object" && typeof (item as MarketCount).label === "string" &&
      Number.isInteger((item as MarketCount).count) && (item as MarketCount).count >= MARKET_MIN_CELL);
  return (
    Number.isInteger(v.total) && (v.total as number) >= 0 &&
    Number.isInteger(v.roleHubs) && Number.isInteger(v.companyCount) &&
    [v.last7Days, v.withoutRole, v.official, v.salaryJobs].every(isCell) &&
    isCountList(v.roles) && isCountList(v.companies) && isCountList(v.sources) &&
    !!v.modalities && typeof v.modalities === "object" &&
    MODALITIES.every((modality) => isCell((v.modalities as Record<string, unknown>)[modality])) &&
    (v.salary === null || (!!v.salary && typeof v.salary === "object" && Number.isFinite((v.salary as { median: number }).median)))
  );
}

/** Shape check for a city file read from disk. */
export function isMarketCityEditions(value: unknown): value is MarketCityEditions {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return (
    v.version === 1 &&
    v.kind === "cities" &&
    v.country === "CO" &&
    typeof v.cutoff === "string" && Number.isFinite(Date.parse(v.cutoff)) &&
    typeof v.period === "string" && /^\d{4}-(0[1-9]|1[0-2])$/.test(v.period) &&
    v.minCell === MARKET_MIN_CELL &&
    Number.isInteger(v.minCityJobs) && (v.minCityJobs as number) >= MARKET_MIN_CELL &&
    Array.isArray(v.methodology) && v.methodology.length > 0 && v.methodology.every((item) => typeof item === "string") &&
    isMarketAggregate(v.national) &&
    Array.isArray(v.cities) &&
    v.cities.every((city) => {
      const c = city as Record<string, unknown>;
      return isMarketAggregate(city) && typeof c.label === "string" && typeof c.slug === "string" &&
        /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(c.slug) && c.slug !== "colombia" && c.salary !== null;
    })
  );
}

const ratioText = (city: number, country: number) => {
  if (country <= 0) return "";
  const ratio = city / country;
  if (Math.abs(ratio - 1) < 0.05) return "prácticamente igual que en Colombia";
  return ratio > 1 ? `${percent((ratio - 1) * 100)} más que en Colombia` : `${percent((1 - ratio) * 100)} menos que en Colombia`;
};

const shareVersus = (cityPart: CellCount, cityTotal: number, countryPart: CellCount, countryTotal: number) =>
  cityPart === null
    ? `${SMALL} vacantes`
    : `${vacancies(cityPart)} (${pct(cityPart, cityTotal)}${countryPart === null ? "" : `; en Colombia, ${pct(countryPart, countryTotal)}`})`;

/** Roles whose share in the city is clearly above their national share, strongest first. */
function overweightRoles(city: MarketCityReport, national: MarketAggregate): Array<{ label: string; cityShare: number; countryShare: number }> {
  return city.roles
    .map((role) => {
      const nationalRole = findLabel(national.roles, role.label);
      if (!nationalRole) return null;
      const cityShare = share(role.count, city.total);
      const countryShare = share(nationalRole.count, national.total);
      return countryShare > 0 && cityShare / countryShare >= CITY_ROLE_OVERWEIGHT ? { label: role.label, cityShare, countryShare } : null;
    })
    .filter((role): role is { label: string; cityShare: number; countryShare: number } => role !== null)
    .sort((a, b) => b.cityShare / b.countryShare - a.cityShare / a.countryShare || a.label.localeCompare(b.label, "es"))
    .slice(0, 3);
}

/**
 * The page of one city in one month. `previous` is the same city in the
 * newest earlier city file, or null («sin datos suficientes»). `nationalPeriods`
 * lists the national editions, to link the one of the same month.
 */
export function buildMarketCityReportContent(
  edition: MarketCityEditions,
  city: MarketCityReport,
  previous: { period: string; cutoff: string; city: MarketCityReport } | null,
  nationalPeriods: string[] = []
): PublicContent {
  const { national } = edition;
  const month = marketPeriodLabel(edition.period);
  const cutoffDate = formatMarketDate(edition.cutoff);
  const total = city.total;
  const name = city.label;
  const topRoles = city.roles.slice(0, TOP_ROLES);
  const overweight = overweightRoles(city, national);
  const hubPath = buildCategoryPath({ kind: "ciudad", label: name, country: "CO" });
  const nationalRank = [...edition.cities].findIndex((entry) => entry.slug === city.slug) + 1;

  const roleParagraphs = topRoles.length > 0
    ? [
        `El cargo con más vacantes en ${name} es ${topRoles[0]!.label} (${vacancies(topRoles[0]!.count)}, ${pct(topRoles[0]!.count, total)} de la ciudad).` +
          (topRoles[1] ? ` Después vienen ${topRoles.slice(1, 4).map((role) => `${role.label} (${integer(role.count)})`).join(", ")}.` : ""),
        overweight.length > 0
          ? `Pesan más en ${name} que en el país: ${overweight.map((role) => `${role.label} (${percent(role.cityShare)} de las vacantes de la ciudad frente a ${percent(role.countryShare)} en Colombia)`).join("; ")}.`
          : `Ningún cargo con al menos ${MARKET_MIN_CELL} vacantes pesa en ${name} una vez y media más que en el país: su reparto por cargo se parece al de Colombia.`,
        `Una vacante puede contar en más de un cargo si su título encaja en varios. ${capitalize(cellText(city.withoutRole, total))} no encajan en ninguno de los ${city.roleHubs} cargos que seguimos.`
      ]
    : [`Sin datos suficientes: ningún cargo alcanza ${MARKET_MIN_CELL} vacantes en ${name}.`];

  const remote = city.modalities.remoto;
  const modalityParagraphs = [
    `Remotas: ${shareVersus(remote, total, national.modalities.remoto, national.total)}. Presenciales: ${cellText(city.modalities.presencial, total)}. Híbridas: ${cellText(city.modalities.hibrido, total)}. Proyectos freelance: ${cellText(city.modalities.freelance, total)}.`,
    `${capitalize(cellText(city.modalities.unknown, total))} no dicen si son presenciales, híbridas o remotas. Una vacante remota cuenta aquí cuando su ubicación menciona ${name}.`
  ];

  const sourceParagraphs = [
    `Del portal de empleo del propio empleador: ${shareVersus(city.official, total, national.official, national.total)}. El resto proviene de portales de empleo de terceros, siempre con enlace a la publicación original.`,
    city.sources.length > 0
      ? `Fuente principal de cada vacante en ${name}: ${city.sources.map((source) => `${source.label} ${integer(source.count)} (${pct(source.count, total)})`).join(", ")}.`
      : "Sin datos suficientes para repartir por fuente."
  ];

  const companiesTotal = city.companies.reduce((sum, company) => sum + company.count, 0);
  const companyParagraphs = [
    `${capitalize(companiesText(city.companyCount))} ${city.companyCount === 1 ? "publica" : "publican"} vacantes activas en ${name}; las ofertas de empleador confidencial no cuentan como empresa.`,
    city.companies.length > 0
      ? `Las que más publican: ${city.companies.map((company) => `${company.label} (${integer(company.count)})`).join(", ")}. Juntas suman ${vacancies(companiesTotal)}, el ${pct(companiesTotal, total)} de la ciudad.`
      : `Sin datos suficientes: ninguna empresa alcanza ${MARKET_MIN_CELL} vacantes activas en ${name}.`
  ];

  const salary = city.salary!;
  const countrySalary = national.salary && national.salary.currency === salary.currency ? national.salary : null;
  const salaryParagraphs = [
    `${capitalize(shareVersus(city.salaryJobs, total, national.salaryJobs, national.total))} publican un salario.`,
    `Entre las ${integer(salary.jobs)} que lo publican en ${salary.currency === "COP" ? "pesos colombianos" : salary.currency}, el valor central (mediana del punto medio de cada rango) es ${money(salary.currency, salary.median)}; la mitad de esas ofertas está entre ${money(salary.currency, salary.p25)} y ${money(salary.currency, salary.p75)}.`,
    countrySalary
      ? `En Colombia, en el mismo corte, el valor central es ${money(countrySalary.currency, countrySalary.median)}: en ${name} es ${ratioText(salary.median, countrySalary.median)}. Es el valor tal como lo publica la fuente: no siempre dice si es mensual ni si incluye prestaciones.`
      : "Es el valor tal como lo publica la fuente: no siempre dice si es mensual ni si incluye prestaciones."
  ];

  const variationParagraphs = previous
    ? [
        `Frente al corte del ${formatMarketDate(previous.cutoff)} (${marketPeriodLabel(previous.period)}), las vacantes activas en ${name} pasaron de ${integer(previous.city.total)} a ${integer(total)}: ${signed(total - previous.city.total)}${previous.city.total > 0 ? ` (${total >= previous.city.total ? "+" : "−"}${percent(Math.abs(share(total - previous.city.total, previous.city.total)))})` : ""}.`,
        `Valor central del salario publicado: de ${money(previous.city.salary!.currency, previous.city.salary!.median)} a ${money(salary.currency, salary.median)}${previous.city.salary!.currency === salary.currency ? "" : " (en otra moneda: no son comparables)"}.`
      ]
    : [`Sin datos suficientes: la comparación necesita el informe de ${name} de un mes anterior, y todavía no existe. Aparecerá aquí desde la siguiente edición.`];

  const otherCities = edition.cities.filter((entry) => entry.slug !== city.slug);
  const sameMonthNational = nationalPeriods.includes(edition.period);
  const pathname = marketCityEditionPath(city.slug, edition.period);

  return {
    pathname,
    ...editionDates(edition.cutoff),
    title: `Mercado laboral en ${name}, ${month} | BuscoTrabajo`,
    description: `${vacancies(total)} activas en ${name} al ${cutoffDate}: cargos, empresas, modalidad y salarios publicados, comparados con Colombia.`,
    heading: `Mercado laboral en ${name}: informe de ${month}`,
    introduction: [
      `Fecha de corte: ${formatMarketDateTime(edition.cutoff)} (hora de Colombia). En ese momento ${name} tenía ${vacancies(total)} activas y sin duplicados, el ${pct(total, national.total)} de las ${integer(national.total)} de Colombia en el mismo corte, de ${companiesText(city.companyCount)}; ${city.last7Days === null ? SMALL : `${integer(city.last7Days)} (${pct(city.last7Days, total)})`} se publicaron en los 7 días anteriores.`,
      `Es la ciudad número ${nationalRank} de las ${edition.cities.length} que tienen informe propio este mes. La edición está congelada: sus cifras no cambian aunque cambie el corpus.`
    ],
    sections: [
      {
        heading: `Cargos con más vacantes en ${name}`,
        paragraphs: roleParagraphs,
        ...(topRoles.length ? { table: countTable(`Vacantes activas por cargo en ${name}, ${month}`, "Cargo", topRoles, total) } : {}),
        links: topRoles.slice(0, 8).map((role) => ({ label: `${role.label}: ${vacancies(role.count)}`, href: buildCategoryPath({ kind: "rol", label: role.label, country: "CO" }) }))
      },
      { heading: "Modalidad de trabajo", paragraphs: modalityParagraphs, table: modalityTable(`Vacantes por modalidad en ${name}, ${month}`, city.modalities, total) },
      { heading: "De dónde vienen las vacantes", paragraphs: sourceParagraphs },
      { heading: `Empresas que más publican en ${name}`, paragraphs: companyParagraphs },
      { heading: "Salarios publicados", paragraphs: salaryParagraphs, ...(salary ? { table: salaryTable(`Distribución de salarios publicados en ${name}, ${month}`, salary) } : {}) },
      {
        heading: "Comparación con Colombia",
        paragraphs: [`Las cifras de Colombia son del mismo corte (${cutoffDate}). Donde un grupo no llega al mínimo, la celda dice «${SMALL}» en vez de un número.`],
        table: cityBenchmarkTable(city, national)
      },
      { heading: "Variación respecto al mes anterior", paragraphs: variationParagraphs },
      { heading: "Metodología", paragraphs: [MARKET_DATA_SOURCE_LINE, ...edition.methodology, MARKET_REPORT_LICENSE_TEXT], links: [{ label: "Metodología de BuscoTrabajo", href: "/metodologia" }] },
      openDataSection(pathname),
      {
        heading: "Límites de estos datos",
        paragraphs: [
          `Es una foto de las vacantes de ${name} publicadas en internet en los portales que reunimos, no una estadística oficial de empleo ni de desempleo de la ciudad: para eso están el DANE y el Servicio Público de Empleo. Muchas contrataciones no pasan por un portal.`,
          `Una vacante cuenta en ${name} cuando su ubicación la menciona; las que solo dicen «Colombia» o no dicen dónde no entran en ningún informe de ciudad. Cuando una cifra no tiene cobertura suficiente se indica «${SMALL}» en lugar de estimarla.`
        ]
      },
      {
        heading: "Más informes",
        paragraphs: [`Las vacantes activas de hoy en ${name} están en su página de empleos; este informe es la foto congelada del corte del ${cutoffDate}.`],
        links: [
          { label: `Vacantes activas en ${name}`, href: hubPath },
          ...(sameMonthNational ? [{ label: `Informe de Colombia de ${month}`, href: marketEditionPath(edition.period) }] : []),
          ...otherCities.map((entry) => ({ label: `Informe de ${entry.label} de ${month}`, href: marketCityEditionPath(entry.slug, edition.period) })),
          { label: "Todos los informes", href: MARKET_REPORT_INDEX_PATH }
        ]
      }
    ]
  };
}

/** Inicio › Informes › <ciudad, mes>. */
export function marketCityBreadcrumbJsonLd(edition: MarketCityEditions, city: MarketCityReport, origin: string): Record<string, unknown> {
  const items = [
    { name: "Inicio", url: `${origin}/` },
    { name: "Informes", url: `${origin}${MARKET_REPORT_INDEX_PATH}` },
    { name: `${city.label}, ${marketPeriodLabel(edition.period)}`, url: `${origin}${marketCityEditionPath(city.slug, edition.period)}` }
  ];
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url }))
  };
}

/** Same Article + Dataset pair as the national edition, for one city. */
export function marketCityReportJsonLd(edition: MarketCityEditions, city: MarketCityReport, origin: string): Record<string, unknown>[] {
  const content = buildMarketCityReportContent(edition, city, null);
  const url = `${origin}${marketCityEditionPath(city.slug, edition.period)}`;
  const organization = buscoTrabajoOrganization(origin);
  return [
    {
      "@context": "https://schema.org",
      "@type": "Article",
      headline: content.heading,
      description: content.description,
      inLanguage: "es-CO",
      url,
      mainEntityOfPage: { "@type": "WebPage", "@id": url },
      image: `${origin}/og-image.png`,
      datePublished: edition.cutoff,
      dateModified: edition.cutoff,
      author: organization,
      publisher: organization,
      about: { "@id": `${url}#dataset` },
      isPartOf: { "@type": "CollectionPage", name: MARKET_INDEX_NAME, url: `${origin}${MARKET_REPORT_INDEX_PATH}` }
    },
    {
      "@context": "https://schema.org",
      "@type": "Dataset",
      "@id": `${url}#dataset`,
      name: `Vacantes activas en ${city.label}: ${marketPeriodLabel(edition.period)}`,
      description: `Agregados de ${integer(city.total)} vacantes activas y deduplicadas en ${city.label} con corte del ${formatMarketDate(edition.cutoff)}: por cargo, modalidad, fuente, empresa y salario publicado, comparados con Colombia. Se suprimen los grupos de menos de ${MARKET_MIN_CELL} vacantes.`,
      url,
      inLanguage: "es-CO",
      isAccessibleForFree: true,
      license: MARKET_REPORT_LICENSE_URL,
      creator: organization,
      publisher: organization,
      datePublished: edition.cutoff,
      dateModified: edition.cutoff,
      distribution: reportDistribution(url),
      temporalCoverage: edition.cutoff.slice(0, 10),
      spatialCoverage: { "@type": "Place", name: `${city.label}, Colombia` },
      measurementTechnique: "Inventario vivo y deduplicado de portales de empleo en la fecha de corte, con el mismo filtro de ubicación que la página de empleos de la ciudad.",
      variableMeasured: ["Vacantes por cargo", "Modalidad de trabajo", "Fuente de la vacante", "Empresas que más publican", "Salarios publicados"]
    },
    reportJsonLdNode(url, content, edition.cutoff, organization, `${city.slug}-${edition.period}`)
  ];
}

/** The same city in the newest city file before `period` (files newest first). */
export function previousCityReport(
  files: readonly MarketCityEditions[],
  slug: string,
  period: string
): { period: string; cutoff: string; city: MarketCityReport } | null {
  for (const file of files) {
    if (file.period >= period) continue;
    const city = file.cities.find((entry) => entry.slug === slug);
    if (city) return { period: file.period, cutoff: file.cutoff, city };
  }
  return null;
}

// ---- routes -----------------------------------------------------------

export type MarketReportRoute =
  | { kind: "index" }
  | { kind: "latest" }
  | { kind: "edition"; period: string }
  | { kind: "city"; slug: string; period: string };

const CITY_EDITION_PATH = /^\/informes\/empleo-([a-z0-9]+(?:-[a-z0-9]+)*)-(\d{4})-(\d{2})$/;

export function parseMarketReportPath(pathname: string): MarketReportRoute | null {
  if (pathname === MARKET_REPORT_INDEX_PATH) return { kind: "index" };
  if (pathname === MARKET_REPORT_PATH) return { kind: "latest" };
  const match = EDITION_PATH.exec(pathname);
  if (match) {
    const month = Number(match[2]);
    if (month < 1 || month > 12) return null;
    return { kind: "edition", period: `${match[1]}-${match[2]}` };
  }
  const city = CITY_EDITION_PATH.exec(pathname);
  if (!city || city[1] === "colombia") return null;
  const cityMonth = Number(city[3]);
  if (cityMonth < 1 || cityMonth > 12) return null;
  return { kind: "city", slug: city[1]!, period: `${city[2]}-${city[3]}` };
}

export function marketReportsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = (env.REPORTS_ENABLED || "").trim().toLowerCase();
  return !(value === "false" || value === "0" || value === "off");
}

/**
 * sitemap-pages.xml entries of the reports: the index and every edition, only
 * once at least one edition exists (an empty index is thin), none with the
 * switch off.
 */
export function marketReportSitemapEntries(enabled: boolean, editions: string[], cityFiles: readonly MarketCityEditions[] = []): string[] {
  if (!enabled || editions.length === 0) return [];
  return [
    MARKET_REPORT_INDEX_PATH,
    ...editions.map(marketEditionPath),
    ...cityFiles.flatMap((file) => file.cities.map((city) => marketCityEditionPath(city.slug, file.period)))
  ];
}

/** The newest edition strictly before `period`, from a newest-first list. */
export function previousEdition<T extends { period: string }>(editions: readonly T[], period: string): T | null {
  return editions.find((edition) => edition.period < period) ?? null;
}
