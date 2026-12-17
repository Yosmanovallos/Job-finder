// Embeddable "Contratando en BuscoTrabajo.co" badge for a verified employer.
// The SVG is built only from a resolved company name and a live job count.
// Every dynamic string is escaped before it touches the markup.

import { buildCompanyPath } from "./job-seo.js";

export const HIRING_BADGE_WIDTH = 360;
export const HIRING_BADGE_HEIGHT = 56;
export const OFFICIAL_JOB_SOURCE = "Portal oficial";
export const HIRING_BADGE_CACHE_CONTROL = "public, max-age=3600";

const BADGE_PATH = /^\/api\/badge\/empresa\/([a-z0-9]+(?:-[a-z0-9]+)*)\.svg$/;

export function parseHiringBadgePath(pathname: string): { slug: string } | null {
  const match = BADGE_PATH.exec(pathname);
  if (!match) return null;
  const slug = match[1]!;
  if (slug.length < 1 || slug.length > 80) return null;
  return { slug };
}

export function parseHiringBadgeCountry(value: string | null | undefined): "CO" | "VE" | null {
  if (value === null || value === undefined || value === "") return "CO";
  if (value === "CO" || value === "VE") return value;
  return null;
}

function stripControls(value: string): string {
  let out = "";
  for (const char of value) {
    const code = char.charCodeAt(0);
    if (code <= 31 || code === 127) continue;
    out += char;
  }
  return out;
}

/** Drop controls, then escape the five characters that break XML text and attributes. */
export function escapeSvgText(value: string): string {
  return stripControls(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function isEmbeddableOfficialCompany(input: {
  officialCareersUrl?: string | null;
  jobSources: readonly (string | null | undefined)[];
}): boolean {
  if (input.officialCareersUrl) return true;
  return input.jobSources.some((source) => source === OFFICIAL_JOB_SOURCE);
}

export function hiringBadgeImagePath(slug: string, country: "CO" | "VE"): string {
  const query = country === "VE" ? "?country=VE" : "";
  return `/api/badge/empresa/${slug}.svg${query}`;
}

function jobsLabel(count: number): string {
  const formatted = count.toLocaleString("es-CO");
  return count === 1 ? "1 vacante activa" : `${formatted} vacantes activas`;
}

export interface HiringBadgeEmbed {
  html: string;
  imagePath: string;
  imageUrl: string;
  profileUrl: string;
  alt: string;
}

export function buildHiringBadgeEmbed(input: {
  companyName: string;
  country: "CO" | "VE";
  activeJobs: number;
  origin?: string;
}): HiringBadgeEmbed {
  const origin = (input.origin ?? "https://buscotrabajo.co").replace(/\/$/, "");
  const profilePath = buildCompanyPath(input.companyName, input.country);
  const profileUrl = `${origin}${profilePath}`;
  const slug = profilePath.split("/").pop() || "empresa";
  const imagePath = hiringBadgeImagePath(slug, input.country);
  const imageUrl = `${origin}${imagePath}`;
  const visibleName = stripControls(input.companyName).slice(0, 160);
  const alt = `${visibleName} está contratando en BuscoTrabajo.co (${jobsLabel(input.activeJobs)})`;
  const html =
    `<a href="${escapeSvgText(profileUrl)}" rel="noopener">` +
    `<img src="${escapeSvgText(imageUrl)}" alt="${escapeSvgText(alt)}" width="${HIRING_BADGE_WIDTH}" height="${HIRING_BADGE_HEIGHT}"/>` +
    `</a>`;
  return { html, imagePath, imageUrl, profileUrl, alt };
}

/**
 * Crisp, fixed-size SVG. The company name is only in the title and aria-label
 * (escaped). The visible lines are the fixed phrase and the live count.
 */
export function renderHiringBadgeSvg(input: { companyName: string; activeJobs: number }): string {
  const name = stripControls(input.companyName).slice(0, 160);
  const countLabel = Number.isInteger(input.activeJobs) && input.activeJobs >= 1 ? jobsLabel(input.activeJobs) : "";
  const title = countLabel
    ? `${name} está contratando en BuscoTrabajo.co: ${countLabel}`
    : `${name} está contratando en BuscoTrabajo.co`;
  const escapedTitle = escapeSvgText(title);
  const count = countLabel
    ? `<text x="28" y="42" fill="#3d413e" font-family="Arial, Helvetica, sans-serif" font-size="13">${escapeSvgText(countLabel)}</text>`
    : "";
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${HIRING_BADGE_WIDTH}" height="${HIRING_BADGE_HEIGHT}" viewBox="0 0 ${HIRING_BADGE_WIDTH} ${HIRING_BADGE_HEIGHT}" role="img" aria-label="${escapedTitle}">` +
    `<title>${escapedTitle}</title>` +
    `<rect width="${HIRING_BADGE_WIDTH}" height="${HIRING_BADGE_HEIGHT}" rx="10" fill="#ffffff"/>` +
    `<rect x="0.75" y="0.75" width="${HIRING_BADGE_WIDTH - 1.5}" height="${HIRING_BADGE_HEIGHT - 1.5}" rx="9.25" fill="none" stroke="#143028" stroke-width="1.5"/>` +
    `<rect x="12" y="14" width="6" height="28" rx="3" fill="#1f7a4d"/>` +
    `<text x="28" y="24" fill="#143028" font-family="Arial, Helvetica, sans-serif" font-size="14" font-weight="700">Contratando en BuscoTrabajo.co</text>` +
    count +
    `</svg>`
  );
}

export function renderHiringBadgeSectionHtml(input: {
  companyName: string;
  country: "CO" | "VE";
  activeJobs: number;
}): string {
  const embed = buildHiringBadgeEmbed(input);
  return (
    `<section>` +
    `<h2>Insignia para tu sitio web</h2>` +
    `<p>Copia este código en el sitio de la empresa. La imagen dice «Contratando en BuscoTrabajo.co» y enlaza a su página en BuscoTrabajo.</p>` +
    `<p><img src="${escapeSvgText(embed.imagePath)}" alt="${escapeSvgText(embed.alt)}" width="${HIRING_BADGE_WIDTH}" height="${HIRING_BADGE_HEIGHT}"/></p>` +
    `<pre><code>${escapeSvgText(embed.html)}</code></pre>` +
    `</section>`
  );
}
