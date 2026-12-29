import { z } from "zod";
import { normalizeCountryCode, workplaceFromText } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Comeet hosted career boards (`https://www.comeet.com/jobs/{companySlug}/{companyUid}`).
 * The board HTML embeds `COMPANY_POSITIONS_DATA = [...];` containing the complete
 * job listing, structured location, workplace type, timestamp, and HTML detail sections
 * in a single request.
 */

export const COMEET_REF = /^[a-z0-9][a-z0-9-]{0,80}\/[A-Za-z0-9]{2}\.[A-Za-z0-9]{3}$/;

const ComeetDetailField = z
  .object({
    name: z.string().nullable().optional(),
    value: z.string().nullable().optional()
  })
  .passthrough();

const ComeetPosition = z
  .object({
    uid: z.string(),
    name: z.string(),
    company_name: z.string().nullable().optional(),
    department: z.string().nullable().optional(),
    employment_type: z.string().nullable().optional(),
    workplace_type: z.string().nullable().optional(),
    time_updated: z.string().nullable().optional(),
    url_comeet_hosted_page: z.string().nullable().optional(),
    url_active_page: z.string().nullable().optional(),
    is_remote: z.boolean().nullable().optional(),
    location: z
      .object({
        name: z.string().nullable().optional(),
        country: z.string().nullable().optional(),
        city: z.string().nullable().optional(),
        state: z.string().nullable().optional(),
        is_remote: z.boolean().nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional(),
    details: z.array(ComeetDetailField).nullable().optional(),
    custom_fields: z
      .object({
        details: z.array(ComeetDetailField).nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional()
  })
  .passthrough();

const ComeetPositionsArray = z.array(ComeetPosition);

export async function listComeet(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!COMEET_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const origin = "https://www.comeet.com";
  const listUrl = `${origin}/jobs/${ref}`;
  const policy = await readRobots(origin, http);
  if (!allowedUrl(policy, listUrl)) {
    return { kind: "error", detail: "bloqueado por robots.txt" };
  }

  let resp = await http(listUrl, {
    accept: "text/html",
    ifNoneMatch: options.ifNoneMatch ?? undefined,
    ifModifiedSince: options.ifModifiedSince ?? undefined
  });
  if ((resp.status === 301 || resp.status === 302) && resp.headers?.location) {
    try {
      const redir = new URL(resp.headers.location, origin);
      if (redir.origin === origin && /^\/jobs\//i.test(redir.pathname) && allowedUrl(policy, redir.toString())) {
        resp = await http(redir.toString(), { accept: "text/html" });
      }
    } catch {
      // ignore invalid redirect location
    }
  }
  if (resp.status === 304) {
    return {
      kind: "not_modified",
      detail: "HTTP 304 Not Modified",
      etag: resp.headers?.etag ?? options.ifNoneMatch ?? null,
      lastModified: resp.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
    };
  }
  if (resp.status === 404) return { kind: "not_found", detail: "Comeet respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const dataMatch = /COMPANY_POSITIONS_DATA\s*=\s*(\[[\s\S]*?\])\s*;/i.exec(resp.body);
  if (!dataMatch) {
    return { kind: "error", detail: "Comeet no incluyó COMPANY_POSITIONS_DATA" };
  }

  const parsed = ComeetPositionsArray.safeParse(safeJson(dataMatch[1]));
  if (!parsed.success) {
    return { kind: "error", detail: "COMPANY_POSITIONS_DATA de Comeet con forma inesperada" };
  }

  const postings: RawAtsPosting[] = parsed.data.map((pos) => {
    const loc = pos.location ?? undefined;
    const city = text(loc?.city);
    const state = text(loc?.state);
    const country = text(loc?.country);
    const locationTexts: string[] = [];
    const locName = text(loc?.name);
    if (locName) locationTexts.push(locName);
    const joined = [city, state, country].filter((v): v is string => v !== null).join(", ");
    if (joined && !locationTexts.includes(joined)) locationTexts.push(joined);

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

    let workplace: Workplace | null = pos.workplace_type ? workplaceFromText([pos.workplace_type]) : null;
    if (!workplace && (pos.is_remote === true || loc?.is_remote === true)) workplace = "remote";

    const rawDetails = [...(pos.details ?? []), ...(pos.custom_fields?.details ?? [])];
    const descParts = rawDetails
      .map((field) => (field.value ? text(htmlToText(field.value)) : null))
      .filter((v): v is string => v !== null);
    const descriptionText = descParts.length > 0 ? descParts.join("\n\n") : null;

    const candidateUrl = text(pos.url_active_page) ?? text(pos.url_comeet_hosted_page);
    let applyUrl = `${listUrl}/${encodeURIComponent(pos.uid)}`;
    if (candidateUrl && /^https?:\/\//i.test(candidateUrl)) applyUrl = candidateUrl;

    return {
      externalId: pos.uid,
      title: pos.name.trim(),
      applyUrl,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace,
      descriptionText,
      department: text(pos.department),
      employmentType: text(pos.employment_type),
      publishedAt: isoDate(pos.time_updated),
      validThrough: null,
      companyName: text(pos.company_name),
      partial: descriptionText === null
    };
  });

  return {
    kind: "complete",
    boardTotal: postings.length,
    postings,
    etag: resp.headers?.etag ?? null,
    lastModified: resp.headers?.["last-modified"] ?? null
  };
}
