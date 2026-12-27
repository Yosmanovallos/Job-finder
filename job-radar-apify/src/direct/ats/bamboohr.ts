import { z } from "zod";
import { matchColombia } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * BambooHR public careers JSON endpoints:
 * - Listing: `GET https://{slug}.bamboohr.com/careers/list`
 * - Detail:  `GET https://{slug}.bamboohr.com/careers/{id}/detail`
 * (docs/source-catalog/f5-connectors-2026-12.md).
 */

export const BAMBOOHR_REF = /^[a-z0-9][a-z0-9-]{0,62}$/;

const BambooLocation = z
  .object({
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    addressCountry: z.string().nullable().optional()
  })
  .passthrough();

const BambooListRow = z
  .object({
    id: z.union([z.string(), z.number()]),
    jobOpeningName: z.string(),
    departmentLabel: z.string().nullable().optional(),
    employmentStatusLabel: z.string().nullable().optional(),
    isRemote: z.boolean().nullable().optional(),
    locationType: z.union([z.string(), z.number()]).nullable().optional(),
    location: BambooLocation.nullable().optional(),
    atsLocation: BambooLocation.nullable().optional()
  })
  .passthrough();

const BambooListResponse = z
  .object({
    result: z.array(BambooListRow)
  })
  .passthrough();

const BambooDetailResponse = z
  .object({
    result: z
      .object({
        jobOpening: z
          .object({
            description: z.string().nullable().optional(),
            datePosted: z.string().nullable().optional(),
            employmentStatusLabel: z.string().nullable().optional(),
            departmentLabel: z.string().nullable().optional(),
            jobOpeningShareUrl: z.string().nullable().optional(),
            locationType: z.union([z.string(), z.number()]).nullable().optional(),
            isRemote: z.boolean().nullable().optional()
          })
          .passthrough()
          .nullable()
          .optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

function resolveBambooWorkplace(
  locationType: string | number | null | undefined,
  isRemote: boolean | null | undefined
): Workplace | null {
  const lt = locationType !== null && locationType !== undefined ? String(locationType).trim().toLowerCase() : "";
  if (lt === "1" || lt === "remote") return "remote";
  if (lt === "2" || lt === "hybrid") return "hybrid";
  if (lt === "0" || lt === "onsite" || lt === "on-site" || lt === "in-office") return "onsite";
  if (isRemote === true) return "remote";
  return null;
}

function buildLocationFields(loc?: z.infer<typeof BambooLocation> | null, atsLoc?: z.infer<typeof BambooLocation> | null) {
  const locationTexts: string[] = [];
  const countryCodes: string[] = [];
  let structuredCity: string | null = null;

  for (const entry of [loc, atsLoc]) {
    if (!entry) continue;
    const country = text(entry.country) ?? text(entry.addressCountry);
    const city = text(entry.city);
    const state = text(entry.state);
    const parts = [city, state, country].filter((v): v is string => v !== null);
    if (parts.length > 0) {
      const joined = parts.join(", ");
      if (!locationTexts.includes(joined)) locationTexts.push(joined);
    }
    if (country) {
      const folded = country.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      if (folded === "colombia" || folded === "co" || folded === "col") {
        if (!countryCodes.includes("CO")) countryCodes.push("CO");
        structuredCity ??= city;
      } else if (/^[A-Za-z]{2,3}$/.test(country)) {
        const upper = country.toUpperCase();
        if (!countryCodes.includes(upper)) countryCodes.push(upper);
      }
    }
  }
  return { locationTexts, countryCodes, structuredCity };
}

export async function listBambooHr(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const origin = `https://${ref}.bamboohr.com`;
  const listUrl = `${origin}/careers/list`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, listUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const response = await http(listUrl, {
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if (response.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: response.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: response.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (response.status === 404) return { kind: "not_found", detail: "BambooHR respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = BambooListResponse.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "BambooHR devolvió forma inesperada" };

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const row of parsed.data.result) {
    const externalId = String(row.id);
    const { locationTexts, countryCodes, structuredCity } = buildLocationFields(row.location, row.atsLocation);
    let applyUrl = `${origin}/careers/${externalId}`;
    let descriptionText: string | null = null;
    let publishedAt: string | null = null;
    let workplace = resolveBambooWorkplace(row.locationType, row.isRemote);
    let department = text(row.departmentLabel);
    let employmentType = text(row.employmentStatusLabel);
    let partial = true;

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    const detailUrl = `${origin}/careers/${externalId}/detail`;
    if (isColombia && budget > 0 && !known.has(externalId) && allowedUrl(policy, detailUrl)) {
      budget--;
      const detailResp = await http(detailUrl).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const detailParsed = BambooDetailResponse.safeParse(safeJson(detailResp.body));
        const opening = detailParsed.success ? detailParsed.data.result?.jobOpening : null;
        if (opening) {
          descriptionText = opening.description ? text(htmlToText(opening.description)) : null;
          publishedAt = isoDate(opening.datePosted);
          applyUrl = text(opening.jobOpeningShareUrl) ?? applyUrl;
          workplace = workplace ?? resolveBambooWorkplace(opening.locationType, opening.isRemote);
          department = department ?? text(opening.departmentLabel);
          employmentType = employmentType ?? text(opening.employmentStatusLabel);
          if (descriptionText) partial = false;
        }
      }
    }

    postings.push({
      externalId,
      title: row.jobOpeningName.trim(),
      applyUrl,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace,
      descriptionText,
      department,
      employmentType,
      publishedAt,
      validThrough: null,
      companyName: null,
      partial
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: response.headers?.etag ?? null,
    lastModified: response.headers?.["last-modified"] ?? null
  };
}
