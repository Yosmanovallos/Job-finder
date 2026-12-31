// Editorial guides (/guias) — openspec/changes/adsense-readiness, phase F3,
// requirement ADS-040. Pure module: parsing, validation, rendering and the
// "is this guide published?" rule. No fs here, so the client can import the
// payload types; src/server/guides-store.ts reads content/guias/*.md.
//
// The quality rules are what separates a guide from scaled content abuse
// (Google spam policies, SP-11):
//   - every paragraph with a figure or a legal norm cites an official source;
//   - each guide carries a BuscoTrabajo corpus fact with a cut-off date;
//   - >= 800 useful words; no >40-word paragraph shared with another guide;
//   - the owner's review fields exist, and only an approved guide publishes.
// An invalid or unapproved guide fails closed: no route, no sitemap, no link.

export const MIN_USEFUL_WORDS = 800;
export const MAX_SHARED_PARAGRAPH_WORDS = 40;
import { renderDirectAnswerHtml, renderFaqListHtml, renderTipListHtml } from "./aeo-direct-answer.js";
import { guideDirectAnswer } from "./guide-direct-answers.js";
import { GUIDES_BASE_PATH, MAX_RELATED_GUIDES, SLUG_RE, guidePath, type GuideSummary } from "./guide-links.js";

export { GUIDES_BASE_PATH, MAX_RELATED_GUIDES, guidePath, isGuideSummaryList, readSsrGuideLinks } from "./guide-links.js";
export type { GuideSummary, SsrGuideLinks } from "./guide-links.js";

/**
 * Venezuelan state hosts a Venezuela guide may cite (F7, checked over https on
 * 2026-12-08: openspec/changes/adsense-readiness/f7-investigacion/
 * _dominios-oficiales-venezuela.md). An explicit list, not a *.gob.ve
 * wildcard: the IVSS lives on .gov.ve and the central bank on .org.ve.
 */
export const VENEZUELA_OFFICIAL_HOSTS = [
  "asambleanacional.gob.ve",
  "mppef.gob.ve",
  "presidencia.gob.ve",
  "saime.gob.ve",
  "ivss.gov.ve",
  "inpsasel.gob.ve",
  "banavih.gob.ve",
  "bcv.org.ve",
  "mppre.gob.ve",
  "ine.gob.ve",
  "seniat.gob.ve"
] as const;

/** Official sources a figure or norm may rest on (Colombian state, SENA, listed Venezuelan state hosts). */
export function isOfficialSourceUrl(url: string): boolean {
  let host: string;
  try {
    const parsed = new URL(url);
    if (parsed.protocol !== "https:") return false;
    host = parsed.hostname.toLowerCase();
  } catch {
    return false;
  }
  if (host.endsWith(".gov.co") || host === "sena.edu.co" || host.endsWith(".sena.edu.co")) return true;
  return VENEZUELA_OFFICIAL_HOSTS.some((allowed) => host === allowed || host.endsWith(`.${allowed}`));
}

export function isCorpusSourceUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" && parsed.hostname === "buscotrabajo.co";
  } catch {
    return false;
  }
}

export interface GuideSource {
  id: string;
  label: string;
  url: string;
  /** Free text after the link, e.g. "consultada el 2026-11-14". */
  note: string;
  official: boolean;
  corpus: boolean;
  /** "corte AAAA-MM-DD" on a corpus source. */
  cutoff: string | null;
}

/**
 * Boxes a guide may open with `:::resumen`, `:::ejemplo` or `:::ojo` and
 * close with `:::` (F7 design). Their paragraphs and lists are ordinary
 * blocks, so word count, citations and duplicates treat them like any other.
 */
export const GUIDE_CALLOUTS = { resumen: "En resumen", ejemplo: "Ejemplo", ojo: "Ojo" } as const;
export type GuideCalloutKind = keyof typeof GUIDE_CALLOUTS;

export type GuideBlock =
  | { type: "h2" | "h3"; text: string }
  | { type: "p"; text: string }
  | { type: "ul" | "ol"; items: string[] }
  | { type: "table"; header: string[]; rows: string[][] }
  | { type: "callout-open"; kind: GuideCalloutKind }
  | { type: "callout-close" };

export interface GuideFrontmatter {
  slug: string;
  titulo: string;
  /** Optional shorter <title> for search results; the H1 stays `titulo`. */
  titulo_seo: string;
  descripcion: string;
  autor: string;
  autor_tipo: string;
  publicada: string;
  actualizada: string;
  etiquetas: string[];
  revision_propietario: string;
  revisado_por: string;
  fecha_revision: string;
  /** Optional "see the vacancies" box: a hub path such as /empleos/auxiliar-administrativo. */
  cta_vacantes: string;
  cta_texto: string;
  /** Country the guide is for: CO (default) or VE. Related-guide links never cross countries. */
  pais: GuideCountry;
  raw: Record<string, string>;
}

export interface Guide {
  file: string;
  meta: GuideFrontmatter;
  blocks: GuideBlock[];
  sources: GuideSource[];
  body: string;
}

export interface GuideValidation {
  file: string;
  slug: string;
  errors: string[];
}

