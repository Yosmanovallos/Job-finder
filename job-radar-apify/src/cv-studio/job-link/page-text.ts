import { closedTags, decodeEntities, htmlBlocks, htmlToText, withoutBlocks, withoutComments } from "./ats-text.js";
import type { SnapshotDraft } from "./job-snapshot.js";

// last automatic step before asking the user to paste:
// the page's own VISIBLE text, for employer sites that publish the vacancy
// in plain HTML without schema.org data. Strict guards so a home page, a
// search page or a cookie wall is never taken for a vacancy:
//   - the text must read like a job posting (≥ 2 of the usual sections:
//     requisitos/requirements, funciones/responsibilities, perfil…);
//   - between 400 and 20 000 characters after removing navigation,
//     headers, footers, forms, scripts and styles;
//   - a title from <h1>, og:title or <title>.
// The text stays UNTRUSTED (it is fenced as data in every prompt) and the
// requirements the model reads from it must still be literal copies of it.
// Pages built only by JavaScript have no text here: they still go to paste.

const MAX_HTML = 2 * 1024 * 1024;
const MIN_CHARS = 400;
const MAX_CHARS = 20_000;

const SECTION_MARKERS: RegExp[] = [
  /\b(requisitos|requerimientos|requirements|qualifications|what you('|’)ll need|what we('|’)re looking for|lo que buscamos|perfil (requerido|del cargo|buscado))\b/i,
  /\b(responsabilidades|responsibilities|funciones|what you('|’)ll do|in this role|tus retos|day to day|purpose|prop[oó]sito del cargo)\b/i,
  /\b(experiencia|experience|years of|a[nñ]os de)\b/i,
  /\b(beneficios|benefits|what we offer|ofrecemos|salario|salary|apply|post[uú]late|aplica)\b/i,
  /\b(education|educaci[oó]n|formaci[oó]n|degree|t[ií]tulo profesional|bachelor)\b/i
];

function attr(tag: string, name: string): string | null {
  const m = new RegExp(`\\b${name}\\s*=\\s*("([^"]*)"|'([^']*)')`, "i").exec(tag);
  return m ? decodeEntities(m[2] ?? m[3] ?? "").trim() : null;
}

function metaContent(html: string, key: string): string | null {
  for (const m of closedTags(html).matchAll(/<meta\b[^>]*>/gi)) {
    const tag = m[0];
    if ((attr(tag, "property") ?? attr(tag, "name"))?.toLowerCase() === key) return attr(tag, "content");
  }
  return null;
}

const firstBlock = (html: string, name: string) => htmlBlocks(html, name).next().value ?? null;

/** The page without chrome: navigation, header, footer, aside, forms, scripts, styles, hidden blocks. */
function contentHtml(html: string): string {
  const open = /<body\b[^>]*>/i.exec(closedTags(html));
  const close = Math.max(html.lastIndexOf("</body>"), html.lastIndexOf("</BODY>"));
  let body = withoutComments(open && close > open.index ? html.slice(open.index + open[0].length, close) : html);
  for (const tag of ["script", "style", "noscript", "template", "svg", "nav", "header", "footer", "aside", "form", "select", "button", "iframe"]) {
    body = withoutBlocks(body, tag);
  }
  // Prefer the page's main content when it marks one.
  const main = [firstBlock(body, "main"), firstBlock(body, "article")].filter((b) => b !== null).sort((a, b) => a.start - b.start)[0]?.inner;
  return main && htmlToText(main).length >= MIN_CHARS ? main : body;
}

function cleanTitle(raw: string | null): string | null {
  if (!raw) return null;
  // «Cargo | Empresa», «Cargo - Empresa Careers», «Job Details | …» → the first part.
  const t = decodeEntities(raw)
    .replace(/\s+/g, " ")
    .split(/\s[|–—]\s|\s-\s/)[0]
    .replace(/^(title|t[ií]tulo|cargo)\s*:\s*/i, "")
    .replace(/\b(job details|detalle de la vacante|oferta de empleo)\b/i, "")
    .trim();
  return t.length >= 3 && t.length <= 200 ? t : null;
}

/** The site's own name for the page, not the vacancy's («Candidato», «Vacantes»). */
const GENERIC_TITLE = /^(candidatos?|vacantes?( disponibles?)?|ofertas?( laborales| de empleo)?|empleos?|trabaja con nosotros|trabajo|careers?|jobs?( openings?)?|portal( de empleo)?|inicio|home|bienvenidos?|postulaci[oó]n|detalles?)$/i;

/** «Vacante disponible» on its own line, then the job's name; or «Cargo: …». */
function titleFromLines(lines: string[]): string | null {
  const at = lines.findIndex((l) => /^(vacante( disponible)?|nombre del cargo|cargo|puesto|position|job title)\s*:?$/i.test(l));
  const labelled = lines.map((l) => /^(?:vacante|nombre del cargo|cargo|puesto|position|job title)\s*:\s*(.{3,120})$/i.exec(l)?.[1]).find(Boolean);
  return cleanTitle((at >= 0 ? lines[at + 1] : null) ?? labelled ?? null);
}

export function jobPostingFromPageText(html: string): Partial<SnapshotDraft> | null {
  if (!html || html.length > MAX_HTML) return null;
  const h1 = firstBlock(html, "h1")?.inner;
  let title = cleanTitle(h1 ? htmlToText(h1) : null) ?? cleanTitle(metaContent(html, "og:title")) ?? cleanTitle(firstBlock(html, "title")?.inner ?? null);
  if (!title) return null;
  let lines = htmlToText(contentHtml(html))
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !/^(cookies?|aceptar|accept|share|compartir|iniciar sesi[oó]n|sign in|log in|men[uú]|-)$/i.test(l) && !/^(©|copyright\b)/i.test(l));
  if (GENERIC_TITLE.test(title)) {
    const real = titleFromLines(lines);
    if (!real || GENERIC_TITLE.test(real)) return null;
    title = real;
  }
  const wanted = title.toLowerCase();
  // Menus not marked as <nav> come before the vacancy: start where its title is.
  const at = lines.findIndex((l) => l.toLowerCase().includes(wanted));
  if (at > 0) lines = lines.slice(at);
  const text = lines.join("\n");
  if (text.length < MIN_CHARS) return null;
  const markers = SECTION_MARKERS.filter((re) => re.test(text)).length;
  if (markers < 2) return null;
  return {
    title,
    description: text.slice(0, MAX_CHARS),
    company: metaContent(html, "og:site_name"),
    location: null,
    remote: null,
    employmentType: null,
    datePosted: null,
    validThrough: null,
    salary: null,
    applyUrl: null
  };
}

const PLATFORM = /^(smart ?recruiters|workday|teamtailor|greenhouse|lever|ashby|workable|jobs?|careers?|empleos?|trabaja con nosotros)$/i;

/** La empresa, cuando la página no la da como dato: el nombre del sitio o, en SmartRecruiters, el del link. */
export function siteCompany(html: string, url: string): string | null {
  const site = metaContent(html, "og:site_name");
  if (site && !PLATFORM.test(site.trim())) return site.trim();
  const { hostname, pathname } = new URL(url);
  const own = hostname === "jobs.smartrecruiters.com" ? decodeURIComponent(pathname.split("/")[1] ?? "") : "";
  return /^[\p{L}\d][\p{L}\d &.-]{1,60}$/u.test(own) ? own : null;
}

/** «Bogotá | Bilingual Specialist» → «Bilingual Specialist», si la primera parte es la ciudad. */
export function withoutCity<T extends string | null | undefined>(title: T, location: string | null | undefined): T | string {
  const flat = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
  const m = /^([^|]{3,30})\|\s*(.{4,})$/.exec(title ?? "");
  return m && location && flat(location).includes(flat(m[1])) ? m[2].trim() : title;
}
