import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * Freshteam public career portals (`https://{subdomain}.freshteam.com/jobs`).
 * - Listing HTML links to `/jobs/{id}/{slug}`.
 * - Detail pages publish complete `Schema.org/JobPosting` JSON-LD (`description`,
 *   `datePosted`, `validThrough`, `jobLocation`, `hiringOrganization`), read under
 *   `options.detailBudget` for unseen Colombian vacancies.
 */

export const FRESHTEAM_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

export async function listFreshteam(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!FRESHTEAM_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.freshteam.com`;
  const listUrl = `${origin}/jobs`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, listUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const resp = await http(listUrl, {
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
  if (resp.status === 404) return { kind: "not_found", detail: "Freshteam respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const html = resp.body;
  if (!/freshteam|job-list|job-title|openings/i.test(html)) {
    return { kind: "error", detail: "Freshteam devolvió HTML sin marcadores reconocibles" };
  }

  const byId = new Map<string, RawAtsPosting>();
  const hrefRe =
    /href\s*=\s*["']((?:https?:\/\/[a-z0-9-]+\.freshteam\.com)?\/jobs\/([A-Za-z0-9_-]{4,40})(?:\/[A-Za-z0-9_-]{1,140})?)["']/gi;

  for (const match of html.matchAll(hrefRe)) {
    const [, rawHref, externalId] = match;
    if (/^(search|filter|all|apply|feed)$/i.test(externalId) || byId.has(externalId)) continue;
    const matchIdx = match.index ?? -1;
    if (matchIdx < 0) continue;
    const aStart = html.lastIndexOf("<a", matchIdx);
    if (aStart < 0 || matchIdx - aStart > 400) continue;
    const aInner = innerHtmlAt(html, aStart, "a", 25_000);
    if (!aInner) continue;

    const titleMatch =
      /<div\b[^>]*job-title[^>]*>([\s\S]*?)<\/div>/i.exec(aInner) ??
      /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(aInner);
    const title = titleMatch ? text(htmlToText(titleMatch[1])) : text(htmlToText(aInner));
    if (!title) continue;

    let contextHtml = aInner;
    const liStart = html.lastIndexOf("<li", aStart);
    if (liStart >= 0 && aStart - liStart < 600) {
      contextHtml = innerHtmlAt(html, liStart, "li", 25_000) ?? aInner;
    }

    const locationTexts: string[] = [];
    for (const locMatch of contextHtml.matchAll(
      /<(?:span|div|p)\b[^>]*(?:location|branch|city)[^>]*>([\s\S]*?)<\/(?:span|div|p)>/gi
    )) {
      const cleaned = text(htmlToText(locMatch[1]));
      if (cleaned && cleaned !== title && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
    }

    const applyUrl = new URL(decodeEntities(rawHref), origin).toString();
    byId.set(externalId, {
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText(
        [contextHtml.includes("Remote") ? "Remote" : null, title, ...locationTexts].filter((v): v is string => Boolean(v))
      ),
      descriptionText: null,
      department: null,
      employmentType: null,
      publishedAt: null,
      validThrough: null,
      companyName: null,
      partial: true
    });
  }

  const postings = [...byId.values()];
  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let deferred = 0;

  for (const posting of postings) {
    const hasLoc = posting.locationTexts.length > 0;
    const isColombia = hasLoc
      ? matchColombia({
          locationTexts: posting.locationTexts,
          countryCodes: posting.countryCodes,
          structuredCity: posting.structuredCity
        }) !== null
      : true;

    if (!isColombia || known.has(posting.externalId) || !allowedUrl(policy, posting.applyUrl)) continue;
    if (budget <= 0) {
      if (!hasLoc) deferred++;
      continue;
    }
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
    ...(deferred > 0 ? { deferred } : {}),
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