const REQUIRED_KEYS = [
  "slug",
  "titulo",
  "descripcion",
  "autor",
  "autor_tipo",
  "publicada",
  "actualizada",
  "etiquetas",
  "revision_propietario",
  "revisado_por",
  "fecha_revision"
] as const;

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const FOOTNOTE_DEF_RE = /^\[\^([a-z0-9-]+)\]:\s*\[([^\]]+)\]\((https:\/\/[^)\s]+)\)\s*(.*)$/i;
const FOOTNOTE_REF_RE = /\[\^([a-z0-9-]+)\]/gi;
// A figure (any digit, %, $) or a legal norm needs an official source.
const FIGURE_RE = /\d|%|\$/;
const NORM_RE = /\b(art[íi]culos?|ley|leyes|decretos?|resoluci[óo]n(es)?|c[óo]digo sustantivo|cst|sentencias?|circular(es)?)\b/i;

export class GuideParseError extends Error {}

/** Splits "---\nfrontmatter\n---\nbody". Frontmatter is flat `key: value`. */
export function parseGuide(file: string, source: string): Guide {
  const text = source.replace(/^﻿/, "").replace(/\r\n?/g, "\n");
  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!match) throw new GuideParseError(`${file}: falta el bloque de metadatos entre '---'`);
  const raw: Record<string, string> = {};
  for (const line of match[1]!.split("\n")) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const kv = /^([a-z_]+):\s?(.*)$/.exec(line);
    if (!kv) throw new GuideParseError(`${file}: línea de metadatos no válida: ${line}`);
    raw[kv[1]!] = kv[2]!.trim().replace(/^"(.*)"$/, "$1");
  }
  const meta: GuideFrontmatter = {
    slug: raw.slug ?? "",
    titulo: raw.titulo ?? "",
    titulo_seo: raw.titulo_seo ?? "",
    descripcion: raw.descripcion ?? "",
    autor: raw.autor ?? "",
    autor_tipo: raw.autor_tipo ?? "",
    publicada: raw.publicada ?? "",
    actualizada: raw.actualizada ?? "",
    etiquetas: (raw.etiquetas ?? "").split(",").map((tag) => tag.trim()).filter(Boolean),
    revision_propietario: raw.revision_propietario ?? "",
    revisado_por: raw.revisado_por ?? "",
    fecha_revision: raw.fecha_revision ?? "",
    cta_vacantes: raw.cta_vacantes ?? "",
    cta_texto: raw.cta_texto ?? "",
    pais: raw.pais === "VE" ? "VE" : "CO",
    raw
  };
  const body = match[2]!;
  const { blocks, sources } = parseBody(file, body);
  return { file, meta, blocks, sources, body };
}

