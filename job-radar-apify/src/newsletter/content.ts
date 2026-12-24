/** Picks the vacancies of the weekly newsletter and renders its email. Pure: no network, no database. */
import { isPlaceholderEmployer, companyKey } from "../lib/company-key.js";
import { isPortalOrInitials } from "../lib/company-sitemap.js";
import { SITE_URL, buildCategoryPath, buildJobUrl, escapeHtml, slugify, type SeoJob } from "../lib/job-seo.js";
import { resolveJobCityHub } from "../lib/job-internal-links.js";
import { CONTACT_EMAIL } from "../lib/contact.js";
import type { NewsletterCountry } from "../lib/newsletter-consent.js";

export const NEWSLETTER_JOBS = 5;
const MAX_AGE_MS = 7 * 24 * 3600_000;

export const NEWSLETTER_COUNTRIES: Record<
  NewsletterCountry,
  { name: string; dashboard: string; segment: string; cities: string[]; links: Array<{ label: string; path: string }> }
> = {
  CO: {
    name: "Colombia",
    dashboard: "/dashboard",
    segment: "Boletín Colombia",
    cities: ["Bogotá", "Medellín", "Cali", "Barranquilla", "Bucaramanga", "Cartagena"],
    links: [
      { label: "Sin experiencia", path: "/empleos/sin-experiencia" },
      ...["Bogotá", "Medellín", "Cali"].map((label) => ({ label, path: buildCategoryPath({ kind: "ciudad", label, country: "CO" }) }))
    ]
  },
  VE: {
    name: "Venezuela",
    dashboard: "/ve/dashboard",
    segment: "Boletín Venezuela",
    cities: ["Caracas", "Valencia", "Maracaibo", "Maracay", "Barquisimeto"],
    links: ["Caracas", "Valencia", "Maracaibo", "Maracay"].map((label) => ({
      label,
      path: buildCategoryPath({ kind: "ciudad", label, country: "VE" })
    }))
  }
};

export type NewsletterJob = SeoJob & { isLocked?: boolean };

/**
 * Recent vacancies of named employers in a known city of the country: one per
 * company and per role, and one per city before a city repeats.
 */
export function pickNewsletterJobs(jobs: NewsletterJob[], country: NewsletterCountry, now: Date = new Date()): NewsletterJob[] {
  const candidates = jobs
    .filter((job) => {
      const age = now.getTime() - Date.parse(String(job.publishedAt ?? ""));
      return (
        job.country === country &&
        !job.isLocked &&
        age >= 0 &&
        age <= MAX_AGE_MS &&
        !isPlaceholderEmployer(job.company) &&
        !isPortalOrInitials(job.company ?? "") &&
        job.title.trim().length <= 90 &&
        resolveJobCityHub(job) !== null
      );
    })
    .sort((a, b) => Date.parse(String(b.publishedAt)) - Date.parse(String(a.publishedAt)));
  const picked: NewsletterJob[] = [];
  const companies = new Set<string>();
  const roles = new Set<string>();
  const cities = new Set<string>();
  for (const newCityOnly of [true, false]) {
    for (const job of candidates) {
      if (picked.length === NEWSLETTER_JOBS) return picked;
      const company = companyKey(job.company ?? null);
      const role = slugify(job.title).split("-").slice(0, 2).join("-");
      const city = resolveJobCityHub(job)!.label;
      if (companies.has(company) || roles.has(role) || (newCityOnly && cities.has(city))) continue;
      picked.push(job);
      companies.add(company);
      roles.add(role);
      cities.add(city);
    }
  }
  return picked;
}

/** Source text is untrusted: no HTML, and no {{…}} that Resend would interpolate. */
function safe(text: string): string {
  return escapeHtml(text.replace(/[{}]/g, "").replace(/\s+/g, " ").trim());
}

function link(path: string): string {
  const url = path.startsWith("http") ? path : `${SITE_URL}${path}`;
  return escapeHtml(`${url}?utm_source=boletin&utm_medium=email&utm_campaign=semanal`);
}

