import { z } from "zod";
import { matchColombia } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";

/**
 * Workable public jobs widget (`GET /api/v1/widget/accounts/{slug}`),
 * docs/source-catalog/workable.md. Returns the entire published board in one
 * unpaginated JSON response, including structured country_code, city,
 * telecommuting flag, shortcode and created_at. When knownIds/detailBudget are
 * supplied, fetches descriptions for NEW Colombia-matching postings via the
 * public `/api/v3/accounts/{slug}/jobs/{shortcode}` endpoint without failing
 * the listing if detail calls are skipped or fail.
 */

export const WORKABLE_REF = /^[a-z0-9][a-z0-9-]{0,99}$/i;

const WorkableJob = z.object({
  title: z.string(),
  shortcode: z.string(),
  url: z.string(),
  city: z.string().nullable().optional(),
  state: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  country_code: z.string().nullable().optional(),
  telecommuting: z.boolean().nullable().optional(),
  department: z.string().nullable().optional(),
  employment_type: z.string().nullable().optional(),
  created_at: z.string().nullable().optional()
});

const WorkableBoard = z.object({
  name: z.string().nullable().optional(),
  jobs: z.array(WorkableJob)
});

const WorkableDetail = z
  .object({
    description: z.string().nullable().optional()
  })
  .passthrough();

export async function listWorkable(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const response = await http(`https://apply.workable.com/api/v1/widget/accounts/${ref}`, {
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
  if (response.status === 404) return { kind: "not_found", detail: "Workable respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = WorkableBoard.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "Workable devolvió forma inesperada" };

  const companyName = text(parsed.data.name);
  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;

  const postings: RawAtsPosting[] = [];
  for (const job of parsed.data.jobs) {
    const locationParts = [text(job.city), text(job.state), text(job.country)].filter((v): v is string => v !== null);
    const locationTexts = locationParts.length > 0 ? [locationParts.join(", ")] : [];
    const countryCode = text(job.country_code)?.toUpperCase();
    const countryCodes = countryCode ? [countryCode] : [];
    const structuredCity = countryCode === "CO" ? text(job.city) : null;

    let descriptionText: string | null = null;
    let partial = true;
    const isColombia =
      matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (isColombia && budget > 0 && !known.has(job.shortcode)) {
      budget--;
      try {
        const detailResp = await http(`https://apply.workable.com/api/v3/accounts/${ref}/jobs/${job.shortcode}`);
        if (detailResp.status === 200) {
          const detailParsed = WorkableDetail.safeParse(safeJson(detailResp.body));
          if (detailParsed.success && detailParsed.data.description) {
            descriptionText = htmlToText(detailParsed.data.description) || null;
            if (descriptionText) partial = false;
          }
        }
      } catch {
        // Detail enrichment stays best-effort; keep partial=true so existing text is preserved.
      }
    }

    postings.push({
      externalId: job.shortcode,
      title: job.title.trim(),
      applyUrl: job.url,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace: job.telecommuting === true ? "remote" : null,
      descriptionText,
      department: text(job.department),
      employmentType: text(job.employment_type),
      publishedAt: isoDate(job.created_at),
      validThrough: null,
      companyName,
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
