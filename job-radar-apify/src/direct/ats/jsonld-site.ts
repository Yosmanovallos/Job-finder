import { normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { parseRobots, type RobotsPolicy } from "../discovery/robots.js";
import { ALLOW_ALL, DISALLOW_ALL } from "../discovery/robots.js";
import { decodeEntities, htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl } from "./site.js";

/**
 * Generic official corporate career portals publishing structured
 * `Schema.org/JobPosting` JSON-LD directly on their careers page or on
 * detail pages discovered via same-origin links and XML sitemaps
 * (AGENTS.md §Source priority: structured feed/sitemap -> HTML + JSON-LD).
 *
 * - ats_ref = `{host}[/{seg1}[/{seg2}]]` (never an IP literal or port).
 * - RFC 9309 `robots.txt` is checked on every read; `Sitemap:` directives on
 *   the same origin are harvested automatically.
 * - Strictly bounded: at most 3 sitemap XML fetches and 200 candidate URLs per
 *   board read; detail page fetches are capped by `options.detailBudget`.
 */

export const JSONLD_SITE_REF =
  /^(?!\d+\.\d+\.\d+\.\d+(\/|$))[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)+(?:\/[A-Za-z0-9_-]{1,80}){0,2}$/;

const MAX_SITEMAP_FETCHES = 3;
const MAX_CANDIDATE_URLS = 200;
const SITEMAP_STALE_MS = 45 * 86_400_000;

const JOB_URL_PATH_RE =
  /\/(?:jobs?|careers?|vacantes?|empleos?|ofertas?(?:[-_]empleo)?|oportunidades?|convocatorias?|posicion(?:es)?|openings?)\/[A-Za-z0-9][A-Za-z0-9._/-]{1,140}$/i;

const JOB_SITEMAP_HINT_RE = /job|career|vacan|emple|ofert|oportunid|posicion|opening/i;

const EMPLOYMENT_TYPES: Record<string, string> = {
  FULL_TIME: "Tiempo completo",
  PART_TIME: "Medio tiempo",
  CONTRACTOR: "Contrato",
  TEMPORARY: "Temporal",
  INTERN: "Prácticas",
  VOLUNTEER: "Voluntariado",
  PER_DIEM: "Por día"
};

export function splitJsonLdSiteRef(ref: string): { origin: string; entryPath: string } {
  const slash = ref.indexOf("/");
  if (slash < 0) return { origin: `https://${ref}`, entryPath: "/" };
  return {
    origin: `https://${ref.slice(0, slash)}`,
    entryPath: `${ref.slice(slash)}/`
  };
}

async function readRobotsAndSitemaps(
  origin: string,
  http: HttpGet
): Promise<{ policy: RobotsPolicy; sitemaps: string[] }> {
  try {
    const response = await http(`${origin}/robots.txt`, { accept: "text/plain" });
    if (response.status === 200) {
      const sitemaps: string[] = [];
      for (const line of response.body.split(/\r?\n/)) {
        const m = /^\s*Sitemap\s*:\s*(\S+)/i.exec(line);
        if (!m) continue;
        try {
          const u = new URL(m[1].trim());
          if (u.origin === origin && !sitemaps.includes(u.toString())) {
            sitemaps.push(u.toString());
          }
        } catch {
          // ignore malformed sitemap directive
        }
      }
      return { policy: parseRobots(response.body), sitemaps: sitemaps.slice(0, MAX_SITEMAP_FETCHES) };
    }
    if (response.status >= 400 && response.status < 500) {
      return { policy: ALLOW_ALL, sitemaps: [] };
    }
    return { policy: DISALLOW_ALL, sitemaps: [] };
  } catch {
    return { policy: DISALLOW_ALL, sitemaps: [] };
  }
}

export function externalIdFromJobUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  const cleanPath = parsed.pathname.replace(/\/+$/, "") || "/";
  return cleanPath.slice(0, 120);
}

function isJobPostingType(rawType: unknown): boolean {
  if (typeof rawType === "string") return rawType.trim() === "JobPosting";
  if (Array.isArray(rawType)) return rawType.some((t) => typeof t === "string" && t.trim() === "JobPosting");
  return false;
}

