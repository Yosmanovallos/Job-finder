import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { ALLOW_ALL, DISALLOW_ALL, parseRobots, type RobotsPolicy } from "../discovery/robots.js";
import { allowedUrl } from "./site.js";

async function readAdpRobots(origin: string, http: HttpGet): Promise<RobotsPolicy> {
  try {
    let url = `${origin}/robots.txt`;
    for (let hop = 0; hop < 4; hop++) {
      const resp = await http(url, { accept: "text/plain" });
      if (resp.status === 200) {
        if (/^\s*<!doctype\s+html|^\s*<html/i.test(resp.body)) return ALLOW_ALL;
        return parseRobots(resp.body);
      }
      if (resp.status >= 400 && resp.status < 500) return ALLOW_ALL;
      if ((resp.status === 301 || resp.status === 302 || resp.status === 307 || resp.status === 308) && resp.headers?.location) {
        url = new URL(resp.headers.location, url).toString();
        continue;
      }
      return DISALLOW_ALL;
    }
    return ALLOW_ALL;
  } catch {
    return DISALLOW_ALL;
  }
}

/**
 * ADP Workforce Now Career Center public JSON API:
 * - ats_ref = `{cid}/{ccId}` (UUID `cid` + numeric `ccId`).
 * - Listing: `GET https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions?cid={cid}&ccId={ccId}&$top=100&$skip={skip}`
 * - Detail:  `GET https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions/{itemID}?cid={cid}&ccId={ccId}`
 */

export const ADP_REF = /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\/([0-9]{6,20}_[0-9]{1,10})$/i;

const PAGE_SIZE = 100;
const MAX_PAGES = 10;

const AdpCode = z
  .object({
    codeValue: z.string().nullable().optional(),
    shortName: z.string().nullable().optional(),
    longName: z.string().nullable().optional()
  })
  .passthrough();

