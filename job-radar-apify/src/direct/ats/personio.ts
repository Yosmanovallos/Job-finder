import { z } from "zod";
import { matchColombia, workplaceFromText } from "../colombia-location.js";
import { safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";
import { extractJsonLdPostingsFromHtml } from "./jsonld-site.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Personio public career portals (`https://{subdomain}.jobs.personio.{com|de}`).
 * - Listing JSON: `GET https://{subdomain}.jobs.personio.{tld}/search.json`
 * - Detail page:  `GET https://{subdomain}.jobs.personio.{tld}/job/{id}`
 *   (publishes `Schema.org/JobPosting` JSON-LD with `description`, `datePosted`, `validThrough`).
 */

export const PERSONIO_REF = /^([a-z0-9](?:[a-z0-9-]{0,62}[a-z0-9])?)\.(com|de)$/;

const PersonioSearchItem = z
  .object({
    id: z.union([z.string(), z.number()]),
    name: z.string(),
    office: z.string().nullable().optional(),
    offices: z.array(z.string()).nullable().optional(),
    department: z.string().nullable().optional(),
    employment_type: z.string().nullable().optional(),
    schedule: z.string().nullable().optional(),
    subcompany: z.string().nullable().optional()
  })
  .passthrough();

const PersonioSearchList = z.array(PersonioSearchItem);

export async function listPersonio(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const match = PERSONIO_REF.exec(ref);
  if (!match) return { kind: "error", detail: "ats_ref con formato inválido" };
  const [, sub, tld] = match;
  const origin = `https://${sub}.jobs.personio.${tld}`;
  const listUrl = `${origin}/search.json`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, listUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  const resp = await http(listUrl, {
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
  if (resp.status === 404) return { kind: "not_found", detail: "Personio respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const parsed = PersonioSearchList.safeParse(safeJson(resp.body));
  if (!parsed.success) return { kind: "error", detail: "Personio search.json devolvió forma inesperada" };

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const row of parsed.data) {
    const externalId = String(row.id);
    const locationTexts = [row.office, ...(row.offices ?? [])]
      .map(text)
      .filter((v): v is string => v !== null);
    const applyUrl = `${origin}/job/${encodeURIComponent(externalId)}`;

    const posting: RawAtsPosting = {
      externalId,
      title: row.name.trim(),
      applyUrl,
      locationTexts,
      countryCodes: [],
      structuredCity: null,
      workplace: workplaceFromText([row.name, ...locationTexts]),
      descriptionText: null,
      department: text(row.department),
      employmentType: text(row.schedule) ?? text(row.employment_type),
      publishedAt: null,
      validThrough: null,
      companyName: text(row.subcompany),
      partial: true
    };

    const isColombia =
      matchColombia({
        locationTexts: posting.locationTexts,
        countryCodes: posting.countryCodes,
        structuredCity: posting.structuredCity
      }) !== null;
    if (isColombia && !known.has(externalId) && budget > 0 && allowedUrl(policy, applyUrl)) {
      budget--;
      const detailResp = await http(applyUrl, { accept: "text/html" }).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const jsonLd = extractJsonLdPostingsFromHtml(detailResp.body, applyUrl, origin)[0];
        if (jsonLd) {
          posting.descriptionText = jsonLd.descriptionText ?? posting.descriptionText;
          posting.publishedAt = jsonLd.publishedAt ?? posting.publishedAt;
          posting.validThrough = jsonLd.validThrough ?? posting.validThrough;
          posting.companyName = posting.companyName ?? jsonLd.companyName;
          posting.workplace = posting.workplace ?? jsonLd.workplace;
          if (posting.descriptionText) posting.partial = false;
        }
      }
    }

    postings.push(posting);
  }

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