function parseBody(file: string, body: string): { blocks: GuideBlock[]; sources: GuideSource[] } {
  const blocks: GuideBlock[] = [];
  const sources: GuideSource[] = [];
  let paragraph: string[] = [];
  let list: { type: "ul" | "ol"; items: string[] } | null = null;
  let table: string[] = [];
  let callout: GuideCalloutKind | null = null;
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join(" ") });
    paragraph = [];
    if (list) blocks.push(list);
    list = null;
    if (table.length) blocks.push(parseTable(file, table));
    table = [];
  };
  for (const rawLine of body.split("\n")) {
    const line = rawLine.trimEnd();
    if (!line.trim()) {
      flush();
      continue;
    }
    const footnote = FOOTNOTE_DEF_RE.exec(line.trim());
    if (footnote) {
      flush();
      const url = footnote[3]!;
      const note = footnote[4]!.replace(/^[—–-]\s*/, "").trim();
      const cutoff = /corte (\d{4}-\d{2}-\d{2})/i.exec(note)?.[1] ?? null;
      sources.push({
        id: footnote[1]!.toLowerCase(),
        label: footnote[2]!,
        url,
        note,
        official: isOfficialSourceUrl(url),
        corpus: isCorpusSourceUrl(url),
        cutoff
      });
      continue;
    }
    if (/^\[\^/.test(line.trim())) throw new GuideParseError(`${file}: fuente mal escrita (usa [^id]: [Nombre](https://...) nota): ${line}`);
    if (/^#\s/.test(line)) throw new GuideParseError(`${file}: el título va en 'titulo', no como '# ' en el cuerpo`);
    if (/^####/.test(line)) throw new GuideParseError(`${file}: solo se admiten '##' y '###'`);
    if (/<[a-z!/]/i.test(line)) throw new GuideParseError(`${file}: HTML no admitido: ${line}`);
    if (/!\[/.test(line)) throw new GuideParseError(`${file}: imágenes no admitidas: ${line}`);
    const fence = /^:::\s*([a-z]*)\s*$/.exec(line.trim());
    if (fence) {
      flush();
      const kind = fence[1]!;
      if (!kind) {
        if (!callout) throw new GuideParseError(`${file}: ':::' cierra un recuadro que no se abrió`);
        blocks.push({ type: "callout-close" });
        callout = null;
      } else {
        if (!(kind in GUIDE_CALLOUTS)) throw new GuideParseError(`${file}: recuadro desconocido ':::${kind}' (usa ${Object.keys(GUIDE_CALLOUTS).join(", ")})`);
        if (callout) throw new GuideParseError(`${file}: un recuadro no puede ir dentro de otro`);
        callout = kind as GuideCalloutKind;
        blocks.push({ type: "callout-open", kind: callout });
      }
      continue;
    }
    if (/^\s*\|/.test(line)) {
      if (paragraph.length || list) flush();
      table.push(line.trim());
      continue;
    }
    if (table.length) flush();
    const heading = /^(##|###)\s+(.+)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: heading[1] === "##" ? "h2" : "h3", text: heading[2]!.trim() });
      continue;
    }
    const bullet = /^\s*[-*]\s+(.+)$/.exec(line);
    const ordered = /^\s*\d+\.\s+(.+)$/.exec(line);
    if (bullet || ordered) {
      const type = bullet ? "ul" : "ol";
      if (paragraph.length) {
        blocks.push({ type: "p", text: paragraph.join(" ") });
        paragraph = [];
      }
      if (!list || list.type !== type) {
        if (list) blocks.push(list);
        list = { type, items: [] };
      }
      list.items.push((bullet ?? ordered)![1]!.trim());
      continue;
    }
    if (list && /^\s{2,}\S/.test(rawLine)) {
      // Continuation of the previous list item.
      list.items[list.items.length - 1] += ` ${line.trim()}`;
      continue;
    }
    if (list) {
      blocks.push(list);
      list = null;
    }
    paragraph.push(line.trim());
  }
  flush();
  if (callout) throw new GuideParseError(`${file}: el recuadro ':::${callout}' no se cerró con ':::'`);
  return { blocks, sources };
}

function tableCells(line: string): string[] {
  return line.replace(/^\|/, "").replace(/\|$/, "").split("|").map((cell) => cell.trim());
}

/** A pipe table: header row, `---` separator row, then at least one data row of the same width. */
function parseTable(file: string, lines: string[]): GuideBlock {
  const header = tableCells(lines[0]!);
  const separator = lines[1] ? tableCells(lines[1]) : [];
  if (separator.length !== header.length || !separator.every((cell) => /^:?-{3,}:?$/.test(cell))) {
    throw new GuideParseError(`${file}: tabla sin fila separadora '| --- |' bajo el encabezado: ${lines[0]}`);
  }
  const rows = lines.slice(2).map(tableCells);
  if (rows.length === 0) throw new GuideParseError(`${file}: tabla sin filas: ${lines[0]}`);
  for (const row of rows) {
    if (row.length !== header.length) throw new GuideParseError(`${file}: fila de tabla con ${row.length} celdas; el encabezado tiene ${header.length}`);
  }
  if (header.some((cell) => !cell)) throw new GuideParseError(`${file}: celda vacía en el encabezado de la tabla`);
  return { type: "table", header, rows };
}

/** Plain text of an inline string: links become their label, refs vanish. */
export function inlineToText(text: string): string {
  return text
    .replace(FOOTNOTE_REF_RE, "")
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, "$1")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

function countWords(text: string): number {
  return text.split(/\s+/).filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
}

/** Words in paragraphs and list items; headings and the source list don't count. */
export function usefulWordCount(guide: Guide): number {
  let total = 0;
  for (const block of guide.blocks) {
    if (block.type === "p") total += countWords(inlineToText(block.text));
    else if (block.type === "ul" || block.type === "ol") total += block.items.reduce((sum, item) => sum + countWords(inlineToText(item)), 0);
    else if (block.type === "table") total += block.rows.reduce((sum, row) => sum + countWords(inlineToText(row.join(" "))), 0);
  }
  return total;
}

/** Minutes to read the guide at 200 words a minute, at least one. */
export function readingMinutes(guide: Guide): number {
  return Math.max(1, Math.round(usefulWordCount(guide) / 200));
}

/** A table row as one text unit: its cells joined. */
function rowText(row: string[]): string {
  return row.join(" · ");
}

/** Text units a figure/norm check and the duplicate check look at. */
function textUnits(guide: Guide): string[] {
  const units: string[] = [];
  for (const block of guide.blocks) {
    if (block.type === "p") units.push(block.text);
    else if (block.type === "ul" || block.type === "ol") units.push(...block.items);
    else if (block.type === "table") units.push(...block.rows.map(rowText));
  }
  return units;
}

/**
 * Units for the source rule: a list item also carries the citations of the
 * paragraph that introduces the list when that paragraph ends with ":" —
 * "Lo fija así:[^ley]" followed by the list it announces.
 */
function citationUnits(guide: Guide): Array<{ text: string; inherited: string[] }> {
  const units: Array<{ text: string; inherited: string[] }> = [];
  let lead: string[] = [];
  for (const block of guide.blocks) {
    if (block.type === "p") {
      units.push({ text: block.text, inherited: [] });
      lead = /:\s*(\[\^[a-z0-9-]+\]\s*)*$/i.test(block.text.trim()) ? refsIn(block.text) : [];
    } else if (block.type === "ul" || block.type === "ol") {
      units.push(...block.items.map((text) => ({ text, inherited: lead })));
      lead = [];
    } else if (block.type === "table") {
      // Like a list: each row cites on its own or inherits the sentence that
      // introduces the table with ":".
      units.push(...block.rows.map((row) => ({ text: rowText(row), inherited: lead })));
      lead = [];
    } else {
      lead = [];
    }
  }
  return units;
}

function refsIn(text: string): string[] {
  return [...text.matchAll(FOOTNOTE_REF_RE)].map((match) => match[1]!.toLowerCase());
}

export function normalizeParagraph(text: string): string {
  return inlineToText(text)
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Google shows about 60 characters of a <title> before cutting it. */
export const SEO_TITLE_MAX = 60;
export const GUIDE_TITLE_SUFFIX = " | BuscoTrabajo";

/** `<title>` of a guide: `titulo_seo` (or `titulo`) plus the brand when it still fits. */
export function guideSeoTitle(meta: Pick<GuideFrontmatter, "titulo" | "titulo_seo">): string {
  const base = meta.titulo_seo || meta.titulo;
  const branded = `${base}${GUIDE_TITLE_SUFFIX}`;
  return branded.length <= SEO_TITLE_MAX ? branded : base;
}

export function isOwnerApproved(meta: GuideFrontmatter): boolean {
  return meta.revision_propietario === "aprobada" && meta.revisado_por.trim().length > 0 && DATE_RE.test(meta.fecha_revision);
}

/** Checks one guide on its own (everything except cross-guide duplicates). */
export function validateGuide(guide: Guide): string[] {
  const errors: string[] = [];
  const { meta } = guide;
  for (const key of REQUIRED_KEYS) {
    if (!(key in meta.raw)) errors.push(`falta el campo '${key}'`);
  }
  if (!SLUG_RE.test(meta.slug)) errors.push(`slug no válido: '${meta.slug}'`);
  if (`${meta.slug}.md` !== guide.file.split(/[\\/]/).pop()) errors.push(`el archivo debe llamarse ${meta.slug}.md`);
  if (meta.titulo.length < 10 || meta.titulo.length > 110) errors.push("'titulo' debe tener entre 10 y 110 caracteres");
  if (meta.titulo_seo && (meta.titulo_seo.length < 20 || meta.titulo_seo.length > SEO_TITLE_MAX)) {
    errors.push(`'titulo_seo' debe tener entre 20 y ${SEO_TITLE_MAX} caracteres`);
  }
  if (guideSeoTitle(meta).length > SEO_TITLE_MAX) {
    errors.push(`el título de la pestaña supera ${SEO_TITLE_MAX} caracteres y Google lo cortaría: añade 'titulo_seo'`);
  }
  if (meta.descripcion.length < 50 || meta.descripcion.length > 170) errors.push("'descripcion' debe tener entre 50 y 170 caracteres");
  if (!meta.autor.trim()) errors.push("falta 'autor'");
  if (meta.autor_tipo !== "Person" && meta.autor_tipo !== "Organization") errors.push("'autor_tipo' debe ser Person u Organization");
  if (meta.etiquetas.length === 0) errors.push("falta al menos una etiqueta");
  if (!["pendiente", "aprobada"].includes(meta.revision_propietario)) errors.push("'revision_propietario' debe ser 'pendiente' o 'aprobada'");
  if (meta.revision_propietario === "aprobada") {
    if (!meta.revisado_por.trim()) errors.push("guía aprobada sin 'revisado_por'");
    if (!DATE_RE.test(meta.fecha_revision)) errors.push("guía aprobada sin 'fecha_revision' AAAA-MM-DD");
  }
  if (meta.publicada && !DATE_RE.test(meta.publicada)) errors.push("'publicada' debe ser AAAA-MM-DD");
  if (meta.actualizada && !DATE_RE.test(meta.actualizada)) errors.push("'actualizada' debe ser AAAA-MM-DD");
  if (meta.publicada && meta.actualizada && meta.actualizada < meta.publicada) errors.push("'actualizada' es anterior a 'publicada'");

  if (meta.raw.pais !== undefined && !GUIDE_COUNTRIES.includes(meta.raw.pais as GuideCountry)) errors.push("'pais' debe ser CO o VE");
  if (meta.cta_vacantes && !/^(?:\/ve)?\/empleos\/[a-z0-9-]+$/.test(meta.cta_vacantes)) errors.push("'cta_vacantes' debe ser una ruta /empleos/<hub> o /ve/empleos/<hub>");
  if (meta.cta_vacantes && (meta.cta_texto.length < 10 || meta.cta_texto.length > 90)) errors.push("'cta_texto' debe tener entre 10 y 90 caracteres cuando hay 'cta_vacantes'");
  if (!meta.cta_vacantes && meta.cta_texto) errors.push("'cta_texto' sin 'cta_vacantes'");

  const words = usefulWordCount(guide);
  if (words < MIN_USEFUL_WORDS) errors.push(`tiene ${words} palabras útiles; el mínimo es ${MIN_USEFUL_WORDS}`);

  const byId = new Map<string, GuideSource>();
  for (const source of guide.sources) {
    if (byId.has(source.id)) errors.push(`fuente [^${source.id}] definida dos veces`);
    byId.set(source.id, source);
  }
  const cited = new Set<string>();
  for (const { text: unit, inherited } of citationUnits(guide)) {
    const own = refsIn(unit);
    own.forEach((ref) => cited.add(ref));
    for (const ref of own) if (!byId.has(ref)) errors.push(`cita [^${ref}] sin fuente definida`);
    const refs = [...own, ...inherited];
    const plain = inlineToText(unit);
    const cites = refs.map((ref) => byId.get(ref)).filter((source): source is GuideSource => Boolean(source));
    const official = cites.some((source) => source.official);
    // A norm always needs the official text; our own corpus can only back a figure.
    if (NORM_RE.test(plain) && !official) {
      errors.push(`norma sin fuente oficial enlazada: «${plain.slice(0, 90)}…»`);
    } else if (FIGURE_RE.test(plain) && !official && !cites.some((source) => source.corpus && source.cutoff)) {
      errors.push(`cifra sin fuente oficial enlazada: «${plain.slice(0, 90)}…»`);
    }
  }
  for (const source of guide.sources) {
    if (!cited.has(source.id)) errors.push(`fuente [^${source.id}] definida pero no citada`);
    if (source.corpus && !source.cutoff) errors.push(`dato del corpus [^${source.id}] sin 'corte AAAA-MM-DD'`);
  }
  if (!guide.sources.some((source) => source.corpus && source.cutoff)) {
    errors.push("falta el dato propio del corpus de BuscoTrabajo con fecha de corte");
  }
  if (!guide.sources.some((source) => source.official)) errors.push("no cita ninguna fuente oficial");
  return errors;
}

/** Validates every guide, including the cross-guide duplicate-paragraph rule. */
export function validateGuides(guides: Guide[]): GuideValidation[] {
  const results = guides.map((guide) => ({ file: guide.file, slug: guide.meta.slug, errors: validateGuide(guide) }));
  const seen = new Map<string, string>();
  const slugs = new Map<string, string>();
  guides.forEach((guide, index) => {
    const previous = slugs.get(guide.meta.slug);
    if (previous) results[index]!.errors.push(`slug repetido con ${previous}`);
    slugs.set(guide.meta.slug, guide.file);
    const own = new Set<string>();
    for (const unit of textUnits(guide)) {
      const normalized = normalizeParagraph(unit);
      if (normalized.split(" ").length <= MAX_SHARED_PARAGRAPH_WORDS || own.has(normalized)) continue;
      own.add(normalized);
      const other = seen.get(normalized);
      if (other && other !== guide.file) {
        results[index]!.errors.push(`párrafo de más de ${MAX_SHARED_PARAGRAPH_WORDS} palabras repetido en ${other}`);
      } else {
        seen.set(normalized, guide.file);
      }
    }
  });
  return results;
}

/** Today's date (AAAA-MM-DD) in Colombia, the calendar the release schedule uses. */
export function colombiaToday(now: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

/**
 * Only valid, owner-approved guides with a real go-live date are published,
 * and, when `today` is given, only from that date on.
 * An approved guide with an empty `publicada` waits for the release commit
 * that sets the actual deploy date — never a backdated one.
 */
export function publishedGuides(guides: Guide[], today?: string): Guide[] {
  const validation = validateGuides(guides);
  return guides
    .filter((guide, index) => validation[index]!.errors.length === 0 && isOwnerApproved(guide.meta) && DATE_RE.test(guide.meta.publicada))
    // Staggered release (owner decision 2026-11-14): a guide scheduled for a
    // later date stays out of every route, sitemap and link until that day.
    .filter((guide) => !today || guide.meta.publicada <= today)
    .sort((a, b) => (a.meta.publicada < b.meta.publicada ? 1 : a.meta.publicada > b.meta.publicada ? -1 : a.meta.slug.localeCompare(b.meta.slug)));
}

// ---------------------------------------------------------------- rendering

function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

function safeHref(url: string): string | null {
  if (url.startsWith("/") && !url.startsWith("//")) return url;
  try {
    const parsed = new URL(url);
    return parsed.protocol === "https:" ? parsed.toString() : null;
  } catch {
    return null;
  }
}

function renderInline(text: string, sourceNumber: Map<string, number>): string {
  // Tokenise first, escape the plain runs: no raw HTML can reach the page.
  const out: string[] = [];
  const pattern = /\[\^([a-z0-9-]+)\]|\[([^\]]+)\]\(([^)\s]+)\)|\*\*([^*]+)\*\*/gi;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    out.push(escapeHtml(text.slice(last, match.index)));
    last = match.index! + match[0].length;
    if (match[1]) {
      const n = sourceNumber.get(match[1].toLowerCase());
      if (n) out.push(`<sup><a href="#fuente-${n}" aria-label="Fuente ${n}">[${n}]</a></sup>`);
    } else if (match[2]) {
      const href = safeHref(match[3]!);
      const label = escapeHtml(match[2]);
      if (!href) out.push(label);
      else if (href.startsWith("/")) out.push(`<a href="${escapeHtml(href)}">${label}</a>`);
      else out.push(`<a href="${escapeHtml(href)}" rel="noopener" target="_blank">${label}</a>`);
    } else if (match[4]) {
      out.push(`<strong>${escapeHtml(match[4])}</strong>`);
    }
  }
  out.push(escapeHtml(text.slice(last)));
  return out.join("");
}

/** Sources in order of first citation in the text (then any uncited ones). */
function orderedSources(guide: Guide): GuideSource[] {
  const byId = new Map(guide.sources.map((source) => [source.id, source]));
  const order: GuideSource[] = [];
  for (const unit of textUnits(guide)) {
    for (const ref of refsIn(unit)) {
      const source = byId.get(ref);
      if (source && !order.includes(source)) order.push(source);
    }
  }
  for (const source of guide.sources) if (!order.includes(source)) order.push(source);
  return order;
}

function sourceNumbers(guide: Guide): Map<string, number> {
  const numbers = new Map<string, number>();
  orderedSources(guide).forEach((source, index) => numbers.set(source.id, index + 1));
  return numbers;
}

export function formatSpanishDate(date: string): string {
  const months = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre"];
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return `${d} de ${months[m - 1]} de ${y}`;
}

/** Anchor id of a heading: lowercase ASCII words joined by "-". */
function headingId(text: string): string {
  const id = inlineToText(text).toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60).replace(/-+$/, "");
  return id || "seccion";
}

/** The guide's `##` sections with unique anchor ids, in order (the table of contents). */
export function guideOutline(guide: Guide): Array<{ id: string; text: string }> {
  const used = new Set<string>(["guia-fuentes", "guia-indice"]);
  const outline: Array<{ id: string; text: string }> = [];
  for (const block of guide.blocks) {
    if (block.type !== "h2") continue;
    const base = headingId(block.text);
    let id = base;
    for (let n = 2; used.has(id); n++) id = `${base}-${n}`;
    used.add(id);
    outline.push({ id, text: inlineToText(block.text) });
  }
  return outline;
}

/** A table of contents shows once a guide has this many sections. */
export const MIN_OUTLINE_SECTIONS = 3;

/** Inner HTML of the guide body, the byline and the numbered source list. */
export function renderGuideBodyHtml(guide: Guide): string {
  const numbers = sourceNumbers(guide);
  const outline = guideOutline(guide);
  let section = 0;
  const body = guide.blocks.map((block) => {
    switch (block.type) {
      case "h2":
        return `<h2 id="${outline[section++]!.id}">${renderInline(block.text, numbers)}</h2>`;
      case "h3":
      case "p":
        return `<${block.type}>${renderInline(block.text, numbers)}</${block.type}>`;
      case "ul":
      case "ol":
        return `<${block.type}>${block.items.map((item) => `<li>${renderInline(item, numbers)}</li>`).join("")}</${block.type}>`;
      case "table": {
        const head = block.header.map((cell) => `<th scope="col">${renderInline(cell, numbers)}</th>`).join("");
        const rows = block.rows.map((row) => `<tr>${row.map((cell) => `<td>${renderInline(cell, numbers)}</td>`).join("")}</tr>`).join("");
        return `<div class="guide-table" role="region" aria-label="${escapeHtml(inlineToText(block.header.join(", ")))}" tabindex="0"><table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table></div>`;
      }
      case "callout-open":
        return `<aside class="guide-callout" data-callout="${block.kind}"><p class="guide-callout-title">${GUIDE_CALLOUTS[block.kind]}</p>`;
      case "callout-close":
        return "</aside>";
    }
  }).join("\n");
  const sources = orderedSources(guide).map((source, index) => {
    const note = source.note ? ` — ${escapeHtml(source.note)}` : "";
    return `<li id="fuente-${index + 1}"><a href="${escapeHtml(source.url)}" rel="noopener" target="_blank">${escapeHtml(source.label)}</a>${note}</li>`;
  }).join("");
  const toc = outline.length >= MIN_OUTLINE_SECTIONS
    // Collapsed by default so a phone reaches the text first; the page opens
    // it on wide screens, where it sits in the side column.
    ? `<details class="guide-toc"><summary id="guia-indice">En esta guía</summary><nav aria-labelledby="guia-indice"><ol>` +
      outline.map((item) => `<li><a href="#${item.id}">${escapeHtml(item.text)}</a></li>`).join("") + `</ol></nav></details>\n`
    : "";
  return `${renderGuideAeoHtml(guide.meta.slug)}${toc}<div class="guide-body">\n${body}\n<section aria-labelledby="guia-fuentes"><h2 id="guia-fuentes">Fuentes</h2><ol>${sources}</ol></section></div>`;
}

/** Question block added at render time. The signed markdown is not edited. */
function renderGuideAeoHtml(slug: string): string {
  const block = guideDirectAnswer(slug);
  if (!block) return "";
  const tips = block.tipsHeading && block.tips?.length ? renderTipListHtml(block.tipsHeading, block.tips) : "";
  const faqs = block.faqs?.length ? renderFaqListHtml(block.faqs) : "";
  return `<section data-guide-aeo>${renderDirectAnswerHtml(block)}${tips}${faqs}</section>\n`;
}

/** The "see the vacancies" box, when the guide names a hub. */
export function renderGuideCtaHtml(meta: Pick<GuideFrontmatter, "cta_vacantes" | "cta_texto">): string {
  if (!meta.cta_vacantes) return "";
  return `<aside class="guide-cta" data-guide-cta><p>${escapeHtml(meta.cta_texto)}</p><a href="${escapeHtml(meta.cta_vacantes)}">Ver vacantes</a></aside>`;
}



export interface GuidePayload extends GuideSummary {
  /** The page <title> (guideSeoTitle), so the client matches the server. */
  seoTitle?: string;
  author: string;
  authorType: "Person" | "Organization";
  reviewedBy: string;
  reviewDate: string;
  /** Rendered, escaped HTML from renderGuideBodyHtml. */
  html: string;
  readingMinutes?: number;
  cta?: { path: string; text: string } | null;
  sources: Array<{ label: string; url: string }>;
}

export function guideSummary(guide: Guide): GuideSummary {
  return {
    slug: guide.meta.slug,
    path: guidePath(guide.meta.slug),
    title: guide.meta.titulo,
    description: guide.meta.descripcion,
    datePublished: guide.meta.publicada,
    dateModified: guide.meta.actualizada || guide.meta.publicada
  };
}

export function guidePayload(guide: Guide): GuidePayload {
  return {
    ...guideSummary(guide),
    seoTitle: guideSeoTitle(guide.meta),
    author: guide.meta.autor,
    authorType: guide.meta.autor_tipo === "Person" ? "Person" : "Organization",
    reviewedBy: guide.meta.revisado_por,
    reviewDate: guide.meta.fecha_revision,
    html: renderGuideBodyHtml(guide),
    readingMinutes: readingMinutes(guide),
    cta: guide.meta.cta_vacantes ? { path: guide.meta.cta_vacantes, text: guide.meta.cta_texto } : null,
    sources: guide.sources.map((source) => ({ label: source.label, url: source.url }))
  };
}

export function isGuidePayload(value: unknown): value is GuidePayload {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  return typeof v.slug === "string" && SLUG_RE.test(v.slug) && typeof v.title === "string" && typeof v.html === "string" &&
    typeof v.author === "string" && typeof v.datePublished === "string" && Array.isArray(v.sources);
}


export function guideArticleJsonLd(guide: Guide, origin: string): Record<string, unknown> {
  const url = `${origin}${guidePath(guide.meta.slug)}`;
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.meta.titulo,
    description: guide.meta.descripcion,
    inLanguage: guide.meta.pais === "VE" ? "es-VE" : "es-CO",
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    datePublished: guide.meta.publicada,
    dateModified: guide.meta.actualizada || guide.meta.publicada,
    author: guide.meta.autor_tipo === "Person"
      ? { "@type": "Person", name: guide.meta.autor }
      : { "@type": "Organization", name: guide.meta.autor, url: origin },
    publisher: { "@type": "Organization", name: "BuscoTrabajo", url: origin },
    citation: guide.sources.map((source) => ({ "@type": "CreativeWork", name: source.label, url: source.url })),
    wordCount: usefulWordCount(guide)
  };
}

