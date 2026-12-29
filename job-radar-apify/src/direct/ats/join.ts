import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * JOIN corporate career profiles (`https://join.com/companies/{slug}`).
 * - Listing HTML links to `/companies/{slug}/{numericId}-{jobSlug}` cards.
 * - Detail pages publish complete `Schema.org/JobPosting` JSON-LD (`description`,
 *   `datePosted`, `validThrough`, `jobLocation`, `hiringOrganization`), read under
 *   `options.detailBudget` for unseen Colombian postings.
 */

export const JOIN_REF = /^[a-z0-9][a-z0-9_-]{0,80}$/;

function escapeRe(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export async function listJoin(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!JOIN_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = "https://join.com";
  const listUrl = `${origin}/companies/${ref}`;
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
  if (resp.status === 404) return { kind: "not_found", detail: "JOIN respondió 404 para esta empresa" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const html = resp.body;
  if (!/join\.com|chakra|companies\//i.test(html)) {
    return { kind: "error", detail: "JOIN devolvió HTML sin marcadores reconocibles" };
  }

  const hrefRe = new RegExp(
    `href\\s*=\\s*["']((?:https?:\\/\\/join\\.com)?\\/companies\\/${escapeRe(ref)}\\/(\\d{4,16})-[a-z0-9-]+)["']`,
    "gi"
  );

  const byId = new Map<string, RawAtsPosting>();
  for (const match of html.matchAll(hrefRe)) {
    const [, rawHref, externalId] = match;
    if (byId.has(externalId)) continue;
    const matchIdx = match.index ?? -1;
    if (matchIdx < 0) continue;
    const aStart = html.lastIndexOf("<a", matchIdx);
    if (aStart < 0 || matchIdx - aStart > 400) continue;
    const cardHtml = innerHtmlAt(html, aStart, "a", 25_000);
    if (!cardHtml) continue;

    const titleMatch = /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(cardHtml);
    const title = titleMatch ? text(htmlToText(titleMatch[1])) : text(htmlToText(cardHtml));
    if (!title) continue;

    const cardLines = (htmlToText(cardHtml) || "")
      .split(/\n+/)
      .map((l) => l.trim())
      .filter((l) => l.length > 1 && l !== title);
    const locationTexts = cardLines.slice(0, 3);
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
