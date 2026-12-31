import { decodeSpanishEntities } from "../../lib/spanish-entities.js";
import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * HiringRoom corporate career portals (`https://{subdomain}.hiringroom.com/jobs` or `/portal`).
 * - Some tenants redirect `/jobs` -> `/portal`; we follow that single same-tenant redirect
 *   over HTTPS after checking `robots.txt`.
 * - Vacancy cards link to `/{jobs|portal}/get_vacancy/{hexId}` (spontaneous CV links ending in
 *   `/candidates/new` are excluded).
 * - Detail pages expose `.job-description-content` (and optional `JobPosting` JSON-LD),
 *   fetched under `options.detailBudget` for unseen Colombian vacancies.
 */

export const HIRINGROOM_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

const MAX_PAGES = 8;

interface ParsedCard {
  externalId: string;
  title: string;
  applyUrl: string;
  locationTexts: string[];
  department: string | null;
  employmentType: string | null;
  workplaceHint: string | null;
}

function parseHiringRoomCards(html: string, origin: string): { cards: ParsedCard[]; nextPages: string[] } {
  const cards: ParsedCard[] = [];
  const seen = new Set<string>();
  const hrefRe =
    /href\s*=\s*["']((?:https?:\/\/[a-z0-9-]+\.hiringroom\.com)?\/(?:jobs|portal)\/get_vacancy\/([0-9a-f]{16,40}))["']/gi;

  for (const match of html.matchAll(hrefRe)) {
    const rawHref = match[1];
    const externalId = match[2].toLowerCase();
    if (seen.has(externalId)) continue;
    const matchIdx = match.index ?? -1;
    if (matchIdx < 0) continue;
    const aStart = html.lastIndexOf("<a", matchIdx);
    if (aStart < 0 || matchIdx - aStart > 400) continue;
    const cardHtml = innerHtmlAt(html, aStart, "a", 20_000);
    if (!cardHtml) continue;

    const titleMatch =
      /<h[1-6]\b[^>]*name__vacancy[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(cardHtml) ??
      /<h[1-6]\b[^>]*>([\s\S]*?)<\/h[1-6]>/i.exec(cardHtml);
    const title = titleMatch ? text(htmlToText(titleMatch[1])) : text(htmlToText(cardHtml));
    if (!title) continue;

    const locMatch = /<i\b[^>]*hr-Location-pin[^>]*><\/i>([\s\S]*?)<\/(?:span|p|div)>/i.exec(cardHtml);
    const areaMatch = /<i\b[^>]*hr-Work-area[^>]*><\/i>([\s\S]*?)<\/(?:span|p|div)>/i.exec(cardHtml);
    const clockMatch = /<i\b[^>]*hr-Clock[^>]*><\/i>([\s\S]*?)<\/(?:span|p|div)>/i.exec(cardHtml);
    const modMatch = /<i\b[^>]*hr-Company[^>]*><\/i>([\s\S]*?)<\/(?:span|p|div)>/i.exec(cardHtml);

    const locText = locMatch ? text(htmlToText(locMatch[1])) : null;
    const parsedUrl = new URL(decodeEntities(rawHref), origin);
    parsedUrl.protocol = "https:";
    parsedUrl.hostname = new URL(origin).hostname;

    seen.add(externalId);
    cards.push({
      externalId,
      title,
      applyUrl: parsedUrl.toString(),
      locationTexts: locText ? [locText] : [],
      department: areaMatch ? text(htmlToText(areaMatch[1])) : null,
      employmentType: clockMatch ? text(htmlToText(clockMatch[1])) : null,
      workplaceHint: modMatch ? text(htmlToText(modMatch[1])) : null
    });
  }

  const nextPages: string[] = [];
  for (const pm of html.matchAll(/href\s*=\s*["'](\/(?:jobs|portal)\?[^"']*\bpage=\d+[^"']*)["']/gi)) {
    const u = new URL(decodeEntities(pm[1]), origin).toString();
    if (!nextPages.includes(u)) nextPages.push(u);
  }
  return { cards, nextPages };
}

export async function listHiringRoom(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!HIRINGROOM_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.hiringroom.com`;
  const policy = await readRobots(origin, http);
  let entryUrl = `${origin}/jobs`;
  if (!allowedUrl(policy, entryUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  let resp = await http(entryUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });

  if ((resp.status === 301 || resp.status === 302) && resp.headers?.location) {
    try {
      const target = new URL(resp.headers.location, origin);
      if (target.hostname.toLowerCase() === `${ref}.hiringroom.com` && /^\/(?:portal|jobs)/i.test(target.pathname)) {
        target.protocol = "https:";
        entryUrl = target.toString();
        if (!allowedUrl(policy, entryUrl)) return { kind: "error", detail: "bloqueado por robots.txt" };
        resp = await http(entryUrl, { accept: "text/html" });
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
  if (resp.status === 404) return { kind: "not_found", detail: "HiringRoom respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  if (!/hiringroom|get_vacancy|vacantes|oportunidades/i.test(resp.body)) {
    return { kind: "error", detail: "HiringRoom devolvió HTML sin marcadores reconocibles" };
  }

  const allCards = new Map<string, ParsedCard>();
  const visitedPages = new Set<string>([entryUrl]);
  const pageQueue: string[] = [];

  const firstPage = parseHiringRoomCards(resp.body, origin);
  for (const c of firstPage.cards) allCards.set(c.externalId, c);
  for (const p of firstPage.nextPages) if (!visitedPages.has(p)) pageQueue.push(p);

  while (pageQueue.length > 0 && visitedPages.size < MAX_PAGES) {
    const nextUrl = pageQueue.shift()!;
    if (visitedPages.has(nextUrl) || !allowedUrl(policy, nextUrl)) continue;
    visitedPages.add(nextUrl);
    const pageResp = await http(nextUrl, { accept: "text/html" }).catch(() => null);
    if (!pageResp || pageResp.status !== 200) {
      return { kind: "error", detail: `falló lectura de paginación en HiringRoom` };
    }
    const parsedPage = parseHiringRoomCards(pageResp.body, origin);
    for (const c of parsedPage.cards) if (!allCards.has(c.externalId)) allCards.set(c.externalId, c);
    for (const p of parsedPage.nextPages) if (!visitedPages.has(p) && !pageQueue.includes(p)) pageQueue.push(p);
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const card of allCards.values()) {
    const posting: RawAtsPosting = {
      externalId: card.externalId,
      title: card.title,
      applyUrl: card.applyUrl,
      locationTexts: card.locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText(
        [card.workplaceHint, card.title, ...card.locationTexts].filter((v): v is string => Boolean(v))
      ),
      descriptionText: null,
      department: card.department,
      employmentType: card.employmentType,
      publishedAt: null,
      validThrough: null,
      companyName: null,
      partial: true
    };

    const isColombia =
      matchColombia({
        locationTexts: posting.locationTexts,
        countryCodes: posting.countryCodes,
        structuredCity: posting.structuredCity
      }) !== null;
    if (isColombia && !known.has(posting.externalId) && budget > 0 && allowedUrl(policy, posting.applyUrl)) {
      budget--;
      const detailResp = await http(posting.applyUrl, { accept: "text/html" }).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const jsonLd = extractJsonLdPostingsFromHtml(detailResp.body, posting.applyUrl, origin)[0];
        if (jsonLd) {
          posting.descriptionText = jsonLd.descriptionText ?? posting.descriptionText;
          posting.publishedAt = jsonLd.publishedAt ?? posting.publishedAt;
          posting.validThrough = jsonLd.validThrough ?? posting.validThrough;
          posting.companyName = jsonLd.companyName ?? posting.companyName;
          if (posting.descriptionText) posting.partial = false;
        } else {
          const descClassIdx = detailResp.body.search(/job-description-content/i);
          if (descClassIdx >= 0) {
            const divStart = detailResp.body.lastIndexOf("<div", descClassIdx);
            if (divStart >= 0) {
              const inner = innerHtmlAt(detailResp.body, divStart, "div", 200_000);
              const desc = inner ? text(htmlToText(inner)) : null;
              if (desc) {
                posting.descriptionText = desc;
                posting.partial = false;
              }
            }
          }
          const titleTag = /<title>[\s\S]*?\ben\s+([^<|]{2,80})<\/title>/i.exec(detailResp.body)?.[1];
          const parsedCompany = titleTag ? text(decodeEntities(titleTag)) : null;
          if (parsedCompany && !/^hiringroom$/i.test(parsedCompany)) {
            posting.companyName = parsedCompany;
          }
        }
      }
    }
    if (posting.descriptionText) posting.descriptionText = decodeSpanishEntities(posting.descriptionText);
    postings.push(posting);
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