/** Inicio › Guías › <guía>, matching the page's own "Guías" link. */
export function guideBreadcrumbJsonLd(guide: Guide | null, origin: string): Record<string, unknown> {
  const items: Array<{ name: string; url: string }> = [
    { name: "Inicio", url: `${origin}/` },
    { name: "Guías", url: `${origin}${GUIDES_BASE_PATH}` }
  ];
  if (guide) items.push({ name: guide.meta.titulo, url: `${origin}${guidePath(guide.meta.slug)}` });
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({ "@type": "ListItem", position: index + 1, name: item.name, item: item.url }))
  };
}

/** The /guias index as an ItemList, in the order the page shows. */
export function guidesItemListJsonLd(guides: Guide[], origin: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: GUIDES_INDEX_HEADING,
    numberOfItems: guides.length,
    itemListElement: guides.map((guide, index) => ({
      "@type": "ListItem",
      position: index + 1,
      url: `${origin}${guidePath(guide.meta.slug)}`,
      name: guide.meta.titulo
    }))
  };
}

/**
 * Guide URLs that went live or were updated on or after `sinceDay`
 * (YYYY-MM-DD, Colombia), for IndexNow. The index is added when any is.
 */
export function guideUrlsChangedSince(guides: Guide[], sinceDay: string, origin: string): string[] {
  const changed = guides.filter((guide) => guide.meta.publicada >= sinceDay || (guide.meta.actualizada || "") >= sinceDay);
  if (changed.length === 0) return [];
  return [`${origin}${GUIDES_BASE_PATH}`, ...changed.map((guide) => `${origin}${guidePath(guide.meta.slug)}`)];
}