export function newsletterSubject(country: NewsletterCountry): string {
  return `Vacantes nuevas de esta semana en ${NEWSLETTER_COUNTRIES[country].name}`;
}

const FONT = "font-family:Arial,Helvetica,sans-serif;";
const TABLE = 'role="presentation" cellpadding="0" cellspacing="0"';

/** Tables and inline styles only: what Gmail and Outlook support. */
export function renderNewsletterHtml(country: NewsletterCountry, jobs: NewsletterJob[]): string {
  const meta = NEWSLETTER_COUNTRIES[country];
  const rows = jobs
    .map((job) => {
      const title = safe(job.title).replace(/^./, (first) => first.toUpperCase());
      return `<tr><td style="padding:0 0 12px"><table ${TABLE} width="100%" style="border:2px solid #0e1011;border-radius:14px;background:#ffffff"><tr><td style="padding:16px 18px;${FONT}"><div style="font-size:18px;line-height:1.3;font-weight:bold;color:#0e1011">${title}</div><div style="font-size:15px;line-height:1.5;color:#3d413e;padding-top:4px">${safe(job.company ?? "")} · ${safe(resolveJobCityHub(job)!.label)}</div><div style="padding-top:10px"><a href="${link(buildJobUrl(job))}" style="${FONT}font-size:15px;font-weight:bold;color:#0f6b4b;text-decoration:underline">Ver vacante</a></div></td></tr></table></td></tr>`;
    })
    .join("\n");
  const shortcuts = meta.links
    .map(
      ({ label, path }) =>
        `<a href="${link(path)}" style="${FONT}display:inline-block;margin:0 6px 8px 0;padding:9px 14px;border:2px solid #0e1011;border-radius:999px;font-size:14px;font-weight:bold;color:#0e1011;text-decoration:none;background:#ffffff">${label}</a>`
    )
    .join("");
  return `<!doctype html>
<html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>${newsletterSubject(country)}</title></head>
<body style="margin:0;padding:0"><table ${TABLE} width="100%" style="background:#e3f2ea"><tr><td align="center" style="padding:24px 12px"><table ${TABLE} width="100%" style="max-width:600px">
<tr><td style="padding:0 4px 18px"><img src="${SITE_URL}/BT.png" alt="BuscoTrabajo.co" width="230" style="display:block;border:0;width:230px;height:auto"></td></tr>
<tr><td style="padding:0 4px 18px;${FONT}"><h1 style="${FONT}margin:0;font-size:28px;line-height:1.2;color:#0e1011">${newsletterSubject(country)}</h1><p style="margin:10px 0 0;font-size:16px;line-height:1.5;color:#3d413e">Hola. Elegimos algunas de las vacantes publicadas en los últimos días. Te postulas gratis en la oferta original.</p></td></tr>
<tr><td><table ${TABLE} width="100%">
${rows}
</table></td></tr>
<tr><td style="padding:8px 0 22px"><table ${TABLE}><tr><td style="background:#d4a537;border:2px solid #0e1011;border-radius:12px"><a href="${link(meta.dashboard)}" style="${FONT}display:inline-block;padding:13px 22px;font-size:16px;font-weight:bold;color:#2a1d06;text-decoration:none">Ver todas las vacantes</a></td></tr></table></td></tr>
<tr><td style="padding:0 4px 14px"><div style="${FONT}font-size:16px;font-weight:bold;color:#0e1011;padding-bottom:10px">Busca más rápido</div>${shortcuts}</td></tr>
<tr><td style="border-top:2px solid #0e1011;padding:16px 4px 0;${FONT}font-size:13px;line-height:1.6;color:#3d413e">Recibes este correo porque aceptaste el boletín semanal de BuscoTrabajo.co.<br><a href="{{{RESEND_UNSUBSCRIBE_URL}}}" style="color:#0e1011;font-weight:bold">Darme de baja</a> · <a href="${SITE_URL}/legal/privacidad" style="color:#0e1011">Privacidad</a> · ${CONTACT_EMAIL}</td></tr>
</table></td></tr></table></body></html>
`;
}
