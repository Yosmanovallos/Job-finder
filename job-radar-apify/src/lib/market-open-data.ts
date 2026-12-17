// Machine-readable summary of a frozen market-report edition.
// Every number is copied from the snapshot. Suppressed cells (under
// MARKET_MIN_CELL) are omitted rather than published as zero.

import {
  BUSCOTRABAJO_SAME_AS,
  MARKET_DATA_SOURCE_LINE,
  MARKET_MIN_CELL,
  MARKET_REPORT_LICENSE_URL,
  buscoTrabajoOrganization,
  marketCityEditionPath,
  marketEditionPath
} from "./market-report.js";
import type {
  CellCount,
  MarketCityEditions,
  MarketCityReport,
  MarketCount,
  MarketSnapshot
} from "./market-report.js";
import type { JobModality } from "./job-modality.js";

export interface MarketOpenDataRequest {
  kind: "edition" | "city";
  period: string;
  slug: string | null;
  format: "json" | "csv";
}

export interface OpenDataMetric {
  dimension: string;
  label: string;
  value: number | string;
  unit: string;
  share: number | null;
}

const OPEN_DATA_PATH =
  /^\/informes\/empleo-(colombia|[a-z0-9]+(?:-[a-z0-9]+)*)-(\d{4})-(\d{2})\/datos\.(json|csv)$/;

export function parseMarketOpenDataPath(pathname: string): MarketOpenDataRequest | null {
  const match = OPEN_DATA_PATH.exec(pathname);
  if (!match) return null;
  const month = Number(match[3]);
  if (month < 1 || month > 12) return null;
  const token = match[1]!;
  const period = `${match[2]}-${match[3]}`;
  const format = match[4] === "csv" ? "csv" : "json";
  if (token === "colombia") return { kind: "edition", period, slug: null, format };
  return { kind: "city", period, slug: token, format };
}

function shareOf(part: number, whole: number): number | null {
  if (!(whole > 0)) return null;
  return Math.round((part / whole) * 10_000) / 10_000;
}

function metric(
  dimension: string,
  label: string,
  value: number | string,
  unit: string,
  share: number | null = null
): OpenDataMetric {
  return { dimension, label, value, unit, share };
}

function countMetric(dimension: string, label: string, value: number, total: number): OpenDataMetric {
  return metric(dimension, label, value, "vacantes", shareOf(value, total));
}

function cellMetric(
  dimension: string,
  label: string,
  value: CellCount,
  total: number
): OpenDataMetric | null {
  if (value === null) return null;
  return countMetric(dimension, label, value, total);
}

const MODALITY_LABEL: Record<JobModality, string> = {
  presencial: "Presenciales",
  hibrido: "Híbridas",
  remoto: "Remotas",
  freelance: "Proyectos freelance",
  unknown: "Sin modalidad declarada"
};

function pushCounts(rows: OpenDataMetric[], dimension: string, counts: readonly MarketCount[], total: number): void {
  for (const entry of counts) rows.push(countMetric(dimension, entry.label, entry.count, total));
}

function aggregateMetrics(
  rows: OpenDataMetric[],
  input: {
    total: number;
    last7Days: CellCount;
    roles: readonly MarketCount[];
    modalities: Record<JobModality, CellCount>;
    official: CellCount;
    sources: readonly MarketCount[];
    companies: readonly MarketCount[];
    salaryJobs: CellCount;
    salary: MarketSnapshot["salary"];
    cities?: readonly MarketCount[];
  }
): void {
  rows.push(countMetric("total", "vacantes_activas", input.total, input.total));
  const last7 = cellMetric("last_7_days", "vacantes_activas", input.last7Days, input.total);
  if (last7) rows.push(last7);
  if (input.cities) pushCounts(rows, "city", input.cities, input.total);
  pushCounts(rows, "role", input.roles, input.total);
  for (const modality of Object.keys(MODALITY_LABEL) as JobModality[]) {
    const entry = cellMetric("modality", MODALITY_LABEL[modality], input.modalities[modality], input.total);
    if (entry) rows.push(entry);
  }
  const official = cellMetric("official_portal", "Portal oficial", input.official, input.total);
  if (official) rows.push(official);
  pushCounts(rows, "source", input.sources, input.total);
  pushCounts(rows, "company", input.companies, input.total);
  const salaryJobs = cellMetric("salary_jobs", "vacantes_con_salario", input.salaryJobs, input.total);
  if (salaryJobs) rows.push(salaryJobs);
  if (input.salary) {
    rows.push(metric("salary_p25", input.salary.currency, input.salary.p25, input.salary.currency));
    rows.push(metric("salary_median", input.salary.currency, input.salary.median, input.salary.currency));
    rows.push(metric("salary_p75", input.salary.currency, input.salary.p75, input.salary.currency));
  }
}