function collectJobPostingNodes(root: unknown, out: Record<string, unknown>[]): void {
  if (!root || typeof root !== "object") return;
  if (Array.isArray(root)) {
    for (const item of root) collectJobPostingNodes(item, out);
    return;
  }
  const obj = root as Record<string, unknown>;
  if (isJobPostingType(obj["@type"])) {
    out.push(obj);
    return;
  }
  if (Array.isArray(obj["@graph"])) {
    collectJobPostingNodes(obj["@graph"], out);
  }
  if (Array.isArray(obj.itemListElement)) {
    for (const el of obj.itemListElement) {
      if (el && typeof el === "object") {
        const item = (el as Record<string, unknown>).item ?? el;
        collectJobPostingNodes(item, out);
      }
    }
  }
}

function stringProp(value: unknown): string | null {
  return typeof value === "string" ? text(decodeEntities(value)) : null;
}

function hasPhysicalAddress(jobLocation: unknown): boolean {
  const list = Array.isArray(jobLocation) ? jobLocation : [jobLocation];
  for (const entry of list) {
    if (!entry || typeof entry !== "object") continue;
    const addr = (entry as Record<string, unknown>).address;
    if (!addr || typeof addr !== "object") continue;
    const a = addr as Record<string, unknown>;
    if ([a.addressLocality, a.addressRegion, a.streetAddress, a.postalCode].some((v) => Boolean(stringProp(v)))) {
      return true;
    }
  }
  return false;
}

function resolveCountryString(raw: unknown): string | null {
  if (typeof raw === "string") return stringProp(raw);
  if (raw && typeof raw === "object") {
    return stringProp((raw as Record<string, unknown>).name) ?? stringProp((raw as Record<string, unknown>).addressCountry);
  }
  return null;
}

