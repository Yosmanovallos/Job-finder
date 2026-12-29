import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * Paylocity Recruiting public career portals:
 * - ats_ref = `{moduleGuid}` or `{moduleGuid}/{companySlug}`
 * - Listing: `GET https://recruiting.paylocity.com/recruiting/jobs/All/{guid}[/{slug}]`
 *   embeds `window.pageData = { Jobs: [...] };`.
 * - Detail:  `GET https://recruiting.paylocity.com/recruiting/jobs/Details/{JobId}`
 *   exposes `.job-preview-details` and `window.pageData.moduleName`.
 */

export const PAYLOCITY_REF =
  /^([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})(?:\/([A-Za-z0-9][A-Za-z0-9_-]{0,99}))?$/i;

const PaylocityJob = z
  .object({
    JobId: z.union([z.number(), z.string()]),
    JobTitle: z.string(),
    LocationName: z.string().nullable().optional(),
    PublishedDate: z.string().nullable().optional(),
    Description: z.string().nullable().optional(),
    HiringDepartment: z.string().nullable().optional(),
    IsRemote: z.boolean().nullable().optional(),
    IsInternal: z.boolean().nullable().optional(),
    JobLocation: z
      .object({
        Name: z.string().nullable().optional(),
        City: z.string().nullable().optional(),
        State: z.string().nullable().optional(),
        Country: z.string().nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

const PaylocityPageData = z
  .object({
    ModuleTitle: z.string().nullable().optional(),
    CompanyName: z.string().nullable().optional(),
    Jobs: z.array(PaylocityJob)
  })
  .passthrough();

export async function listPaylocity(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const match = PAYLOCITY_REF.exec(ref);
  if (!match) return { kind: "error", detail: "ats_ref con formato inválido" };
  const [, guid, slug] = match;
  const origin = "https://recruiting.paylocity.com";
  const listUrl = slug ? `${origin}/recruiting/jobs/All/${guid}/${slug}` : `${origin}/recruiting/jobs/All/${guid}`;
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
  if (resp.status === 404) return { kind: "not_found", detail: "Paylocity respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const dataMatch = /window\.pageData\s*=\s*(\{[\s\S]*?\})\s*;\s*(?:window\.|var |const |<\/script>)/i.exec(resp.body);
  if (!dataMatch) {
    return { kind: "error", detail: "Paylocity no incluyó window.pageData" };
  }

  const parsed = PaylocityPageData.safeParse(safeJson(dataMatch[1]));
  if (!parsed.success) return { kind: "error", detail: "window.pageData de Paylocity con forma inesperada" };

  const boardCompany = text(parsed.data.CompanyName) ?? text(parsed.data.ModuleTitle);
  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const job of parsed.data.Jobs) {
    if (job.IsInternal === true) continue;
    const externalId = String(job.JobId);
    const loc = job.JobLocation ?? undefined;
    const city = text(loc?.City);
    const state = text(loc?.State);
    const country = text(loc?.Country);

    const locationTexts: string[] = [];
    for (const candidate of [job.LocationName, loc?.Name, [city, state, country].filter(Boolean).join(", ")]) {
      const cleaned = text(candidate);
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
    }

    const countryCodes: string[] = [];
    let structuredCity: string | null = null;
    if (country) {
      const norm = normalizeCountryCode(country);
      if (norm === "CO") {
        countryCodes.push("CO");
        structuredCity = city;
      } else if (/^[A-Z]{2,3}$/.test(norm)) {
        countryCodes.push(norm);
      }
    }

    const workplace: Workplace | null =
      job.IsRemote === true ? "remote" : workplaceFromText([job.JobTitle, ...locationTexts]);
    const applyUrl = `${origin}/recruiting/jobs/Details/${encodeURIComponent(externalId)}`;
    let descriptionText = job.Description ? text(htmlToText(job.Description)) : null;
    let companyName = boardCompany;

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (!descriptionText && isColombia && !known.has(externalId) && budget > 0 && allowedUrl(policy, applyUrl)) {
      budget--;
      const detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const modMatch = /"moduleName"\s*:\s*"([^"]{2,120})"/i.exec(detailResp.body);
        if (modMatch) companyName = companyName ?? text(modMatch[1]);
        const previewIdx = detailResp.body.search(/job-preview-details/i);
        if (previewIdx >= 0) {
          const divStart = detailResp.body.lastIndexOf("<div", previewIdx);
          if (divStart >= 0) {
            const inner = innerHtmlAt(detailResp.body, divStart, "div", 200_000);
            if (inner) {
              const cleanedHtml = inner.replace(/<div\b[^>]*apply-btn[^>]*>[\s\S]*?<\/div>/gi, "");
              const desc = text(htmlToText(cleanedHtml));
              if (desc) descriptionText = desc;
            }
          }
        }
      }
    }

    postings.push({
      externalId,
      title: job.JobTitle.trim(),
      applyUrl,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace,
      descriptionText,
      department: text(job.HiringDepartment),
      employmentType: null,
      publishedAt: isoDate(job.PublishedDate),
      validThrough: null,
      companyName,
      partial: descriptionText === null
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
