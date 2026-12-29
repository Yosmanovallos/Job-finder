import { z } from "zod";
import { decodeEntities, htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";
import { flightStream, objectAfter } from "../../lib/next-flight.js";

/**
 * A company's own Magneto page as its official portal — owner decision
 * (2026-10-20): only when the company's OWN site links to
 * magneto365.com/co/empresas/{slug} (discovery's site probe). Magneto's
 * other vacancies stay a job board, as today. docs/source-catalog/
 * magneto-official.md.
 *
 * No public API: the page `/co/empresas/{slug}/empleos` (allowed by
 * robots.txt; every URL with "?" is not) carries the search in its Next.js
 * flight data. The server returns only the first 20 rows and ignores the
 * paginator, so a listing is complete ONLY when every count agrees: rows ==
 * totalRows == totalHits == the company_show_slug facet == the page's
 * ItemList. A bigger company is reported as incomplete — nothing is stored
 * or closed for it until Magneto offers a feed.
 */

export const MAGNETO_REF = /^[a-z0-9](?:[a-z0-9-]{0,98}[a-z0-9])?$/;
export const MAGNETO_RETRY_PAUSE_MS = 1_200;
const ORIGIN = "https://www.magneto365.com";
const TRANSIENT_GATEWAY_STATUSES = new Set([502, 503, 504]);

const Row = z
  .object({
    id: z.number(),
    title: z.string(),
    jobSlug: z.string(),
    status: z.string().nullable().optional(),
    cities: z.array(z.string()).nullable().optional(),
    countryIds: z.array(z.number()).nullable().optional(),
    publishDate: z.string().nullable().optional(),
    expirationDate: z.string().nullable().optional(),
    isRemote: z.boolean().nullable().optional(),
    companyName: z.string().nullable().optional(),
    companySlug: z.string().nullable().optional(),
    contractOrder: z.object({ name: z.string().nullable().optional() }).partial().nullable().optional(),
    confidential: z.boolean().nullable().optional()
  })
  .passthrough();

const Search = z.object({
  totalRows: z.number(),
  totalHits: z.number(),
  counters: z.array(z.object({ field: z.string(), counts: z.array(z.object({ id: z.unknown(), total: z.number() })) })).optional(),
  rows: z.array(Row)
});

const MagnetoApiVacancies = z.array(
  z
    .object({
      id: z.number(),
      title: z.string(),
      slug: z.string()
    })
    .passthrough()
);

/** Magneto's country id for Colombia (its own config: {id: 47, country: "Colombia"}). */
const COLOMBIA_ID = 47;

export { flightStream, objectAfter };

function itemListLength(html: string): number | null {
  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const data = safeJson(match[1]) as { "@type"?: unknown; itemListElement?: unknown } | undefined;
    if (data?.["@type"] === "ItemList" && Array.isArray(data.itemListElement)) return data.itemListElement.length;
  }
  return null;
}

export type MagnetoPage = { total: number; rows: z.infer<typeof Row>[] } | { error: string };

type ParsedCompanyPage =
  | { kind: "complete"; total: number; rows: z.infer<typeof Row>[] }
  | {
      kind: "incomplete";
      total: number;
      rows: z.infer<typeof Row>[];
      apiSlugCandidates: string[];
      incompleteDetail: string;
    }
  | { error: string };