function mapJobPostingNode(node: Record<string, unknown>, pageUrl: string, origin: string): RawAtsPosting | null {
  const title = stringProp(node.title) ?? stringProp(node.name);
  if (!title) return null;

  let applyUrl = pageUrl;
  for (const candidate of [node.url, node.directApplyUrl]) {
    const raw = stringProp(candidate);
    if (!raw) continue;
    try {
      const resolved = new URL(raw, pageUrl);
      if (resolved.protocol === "https:" || resolved.protocol === "http:") {
        resolved.hash = "";
        applyUrl = resolved.toString();
        break;
      }
    } catch {
      // keep pageUrl
    }
  }

  let explicitId: string | null = null;
  const rawIdent = node.identifier;
  if (typeof rawIdent === "string" || typeof rawIdent === "number") {
    explicitId = text(String(rawIdent));
  } else if (rawIdent && typeof rawIdent === "object") {
    const val = (rawIdent as Record<string, unknown>).value;
    if (typeof val === "string" || typeof val === "number") explicitId = text(String(val));
  }
  const externalId =
    explicitId && /^[A-Za-z0-9._/-]{1,100}$/.test(explicitId)
      ? explicitId
      : applyUrl.startsWith(origin)
        ? externalIdFromJobUrl(applyUrl)
        : externalIdFromJobUrl(pageUrl);

  const locationTexts: string[] = [];
  const countryCodes: string[] = [];
  let structuredCity: string | null = null;

  const places = Array.isArray(node.jobLocation) ? node.jobLocation : node.jobLocation ? [node.jobLocation] : [];
  for (const place of places) {
    if (typeof place === "string") {
      const cleaned = stringProp(place);
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
      continue;
    }
    if (!place || typeof place !== "object") continue;
    const addr = (place as Record<string, unknown>).address;
    if (typeof addr === "string") {
      const cleaned = stringProp(addr);
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
      continue;
    }
    if (!addr || typeof addr !== "object") continue;
    const a = addr as Record<string, unknown>;
    const locality = stringProp(a.addressLocality);
    const region = stringProp(a.addressRegion);
    const rawCountry = resolveCountryString(a.addressCountry);
    const parts = [locality, region, rawCountry].filter((v): v is string => v !== null);
    if (parts.length > 0) {
      const joined = parts.join(", ");
      if (!locationTexts.includes(joined)) locationTexts.push(joined);
    }
    if (rawCountry) {
      const norm = normalizeCountryCode(rawCountry);
      if (norm === "CO") {
        if (!countryCodes.includes("CO")) countryCodes.push("CO");
        structuredCity ??= locality;
      } else if (/^[A-Z]{2,3}$/.test(norm)) {
        if (!countryCodes.includes(norm)) countryCodes.push(norm);
      }
    }
  }

  // Same strict TELECOMMUTE rule as src/lib/job-posting-jsonld.ts:
  // TELECOMMUTE means 100% remote only when no physical jobLocation is stated.
  const locTypes = Array.isArray(node.jobLocationType) ? node.jobLocationType : [node.jobLocationType];
  const hasTelecommute = locTypes.some(
    (v) => typeof v === "string" && v.trim().toUpperCase() === "TELECOMMUTE"
  );
  const fullyRemote = hasTelecommute && !hasPhysicalAddress(node.jobLocation);

  const appReqs = Array.isArray(node.applicantLocationRequirements)
    ? node.applicantLocationRequirements
    : node.applicantLocationRequirements
      ? [node.applicantLocationRequirements]
      : [];
  for (const req of appReqs) {
    const countryStr = resolveCountryString(req);
    if (!countryStr) continue;
    const norm = normalizeCountryCode(countryStr);
    if (norm === "CO") {
      if (!countryCodes.includes("CO")) countryCodes.push("CO");
      if (fullyRemote && !locationTexts.includes("Remote - Colombia")) {
        locationTexts.push("Remote - Colombia");
      }
    } else if (/^[A-Z]{2,3}$/.test(norm) && !countryCodes.includes(norm)) {
      countryCodes.push(norm);
    }
  }

  let workplace: Workplace | null = fullyRemote ? "remote" : workplaceFromText(locationTexts);
  if (!workplace && typeof node.jobLocationType === "string") {
    workplace = workplaceFromText([node.jobLocationType]);
  }

  const rawDesc = typeof node.description === "string" ? decodeEntities(node.description) : null;
  const descriptionText = rawDesc ? text(htmlToText(rawDesc)) : null;

  let employmentType: string | null = null;
  const rawEmp = Array.isArray(node.employmentType) ? node.employmentType[0] : node.employmentType;
  if (typeof rawEmp === "string") {
    const key = rawEmp.trim().toUpperCase().replace(/[\s-]+/g, "_");
    employmentType = EMPLOYMENT_TYPES[key] ?? stringProp(rawEmp);
  }

  const org = node.hiringOrganization;
  const companyName =
    org && typeof org === "object" ? stringProp((org as Record<string, unknown>).name) : stringProp(org);

  return {
    externalId,
    title,
    applyUrl,
    locationTexts,
    countryCodes,
    structuredCity,
    workplace,
    descriptionText,
    department: stringProp(node.occupationalCategory) ?? stringProp(node.industry),
    employmentType,
    publishedAt: isoDate(stringProp(node.datePosted)),
    validThrough: isoDate(stringProp(node.validThrough)),
    companyName,
    partial: descriptionText === null
  };
}

function escapeControlCharsInJsonStrings(raw: string): string {
  let out = "";
  let inString = false;
  let escaped = false;
  for (let i = 0; i < raw.length; i++) {
    const ch = raw[i];
    if (inString) {
      if (escaped) {
        escaped = false;
        out += ch;
        continue;
      }
      if (ch === "\\") {
        escaped = true;
        out += ch;
        continue;
      }
      if (ch === '"') {
        inString = false;
        out += ch;
        continue;
      }
      const code = ch.charCodeAt(0);
      if (code < 0x20) {
        out += ch === "\n" ? "\\n" : ch === "\r" ? "\\r" : ch === "\t" ? "\\t" : " ";
        continue;
      }
      out += ch;
    } else {
      if (ch === '"') inString = true;
      out += ch;
    }
  }
  return out;
}

export function extractJsonLdPostingsFromHtml(html: string, pageUrl: string, origin: string): RawAtsPosting[] {
  const scriptRe = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]{1,400000}?)<\/script>/gi;
  const nodes: Record<string, unknown>[] = [];
  for (const match of html.matchAll(scriptRe)) {
    const raw = match[1].trim();
    const parsed = safeJson(raw) ?? safeJson(escapeControlCharsInJsonStrings(raw));
    if (parsed) collectJobPostingNodes(parsed, nodes);
  }
  const byId = new Map<string, RawAtsPosting>();
  for (const node of nodes) {
    const mapped = mapJobPostingNode(node, pageUrl, origin);
    if (mapped && !byId.has(mapped.externalId)) {
      byId.set(mapped.externalId, mapped);
    }
  }
  return [...byId.values()];
}

