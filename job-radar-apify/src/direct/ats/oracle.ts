import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { ALLOW_ALL, isAllowed, parseRobots, type RobotsPolicy } from "../discovery/robots.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";

/**
 * Oracle Recruiting Cloud / Oracle HCM Candidate Experience
 * (docs/source-catalog/oracle-recruiting-cloud.md).
 *
 * - ats_ref = `{host}/{siteNumber}` on `*.oraclecloud.com`
 *   (e.g. `hbcp.fa.us2.oraclecloud.com/CX_1`, `eeho.fa.us2.oraclecloud.com/CX_45001`).
 * - RFC 9309 robots.txt check: 200 parsed, 404/410 = allow all, 401/403/429/5xx = fail closed
 *   (never treats WAF 403 on robots.txt as implicit permission).
 * - Small boards (<= 100 requisitions, e.g. Colombian utilities/insurers) are paged directly
 *   so city-only Colombian locations without a country facet are never missed.
 * - Large global boards (> 100 requisitions) discover the tenant-specific Colombia
 *   `locationId` via `facetsList=LOCATIONS` and page that exact location subset.
 */

export const ORACLE_REF =
  /^(?!\d+\.\d+\.\d+\.\d+\/)([a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)*\.oraclecloud\.com)\/([A-Za-z0-9_-]{1,60})$/;

const PAGE_SIZE = 50;
const MAX_PAGES = 10;

const OracleSecondaryLocation = z
  .object({
    Name: z.string().nullable().optional(),
    CountryCode: z.string().nullable().optional()
  })
  .passthrough();

const OracleReqItem = z
  .object({
    Id: z.union([z.string(), z.number()]),
    Title: z.string(),
    PrimaryLocation: z.string().nullable().optional(),
    PrimaryLocationCountry: z.string().nullable().optional(),
    PostedDate: z.string().nullable().optional(),
    WorkplaceType: z.string().nullable().optional(),
    WorkplaceTypeCode: z.string().nullable().optional(),
    ShortDescriptionStr: z.string().nullable().optional(),
    JobFamily: z.string().nullable().optional(),
    Category: z.string().nullable().optional(),
    JobFunction: z.string().nullable().optional(),
    secondaryLocations: z.array(OracleSecondaryLocation).nullable().optional()
  })
  .passthrough();

const OracleFacet = z
  .object({
    Id: z.union([z.string(), z.number()]),
    Name: z.string().nullable().optional(),
    TotalCount: z.number().nullable().optional()
  })
  .passthrough();

const OracleSearchEnvelope = z
  .object({
    items: z.array(
      z
        .object({
          TotalJobsCount: z.number(),
          requisitionList: z.array(OracleReqItem).nullable().optional(),
          locationsFacet: z.array(OracleFacet).nullable().optional()
        })
        .passthrough()
    )
  })
  .passthrough();

const OracleDetailEnvelope = z
  .object({
    items: z.array(
      z
        .object({
          ExternalDescriptionStr: z.string().nullable().optional(),
          ExternalResponsibilitiesStr: z.string().nullable().optional(),
          ExternalQualificationsStr: z.string().nullable().optional(),
          ExternalPostedStartDate: z.string().nullable().optional(),
          ExternalPostedEndDate: z.string().nullable().optional(),
          JobSchedule: z.string().nullable().optional(),
          ContractType: z.string().nullable().optional(),
          Department: z.string().nullable().optional(),
          JobFamily: z.string().nullable().optional(),
          Category: z.string().nullable().optional()
        })
        .passthrough()
    )
  })
  .passthrough();

async function readOracleRobots(
  origin: string,
  http: HttpGet
): Promise<{ ok: true; policy: RobotsPolicy } | { ok: false; detail: string }> {
  try {
    const resp = await http(`${origin}/robots.txt`, { accept: "text/plain" });
    if (resp.status === 200) return { ok: true, policy: parseRobots(resp.body) };
    if (resp.status === 404 || resp.status === 410) return { ok: true, policy: ALLOW_ALL };
    return { ok: false, detail: `robots.txt respondió HTTP ${resp.status}` };
  } catch {
    return { ok: false, detail: "no se pudo verificar robots.txt" };
  }
}