function parseCompanyPageInternal(html: string, slug: string): ParsedCompanyPage {
  const stream = flightStream(html);
  const search = Search.safeParse(objectAfter(stream, "searchResponse"));
  if (!search.success) return { error: "no se halló searchResponse en la página" };
  const filters = objectAfter(stream, "filtersApplied") as { filters?: { company_show_slug?: unknown } } | undefined;
  const slugs = filters?.filters?.company_show_slug;
  if (!Array.isArray(slugs) || !slugs.includes(slug)) return { error: "la página no está filtrada por esta empresa" };
  const { totalRows, totalHits, rows, counters } = search.data;
  const facet = counters?.find((counter) => counter.field === "company_show_slug")?.counts.find((count) => count.id === slug)?.total;
  const itemList = itemListLength(html);
  if (facet !== totalHits || itemList !== rows.length || rows.length > totalRows) {
    return {
      error: `listado incompleto: filas ${rows.length}, totalRows ${totalRows}, totalHits ${totalHits}, faceta ${facet ?? "—"}, ItemList ${itemList ?? "—"} (Magneto solo sirve 20 filas)`
    };
  }
  if (new Set(rows.map((row) => row.id)).size !== rows.length) return { error: "ids repetidos en el listado" };
  if (rows.length === totalRows) {
    return { kind: "complete", total: totalRows, rows };
  }
  const extraSlugs = rows
    .map((row) => text(row.companySlug))
    .filter((candidate): candidate is string => Boolean(candidate && candidate !== slug && MAGNETO_REF.test(candidate)));
  return {
    kind: "incomplete",
    total: totalRows,
    rows,
    apiSlugCandidates: [slug, ...new Set(extraSlugs)],
    incompleteDetail: `listado incompleto: filas ${rows.length}, totalRows ${totalRows}, totalHits ${totalHits}, faceta ${facet ?? "—"}, ItemList ${itemList ?? "—"} (Magneto solo sirve 20 filas)`
  };
}

/** Reads one company listing page; anything short of matching counts is an error. */
export function parseCompanyPage(html: string, slug: string): MagnetoPage {
  const parsed = parseCompanyPageInternal(html, slug);
  if ("error" in parsed) return parsed;
  if (parsed.kind === "incomplete") return { error: parsed.incompleteDetail };
  return { total: parsed.total, rows: parsed.rows };
}

export interface MagnetoJobDetail {
  description: string | null;
  publishedAt: string | null;
  validThrough: string | null;
  employmentType: string | null;
  companyName: string | null;
  cities: string[];
  countryCodes: string[];
}

function stringList(value: unknown): string[] {
  if (typeof value === "string") {
    const trimmed = text(value);
    return trimmed ? [trimmed] : [];
  }
  if (Array.isArray(value)) {
    return value.map((item) => (typeof item === "string" ? text(item) : null)).filter((v): v is string => v !== null);
  }
  return [];
}

function normalizeCountryCode(value: string): string | null {
  const cleaned = text(value);
  if (!cleaned) return null;
  if (/^colombia$/i.test(cleaned) || /^co$/i.test(cleaned)) return "CO";
  if (/^[A-Za-z]{2}$/.test(cleaned)) return cleaned.toUpperCase();
  return cleaned.toUpperCase();
}

/** JobPosting detail fields from a posting page's JSON-LD. */
export function magnetoDetail(html: string): MagnetoJobDetail | null {
  for (const match of html.matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/g)) {
    const data = safeJson(match[1]) as
      | {
          "@type"?: unknown;
          description?: unknown;
          datePosted?: unknown;
          validThrough?: unknown;
          employmentType?: unknown;
          hiringOrganization?: { name?: unknown } | null;
          jobLocation?: unknown;
        }
      | undefined;
    if (data?.["@type"] !== "JobPosting") continue;
    const description = typeof data.description === "string" ? htmlToText(decodeEntities(data.description)) || null : null;
    const cities: string[] = [];
    const seenCities = new Set<string>();
    const countryCodes: string[] = [];
    const seenCodes = new Set<string>();
    const locations = Array.isArray(data.jobLocation) ? data.jobLocation : data.jobLocation ? [data.jobLocation] : [];
    for (const loc of locations) {
      if (!loc || typeof loc !== "object") continue;
      const address = (loc as { address?: Record<string, unknown> }).address;
      if (!address || typeof address !== "object") continue;
      for (const city of stringList(address.addressLocality)) {
        const key = city.toLowerCase();
        if (!seenCities.has(key)) {
          seenCities.add(key);
          cities.push(city);
        }
      }
      const rawCountry = address.addressCountry;
      const countryValues =
        rawCountry && typeof rawCountry === "object" && "name" in rawCountry
          ? stringList((rawCountry as { name?: unknown }).name)
          : stringList(rawCountry);
      for (const c of countryValues) {
        const code = normalizeCountryCode(c);
        if (code && !seenCodes.has(code)) {
          seenCodes.add(code);
          countryCodes.push(code);
        }
      }
    }
    return {
      description,
      publishedAt: typeof data.datePosted === "string" ? isoDate(data.datePosted) : null,
      validThrough: typeof data.validThrough === "string" ? isoDate(data.validThrough) : null,
      employmentType: typeof data.employmentType === "string" ? text(data.employmentType) : null,
      companyName: typeof data.hiringOrganization?.name === "string" ? text(data.hiringOrganization.name) : null,
      cities,
      countryCodes
    };
  }
  return null;
}

