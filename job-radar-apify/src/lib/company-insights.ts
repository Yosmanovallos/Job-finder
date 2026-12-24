/**
 * Facts block of a company page (/empresas/:slug and /ve/empresas/:slug),
 * openspec/changes/company-page-content.
 *
 * Pure and client-safe: server.ts (raw HTML) and CompanyLanding.tsx render
 * the same words from the same rows. Everything is counted from the jobs
 * already on the page, so it adds no query and no API field, and it never
 * extrapolates a capped sample to the company's total.
 */
import { getCountryConfig } from "../countries/index.js";
import { resolveJobCityHub } from "./job-internal-links.js";
import {
  SITE_URL,
  buildCategoryInsights,
  buildCategoryPath,
  buildCompanyUrl,
  escapeHtml,
  type SeoJob
} from "./job-seo.js";

const CITY_LIMIT = 8;
// A location that names only the country, or no place, is not a city.
const NOT_A_CITY = /^(colombia|venezuela|remoto|remote|h[ií]brido|sin especificar|latam|latinoam[eé]rica|am[eé]rica latina)$/i;

export interface CompanyFactItem {
  label: string;
  count: number;
  /** Only for places and roles that have their own page. */
  href?: string;
}

export interface CompanyFact {
  label: string;
  items: CompanyFactItem[];
}

export interface CompanyInsights {
  heading: string;
  summary: string;
  facts: CompanyFact[];
  latest: string | null;
  basis: string;
}

function countCities(jobs: SeoJob[]): CompanyFactItem[] {
  const cities = new Map<string, CompanyFactItem>();
  for (const job of jobs) {
    const hub = resolveJobCityHub(job);
    const label = hub ? hub.label : (job.location ?? "").split(",")[0]!.trim();
    if (!label || NOT_A_CITY.test(label)) continue;
    const key = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    const current = cities.get(key);
    if (current) current.count += 1;
    else cities.set(key, { label, count: 1, ...(hub ? { href: buildCategoryPath(hub) } : {}) });
  }
  return [...cities.values()].sort((a, b) => b.count - a.count || a.label.localeCompare(b.label, "es")).slice(0, CITY_LIMIT);
}

/** Null when the page lists no job: there is nothing to describe. */
export function buildCompanyInsights(
  companyName: string,
  total: number,
  jobs: SeoJob[],
  country: string,
  asOf: Date = new Date()
): CompanyInsights | null {
  if (jobs.length === 0) return null;
  const visible = jobs.length;
  // Same counting rules as the hub pages (modality, sources, roles). Their
  // salary range is left out: one employer mixes daily and monthly amounts.
  const sample = buildCategoryInsights({ kind: "ciudad", label: companyName, country }, total, jobs, asOf);
  const modalities = sample.modalities.filter((item) => item.label !== "Sin especificar");
  const facts: CompanyFact[] = [
    { label: "Ciudades", items: countCities(jobs) },
    { label: "Cargos más frecuentes", items: sample.topRoles.map(({ label, count, href }) => ({ label, count, href })) },
    { label: "Modalidad indicada en el aviso", items: modalities }
  ].filter((fact) => fact.items.length > 0);
  const sources = sample.sources.length > 0 ? ` Las encontramos en ${sample.sources.join(", ")}.` : "";
  return {
    heading: `Trabajar en ${companyName}: datos de sus vacantes`,
    summary: `${companyName} tiene ${total === 1 ? "1 vacante activa" : `${total} vacantes activas`} en ${getCountryConfig(country).name}.${sources}`,
    facts,
    latest: sample.latestPublishedLabel ? `Publicación más reciente: ${sample.latestPublishedLabel}.` : null,
    basis:
      visible < total
        ? `Datos calculados con las ${visible} vacantes más recientes de esta página.`
        : "Datos calculados con todas las vacantes de esta página."
  };
}

export function renderCompanyInsightsHtml(insights: CompanyInsights | null): string {
  if (!insights) return "";
  const facts = insights.facts
    .map(
      (fact) =>
        `<h3>${escapeHtml(fact.label)}</h3><ul>${fact.items
          .map((item) => {
            const label = escapeHtml(item.label);
            return `<li>${item.href ? `<a href="${escapeHtml(item.href)}">${label}</a>` : label} (${item.count})</li>`;
          })
          .join("")}</ul>`
    )
    .join("");
  const notes = [insights.latest, insights.basis].filter((line): line is string => Boolean(line));
  return `<section data-company-facts><h2>${escapeHtml(insights.heading)}</h2><p>${escapeHtml(insights.summary)}</p>${facts}${notes
    .map((line) => `<p>${escapeHtml(line)}</p>`)
    .join("")}</section>`;
}

export function companyDirectoryPath(country: string): string {
  return country === "VE" ? "/ve/empresas" : "/empresas";
}

/** Matches the visible trail of the page: Empresas › <company>. */
export function buildCompanyBreadcrumbList(companyName: string, country: string): object {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Empresas", item: `${SITE_URL}${companyDirectoryPath(country)}` },
      { "@type": "ListItem", position: 2, name: companyName, item: buildCompanyUrl(companyName, country) }
    ]
  };
}

// ---- Page for a company without live vacancies (real 404) -------------------

export const COMPANY_NOT_FOUND_TITLE = "Empresa sin vacantes activas | BuscoTrabajo";

export function companyNotFoundCopy(country: string): { heading: string; text: string; links: Array<{ href: string; label: string }> } {
  const name = getCountryConfig(country).name;
  const prefix = country === "VE" ? "/ve" : "";
  return {
    heading: "No encontramos vacantes de esta empresa",
    // The slug may be a typo: the page never states that the company exists.
    text: `Puede que ya no tenga vacantes activas en ${name} o que el enlace esté mal escrito.`,
    links: [
      { href: `${prefix}/dashboard`, label: "Ver todas las vacantes" },
      { href: `${prefix}/empresas`, label: "Explorar empresas" },
      { href: `${prefix}/empleos`, label: `Empleos en ${name}` }
    ]
  };
}

export function renderCompanyNotFoundHtml(indexHtml: string, slug: string, country: string): string {
  const copy = companyNotFoundCopy(country);
  const body =
    `<h1>${escapeHtml(copy.heading)}</h1><p>${escapeHtml(copy.text)}</p>` +
    `<nav aria-label="Seguir buscando"><ul>${copy.links.map((link) => `<li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`).join("")}</ul></nav>`;
  const payload = JSON.stringify({ slug, country, companyName: null, notFound: true }).replace(/</g, "\\u003c");
  return indexHtml
    .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(COMPANY_NOT_FOUND_TITLE)}</title>`)
    .replace(/\s*<link[^>]*rel=["']canonical["'][^>]*>/i, "")
    .replace(/\s*<meta[^>]*name=["']robots["'][^>]*>/i, "")
    .replace("</head>", () => `  <meta name="robots" content="noindex">\n  <script>window.__SSR_COMPANY__=${payload};</script>\n</head>`)
    .replace('<div id="app"></div>', () => `<div id="app">${body}</div>`);
}
