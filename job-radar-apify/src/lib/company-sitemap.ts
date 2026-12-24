/**
 * sitemap-companies.xml (openspec/changes/company-page-content): only
 * company pages with enough live vacancies to be useful. The ~7,000 small
 * ones stay reachable and indexable through internal links; they are just
 * not submitted.
 */
import { SOURCES_BY_COUNTRY } from "../countries/index.js";
import { isPlaceholderEmployer } from "./company-key.js";
import { buildCompanyUrl, escapeHtml, slugify } from "./job-seo.js";

/** Same bar as the city and intent hubs (INTENT_MIN_JOBS). */
export const COMPANY_SITEMAP_MIN_JOBS = 10;

/** Rollback without a deploy of code: COMPANY_SITEMAP_ENABLED=false. */
export function companySitemapEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = (env.COMPANY_SITEMAP_ENABLED || "").trim().toLowerCase();
  return !(value === "false" || value === "0" || value === "off");
}

// Job portals that appear as the "employer" of the postings they republish.
const PORTAL_SLUGS = new Set([
  ...Object.values(SOURCES_BY_COUNTRY).flat().map((source) => slugify(source)),
  "magneto",
  "magneto-empleos",
  "reliefweb",
  "universia",
  "universia-brasil",
  "jobleads",
  "talent-com",
  "jooble",
  "jobgether",
  // Generic account names, not an employer.
  "vacantes-trabajo-y-empleo",
  "reclutamiento-de-personal"
]);

/** "J.", "M. M.": a private person's initials, not a company name. */
function isInitialsOnly(name: string): boolean {
  const words = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z0-9]+/g) ?? [];
  return words.every((word) => word.length === 1);
}

/** A portal or a person's initials, not the employer of the vacancy. */
export function isPortalOrInitials(name: string): boolean {
  return isInitialsOnly(name) || PORTAL_SLUGS.has(slugify(name));
}

export function isSitemapCompany(name: string, count: number): boolean {
  return count >= COMPANY_SITEMAP_MIN_JOBS && !isPlaceholderEmployer(name) && !isPortalOrInitials(name);
}

export interface CompanyCount {
  company: string;
  count: number;
}

/**
 * Canonical URLs to submit. Remote vacancies without a country count in both
 * countries, so a company listed for Colombia is not repeated for Venezuela.
 */
export function companySitemapUrls(companies: { CO: CompanyCount[]; VE: CompanyCount[] }): string[] {
  const seen = new Set<string>();
  const urls: string[] = [];
  for (const country of ["CO", "VE"] as const) {
    for (const { company, count } of companies[country]) {
      const slug = slugify(company);
      if (!slug || seen.has(slug) || !isSitemapCompany(company, count)) continue;
      seen.add(slug);
      urls.push(buildCompanyUrl(company, country));
    }
  }
  return urls;
}

export function buildCompaniesSitemapXml(urls: string[]): string {
  const entries = urls.map((url) => `  <url>\n    <loc>${escapeHtml(url)}</loc>\n  </url>`).join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries}\n</urlset>\n`;
}