/** JobPosting description from a posting page's JSON-LD. */
export function magnetoDescription(html: string): string | null {
  return magnetoDetail(html)?.description ?? null;
}

type MagnetoApiRow = z.infer<typeof MagnetoApiVacancies>[number];

async function fetchApiRows(
  candidates: string[],
  expectedTotal: number,
  htmlRowIds: number[],
  http: HttpGet
): Promise<{ rows: MagnetoApiRow[]; exact: boolean } | null> {
  let fallback: MagnetoApiRow[] | null = null;
  for (const candidate of candidates) {
    const resp = await http(`https://api.magneto365.com/jobs/v1/vacancies/${candidate}`, {
      accept: "application/json"
    }).catch(() => null);
    if (!resp || resp.status !== 200) continue;
    const parsed = MagnetoApiVacancies.safeParse(safeJson(resp.body));
    if (!parsed.success) continue;
    const rows = parsed.data;
    const ids = new Set(rows.map((r) => r.id));
    if (ids.size !== rows.length) continue;
    if (!htmlRowIds.every((id) => ids.has(id))) continue;
    if (rows.length === expectedTotal) return { rows, exact: true };
    if (rows.length > htmlRowIds.length && (!fallback || rows.length > fallback.length)) {
      fallback = rows;
    }
  }
  return fallback ? { rows: fallback, exact: false } : null;
}

