import { directJobStaleReason } from "../../lib/job-freshness.js";
import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, isoDate, text } from "../text.js";
import type { BoardListing, HttpGet, HttpRequestInit, HttpResponse, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * Avature corporate career portals (docs/source-catalog/avature.md &
 * docs/source-catalog/f5-connectors-2026-12.md).
 *
 * - ats_ref = `{host}/{locale}/{portal}[/{subportal}]` (e.g. `jobs.ea.com/en_US/careers`,
 *   `jobs.siemens.com/en_US/externaljobs`, `jobs.enel.com/es_ES/careers/JobOpeningsColombia`).
 * - robots.txt is checked via RFC 9309 on every board read.
 * - `qtvc=` tracking/session query parameters are stripped from every URL because
 *   Avature robots.txt explicitly disallows `/*qtvc=`.
 * - Searches keyword RSS feeds (`Colombia`, `Bogota`) and falls back to HTML
 *   `<article>` search results when a tenant disables `/feed/`.
 * - Because Avature `SearchJobs/Colombia` is a keyword search (a Mexico City
 *   job mentioning Colombia in its title can appear), unseen postings read their
 *   `JobDetail` page under `detailBudget` to verify `Location(s)`.
 */

export const AVATURE_REF =
  /^(?!\d+\.\d+\.\d+\.\d+(\/|$))[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)+(?:\/[a-z]{2}(?:_[A-Z]{2})?\/[A-Za-z0-9_-]{1,60}(?:\/[A-Za-z0-9_-]{1,60})?)$/;

const SEARCH_KEYWORDS = ["Colombia", "Bogota"] as const;

const MONTHS: Record<string, number> = {
  ene: 0,
  jan: 0,
  feb: 1,
  mar: 2,
  abr: 3,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  ago: 7,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dic: 11,
  dec: 11
};

const WORKPLACE_MAP: Record<string, Workplace> = {
  remote: "remote",
  remoto: "remote",
  teletrabajo: "remote",
  hybrid: "hybrid",
  hibrido: "hybrid",
  "híbrido": "hybrid",
  "on-site": "onsite",
  "on site": "onsite",
  onsite: "onsite",
  office: "onsite",
  presencial: "onsite"
};

/**
 * Follows up to 2 same-origin, robots-allowed 3xx redirects (Avature RSS links
 * often omit `/{locale}/` and 302-redirect to `/{locale}/{portal}/JobDetail/...`).
 */
async function getSameOrigin(
  url: string,
  origin: string,
  policy: Awaited<ReturnType<typeof readRobots>>,
  http: HttpGet,
  init: HttpRequestInit
): Promise<{ response: HttpResponse; finalUrl: string } | null> {
  let current = stripQtvc(url, origin);
  if (!current) return null;
  for (let hop = 0; hop <= 2; hop++) {
    let parsed: URL;
    try {
      parsed = new URL(current);
    } catch {
      return null;
    }
    if (parsed.origin !== origin || !allowedUrl(policy, current)) return null;
    const response = await http(current, init);
    if (response.status >= 300 && response.status < 400 && response.headers?.location) {
      const next = stripQtvc(response.headers.location, current);
      if (!next || next === current) return null;
      current = next;
      continue;
    }
    return { response, finalUrl: current };
  }
  return null;
}

/** Removes any `qtvc` parameter (forbidden by Avature robots.txt) and URL fragment. */
export function stripQtvc(rawUrl: string, baseOrigin?: string): string | null {
  let parsed: URL;
  try {
    parsed = baseOrigin ? new URL(rawUrl.trim(), baseOrigin) : new URL(rawUrl.trim());
  } catch {
    return null;
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
  for (const key of [...parsed.searchParams.keys()]) {
    if (/^qtvc/i.test(key)) parsed.searchParams.delete(key);
  }
  parsed.hash = "";
  return parsed.toString();
}

export function avatureIdFromUrl(rawUrl: string): string | null {
  const pathId = /\/JobDetail\/(?:[^/?#]+\/)?(\d{1,20})(?:[/?#]|$)/i.exec(rawUrl)?.[1];
  if (pathId) return pathId;
  const queryId = /[?&]jobId=(\d{1,20})(?:&|#|$)/i.exec(rawUrl)?.[1];
  return queryId ?? null;
}

/** Parses "20-Oct-2026", "Oct 20, 2026", "20/10/2026", or standard ISO/RFC dates. */
export function parseAvatureDate(value: string | null | undefined): string | null {
  const cleaned = text(value);
  if (!cleaned) return null;
  const dmy = /^(\d{1,2})[-\s/]([A-Za-z]{3,9})[-\s/](\d{4})$/.exec(cleaned);
  if (dmy) {
    const day = Number(dmy[1]);
    const month = MONTHS[dmy[2].toLowerCase().slice(0, 3)];
    const year = Number(dmy[3]);
    if (month !== undefined && day >= 1 && day <= 31 && year >= 2000) {
      const d = new Date(Date.UTC(year, month, day));
      if (d.getUTCDate() === day) return d.toISOString();
    }
  }
  const mdy = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(cleaned);
  if (mdy) {
    const month = MONTHS[mdy[1].toLowerCase().slice(0, 3)];
    const day = Number(mdy[2]);
    const year = Number(mdy[3]);
    if (month !== undefined && day >= 1 && day <= 31 && year >= 2000) {
      const d = new Date(Date.UTC(year, month, day));
      if (d.getUTCDate() === day) return d.toISOString();
    }
  }
  return isoDate(cleaned);
}

function xmlTag(xml: string, name: string): string | null {
  const match = new RegExp(`<${name}\\b[^>]*>([\\s\\S]*?)</${name}>`, "i").exec(xml);
  if (!match) return null;
  const inner = match[1].trim().replace(/^<!\[CDATA\[([\s\S]*?)\]\]>$/, "$1");
  return text(decodeEntities(inner));
}

export interface AvatureListingItem {
  externalId: string;
  title: string;
  applyUrl: string;
  locationText: string | null;
  publishedAt: string | null;
}

export function parseAvatureFeed(xml: string, origin: string): AvatureListingItem[] | null {
  if (!/<rss[\s>]/i.test(xml) || !/<channel[\s>]/i.test(xml)) return null;
  const items: AvatureListingItem[] = [];
  for (const chunk of xml.split(/<item[\s>]/i).slice(1)) {
    const end = chunk.search(/<\/item>/i);
    if (end < 0) continue;
    const body = chunk.slice(0, end);
    const rawLink = xmlTag(body, "link") ?? xmlTag(body, "guid");
    const title = xmlTag(body, "title");
    if (!rawLink || !title) continue;
    const cleanUrl = stripQtvc(rawLink, origin);
    if (!cleanUrl) continue;
    try {
      if (new URL(cleanUrl).origin !== origin) continue;
    } catch {
      continue;
    }
    const externalId = avatureIdFromUrl(cleanUrl);
    if (!externalId) continue;
    const rawDesc = xmlTag(body, "description");
    const descText = rawDesc ? text(htmlToText(rawDesc)) : null;
    // Some Avature feeds repeat the job title inside <description>; ignore that as a location.
    const locationText =
      descText && descText.toLowerCase() !== title.trim().toLowerCase() && descText.length <= 180
        ? descText
        : null;
    items.push({
      externalId,
      title: title.trim(),
      applyUrl: cleanUrl,
      locationText,
      publishedAt: parseAvatureDate(xmlTag(body, "pubDate"))
    });
  }
  return items;
}

export function parseAvatureSearchHtml(html: string, origin: string): AvatureListingItem[] | null {
  if (!/<html[\s>]/i.test(html) && !/<article[\s>]/i.test(html) && !/JobDetail/i.test(html)) return null;
  const items: AvatureListingItem[] = [];
  const seen = new Set<string>();
  const articleChunks = html.split(/<article\b/i).slice(1);
  const blocks = articleChunks.length > 0 ? articleChunks.map((c) => c.split(/<\/article>/i, 1)[0]) : [html];

  for (const block of blocks) {
    const linkRe = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*JobDetail[^"]*)"|'([^']*JobDetail[^']*)')[^>]*>([\s\S]*?)<\/a>/gi;
    for (const match of block.matchAll(linkRe)) {
      const rawHref = decodeEntities(match[1] ?? match[2] ?? "");
      const cleanUrl = stripQtvc(rawHref, origin);
      if (!cleanUrl) continue;
      try {
        if (new URL(cleanUrl).origin !== origin) continue;
      } catch {
        continue;
      }
      const externalId = avatureIdFromUrl(cleanUrl);
      if (!externalId || seen.has(externalId)) continue;
      const rawTitle = text(decodeEntities(match[3].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "));
      if (!rawTitle || /^(apply|ver|view|read more|postular)/i.test(rawTitle)) continue;

      const locMatch =
        /class="[^"]*(?:location|subtitle|city)[^"]*"[^>]*>([\s\S]{1,200}?)<\/(?:span|div|li|p)>/i.exec(block);
      const locText = locMatch
        ? text(decodeEntities(locMatch[1].replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "))
        : null;
      seen.add(externalId);
      items.push({
        externalId,
        title: rawTitle,
        applyUrl: cleanUrl,
        locationText: locText && locText.toLowerCase() !== rawTitle.toLowerCase() ? locText : null,
        publishedAt: null
      });
    }
  }
  return items;
}

export interface AvatureDetail {
  locations: string[];
  workplace: Workplace | null;
  publishedAt: string | null;
  companyName: string | null;
  department: string | null;
  employmentType: string | null;
  descriptionText: string | null;
}

function normalizeWorkplace(raw: string | null): Workplace | null {
  if (!raw) return null;
  const folded = raw.trim().toLowerCase();
  if (WORKPLACE_MAP[folded]) return WORKPLACE_MAP[folded];
  return workplaceFromText([raw]);
}

export function parseAvatureDetail(html: string): AvatureDetail {
  const fields = new Map<string, string[]>();
  const addField = (rawLabel: string, rawValue: string) => {
    const label = text(decodeEntities(rawLabel.replace(/<[^>]+>/g, " ")))
      ?.toLowerCase()
      .replace(/[:\s]+$/g, "");
    const value = text(decodeEntities(rawValue.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " "));
    if (!label || !value || value.length > 300) return;
    const list = fields.get(label) ?? [];
    if (!list.includes(value)) list.push(value);
    fields.set(label, list);
  };

  // Avature detail pattern 1: article__content__view__field__label + __value
  const avatureFieldRe =
    /class="[^"]*field__label[^"]*"[^>]*>([\s\S]{1,120}?)<\/div>\s*<div[^>]*class="[^"]*field__value[^"]*"[^>]*>([\s\S]{1,400}?)<\/div>/gi;
  for (const m of html.matchAll(avatureFieldRe)) addField(m[1], m[2]);

  // Avature detail pattern 2: <dt>Label</dt><dd>Value</dd>
  const dlRe = /<dt\b[^>]*>([\s\S]{1,120}?)<\/dt>\s*<dd\b[^>]*>([\s\S]{1,400}?)<\/dd>/gi;
  for (const m of html.matchAll(dlRe)) addField(m[1], m[2]);

  // Avature detail pattern 3: MultipleDataSetFieldLabel + MultipleDataSetFieldValue (e.g. Electronic Arts)
  const multiSetRe =
    /class="[^"]*MultipleDataSetFieldLabel[^"]*"[^>]*>([\s\S]{1,100}?)<\/span>\s*<span[^>]*class="[^"]*MultipleDataSetFieldValue[^"]*"[^>]*>([\s\S]{1,300}?)<\/span>/gi;
  for (const m of html.matchAll(multiSetRe)) addField(m[1], m[2]);

  // Avature detail pattern 4: <strong>Locations</strong>: Bogota - Salitre, Colombia
  const strongColonRe =
    /<strong>\s*(Locations?|Location\(s\)|Ubicaci[oó]n(?:es)?|Work\s*Mode(?:l)?|Company|Empresa)\s*<\/strong>\s*:\s*([^<\n]{2,200})/gi;
  for (const m of html.matchAll(strongColonRe)) addField(m[1], m[2]);

  // Avature detail pattern 5: label/span pairs
  const spanLabelRe =
    /<(?:span|strong|div)\b[^>]*class="[^"]*label[^"]*"[^>]*>([\s\S]{1,100}?)<\/(?:span|strong|div)>\s*<(?:span|div)\b[^>]*>([\s\S]{1,300}?)<\/(?:span|div)>/gi;
  for (const m of html.matchAll(spanLabelRe)) addField(m[1], m[2]);

  const pickAll = (pattern: RegExp): string[] => {
    const out: string[] = [];
    for (const [key, values] of fields) {
      if (pattern.test(key)) {
        for (const v of values) if (!out.includes(v)) out.push(v);
      }
    }
    return out;
  };
  const pickFirst = (pattern: RegExp): string | null => pickAll(pattern)[0] ?? null;

  const rawLocations = pickAll(/^(locations?|location\(s\)|ubicaci[oó]n(?:es)?|ciudad|city|primary location|office)$/);
  const rawCountries = pickAll(/^(country|pa[ií]s)$/);
  const locations = rawLocations
    .flatMap((entry) => entry.split(/\s*\|\s*|\s*;\s*/))
    .map((entry) => entry.trim())
    .filter(Boolean);
  if (rawCountries.length === 1 && locations.length > 0) {
    const countryName = rawCountries[0];
    for (let idx = 0; idx < locations.length; idx++) {
      if (!locations[idx].toLowerCase().includes(countryName.toLowerCase())) {
        locations[idx] = `${locations[idx]}, ${countryName}`;
      }
    }
  } else if (locations.length === 0 && rawCountries.length > 0) {
    locations.push(...rawCountries);
  }

  const workMode = pickFirst(/^(work\s*mode(?:l)?|workplace(?:\s*type)?|modalidad|remote(?:\s*status)?|arreglo laboral)$/);
  const postedRaw = pickFirst(/^(posted(?:\s*since|\s*date|\s*on)?|date\s*posted|fecha(?:\s*de\s*publicaci[oó]n)?)$/);
  const companyName = pickFirst(/^(company|empresa|organization|legal\s*entity)$/);
  const department = pickFirst(/^(studio\/department|department|category|job\s*category|area|[aá]rea|team|business\s*unit)$/);
  const employmentType = pickFirst(/^(worker\s*type|job\s*type|employment\s*type|contract\s*type|tipo\s*de\s*contrato|schedule)$/);

  // Extract main job description section while stripping scripts/nav/forms.
  let descriptionText: string | null = null;
  const descMarker = html.search(/class="[^"]*(?:article--details|job-description|section__content__results|jobDetailDescription)[^"]*"/i);
  if (descMarker >= 0) {
    const open = html.lastIndexOf("<", descMarker);
    const tagName = /^<([A-Za-z0-9]+)/.exec(html.slice(open))?.[1];
    if (tagName) {
      const inner = innerHtmlAt(html, open, tagName, 300_000);
      if (inner) descriptionText = text(htmlToText(inner));
    }
  }
  if (!descriptionText) {
    const mainMatch = /<main\b[^>]*>([\s\S]{1,300000}?)<\/main>/i.exec(html);
    if (mainMatch) descriptionText = text(htmlToText(mainMatch[1]));
  }

  return {
    locations,
    workplace: normalizeWorkplace(workMode),
    publishedAt: parseAvatureDate(postedRaw),
    companyName,
    department,
    employmentType,
    descriptionText
  };
}

export async function listAvature(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const slash = ref.indexOf("/");
  const origin = `https://${ref.slice(0, slash)}`;
  const basePath = ref.slice(slash);
  const policy = await readRobots(origin, http);

  const merged = new Map<string, AvatureListingItem>();
  let anyEndpointSucceeded = false;

  for (let i = 0; i < SEARCH_KEYWORDS.length; i++) {
    const keyword = SEARCH_KEYWORDS[i];
    const feedUrl = `${origin}${basePath}/SearchJobs/${keyword}/feed/?folderRecordsPerPage=50`;
    let parsedItems: AvatureListingItem[] | null = null;
    let feedNotFound = false;

    if (allowedUrl(policy, feedUrl)) {
      const fetched = await getSameOrigin(feedUrl, origin, policy, http, {
        accept: "application/rss+xml, application/xml, text/xml"
      });
      if (fetched && fetched.response.status === 200) {
        parsedItems = parseAvatureFeed(fetched.response.body, origin);
      } else if (fetched && fetched.response.status === 404) {
        feedNotFound = true;
      } else if (fetched && i === 0) {
        return { kind: "error", detail: `HTTP ${fetched.response.status}` };
      }
    } else if (i === 0) {
      return { kind: "error", detail: "bloqueado por robots.txt" };
    }

    if (parsedItems === null) {
      const htmlUrl = `${origin}${basePath}/SearchJobs/${keyword}?jobRecordsPerPage=50`;
      if (!allowedUrl(policy, htmlUrl)) {
        if (i === 0) return { kind: "error", detail: "bloqueado por robots.txt" };
        continue;
      }
      const fetchedHtml = await getSameOrigin(htmlUrl, origin, policy, http, { accept: "text/html" });
      if (!fetchedHtml || fetchedHtml.response.status === 404) {
        if (i === 0 && feedNotFound) {
          return { kind: "not_found", detail: "Avature respondió 404 para este portal" };
        }
        continue;
      }
      if (fetchedHtml.response.status !== 200) {
        if (i === 0) return { kind: "error", detail: `HTTP ${fetchedHtml.response.status}` };
        continue;
      }
      parsedItems = parseAvatureSearchHtml(fetchedHtml.response.body, origin);
      if (parsedItems === null && i === 0) {
        return { kind: "error", detail: "Avature devolvió forma inesperada" };
      }
    }

    if (parsedItems !== null) {
      anyEndpointSucceeded = true;
      for (const item of parsedItems) {
        const existing = merged.get(item.externalId);
        if (!existing) {
          merged.set(item.externalId, item);
        } else {
          if (!existing.locationText && item.locationText) existing.locationText = item.locationText;
          if (!existing.publishedAt && item.publishedAt) existing.publishedAt = item.publishedAt;
        }
      }
    }
  }

  if (!anyEndpointSucceeded) {
    return { kind: "error", detail: "no se pudo leer el listado de Avature" };
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let deferred = 0;
  const postings: RawAtsPosting[] = [];

  // Read newest postings first so limited probe detailBudgets always inspect fresh roles before stale ones.
  const orderedItems = [...merged.values()].sort((a, b) => {
    const ta = a.publishedAt ? Date.parse(a.publishedAt) : Number.MAX_SAFE_INTEGER;
    const tb = b.publishedAt ? Date.parse(b.publishedAt) : Number.MAX_SAFE_INTEGER;
    return tb - ta;
  });

  for (const item of orderedItems) {
    if (known.has(item.externalId)) {
      postings.push({
        externalId: item.externalId,
        title: item.title,
        applyUrl: item.applyUrl,
        locationTexts: item.locationText ? [item.locationText] : ["Colombia"],
        countryCodes: ["CO"],
        structuredCity: null,
        workplace: null,
        descriptionText: null,
        department: null,
        employmentType: null,
        publishedAt: item.publishedAt,
        validThrough: null,
        companyName: null,
        partial: true
      });
      continue;
    }

    // Never spend detailBudget on postings whose RSS pubDate is already outside the official 90-day window.
    if (options.now && item.publishedAt && directJobStaleReason(item.publishedAt, null, options.now)) {
      continue;
    }

    if (budget > 0 && allowedUrl(policy, item.applyUrl)) {
      budget--;
      const detailFetched = await getSameOrigin(item.applyUrl, origin, policy, http, { accept: "text/html" }).catch(
        () => null
      );
      if (detailFetched && detailFetched.response.status === 200) {
        const detail = parseAvatureDetail(detailFetched.response.body);
        const locationTexts =
          detail.locations.length > 0
            ? detail.locations
            : item.locationText
              ? [item.locationText]
              : [];
        postings.push({
          externalId: item.externalId,
          title: item.title,
          applyUrl: detailFetched.finalUrl,
          locationTexts,
          countryCodes: [],
          structuredCity: null,
          workplace: detail.workplace ?? workplaceFromText(locationTexts),
          descriptionText: detail.descriptionText,
          department: detail.department,
          employmentType: detail.employmentType,
          publishedAt: detail.publishedAt ?? item.publishedAt,
          validThrough: null,
          companyName: detail.companyName,
          partial: detail.descriptionText === null
        });
        continue;
      }
    }

    // Without detail HTML, only emit if the RSS/HTML listing itself carries an
    // explicit Colombia location string; otherwise defer until detailBudget refills.
    if (
      item.locationText &&
      matchColombia({ locationTexts: [item.locationText], countryCodes: [], structuredCity: null }) !== null
    ) {
      postings.push({
        externalId: item.externalId,
        title: item.title,
        applyUrl: item.applyUrl,
        locationTexts: [item.locationText],
        countryCodes: [],
        structuredCity: null,
        workplace: workplaceFromText([item.locationText]),
        descriptionText: null,
        department: null,
        employmentType: null,
        publishedAt: item.publishedAt,
        validThrough: null,
        companyName: null,
        partial: true
      });
    } else {
      deferred++;
    }
  }

  return {
    kind: "complete",
    boardTotal: merged.size,
    postings,
    ...(deferred > 0 ? { deferred } : {})
  };
}