export function renderGuideMarkdown(guide: Guide): string {
  const byline = `Por ${guide.meta.autor} · Publicada el ${guide.meta.publicada} · Revisada el ${guide.meta.actualizada || guide.meta.publicada}`;
  return `# ${guide.meta.titulo}\n\n${byline}\n\n${guide.body.trim()}\n`;
}

export function renderGuideIndexMarkdown(guides: Guide[]): string {
  const items = guides.map((guide) => `- [${guide.meta.titulo}](${guidePath(guide.meta.slug)}): ${guide.meta.descripcion}`).join("\n");
  return `# ${GUIDES_INDEX_HEADING}\n\n${GUIDES_INDEX_INTRO}\n\n${items}\n`;
}

export const GUIDES_INDEX_TITLE = "Guías para buscar empleo en Colombia | BuscoTrabajo";
export const GUIDES_INDEX_HEADING = "Guías para buscar empleo en Colombia";
export const GUIDES_INDEX_DESCRIPTION = "Guías prácticas para buscar trabajo en Colombia, con fuentes oficiales enlazadas y datos propios de las vacantes que reúne BuscoTrabajo.";
export const GUIDES_INDEX_INTRO = "Cada guía cita la norma o la entidad oficial de la que sale cada dato, incluye una cifra calculada con las vacantes que reúne BuscoTrabajo con su fecha de corte, y la revisa una persona antes de publicarse.";