export function parseSitemapJobUrls(
  xml: string,
  origin: string,
  nowMs = Date.now()
): { jobUrls: string[]; childSitemaps: string[] } {
  const jobUrls: string[] = [];
  const childSitemaps: string[] = [];

  if (/<sitemapindex[\s>]/i.test(xml)) {
    for (const chunk of xml.split(/<sitemap[\s>]/i).slice(1)) {
      const end = chunk.search(/<\/sitemap>/i);
      const body = end >= 0 ? chunk.slice(0, end) : chunk;
      const loc = /<loc>\s*([\s\S]*?)\s*<\/loc>/i.exec(body)?.[1];
      if (!loc) continue;
      try {
        const u = new URL(decodeEntities(loc.trim()));
        if (u.origin === origin && !childSitemaps.includes(u.toString())) {
          childSitemaps.push(u.toString());
        }
      } catch {
        // ignore invalid URL
      }
    }
    childSitemaps.sort((a, b) => Number(JOB_SITEMAP_HINT_RE.test(b)) - Number(JOB_SITEMAP_HINT_RE.test(a)));
    return { jobUrls, childSitemaps };
  }

  if (!/<urlset[\s>]/i.test(xml)) return { jobUrls, childSitemaps };

  for (const chunk of xml.split(/<url[\s>]/i).slice(1)) {
    const end = chunk.search(/<\/url>/i);
    const body = end >= 0 ? chunk.slice(0, end) : chunk;
    const loc = /<loc>\s*([\s\S]*?)\s*<\/loc>/i.exec(body)?.[1];
    if (!loc) continue;
    let parsed: URL;
    try {
      parsed = new URL(decodeEntities(loc.trim()));
    } catch {
      continue;
    }
    if (parsed.origin !== origin || !JOB_URL_PATH_RE.test(parsed.pathname)) continue;

    const lastmodRaw = /<lastmod>\s*([\s\S]*?)\s*<\/lastmod>/i.exec(body)?.[1];
    if (lastmodRaw) {
      const ts = Date.parse(decodeEntities(lastmodRaw.trim()));
      if (Number.isFinite(ts) && nowMs - ts > SITEMAP_STALE_MS) continue;
    }
    parsed.hash = "";
    const normalized = parsed.toString();
    if (!jobUrls.includes(normalized)) {
      jobUrls.push(normalized);
      if (jobUrls.length >= MAX_CANDIDATE_URLS) break;
    }
  }
  return { jobUrls, childSitemaps };
}

