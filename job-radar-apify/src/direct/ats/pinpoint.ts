import { z } from "zod";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Pinpoint public postings feed (`GET https://{slug}.pinpointhq.com/postings.json`),
 * docs/source-catalog/f5-connectors-2026-12.md.
 */

export const PINPOINT_REF = /^[a-z0-9][a-z0-9-]{0,62}$/;

const WORKPLACE_MAP: Record<string, Workplace> = {
  remote: "remote",
  hybrid: "hybrid",
  onsite: "onsite",
  "on-site": "onsite",
  on_site: "onsite",
  office: "onsite"
};

const PinpointLocation = z
  .object({
    name: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    province: z.string().nullable().optional(),
    country_code: z.string().nullable().optional(),
    country: z.string().nullable().optional()
  })
  .passthrough();

const PinpointPosting = z
  .object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    url: z.string().nullable().optional(),
    location: PinpointLocation.nullable().optional(),
    workplace_type: z.string().nullable().optional(),
    workplace_type_text: z.string().nullable().optional(),
    description: z.string().nullable().optional(),
    key_responsibilities: z.string().nullable().optional(),
    skills_knowledge_expertise: z.string().nullable().optional(),
    employment_type: z.string().nullable().optional(),
    employment_type_text: z.string().nullable().optional(),
    deadline: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    published_at: z.string().nullable().optional(),
    job: z
      .object({
        department: z.object({ name: z.string().nullable().optional() }).passthrough().nullable().optional()
      })
      .passthrough()
      .nullable()
      .optional(),
    department: z
      .union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])
      .nullable()
      .optional()
  })
  .passthrough();

const PinpointBoard = z
  .object({
    data: z.array(PinpointPosting)
  })
  .passthrough();

function resolveWorkplace(rawType: string | null | undefined, rawText: string | null | undefined): Workplace | null {
  for (const candidate of [rawType, rawText]) {
    const cleaned = text(candidate)?.toLowerCase().replace(/\s+/g, "_");
    if (!cleaned) continue;
    if (WORKPLACE_MAP[cleaned]) return WORKPLACE_MAP[cleaned];
    if (cleaned.includes("hybrid") || cleaned.includes("hibrid") || cleaned.includes("híbrid")) return "hybrid";
    if (cleaned.includes("remote") || cleaned.includes("remot")) return "remote";
    if (cleaned.includes("onsite") || cleaned.includes("on_site") || cleaned.includes("office") || cleaned.includes("presencial")) {
      return "onsite";
    }
  }
  return null;
}

export async function listPinpoint(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const origin = `https://${ref}.pinpointhq.com`;
  const apiUrl = `${origin}/postings.json`;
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
  if (response.status === 404) return { kind: "not_found", detail: "Pinpoint respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = PinpointBoard.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "Pinpoint devolvió forma inesperada" };

  const postings: RawAtsPosting[] = parsed.data.data.map((item) => {
    const id = String(item.id);
    const loc = item.location ?? undefined;
    const locParts = [text(loc?.city), text(loc?.province), text(loc?.country)].filter((v): v is string => v !== null);
    const locationTexts = [text(loc?.name), locParts.length > 0 ? locParts.join(", ") : null].filter(
      (v): v is string => v !== null
    );
    const code = text(loc?.country_code)?.toUpperCase();
    const countryCodes = code && /^[A-Z]{2,3}$/.test(code) ? [code] : [];
    const structuredCity = code === "CO" ? text(loc?.city) : null;

    const sections = [item.description, item.key_responsibilities, item.skills_knowledge_expertise]
      .map((html) => (html ? htmlToText(html) : ""))
      .filter(Boolean);
    const descriptionText = sections.length > 0 ? sections.join("\n\n") : null;

    const department =
      typeof item.department === "string"
        ? text(item.department)
        : text(item.department?.name) ?? text(item.job?.department?.name);

    return {
      externalId: id,
      title: item.title.trim(),
      applyUrl: text(item.url) ?? `${origin}/postings/${id}`,
      locationTexts: [...new Set(locationTexts)],
      countryCodes,
      structuredCity,
      workplace: resolveWorkplace(item.workplace_type, item.workplace_type_text),
      descriptionText,
      department,
      employmentType: text(item.employment_type_text) ?? text(item.employment_type),
      publishedAt: isoDate(item.published_at ?? item.created_at),
      validThrough: isoDate(item.deadline),
      companyName: null,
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