export function nationalOpenDataMetrics(snapshot: MarketSnapshot, pageUrl: string): OpenDataMetric[] {
  const rows: OpenDataMetric[] = [
    metric("meta", "source", pageUrl, ""),
    metric("meta", "license", MARKET_REPORT_LICENSE_URL, ""),
    metric("meta", "datePublished", snapshot.cutoff, ""),
    metric("meta", "dateModified", snapshot.cutoff, ""),
    metric("meta", "methodology", MARKET_DATA_SOURCE_LINE, ""),
    metric("meta", "minCell", MARKET_MIN_CELL, "vacantes")
  ];
  aggregateMetrics(rows, snapshot);
  return rows;
}

export function cityOpenDataMetrics(
  edition: MarketCityEditions,
  city: MarketCityReport,
  pageUrl: string
): OpenDataMetric[] {
  const rows: OpenDataMetric[] = [
    metric("meta", "source", pageUrl, ""),
    metric("meta", "license", MARKET_REPORT_LICENSE_URL, ""),
    metric("meta", "datePublished", edition.cutoff, ""),
    metric("meta", "dateModified", edition.cutoff, ""),
    metric("meta", "methodology", MARKET_DATA_SOURCE_LINE, ""),
    metric("meta", "minCell", MARKET_MIN_CELL, "vacantes")
  ];
  aggregateMetrics(rows, city);
  rows.push(metric("reference_total", "Colombia", edition.national.total, "vacantes"));
  if (edition.national.salary) {
    rows.push(
      metric(
        "reference_salary_median",
        "Colombia",
        edition.national.salary.median,
        edition.national.salary.currency
      )
    );
  }
  return rows;
}

/** CSV cell safe for spreadsheets: quotes, commas and formula prefixes are neutralized. */
export function openDataCsvCell(value: string): string {
  const guarded = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  if (/[",\r\n]/.test(guarded)) return `"${guarded.replace(/"/g, '""')}"`;
  return guarded;
}

export function openDataToCsv(metrics: readonly OpenDataMetric[]): string {
  const lines = ["dimension,label,value,unit,share"];
  for (const row of metrics) {
    const value = typeof row.value === "number" ? String(row.value) : openDataCsvCell(String(row.value));
    const share = row.share === null ? "" : String(row.share);
    lines.push(
      [openDataCsvCell(row.dimension), openDataCsvCell(row.label), value, openDataCsvCell(row.unit), share].join(",")
    );
  }
  return `${lines.join("\n")}\n`;
}

export function openDataDocument(
  pageUrl: string,
  origin: string,
  cutoff: string,
  period: string,
  spatialCoverage: string,
  metrics: readonly OpenDataMetric[]
): Record<string, unknown> {
  return {
    source: pageUrl,
    license: MARKET_REPORT_LICENSE_URL,
    methodology: MARKET_DATA_SOURCE_LINE,
    datePublished: cutoff,
    dateModified: cutoff,
    period,
    spatialCoverage,
    minCell: MARKET_MIN_CELL,
    publisher: buscoTrabajoOrganization(origin),
    sameAs: [...BUSCOTRABAJO_SAME_AS],
    metrics
  };
}

function openDataJson(document: Record<string, unknown>): string {
  return `${JSON.stringify(document).replace(/</g, "\\u003c")}\n`;
}

export function renderMarketOpenData(
  editions: readonly MarketSnapshot[],
  cityFiles: readonly MarketCityEditions[],
  request: MarketOpenDataRequest,
  origin: string
): { body: string; filename: string; contentType: string } | null {
  const base = origin.replace(/\/$/, "");
  let metrics: OpenDataMetric[] | null = null;
  let pageUrl = "";
  let cutoff = "";
  let spatialCoverage = "";
  let filenameStem = "";
  if (request.kind === "edition") {
    const snapshot = editions.find((edition) => edition.period === request.period);
    if (!snapshot) return null;
    pageUrl = `${base}${marketEditionPath(snapshot.period)}`;
    cutoff = snapshot.cutoff;
    spatialCoverage = snapshot.country === "VE" ? "Venezuela" : "Colombia";
    metrics = nationalOpenDataMetrics(snapshot, pageUrl);
    filenameStem = `empleo-colombia-${snapshot.period}`;
  } else {
    const file = cityFiles.find((entry) => entry.period === request.period);
    const city = file?.cities.find((entry) => entry.slug === request.slug);
    if (!file || !city || !request.slug) return null;
    pageUrl = `${base}${marketCityEditionPath(city.slug, file.period)}`;
    cutoff = file.cutoff;
    spatialCoverage = `${city.label}, Colombia`;
    metrics = cityOpenDataMetrics(file, city, pageUrl);
    filenameStem = `empleo-${city.slug}-${file.period}`;
  }
  const filename = `${filenameStem}.${request.format}`;
  if (request.format === "csv") {
    return { body: openDataToCsv(metrics), filename, contentType: "text/csv; charset=utf-8" };
  }
  const document = openDataDocument(pageUrl, base, cutoff, request.period, spatialCoverage, metrics);
  return { body: openDataJson(document), filename, contentType: "application/json; charset=utf-8" };
}
