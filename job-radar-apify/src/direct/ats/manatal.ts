import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Manatal hosted career portals (`https://{subdomain}.careers-page.com/`).
 * - Listing HTML renders job anchors carrying `data-job-id="{uuid}"`, `data-job-title`,
 *   `data-job-city`, and `data-job-country`, plus `?page=2..N` pagination.
 * - Detail pages (`https://{subdomain}.careers-page.com/jobs/{uuid}`) publish
 *   complete `Schema.org/JobPosting` JSON-LD, read under `options.detailBudget`
 *   only for unseen Colombian vacancies.
 */

export const MANATAL_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

const MAX_PAGES = 8;

function attrValue(tag: string, attr: string): string | null {
  const m = new RegExp(`\\b${attr}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag);
  const raw = m?.[1] ?? m?.[2];
  return raw !== undefined ? text(decodeEntities(raw)) : null;
}

function parseManatalPage(html: string, origin: string): { items: RawAtsPosting[]; nextPages: string[] } {
  const items: RawAtsPosting[] = [];
  const seen = new Set<string>();
  const anchorRe = /<a\b[^>]*\bdata-job-id\s*=\s*["']([0-9a-f-]{36})["'][^>]*>([\s\S]*?)<\/a>/gi;

  for (const match of html.matchAll(anchorRe)) {
    const openTag = match[0].slice(0, match[0].indexOf(">") + 1);
    const externalId = match[1].toLowerCase();
    if (seen.has(externalId)) continue;

    const title = attrValue(openTag, "data-job-title") ?? text(htmlToText(match[2]));
    if (!title) continue;
    seen.add(externalId);

    const city = attrValue(openTag, "data-job-city");
    const country = attrValue(openTag, "data-job-country");
    const parts = [city, country].filter((v): v is string => v !== null);
    const locationTexts = parts.length > 0 ? [parts.join(", ")] : [];
    const countryCodes: string[] = [];
    let structuredCity: string | null = null;
    if (country) {
      const norm = normalizeCountryCode(country);
      if (norm === "CO") {
        countryCodes.push("CO");
        structuredCity = city;
      } else if (/^[A-Z]{2,3}$/.test(norm)) {
        countryCodes.push(norm);
      }
    }

    items.push({
      externalId,
      title,
      applyUrl: `${origin}/jobs/${externalId}`,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace: workplaceFromText([title, ...locationTexts]),
      descriptionText: null,
      department: null,
      employmentType: null,
      publishedAt: null,
      validThrough: null,
      companyName: null,
      partial: true
    });
  }

  const nextPages: string[] = [];
  for (const pm of html.matchAll(/href\s*=\s*["'](\/?\?[^"']*\bpage=\d+[^"']*)["']/gi)) {
    const u = new URL(decodeEntities(pm[1]), origin).toString();
    if (!nextPages.includes(u)) nextPages.push(u);
  }
  return { items, nextPages };
}

export async function listManatal(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!MANATAL_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.careers-page.com`;
  const entryUrl = `${origin}/`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, entryUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const resp = await http(entryUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (resp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: resp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: resp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (resp.status === 404) return { kind: "not_found", detail: "Manatal respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };
  if (!/careers-page|manatal|data-job-id|openings|jobs/i.test(resp.body)) {
    return { kind: "error", detail: "Manatal devolvió HTML sin marcadores reconocibles" };
  }

  const byId = new Map<string, RawAtsPosting>();
  const visited = new Set<string>([entryUrl]);
  const queue: string[] = [];

  const first = parseManatalPage(resp.body, origin);
  for (const item of first.items) byId.set(item.externalId, item);
  for (const next of first.nextPages) if (!visited.has(next)) queue.push(next);

  while (queue.length > 0 && visited.size < MAX_PAGES) {
    const nextUrl = queue.shift()!;
    if (visited.has(nextUrl) || !allowedUrl(policy, nextUrl)) continue;
    visited.add(nextUrl);
    const pageResp = await http(nextUrl, { accept: "text/html" }).catch(() => null);
    if (!pageResp || pageResp.status !== 200) return { kind: "error", detail: "falló paginación de Manatal" };
    const page = parseManatalPage(pageResp.body, origin);
    for (const item of page.items) if (!byId.has(item.externalId)) byId.set(item.externalId, item);
    for (const next of page.nextPages) if (!visited.has(next) && !queue.includes(next)) queue.push(next);
  }

  const postings = [...byId.values()];
  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;

  for (const posting of postings) {
    const isColombia =
      matchColombia({
        locationTexts: posting.locationTexts,
        countryCodes: posting.countryCodes,
        structuredCity: posting.structuredCity
      }) !== null;
    if (!isColombia || known.has(posting.externalId) || budget <= 0 || !allowedUrl(policy, posting.applyUrl)) continue;
    budget--;
    const detailResp = await http(posting.applyUrl, { accept: "text/html" }).catch(() => null);
    if (!detailResp || detailResp.status !== 200) continue;
    const jsonLd = extractJsonLdPostingsFromHtml(detailResp.body, posting.applyUrl, origin)[0];
    if (jsonLd) {
      if (jsonLd.locationTexts.length > 0) posting.locationTexts = jsonLd.locationTexts;
      if (jsonLd.countryCodes.length > 0) posting.countryCodes = jsonLd.countryCodes;
      posting.structuredCity = jsonLd.structuredCity ?? posting.structuredCity;
      posting.workplace = jsonLd.workplace ?? posting.workplace;
      posting.descriptionText = jsonLd.descriptionText ?? posting.descriptionText;
      posting.department = jsonLd.department ?? posting.department;
      posting.employmentType = jsonLd.employmentType ?? posting.employmentType;
      posting.publishedAt = jsonLd.publishedAt ?? posting.publishedAt;
      posting.validThrough = jsonLd.validThrough ?? posting.validThrough;
      posting.companyName = jsonLd.companyName ?? posting.companyName;
      if (posting.descriptionText) posting.partial = false;
    }
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
