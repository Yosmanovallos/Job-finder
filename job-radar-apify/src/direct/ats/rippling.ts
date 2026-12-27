import { z } from "zod";
import { matchColombia } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";

/**
 * Rippling ATS public board API:
 * - Listing: `GET https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs`
 * - Detail:  `GET https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs/{uuid}`
 * (docs/source-catalog/f5-connectors-2026-12.md).
 */

export const RIPPLING_REF = /^[A-Za-z0-9][A-Za-z0-9_-]{0,99}$/;

const WORKPLACE_MAP: Record<string, Workplace> = {
  remote: "remote",
  hybrid: "hybrid",
  onsite: "onsite",
  "on-site": "onsite",
  on_site: "onsite",
  in_person: "onsite",
  office: "onsite"
};

const RipplingWorkLocation = z
  .object({
    label: z.string().nullable().optional(),
    city: z.string().nullable().optional(),
    state: z.string().nullable().optional(),
    country: z.string().nullable().optional(),
    countryCode: z.string().nullable().optional(),
    workLocationType: z.string().nullable().optional()
  })
  .passthrough();

const RipplingDescription = z.union([
  z.string(),
  z
    .object({
      company: z.string().nullable().optional(),
      role: z.string().nullable().optional()
    })
    .passthrough()
]);

const RipplingJob = z
  .object({
    uuid: z.string().optional(),
    id: z.union([z.string(), z.number()]).optional(),
    name: z.string().optional(),
    title: z.string().optional(),
    url: z.string().nullable().optional(),
    workLocation: z.union([z.string(), RipplingWorkLocation]).nullable().optional(),
    workLocations: z.array(z.union([z.string(), RipplingWorkLocation])).nullable().optional(),
    locations: z.array(z.union([z.string(), RipplingWorkLocation])).nullable().optional(),
    department: z
      .union([z.string(), z.object({ name: z.string().nullable().optional() }).passthrough()])
      .nullable()
      .optional(),
    employmentType: z
      .union([
        z.string(),
        z.object({ label: z.string().nullable().optional(), name: z.string().nullable().optional() }).passthrough()
      ])
      .nullable()
      .optional(),
    description: RipplingDescription.nullable().optional(),
    createdOn: z.string().nullable().optional(),
    publishedAt: z.string().nullable().optional(),
    createdAt: z.string().nullable().optional(),
    companyName: z.string().nullable().optional()
  })
  .passthrough();

const RipplingBoard = z.union([
  z.array(RipplingJob),
  z.object({ items: z.array(RipplingJob) }).passthrough(),
  z.object({ jobs: z.array(RipplingJob) }).passthrough()
]);

function renderRipplingDescription(desc: z.infer<typeof RipplingDescription> | null | undefined): string | null {
  if (!desc) return null;
  if (typeof desc === "string") return text(htmlToText(desc));
  const parts = [desc.company, desc.role].map((html) => (html ? htmlToText(html) : "")).filter(Boolean);
  return parts.length > 0 ? text(parts.join("\n\n")) : null;
}

function resolveRipplingLocations(job: z.infer<typeof RipplingJob>): {
  locationTexts: string[];
  countryCodes: string[];
  structuredCity: string | null;
  workplace: Workplace | null;
} {
  const locationTexts: string[] = [];
  const countryCodes: string[] = [];
  let structuredCity: string | null = null;
  let workplace: Workplace | null = null;

  const entries = [job.workLocation, ...(job.workLocations ?? []), ...(job.locations ?? [])].filter(
    (entry): entry is string | z.infer<typeof RipplingWorkLocation> => Boolean(entry)
  );

  for (const entry of entries) {
    if (typeof entry === "string") {
      const cleaned = text(entry);
      if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
      continue;
    }
    const label = text(entry.label);
    const parts = [text(entry.city), text(entry.state), text(entry.country)].filter((v): v is string => v !== null);
    for (const candidate of [label, parts.length > 0 ? parts.join(", ") : null]) {
      if (candidate && !locationTexts.includes(candidate)) locationTexts.push(candidate);
    }
    const code = text(entry.countryCode)?.toUpperCase();
    if (code && /^[A-Z]{2,3}$/.test(code)) {
      if (!countryCodes.includes(code)) countryCodes.push(code);
      if (code === "CO") structuredCity ??= text(entry.city);
    } else if (entry.country && /^colombia$/i.test(entry.country.trim())) {
      if (!countryCodes.includes("CO")) countryCodes.push("CO");
      structuredCity ??= text(entry.city);
    }
    const wlType = text(entry.workLocationType)?.toLowerCase().replace(/[\s-]+/g, "_");
    if (wlType && WORKPLACE_MAP[wlType]) workplace ??= WORKPLACE_MAP[wlType];
  }

  return { locationTexts, countryCodes, structuredCity, workplace };
}