function extractSameOriginJobLinks(html: string, baseUrl: string, origin: string, entryPathname: string): string[] {
  const out: string[] = [];
  const hrefRe = /<a\b[^>]*\bhref\s*=\s*(?:"([^"]*)"|'([^']*)')/gi;
  const cleanEntry = entryPathname.replace(/\/+$/, "");
  for (const match of html.matchAll(hrefRe)) {
    const raw = decodeEntities(match[1] ?? match[2] ?? "").trim();
    if (!raw || /^(javascript|mailto|tel|data|#):?/i.test(raw)) continue;
    let parsed: URL;
    try {
      parsed = new URL(raw, baseUrl);
    } catch {
      continue;
    }
    if (parsed.origin !== origin) continue;
    const cleanPath = parsed.pathname.replace(/\/+$/, "");
    if (cleanPath === cleanEntry) continue;
    const underEntry = cleanEntry.length > 1 && cleanPath.startsWith(`${cleanEntry}/`);
    if (!underEntry && !JOB_URL_PATH_RE.test(cleanPath)) continue;
    parsed.hash = "";
    const normalized = parsed.toString();
    if (!out.includes(normalized)) {
      out.push(normalized);
      if (out.length >= MAX_CANDIDATE_URLS) break;
    }
  }
  return out;
}

export async function listJsonLdSite(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const { origin, entryPath } = splitJsonLdSiteRef(ref);
  const entryUrl = `${origin}${entryPath}`;
  const { policy, sitemaps } = await readRobotsAndSitemaps(origin, http);

  if (!allowedUrl(policy, entryUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const entryResp = await http(entryUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (entryResp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: entryResp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: entryResp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (entryResp.status === 404) {
    return { kind: "not_found", detail: "el portal corporativo respondió 404" };
  }
  if (entryResp.status !== 200) {
    return { kind: "error", detail: `HTTP ${entryResp.status}` };
  }

  // Layer 1: inline JobPosting JSON-LD directly on the entry careers page.
  const inlinePostings = extractJsonLdPostingsFromHtml(entryResp.body, entryUrl, origin);
  if (inlinePostings.length > 0) {
    return {
      kind: "complete",
      boardTotal: inlinePostings.length,
      postings: inlinePostings,
      etag: entryResp.headers?.etag ?? null,
      lastModified: entryResp.headers?.["last-modified"] ?? null
    };
  }

  // Layer 2: same-origin job detail links from the entry page + XML sitemaps.
  const candidateUrls: string[] = extractSameOriginJobLinks(
    entryResp.body,
    entryUrl,
    origin,
    new URL(entryUrl).pathname
  );

  const sitemapQueue = sitemaps.length > 0 ? [...sitemaps] : [`${origin}/sitemap.xml`];
  let fetchedSitemaps = 0;
  while (sitemapQueue.length > 0 && fetchedSitemaps < MAX_SITEMAP_FETCHES && candidateUrls.length < MAX_CANDIDATE_URLS) {
    const smUrl = sitemapQueue.shift()!;
    if (!allowedUrl(policy, smUrl)) continue;
    fetchedSitemaps++;
    const smResp = await http(smUrl, { accept: "application/xml, text/xml" }).catch(() => null);
    if (!smResp || smResp.status !== 200) continue;
    const { jobUrls, childSitemaps } = parseSitemapJobUrls(smResp.body, origin);
    for (const u of jobUrls) {
      if (!candidateUrls.includes(u)) {
        candidateUrls.push(u);
        if (candidateUrls.length >= MAX_CANDIDATE_URLS) break;
      }
    }
    for (const child of childSitemaps) {
      if (!sitemapQueue.includes(child) && fetchedSitemaps + sitemapQueue.length < MAX_SITEMAP_FETCHES + 2) {
        sitemapQueue.push(child);
      }
    }
  }

  if (candidateUrls.length === 0) {
    return {
      kind: "complete",
      boardTotal: 0,
      postings: []
    };
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let deferred = 0;
  const postings: RawAtsPosting[] = [];
  const seenIds = new Set<string>();

  for (const detailUrl of candidateUrls) {
    const urlId = externalIdFromJobUrl(detailUrl);
    if (seenIds.has(urlId)) continue;

    if (known.has(urlId)) {
      seenIds.add(urlId);
      postings.push({
        externalId: urlId,
        title: urlId.split("/").pop() ?? urlId,
        applyUrl: detailUrl,
        locationTexts: ["Colombia"],
        countryCodes: ["CO"],
        structuredCity: null,
        workplace: null,
        descriptionText: null,
        department: null,
        employmentType: null,
        publishedAt: null,
        validThrough: null,
        companyName: null,
        partial: true
      });
      continue;
    }

    if (!allowedUrl(policy, detailUrl)) continue;
    if (budget <= 0) {
      deferred++;
      continue;
    }
    budget--;
    const detailResp = await http(detailUrl, { accept: "text/html" }).catch(() => null);
    if (!detailResp || detailResp.status === 404 || detailResp.status === 410) continue;
    if (detailResp.status !== 200) {
      deferred++;
      continue;
    }
    const extracted = extractJsonLdPostingsFromHtml(detailResp.body, detailUrl, origin);
    for (const posting of extracted) {
      if (!seenIds.has(posting.externalId)) {
        seenIds.add(posting.externalId);
        postings.push(posting);
      }
    }
  }

  return {
    kind: "complete",
    boardTotal: postings.length + deferred,
    postings,
    ...(deferred > 0 ? { deferred } : {})
  };
}
