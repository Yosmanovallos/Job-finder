import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * Jobvite hosted career portals (`https://jobs.jobvite.com/{companySlug}/jobs`).
 * - Listing HTML renders links to `/{companySlug}/job/{jobId}` inside table/list rows
 *   with location cells (`jv-job-list-location`).
 * - Detail pages (`https://jobs.jobvite.com/{companySlug}/job/{jobId}`) publish
 *   complete `Schema.org/JobPosting` JSON-LD, read under `options.detailBudget`
 *   for unseen Colombian vacancies.
 */

export const JOBVITE_REF = /^[a-z0-9][a-z0-9_-]{0,80}$/;

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listJobvite(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!JOBVITE_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = "https://jobs.jobvite.com";
  const listUrl = `${origin}/${ref}/jobs`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, listUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  let resp = await http(listUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if ((resp.status === 301 || resp.status === 302) && resp.headers?.location) {
    try {
      const target = new URL(resp.headers.location, origin);
      if (target.origin === origin && allowedUrl(policy, target.toString())) {
        resp = await http(target.toString(), { accept: "text/html" });
      }
    } catch {
      // keep initial response
    }
  }
  if (resp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: resp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: resp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (resp.status === 404) return { kind: "not_found", detail: "Jobvite respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const html = resp.body;
  if (!/jobvite|jv-job-list|jv-page/i.test(html)) {
    return { kind: "error", detail: "Jobvite devolvió HTML sin marcadores reconocibles" };
  }

  const linkRe = new RegExp(
    `<a\\b[^>]*href\\s*=\\s*["']((?:https?:\\/\\/jobs\\.jobvite\\.com)?\\/${escapeRe(ref)}\\/job\\/([A-Za-z0-9_-]{4,24}))["'][^>]*>([\\s\\S]*?)<\\/a>`,
    "gi"
  );

  const byId = new Map<string, RawAtsPosting>();
  for (const match of html.matchAll(linkRe)) {
    const [, rawHref, externalId, rawTitle] = match;
    if (byId.has(externalId)) continue;
    const title = text(htmlToText(rawTitle));
    if (!title) continue;

    const matchIdx = match.index ?? 0;
    const trStart = html.lastIndexOf("<tr", matchIdx);
    const liStart = html.lastIndexOf("<li", matchIdx);
    let containerHtml = "";
    if (trStart >= 0 && matchIdx - trStart < 1500) {
      containerHtml = innerHtmlAt(html, trStart, "tr", 10_000) ?? "";
    } else if (liStart >= 0 && matchIdx - liStart < 1500) {
      containerHtml = innerHtmlAt(html, liStart, "li", 10_000) ?? "";
    }

    const locationTexts: string[] = [];
    const locCell =
      /<(?:td|span|div)\b[^>]*jv-job-list-location[^>]*>([\s\S]*?)<\/(?:td|span|div)>/i.exec(containerHtml)?.[1];
    const parsedLoc = locCell ? text(htmlToText(locCell)) : null;
    if (parsedLoc) locationTexts.push(parsedLoc);

    const applyUrl = new URL(decodeEntities(rawHref), origin).toString();
    byId.set(externalId, {
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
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

  const postings = [...byId.values()];
  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let deferred = 0;

  for (const posting of postings) {
    const hasLocation = posting.locationTexts.length > 0;
    const isColombia = hasLocation
      ? matchColombia({
          locationTexts: posting.locationTexts,
          countryCodes: posting.countryCodes,
          structuredCity: posting.structuredCity
        }) !== null
      : true;

    if (!isColombia || known.has(posting.externalId)) continue;
    if (!allowedUrl(policy, posting.applyUrl)) continue;
    if (budget <= 0) {
      if (!hasLocation) deferred++;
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
