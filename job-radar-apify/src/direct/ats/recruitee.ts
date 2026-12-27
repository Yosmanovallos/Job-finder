import { z } from "zod";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Recruitee public offers API (`GET https://{slug}.recruitee.com/api/offers/`),
 * docs/source-catalog/f5-connectors-2026-12.md. Returns the entire board in one
 * unpaginated JSON response including full HTML descriptions and company_name.
 */

export const RECRUITEE_REF = /^[a-z0-9][a-z0-9-]{0,62}$/;

const RecruiteeOffer = z
  .object({
    id: z.union([z.number(), z.string()]),
    slug: z.string().nullable().optional(),
    title: z.string(),
    careers_url: z.string().nullable().optional(),
    careers_apply_url: z.string().nullable().optional(),
    location: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    state_name: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    country_code: z.string().nullable().optional(),
    remote: z.boolean().nullable().optional(),
    hybrid: z.boolean().nullable().optional(),
    on_site: z.boolean().nullable().optional(),
    description: z.string().nullable().optional(),
    requirements: z.string().nullable().optional(),
    department: z.string().nullable().optional(),
    employment_type_code: z.string().nullable().optional(),
    published_at: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    company_name: z.string().nullable().optional()
  })
  .passthrough();

const RecruiteeBoard = z
  .object({
    offers: z.array(RecruiteeOffer)
  })
  .passthrough();

function resolveWorkplace(offer: z.infer<typeof RecruiteeOffer>): Workplace | null {
  if (offer.hybrid === true) return "hybrid";
  if (offer.remote === true && offer.on_site !== true) return "remote";
  if (offer.on_site === true && offer.remote !== true) return "onsite";
  return null;
}

export async function listRecruitee(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const origin = `https://${ref}.recruitee.com`;
  const apiUrl = `${origin}/api/offers/`;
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
  if (response.status === 404) return { kind: "not_found", detail: "Recruitee respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = RecruiteeBoard.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "Recruitee devolvió forma inesperada" };

  const postings: RawAtsPosting[] = parsed.data.offers.map((offer) => {
    const id = String(offer.id);
    const parts = [text(offer.city), text(offer.state_name), text(offer.country)].filter((v): v is string => v !== null);
    const locationTexts = [text(offer.location), parts.length > 0 ? parts.join(", ") : null].filter(
      (v): v is string => v !== null
    );
    const code = text(offer.country_code)?.toUpperCase();
    const countryCodes = code && /^[A-Z]{2,3}$/.test(code) ? [code] : [];
    const structuredCity = code === "CO" ? text(offer.city) : null;
    const sections = [offer.description, offer.requirements]
      .map((html) => (html ? htmlToText(html) : ""))
      .filter(Boolean);
    const descriptionText = sections.length > 0 ? sections.join("\n\n") : null;
    const applyUrl =
      text(offer.careers_url) ??
      text(offer.careers_apply_url) ??
      (text(offer.slug) ? `${origin}/o/${text(offer.slug)}` : `${origin}/`);

    return {
      externalId: id,
      title: offer.title.trim(),
      applyUrl,
      locationTexts: [...new Set(locationTexts)],
      countryCodes,
      structuredCity,
      workplace: resolveWorkplace(offer),
      descriptionText,
      department: text(offer.department),
      employmentType: text(offer.employment_type_code),
      publishedAt: isoDate(offer.published_at ?? offer.created_at),
      validThrough: null,
      companyName: text(offer.company_name),
      partial: descriptionText === null
    };
  });

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: response.headers?.etag ?? null,
    lastModified: response.headers?.["last-modified"] ?? null
  };
}
