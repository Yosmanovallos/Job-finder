import { z } from "zod";
import { matchColombia } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { allowedUrl, innerHtmlAt, readRobots } from "./site.js";

/**
 * BreezyHR public JSON feed (`GET https://{slug}.breezy.hr/json`),
 * docs/source-catalog/f5-connectors-2026-12.md.
 */

export const BREEZY_REF = /^[a-z0-9][a-z0-9-]{0,62}$/;

const BreezyJob = z
  .object({
    id: z.union([z.string(), z.number()]),
    friendly_id: z.string().nullable().optional(),
    name: z.string(),
    url: z.string().nullable().optional(),
    published_date: z.string().nullable().optional(),
    department: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    type: z
      .union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])
      .nullable()
      .optional(),
    company: z
      .object({
        name: z.string().nullable().optional(),
        is_remote: z.boolean().nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional(),
    location: z
      .object({
        name: z.string().nullable().optional(),
        city: z.string().nullable().optional(),
        is_remote: z.boolean().nullable().optional(),
        state: z
          .union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])
          .nullable()
          .optional(),
        country: z
          .union([
            z.string(),
            z
              .object({
                name: z.string().nullable().optional(),
                id: z.string().nullable().optional()
              })
              .passthrough()
          ])
          .nullable()
          .optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

const BreezyBoard = z.array(BreezyJob);

function extractBreezyDetailDescription(html: string): string | null {
  // Prefer JSON-LD JobPosting description when present on Breezy detail pages.
  const ldRe = /<script\b[^>]*type\s*=\s*["']application\/ld\+json["'][^>]*>([\s\S]{1,250000}?)<\/script>/gi;
  for (const m of html.matchAll(ldRe)) {
    const parsed = safeJson(m[1]);
    if (parsed && typeof parsed === "object" && "description" in parsed && typeof (parsed as { description?: unknown }).description === "string") {
      const cleaned = text(htmlToText((parsed as { description: string }).description));
      if (cleaned) return cleaned;
    }
  }
  const descIdx = html.search(/class="[^"]*\bdescription\b[^"]*"/i);
  if (descIdx >= 0) {
    const open = html.lastIndexOf("<", descIdx);
    const tag = /^<([A-Za-z0-9]+)/.exec(html.slice(open))?.[1];
    if (tag) {
      const inner = innerHtmlAt(html, open, tag, 200_000);
      if (inner) return text(htmlToText(inner));
    }
  }
  return null;
}

export async function listBreezy(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const origin = `https://${ref}.breezy.hr`;
  const apiUrl = `${origin}/json`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, apiUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const response = await http(apiUrl, {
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
  if (response.status === 404) return { kind: "not_found", detail: "BreezyHR respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = BreezyBoard.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "BreezyHR devolvió forma inesperada" };

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const job of parsed.data) {
    const externalId = text(job.friendly_id) ?? String(job.id);
    const loc = job.location ?? undefined;
    const stateName = typeof loc?.state === "string" ? text(loc.state) : text(loc?.state?.name);
    const countryName = typeof loc?.country === "string" ? text(loc.country) : text(loc?.country?.name);
    const countryId = typeof loc?.country === "object" && loc.country ? text(loc.country.id)?.toUpperCase() : null;
    const locParts = [text(loc?.city), stateName, countryName].filter((v): v is string => v !== null);
    const locationTexts = [text(loc?.name), locParts.length > 0 ? locParts.join(", ") : null].filter(
      (v): v is string => v !== null
    );
    const countryCodes = countryId && /^[A-Z]{2,3}$/.test(countryId) ? [countryId] : [];
    const structuredCity = countryId === "CO" ? text(loc?.city) : null;
    const applyUrl = text(job.url) ?? `${origin}/p/${externalId}`;
    let descriptionText = job.description ? text(htmlToText(job.description)) : null;

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (!descriptionText && isColombia && budget > 0 && !known.has(externalId) && allowedUrl(policy, applyUrl)) {
      budget--;
      const detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        descriptionText = extractBreezyDetailDescription(detailResp.body);
      }
    }

    postings.push({
      externalId,
      title: job.name.trim(),
      applyUrl,
      locationTexts: [...new Set(locationTexts)],
      countryCodes,
      structuredCity,
      workplace: loc?.is_remote === true ? "remote" : null,
      descriptionText,
      department: text(job.department),
      employmentType: typeof job.type === "string" ? text(job.type) : text(job.type?.name),
      publishedAt: isoDate(job.published_date),
      validThrough: null,
      companyName: text(job.company?.name),
      partial: descriptionText === null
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