function mapOracleRequisition(origin: string, site: string, req: z.infer<typeof OracleReqItem>): RawAtsPosting {
  const externalId = String(req.Id);
  const secondary = req.secondaryLocations ?? [];
  const locationTexts = [req.PrimaryLocation, ...secondary.map((s) => s.Name)]
    .map(text)
    .filter((v): v is string => v !== null);

  const rawCountries = [req.PrimaryLocationCountry, ...secondary.map((s) => s.CountryCode)];
  const parsedCodes = rawCountries
    .map((c) => (text(c) ? normalizeCountryCode(c!) : ""))
    .filter((c) => /^[A-Z]{2,3}$/.test(c));
  const hasColombia = parsedCodes.includes("CO");
  const allHaveCountry = rawCountries.length > 0 && parsedCodes.length === rawCountries.length;
  const countryCodes = hasColombia
    ? [...new Set(["CO", ...parsedCodes])]
    : allHaveCountry
      ? [...new Set(parsedCodes)]
      : [];

  const shortDesc = req.ShortDescriptionStr ? text(htmlToText(req.ShortDescriptionStr)) : null;

  return {
    externalId,
    title: req.Title.trim(),
    applyUrl: `${origin}/hcmUI/CandidateExperience/en/sites/${site}/job/${encodeURIComponent(externalId)}`,
    locationTexts,
    countryCodes,
    structuredCity: null,
    workplace: workplaceFromText(
      [req.WorkplaceType, req.WorkplaceTypeCode].filter((v): v is string => Boolean(v))
    ),
    descriptionText: shortDesc,
    department: text(req.Category) ?? text(req.JobFamily) ?? text(req.JobFunction),
    employmentType: null,
    publishedAt: isoDate(req.PostedDate),
    validThrough: null,
    companyName: null,
    partial: true
  };
}

function findColombiaFacetId(facets: z.infer<typeof OracleFacet>[] | null | undefined): string | null {
  for (const facet of facets ?? []) {
    const name = text(facet.Name);
    if (!name) continue;
    const folded = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (folded === "colombia") {
      const id = String(facet.Id).trim();
      if (/^[A-Za-z0-9_-]{1,40}$/.test(id)) return id;
    }
  }
  return null;
}