/** Up to three published guides of one country sharing a tag, in the order of the tags asked for. */
export function relatedGuides(guides: Guide[], tags: string[], exclude?: string, country: GuideCountry = "CO"): GuideSummary[] {
  const picked: GuideSummary[] = [];
  for (const tag of tags) {
    for (const guide of guides) {
      if (picked.length >= MAX_RELATED_GUIDES) return picked;
      if (guide.meta.pais !== country) continue;
      if (guide.meta.slug === exclude || picked.some((item) => item.slug === guide.meta.slug)) continue;
      if (guide.meta.etiquetas.includes(tag)) picked.push(guideSummary(guide));
    }
  }
  return picked;
}

export function renderRelatedGuidesHtml(links: GuideSummary[]): string {
  if (links.length === 0) return "";
  const items = links.map((link) => `<li><a href="${escapeHtml(link.path)}">${escapeHtml(link.title)}</a></li>`).join("");
  return `<nav aria-label="Guías relacionadas" data-related-guides><h2>Guías relacionadas</h2><ul>${items}</ul></nav>`;
}

// Tags a hub or a job page asks guides for, most specific first. Guides
// declare these in `etiquetas`; a tag no published guide carries just yields
// fewer links. Static mapping: no query, no change to the hub/job data.
export const GUIDE_TAGS = {
  search: "buscar-empleo",
  resume: "hoja-de-vida",
  interview: "entrevista",
  scams: "ofertas-falsas",
  contracts: "contratos",
  benefits: "prestaciones",
  firstJob: "sin-experiencia",
  remote: "remoto",
  publicService: "servicio-publico-de-empleo",
  venezuela: "venezuela"
} as const;