const AdpLocation = z
  .object({
    nameCode: AdpCode.nullable().optional(),
    address: z
      .object({
        cityName: z.string().nullable().optional(),
        countryCode: z.string().nullable().optional(),
        countrySubdivisionLevel1: AdpCode.nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

const AdpRequisition = z
  .object({
    itemID: z.union([z.string(), z.number()]),
    clientRequisitionID: z.string().nullable().optional(),
    requisitionTitle: z.string(),
    postDate: z.string().nullable().optional(),
    requisitionDescription: z.string().nullable().optional(),
    workLevelCode: AdpCode.nullable().optional(),
    requisitionLocations: z.array(AdpLocation).nullable().optional(),
    organizationalUnits: z
      .array(z.object({ nameCode: AdpCode.nullable().optional() }).passthrough())
      .nullable()
      .optional(),
    customFieldGroup: z
      .object({
        stringFields: z
          .array(
            z
              .object({
                nameCode: AdpCode.nullable().optional(),
                stringValue: z.string().nullable().optional()
              })
              .passthrough()
          )
          .nullable()
          .optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

const AdpListResponse = z
  .object({
    meta: z.object({ totalNumber: z.number().nullable().optional() }).passthrough().nullable().optional(),
    jobRequisitions: z.array(AdpRequisition).nullable().optional()
  })
  .passthrough();

export async function listAdp(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const match = ADP_REF.exec(ref);
  if (!match) return { kind: "error", detail: "ats_ref con formato inválido" };
  const [, cid, ccId] = match;
  const origin = "https://workforcenow.adp.com";
  const apiBase = `${origin}/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions`;
  const policy = await readAdpRobots(origin, http);
  if (!allowedUrl(policy, `${apiBase}?cid=${cid}&ccId=${ccId}`)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const allReqs: z.infer<typeof AdpRequisition>[] = [];
  let totalExpected: number | null = null;
  let firstEtag: string | null = null;
  let firstLastMod: string | null = null;

  for (let page = 0; page < MAX_PAGES; page++) {
    const skip = page * PAGE_SIZE;
    const url = `${apiBase}?cid=${encodeURIComponent(cid)}&ccId=${encodeURIComponent(ccId)}&$top=${PAGE_SIZE}&$skip=${skip}`;
    const resp = await http(
      url,
      page === 0
        ? {
            ifNoneMatch: options.ifNoneMatch ?? undefined,
            ifModifiedSince: options.ifModifiedSince ?? undefined
          }
        : undefined
    );
    if (page === 0 && resp.status === 304) {
      return {
        kind: "not_modified",
        detail: "HTTP 304 Not Modified",
        etag: resp.headers?.etag ?? options.ifNoneMatch ?? null,
        lastModified: resp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
      };
    }
    if (page === 0) {
      firstEtag = resp.headers?.etag ?? null;
      firstLastMod = resp.headers?.["last-modified"] ?? null;
    }
    if (resp.status === 404) return { kind: "not_found", detail: "ADP Workforce Now respondió 404" };
    if (resp.status === 204 && page === 0) return { kind: "complete", boardTotal: 0, postings: [] };
    if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status} en página ${page + 1}` };

    const parsed = AdpListResponse.safeParse(safeJson(resp.body));
    if (!parsed.success) return { kind: "error", detail: "ADP Workforce Now devolvió JSON inesperado" };
    const batch = parsed.data.jobRequisitions ?? [];
    if (totalExpected === null) totalExpected = parsed.data.meta?.totalNumber ?? batch.length;
    allReqs.push(...batch);
    if (batch.length < PAGE_SIZE || allReqs.length >= totalExpected) break;
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];
  const seen = new Set<string>();

  for (const req of allReqs) {
    const externalId = String(req.itemID);
    if (seen.has(externalId)) continue;
    seen.add(externalId);

    const locationTexts: string[] = [];
    const countryCodes: string[] = [];
    let structuredCity: string | null = null;
    const locs = req.requisitionLocations ?? [];
    let locsWithCountry = 0;

    for (const loc of locs) {
      const label = text(loc.nameCode?.shortName) ?? text(loc.nameCode?.longName);
      if (label && !locationTexts.includes(label)) locationTexts.push(label);
      const city = text(loc.address?.cityName);
      const state = text(loc.address?.countrySubdivisionLevel1?.shortName) ?? text(loc.address?.countrySubdivisionLevel1?.codeValue);
      const rawCountry = text(loc.address?.countryCode);
      const parts = [city, state, rawCountry].filter((v): v is string => v !== null);
      if (parts.length > 0) {
        const joined = parts.join(", ");
        if (!locationTexts.includes(joined)) locationTexts.push(joined);
      }
      if (rawCountry) {
        locsWithCountry++;
        const norm = normalizeCountryCode(rawCountry);
        if (norm === "CO") {
          if (!countryCodes.includes("CO")) countryCodes.push("CO");
          structuredCity ??= city;
        } else if (/^[A-Z]{2,3}$/.test(norm) && !countryCodes.includes(norm)) {
          countryCodes.push(norm);
        }
      }
    }
    const effectiveCountries =
      countryCodes.includes("CO") || (locs.length > 0 && locsWithCountry === locs.length) ? countryCodes : [];

    const extJobField = req.customFieldGroup?.stringFields?.find(
      (f) => /ExternalJobID/i.test(f.nameCode?.codeValue ?? "") && text(f.stringValue)
    );
    const jobParam = text(extJobField?.stringValue) ?? externalId;
    const applyUrl = `${origin}/mascsr/default/mdf/recruitment/recruitment.html?cid=${encodeURIComponent(cid)}&ccId=${encodeURIComponent(ccId)}&jobId=${encodeURIComponent(jobParam)}`;

    let descriptionText = req.requisitionDescription ? text(htmlToText(req.requisitionDescription)) : null;
    const isColombia =
      matchColombia({ locationTexts, countryCodes: effectiveCountries, structuredCity }) !== null;
    const detailUrl = `${apiBase}/${encodeURIComponent(externalId)}?cid=${encodeURIComponent(cid)}&ccId=${encodeURIComponent(ccId)}`;

    if (!descriptionText && isColombia && !known.has(externalId) && budget > 0 && allowedUrl(policy, detailUrl)) {
      budget--;
      const detailResp = await http(detailUrl).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const detailParsed = AdpRequisition.safeParse(safeJson(detailResp.body));
        if (detailParsed.success && detailParsed.data.requisitionDescription) {
          descriptionText = text(htmlToText(detailParsed.data.requisitionDescription));
        }
      }
    }

    postings.push({
      externalId,
      title: req.requisitionTitle.trim(),
      applyUrl,
      locationTexts,
      countryCodes: effectiveCountries,
      structuredCity,
      workplace: workplaceFromText([req.requisitionTitle, ...locationTexts]),
      descriptionText,
      department: text(req.organizationalUnits?.[0]?.nameCode?.shortName),
      employmentType: text(req.workLevelCode?.shortName),
      publishedAt: isoDate(req.postDate),
      validThrough: null,
      companyName: null,
      partial: descriptionText === null
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: firstEtag,
    lastModified: firstLastMod
  };
}
