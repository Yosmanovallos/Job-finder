import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * JazzHR public career portals (`https://{subdomain}.applytojob.com/apply`).
 * - Listing HTML renders `<li class="list-group-item">` rows and an `Organization` JSON-LD block.
 * - Detail page (`https://{subdomain}.applytojob.com/apply/{id}/{slug}`) exposes `#job-description`
 *   (and optional `JobPosting` JSON-LD), read under `options.detailBudget` for new Colombian postings.
 */

export const JAZZHR_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

function extractJazzOrganizationName(html: string): string | null {
  const scriptRe = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]{1,80000}?)<\/script>/gi;
  for (const match of html.matchAll(scriptRe)) {
    const parsed = safeJson(match[1].trim());
    const nodes = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    for (const node of nodes) {
      if (!node || typeof node !== "object") continue;
      const rec = node as Record<string, unknown>;
      if (rec["@type"] === "Organization" && typeof rec.name === "string") {
        const cleaned = text(decodeEntities(rec.name));
        if (cleaned && !/^jazzhr$/i.test(cleaned)) return cleaned;
      }
    }
  }
  return null;
}

export async function listJazzHr(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!JAZZHR_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.applytojob.com`;
  const listUrl = `${origin}/apply`;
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
  if (resp.status === 404) return { kind: "not_found", detail: "JazzHR respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const html = resp.body;
  const companyName = extractJazzOrganizationName(html);
  const itemStarts = [...html.matchAll(/<li\b[^>]*class\s*=\s*["'][^"']*\blist-group-item\b[^"']*["'][^>]*>/gi)];

  if (
    itemStarts.length === 0 &&
    !/applytojob|resumator|no\s+(?:current\s+)?open|currently\s+no\s+open|open\s+positions/i.test(html)
  ) {
    return { kind: "error", detail: "JazzHR devolvió HTML sin marcadores reconocibles" };
  }

  const byId = new Map<string, RawAtsPosting>();
  for (const startMatch of itemStarts) {
    const startIdx = startMatch.index ?? -1;
    if (startIdx < 0) continue;
    const itemHtml = innerHtmlAt(html, startIdx, "li", 40_000);
    if (!itemHtml) continue;

    const linkMatch =
      /<a\b[^>]*href\s*=\s*["']((?:https?:\/\/[a-z0-9-]+\.applytojob\.com)?\/apply\/([A-Za-z0-9]{6,24})(?:\/[^"'?#]*)?)["'][^>]*>([\s\S]*?)<\/a>/i.exec(
        itemHtml
      );
    if (!linkMatch) continue;
    const [, rawHref, externalId, rawTitleHtml] = linkMatch;
    if (byId.has(externalId)) continue;
    const title = text(htmlToText(rawTitleHtml));
    if (!title) continue;

    const applyUrl = new URL(decodeEntities(rawHref), origin).toString();
    const locationTexts: string[] = [];
    for (const locMatch of itemHtml.matchAll(/<i\b[^>]*fa-map-marker[^>]*><\/i>([\s\S]*?)<\/li>/gi)) {
      const loc = text(htmlToText(locMatch[1]));
      if (loc && !locationTexts.includes(loc)) locationTexts.push(loc);
    }
    if (locationTexts.length === 0) {
      for (const liText of itemHtml.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)) {
        const val = text(htmlToText(liText[1]));
        if (val && !locationTexts.includes(val)) locationTexts.push(val);
      }
    }

    const deptMatch = /<i\b[^>]*fa-(?:sitemap|briefcase|building)[^>]*><\/i>([\s\S]*?)<\/li>/i.exec(itemHtml);
    const department = deptMatch ? text(htmlToText(deptMatch[1])) : null;

    byId.set(externalId, {
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText([title, ...locationTexts]),
      descriptionText: null,
      department,
      employmentType: null,
      publishedAt: null,
      validThrough: null,
      companyName,
      partial: true
    });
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
      posting.descriptionText = jsonLd.descriptionText ?? posting.descriptionText;
      posting.publishedAt = jsonLd.publishedAt ?? posting.publishedAt;
      posting.validThrough = jsonLd.validThrough ?? posting.validThrough;
      posting.employmentType = jsonLd.employmentType ?? posting.employmentType;
      posting.companyName = posting.companyName ?? jsonLd.companyName;
      if (posting.descriptionText) posting.partial = false;
      continue;
    }

    const descAttrIdx = detailResp.body.search(/\bid\s*=\s*["']job-description["']/i);
    if (descAttrIdx >= 0) {
      const divStart = detailResp.body.lastIndexOf("<div", descAttrIdx);
      if (divStart >= 0) {
        const inner = innerHtmlAt(detailResp.body, divStart, "div", 200_000);
        const desc = inner ? text(htmlToText(inner)) : null;
        if (desc) {
          posting.descriptionText = desc;
          posting.partial = false;
        }
      }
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