export const GUIDE_COUNTRIES = ["CO", "VE"] as const;
export type GuideCountry = (typeof GUIDE_COUNTRIES)[number];

/** The guide country a hub or job page belongs to: VE only when it says so. */
export function guideCountryOf(country?: string | null): GuideCountry {
  return country === "VE" ? "VE" : "CO";
}

const INTENT_GUIDE_TAGS: Record<string, string[]> = {
  "sin-experiencia": [GUIDE_TAGS.firstJob, GUIDE_TAGS.resume, GUIDE_TAGS.publicService],
  remoto: [GUIDE_TAGS.remote, GUIDE_TAGS.scams, GUIDE_TAGS.contracts],
  "medio-tiempo": [GUIDE_TAGS.contracts, GUIDE_TAGS.benefits, GUIDE_TAGS.search],
  "fines-de-semana": [GUIDE_TAGS.contracts, GUIDE_TAGS.benefits, GUIDE_TAGS.search],
  temporada: [GUIDE_TAGS.contracts, GUIDE_TAGS.benefits, GUIDE_TAGS.firstJob]
};

export function guideTagsForHub(hub: { kind: string; intent?: string; country?: string | null }): string[] {
  // Venezuelan pages ask only for Venezuelan guides (also filtered by country).
  if (hub.country === "VE") return [GUIDE_TAGS.venezuela];
  if (hub.intent && INTENT_GUIDE_TAGS[hub.intent]) return INTENT_GUIDE_TAGS[hub.intent]!;
  if (hub.kind === "rol") return [GUIDE_TAGS.resume, GUIDE_TAGS.interview, GUIDE_TAGS.contracts];
  return [GUIDE_TAGS.search, GUIDE_TAGS.publicService, GUIDE_TAGS.resume];
}

export function guideTagsForJob(job: { modality?: string | null; remote?: boolean | null; country?: string | null }): string[] {
  if (job.country === "VE") return [GUIDE_TAGS.venezuela];
  const remote = job.remote === true || /remot/i.test(job.modality ?? "");
  return remote
    ? [GUIDE_TAGS.remote, GUIDE_TAGS.scams, GUIDE_TAGS.interview]
    : [GUIDE_TAGS.scams, GUIDE_TAGS.interview, GUIDE_TAGS.resume];
}