export async function listOracle(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const match = ORACLE_REF.exec(ref);
  if (!match) return { kind: "error", detail: "ats_ref con formato inválido" };
  const [, host, site] = match;
  const origin = `https://${host}`;

  const robots = await readOracleRobots(origin, http);
  if (!robots.ok) return { kind: "error", detail: robots.detail };
  const apiBasePath = "/hcmRestApi/resources/latest/recruitingCEJobRequisitions";
  const detailBasePath = "/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails";
  if (!isAllowed(robots.policy, apiBasePath)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const buildListUrl = (offset: number, extraFinder = "") =>
    `${origin}${apiBasePath}?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=${encodeURIComponent(site)}${extraFinder},limit=${PAGE_SIZE},offset=${offset},sortBy=POSTING_DATES_DESC`;

  const firstResp = await http(buildListUrl(0), {
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (firstResp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: firstResp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: firstResp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (firstResp.status === 404) return { kind: "not_found", detail: "Oracle Recruiting Cloud respondió 404" };
  if (firstResp.status !== 200) return { kind: "error", detail: `HTTP ${firstResp.status}` };

  const firstParsed = OracleSearchEnvelope.safeParse(safeJson(firstResp.body));
  if (!firstParsed.success || firstParsed.data.items.length === 0) {
    return { kind: "error", detail: "Oracle Recruiting Cloud devolvió forma inesperada" };
  }

  const firstEnvelope = firstParsed.data.items[0];
  let boardTotal = firstEnvelope.TotalJobsCount;
  const rawItems: z.infer<typeof OracleReqItem>[] = [];

  if (boardTotal <= PAGE_SIZE * 2) {
    rawItems.push(...(firstEnvelope.requisitionList ?? []));
    if (boardTotal > rawItems.length && (firstEnvelope.requisitionList?.length ?? 0) >= PAGE_SIZE) {
      const page2Resp = await http(buildListUrl(PAGE_SIZE));
      if (page2Resp.status !== 200) return { kind: "error", detail: `HTTP ${page2Resp.status} en página 2` };
      const page2Parsed = OracleSearchEnvelope.safeParse(safeJson(page2Resp.body));
      if (!page2Parsed.success || page2Parsed.data.items.length === 0) {
        return { kind: "error", detail: "forma inesperada en página 2 de Oracle" };
      }
      rawItems.push(...(page2Parsed.data.items[0].requisitionList ?? []));
    }
  } else {
    const facetUrl = `${origin}${apiBasePath}?onlyData=true&finder=findReqs;siteNumber=${encodeURIComponent(site)},keyword=Colombia,facetsList=LOCATIONS,limit=1`;
    const facetResp = await http(facetUrl);
    if (facetResp.status !== 200) return { kind: "error", detail: `HTTP ${facetResp.status} descubriendo faceta Colombia` };
    const facetParsed = OracleSearchEnvelope.safeParse(safeJson(facetResp.body));
    if (!facetParsed.success || facetParsed.data.items.length === 0) {
      return { kind: "error", detail: "forma inesperada en faceta de Oracle" };
    }
    const coFacetId = findColombiaFacetId(facetParsed.data.items[0].locationsFacet);
    if (!coFacetId) {
      // Large global tenant with zero postings in the Colombia location facet.
      boardTotal = 0;
    } else {
      for (let page = 0; page < MAX_PAGES; page++) {
        const resp = await http(buildListUrl(page * PAGE_SIZE, `,locationId=${coFacetId}`));
        if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status} en página ${page + 1} (CO)` };
        const parsed = OracleSearchEnvelope.safeParse(safeJson(resp.body));
        if (!parsed.success || parsed.data.items.length === 0) {
          return { kind: "error", detail: `forma inesperada en página ${page + 1} (CO)` };
        }
        const env = parsed.data.items[0];
        boardTotal = env.TotalJobsCount;
        const pageReqs = env.requisitionList ?? [];
        rawItems.push(...pageReqs);
        if (pageReqs.length < PAGE_SIZE || rawItems.length >= boardTotal) break;
      }
    }
  }

  const byId = new Map<string, RawAtsPosting>();
  for (const item of rawItems) {
    const mapped = mapOracleRequisition(origin, site, item);
    if (!byId.has(mapped.externalId)) byId.set(mapped.externalId, mapped);
  }
  const postings = [...byId.values()];

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const detailAllowed = isAllowed(robots.policy, detailBasePath);

  for (const posting of postings) {
    const isColombia =
      matchColombia({
        locationTexts: posting.locationTexts,
        countryCodes: posting.countryCodes,
        structuredCity: posting.structuredCity
      }) !== null;
    if (!isColombia || known.has(posting.externalId) || !detailAllowed || budget <= 0) continue;
    budget--;
    const detailUrl = `${origin}${detailBasePath}?expand=all&onlyData=true&finder=ById;Id=%22${encodeURIComponent(posting.externalId)}%22,siteNumber=${encodeURIComponent(site)}`;
    const detailResp = await http(detailUrl).catch(() => null);
    if (!detailResp || detailResp.status !== 200) continue;
    const detailParsed = OracleDetailEnvelope.safeParse(safeJson(detailResp.body));
    const detail = detailParsed.success ? detailParsed.data.items[0] : undefined;
    if (!detail) continue;

    const parts = [
      detail.ExternalDescriptionStr,
      detail.ExternalResponsibilitiesStr,
      detail.ExternalQualificationsStr
    ]
      .map((html) => (html ? text(htmlToText(html)) : null))
      .filter((part): part is string => part !== null);

    if (parts.length > 0) {
      posting.descriptionText = parts.join("\n\n");
      posting.partial = false;
    }
    posting.publishedAt = isoDate(detail.ExternalPostedStartDate) ?? posting.publishedAt;
    posting.validThrough = isoDate(detail.ExternalPostedEndDate) ?? posting.validThrough;
    posting.employmentType = text(detail.JobSchedule) ?? text(detail.ContractType) ?? posting.employmentType;
    posting.department =
      text(detail.Department) ?? text(detail.Category) ?? text(detail.JobFamily) ?? posting.department;
  }

  return {
    kind: "complete",
    boardTotal,
    postings,
    etag: firstResp.headers?.etag ?? null,
    lastModified: firstResp.headers?.["last-modified"] ?? null
  };
}