export async function listMagneto(ref: string, http: HttpGet, options: ListOptions): Promise<BoardListing> {
  const robots = await readRobots(ORIGIN, http);
  const url = `${ORIGIN}/co/empresas/${ref}/empleos`;
  if (!allowedUrl(robots, url)) return { kind: "error", detail: "robots.txt no permite la página de la empresa" };
  const retryPauseMs = options.retryPauseMs ?? MAGNETO_RETRY_PAUSE_MS;
  let response;
  try {
    response = await http(url, { accept: "text/html" });
  } catch (firstErr) {
    if (retryPauseMs > 0) await new Promise((resolve) => setTimeout(resolve, retryPauseMs));
    response = await http(url, { accept: "text/html" }).catch(() => {
      throw firstErr;
    });
  }
  if (TRANSIENT_GATEWAY_STATUSES.has(response.status)) {
    if (retryPauseMs > 0) await new Promise((resolve) => setTimeout(resolve, retryPauseMs));
    response = await http(url, { accept: "text/html" });
  }
  // Magneto answers 500 (not 404) for a company that doesn't exist: never proof of anything.
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };
  const page = parseCompanyPageInternal(response.body, ref);
  if ("error" in page) return { kind: "error", detail: page.error };

  let extraApiRows: MagnetoApiRow[] = [];
  let partialBoard = false;
  if (page.kind === "incomplete") {
    const apiResult = await fetchApiRows(
      page.apiSlugCandidates,
      page.total,
      page.rows.map((r) => r.id),
      http
    );
    if (apiResult) {
      const htmlIds = new Set(page.rows.map((r) => r.id));
      extraApiRows = apiResult.rows.filter((row) => !htmlIds.has(row.id));
      partialBoard = !apiResult.exact;
    } else {
      // ADR 0018: store the verified 20 newest SSR rows without closing unseen rows beyond page 1.
      partialBoard = true;
    }
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  let deferred = 0;
  const postings: RawAtsPosting[] = [];

  for (const row of page.rows) {
    if (!/^[a-z0-9-]{1,200}$/.test(row.jobSlug) || row.status !== "published") continue;
    const cities = (row.cities ?? []).map((city) => city.trim()).filter(Boolean);
    const posting: RawAtsPosting = {
      externalId: String(row.id),
      title: row.title.trim(),
      applyUrl: `${ORIGIN}/co/empresas/${ref}/empleos/${row.jobSlug}`,
      locationTexts: cities,
      countryCodes: row.countryIds?.length ? row.countryIds.map((id) => (id === COLOMBIA_ID ? "CO" : `MAGNETO-${id}`)) : [],
      structuredCity: cities.length === 1 ? cities[0] : null,
      // isRemote is never evidence: false does not mean on-site, and true is
      // Magneto's "Remoto / híbrido en: {ciudad}" checkbox — remote OR hybrid,
      // also ticked on on-site postings (see sources/magneto-catalog.ts).
      workplace: null,
      descriptionText: null,
      department: null,
      employmentType: text(row.contractOrder?.name),
      publishedAt: isoDate(row.publishDate),
      validThrough: isoDate(row.expirationDate),
      companyName: row.confidential ? null : text(row.companyName),
      partial: true
    };
    if (known.has(posting.externalId) || !allowedUrl(robots, posting.applyUrl)) {
      postings.push(posting);
      continue;
    }
    if (budget <= 0) {
      deferred++;
      continue;
    }
    budget--;
    const detailResp = await http(posting.applyUrl, { accept: "text/html" }).catch(() => null);
    const detail = detailResp?.status === 200 ? magnetoDetail(detailResp.body) : null;
    postings.push({
      ...posting,
      descriptionText: detail?.description ?? null,
      publishedAt: posting.publishedAt ?? detail?.publishedAt ?? null,
      validThrough: posting.validThrough ?? detail?.validThrough ?? null,
      employmentType: posting.employmentType ?? detail?.employmentType ?? null,
      companyName: row.confidential ? null : (posting.companyName ?? detail?.companyName ?? null),
      partial: (detail?.description ?? null) === null
    });
  }

  for (const apiRow of extraApiRows) {
    if (!/^[a-z0-9-]{1,200}$/.test(apiRow.slug)) continue;
    const externalId = String(apiRow.id);
    const applyUrl = `${ORIGIN}/co/empresas/${ref}/empleos/${apiRow.slug}`;
    if (known.has(externalId)) {
      // Previously fetched full row from this /co/ company board: keep it alive without overwriting stored detail/city.
      postings.push({
        externalId,
        title: apiRow.title.trim(),
        applyUrl,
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
    if (!allowedUrl(robots, applyUrl) || budget <= 0) {
      deferred++;
      continue;
    }
    budget--;
    const detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
    const detail = detailResp?.status === 200 ? magnetoDetail(detailResp.body) : null;
    if (!detail) {
      deferred++;
      continue;
    }
    postings.push({
      externalId,
      title: apiRow.title.trim(),
      applyUrl,
      locationTexts: detail.cities,
      countryCodes: detail.countryCodes,
      structuredCity: detail.cities.length === 1 ? detail.cities[0] : null,
      workplace: null,
      descriptionText: detail.description,
      department: null,
      employmentType: detail.employmentType,
      publishedAt: detail.publishedAt,
      validThrough: detail.validThrough,
      companyName: detail.companyName,
      partial: detail.description === null
    });
  }

  return {
    kind: "complete",
    boardTotal: page.total,
    postings,
    deferred,
    ...(partialBoard ? { partialBoard: true } : {})
  };
}
