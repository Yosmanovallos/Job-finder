import { z } from "zod";
import { matchColombia, normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { decodeEntities, htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Zoho Recruit public CareerSite (`https://{subdomain}.zohorecruit.com/jobs/Careers`):
 * - Primary path (explicitly allowed by Zoho Recruit's `robots.txt` via `Allow: /jobs/*`):
 *   `GET https://{subdomain}.zohorecruit.com/jobs/Careers` embeds `<input type="hidden" id="jobs" value="[...]">`
 *   containing the complete open-job array with full `Job_Description`, `City`, `State`, `Country`, and `Date_Opened`.
 * - Fallback path (only when `/recruit/v2/public/Job_Openings` is allowed by `robots.txt`):
 *   `GET https://{subdomain}.zohorecruit.com/recruit/v2/public/Job_Openings?pagename=Careers&source=CareerSite`.
 */

export const ZOHORECRUIT_REF = /^[a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?$/;

const ZohoRow = z
  .object({
    id: z.union([z.string(), z.number()]),
    Posting_Title: z.string().nullable().optional(),
    Job_Opening_Name: z.string().nullable().optional(),
    City: z.string().nullable().optional(),
    State: z.string().nullable().optional(),
    Country: z.string().nullable().optional(),
    Remote_Job: z.union([z.boolean(), z.string()]).nullable().optional(),
    Job_Type: z.string().nullable().optional(),
    Industry: z.string().nullable().optional(),
    Department_Name: z
      .union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])
      .nullable()
      .optional(),
    Date_Opened: z.string().nullable().optional(),
    Publish_Date: z.string().nullable().optional(),
    Job_Description: z.string().nullable().optional(),
    $url: z.string().nullable().optional()
  })
  .passthrough();

const ZohoRowsArray = z.array(ZohoRow);

const ZohoListResponse = z
  .object({
    code: z.string().nullable().optional(),
    data: z.array(ZohoRow).nullable().optional()
  })
  .passthrough();

function resolveZohoWorkplace(remoteJob: unknown, texts: (string | null | undefined)[]): Workplace | null {
  if (remoteJob === true) return "remote";
  if (typeof remoteJob === "string" && /^(true|yes|si|sí|1|remote)$/i.test(remoteJob.trim())) return "remote";
  return workplaceFromText(texts.filter((v): v is string => Boolean(v)));
}

function resolveZohoDepartment(
  raw: z.infer<typeof ZohoRow>["Department_Name"],
  industry: string | null | undefined
): string | null {
  if (typeof raw === "string") return text(raw);
  if (raw && typeof raw === "object") return text(raw.name);
  return text(industry);
}

function extractEmbeddedZohoJobs(html: string): z.infer<typeof ZohoRow>[] | null {
  for (const match of html.matchAll(/<input\b(?:[^>"']|"[^"]*"|'[^']*')*>/gi)) {
    if (!/\bid\s*=\s*["']jobs["']/i.test(match[0])) continue;
    const valMatch = /\bvalue\s*=\s*(?:"([^"]*)"|'([^']*)')/i.exec(match[0]);
    const rawVal = valMatch?.[1] ?? valMatch?.[2];
    if (rawVal === undefined) continue;
    const decoded = decodeEntities(rawVal).trim();
    if (!decoded) return [];
    const parsed = ZohoRowsArray.safeParse(safeJson(decoded));
    if (parsed.success) return parsed.data;
  }
  return null;
}

export async function listZohoRecruit(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!ZOHORECRUIT_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = `https://${ref}.zohorecruit.com`;
  const careersUrl = `${origin}/jobs/Careers`;
  const apiListUrl = `${origin}/recruit/v2/public/Job_Openings?pagename=Careers&source=CareerSite`;
  const policy = await readRobots(origin, http);

  let rows: z.infer<typeof ZohoRow>[] | null = null;
  let etag: string | null = null;
  let lastModified: string | null = null;

  if (allowedUrl(policy, careersUrl)) {
    const htmlResp = await http(careersUrl, {
      accept: "text/html",
      ifNoneMatch: options.ifNoneMatch ?? undefined,
      ifModifiedSince: options.ifModifiedSince ?? undefined
    });
    if (htmlResp.status === 304) {
      return {
        kind: "not_modified",
        detail: "HTTP 304 Not Modified",
        etag: htmlResp.headers?.etag ?? options.ifNoneMatch ?? null,
        lastModified: htmlResp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
      };
    }
    if (htmlResp.status === 404) return { kind: "not_found", detail: "Zoho Recruit respondió 404 para este tablero" };
    if (htmlResp.status === 200) {
      rows = extractEmbeddedZohoJobs(htmlResp.body);
      if (rows === null && /no\s+current\s+openings|currently\s+no\s+job|no\s+hay\s+vacantes|no\s+jobs\s+found/i.test(htmlResp.body)) {
        rows = [];
      }
      if (rows !== null) {
        etag = htmlResp.headers?.etag ?? null;
        lastModified = htmlResp.headers?.["last-modified"] ?? null;
      }
    } else if (!allowedUrl(policy, apiListUrl)) {
      return { kind: "error", detail: `HTTP ${htmlResp.status}` };
    }
  }

  if (rows === null) {
    if (!allowedUrl(policy, apiListUrl)) {
      return { kind: "error", detail: "bloqueado por robots.txt" };
    }
    const resp = await http(apiListUrl, {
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
    if (resp.status === 204) return { kind: "complete", boardTotal: 0, postings: [] };
    if (resp.status === 404) return { kind: "not_found", detail: "Zoho Recruit respondió 404 para este tablero" };
    if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

    const parsed = ZohoListResponse.safeParse(safeJson(resp.body));
    if (!parsed.success) return { kind: "error", detail: "Zoho Recruit devolvió forma inesperada" };
    const code = (parsed.data.code ?? "").toUpperCase();
    if (code === "NO_DATA_FOUND" || (Array.isArray(parsed.data.data) && parsed.data.data.length === 0)) {
      return {
        kind: "complete",
        boardTotal: 0,
        postings: [],
        etag: resp.headers?.etag ?? null,
        lastModified: resp.headers?.["last-modified"] ?? null
      };
    }
    if (!Array.isArray(parsed.data.data)) {
      return { kind: "error", detail: `Zoho Recruit sin lista data (code=${parsed.data.code ?? "null"})` };
    }
    rows = parsed.data.data;
    etag = resp.headers?.etag ?? null;
    lastModified = resp.headers?.["last-modified"] ?? null;
  }

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const row of rows) {
    const externalId = String(row.id);
    const title = text(row.Posting_Title) ?? text(row.Job_Opening_Name);
    if (!title) continue;

    const city = text(row.City);
    const state = text(row.State);
    const country = text(row.Country);
    const parts = [city, state, country].filter((v): v is string => v !== null);
    const locationTexts = parts.length > 0 ? [parts.join(", ")] : [];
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

    const rawUrl = text(row.$url);
    let applyUrl = `${origin}/jobs/Careers/${encodeURIComponent(externalId)}`;
    if (rawUrl) {
      try {
        const resolved = new URL(rawUrl, origin);
        if (resolved.protocol === "https:" || resolved.protocol === "http:") applyUrl = resolved.toString();
      } catch {
        // keep default applyUrl
      }
    }

    let descriptionText = row.Job_Description ? text(htmlToText(row.Job_Description)) : null;
    let publishedAt = isoDate(row.Publish_Date) ?? isoDate(row.Date_Opened);

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    const detailUrl = `${origin}/recruit/v2/public/Job_Openings/${encodeURIComponent(externalId)}?pagename=Careers&source=CareerSite`;
    if (!descriptionText && isColombia && !known.has(externalId) && budget > 0 && allowedUrl(policy, detailUrl)) {
      budget--;
      const detailResp = await http(detailUrl).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const detailParsed = ZohoListResponse.safeParse(safeJson(detailResp.body));
        const detailRow = detailParsed.success ? detailParsed.data.data?.[0] : undefined;
        if (detailRow) {
          descriptionText = detailRow.Job_Description ? text(htmlToText(detailRow.Job_Description)) : descriptionText;
          publishedAt = publishedAt ?? isoDate(detailRow.Publish_Date) ?? isoDate(detailRow.Date_Opened);
        }
      }
    }

    postings.push({
      externalId,
      title,
      applyUrl,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace: resolveZohoWorkplace(row.Remote_Job, [title, ...locationTexts]),
      descriptionText,
      department: resolveZohoDepartment(row.Department_Name, row.Industry),
      employmentType: text(row.Job_Type),
      publishedAt,
      validThrough: null,
      companyName: null,
      partial: descriptionText === null
    });
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag,
    lastModified
  };
}