export async function listRippling(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  const baseUrl = `https://api.rippling.com/platform/api/ats/v1/board/${ref}/jobs`;
  const response = await http(baseUrl, {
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
  if (response.status === 404) return { kind: "not_found", detail: "Rippling respondió 404 para este tablero" };
  if (response.status !== 200) return { kind: "error", detail: `HTTP ${response.status}` };

  const parsed = RipplingBoard.safeParse(safeJson(response.body));
  if (!parsed.success) return { kind: "error", detail: "Rippling devolvió forma inesperada" };

  type RipplingJobRow = z.infer<typeof RipplingJob>;
  const rows: RipplingJobRow[] = Array.isArray(parsed.data)
    ? parsed.data
    : Array.isArray((parsed.data as { items?: RipplingJobRow[] }).items)
      ? (parsed.data as { items: RipplingJobRow[] }).items
      : (parsed.data as { jobs: RipplingJobRow[] }).jobs;

  const known = options.knownIds ?? new Set<string>();
  let budget = options.detailBudget ?? 0;
  const postings: RawAtsPosting[] = [];

  for (const row of rows) {
    const externalId = text(row.uuid) ?? (row.id !== undefined ? String(row.id) : null);
    const title = text(row.name) ?? text(row.title);
    if (!externalId || !title) return { kind: "error", detail: "vacante de Rippling sin id o título" };

    const { locationTexts, countryCodes, structuredCity, workplace } = resolveRipplingLocations(row);
    let descriptionText = renderRipplingDescription(row.description);
    let publishedAt = isoDate(row.createdOn ?? row.publishedAt ?? row.createdAt);
    let companyName = text(row.companyName);
    let department = typeof row.department === "string" ? text(row.department) : text(row.department?.name);
    let employmentType =
      typeof row.employmentType === "string"
        ? text(row.employmentType)
        : text(row.employmentType?.label) ?? text(row.employmentType?.name);

    const isColombia = matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (!descriptionText && isColombia && budget > 0 && !known.has(externalId)) {
      budget--;
      const detailResp = await http(`${baseUrl}/${encodeURIComponent(externalId)}`).catch(() => null);
      if (detailResp && detailResp.status === 200) {
        const detailParsed = RipplingJob.safeParse(safeJson(detailResp.body));
        if (detailParsed.success) {
          descriptionText = renderRipplingDescription(detailParsed.data.description);
          publishedAt = publishedAt ?? isoDate(detailParsed.data.createdOn ?? detailParsed.data.publishedAt);
          companyName = companyName ?? text(detailParsed.data.companyName);
          department =
            department ??
            (typeof detailParsed.data.department === "string"
              ? text(detailParsed.data.department)
              : text(detailParsed.data.department?.name));
          employmentType =
            employmentType ??
            (typeof detailParsed.data.employmentType === "string"
              ? text(detailParsed.data.employmentType)
              : text(detailParsed.data.employmentType?.label) ?? text(detailParsed.data.employmentType?.name));
        }
      }
    }

    postings.push({
      externalId,
      title,
      applyUrl: text(row.url) ?? `https://ats.rippling.com/${ref}/jobs/${externalId}`,
      locationTexts,
      countryCodes,
      structuredCity,
      workplace,
      descriptionText,
      department,
      employmentType,
      publishedAt,
      validThrough: null,
      companyName,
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
