import { z } from "zod";
import { workplaceFromText } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting, Workplace } from "../types.js";
import { allowedUrl, readRobots } from "./site.js";

/**
 * Gem public job board API:
 * - `GET https://api.gem.com/job_board/v0/{slug}/job_posts/`
 * Returns full JSON job posts including HTML/plain content, structured locations,
 * offices, departments, workplace type, and publication timestamp in a single call.
 */

export const GEM_REF = /^[a-z0-9][a-z0-9_-]{0,80}$/;

const GemLocationValue = z.union([
  z.string(),
  z.object({ name: z.string().nullable().optional() }).passthrough()
]);

const GemNamed = z
  .object({
    name: z.string().nullable().optional(),
    location: GemLocationValue.nullable().optional()
  })
  .passthrough();

function extractGemLocText(val: unknown): string | null {
  if (typeof val === "string") return text(val);
  if (val && typeof val === "object") return text((val as { name?: string | null }).name);
  return null;
}

const GemJobPost = z
  .object({
    id: z.union([z.string(), z.number()]),
    title: z.string(),
    absolute_url: z.string().nullable().optional(),
    content: z.string().nullable().optional(),
    content_plain: z.string().nullable().optional(),
    first_published_at: z.string().nullable().optional(),
    created_at: z.string().nullable().optional(),
    is_listed: z.boolean().nullable().optional(),
    location_type: z.string().nullable().optional(),
    employment_type: z.string().nullable().optional(),
    location: GemNamed.nullable().optional(),
    offices: z.array(GemNamed).nullable().optional(),
    departments: z.array(GemNamed).nullable().optional()
  })
  .passthrough();

const GemBoard = z.array(GemJobPost);

const GEM_WORKPLACE: Record<string, Workplace> = {
  remote: "remote",
  hybrid: "hybrid",
  onsite: "onsite",
  on_site: "onsite",
  in_office: "onsite",
  inoffice: "onsite"
};

const GEM_EMPLOYMENT: Record<string, string> = {
  full_time: "Tiempo completo",
  part_time: "Medio tiempo",
  contract: "Contrato",
  contractor: "Contrato",
  internship: "Prácticas",
  intern: "Prácticas",
  temporary: "Temporal"
};

export async function listGem(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (!GEM_REF.test(ref)) return { kind: "error", detail: "ats_ref con formato inválido" };
  const apiOrigin = "https://api.gem.com";
  const listUrl = `${apiOrigin}/job_board/v0/${ref}/job_posts/`;
  const policy = await readRobots(apiOrigin, http);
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
  if (resp.status === 404) return { kind: "not_found", detail: "Gem respondió 404 para este tablero" };
  if (resp.status !== 200) return { kind: "error", detail: `HTTP ${resp.status}` };

  const parsed = GemBoard.safeParse(safeJson(resp.body));
  if (!parsed.success) return { kind: "error", detail: "Gem devolvió JSON con forma inesperada" };

  const postings: RawAtsPosting[] = parsed.data
    .filter((job) => job.is_listed !== false)
    .map((job) => {
      const externalId = String(job.id);
      const locationTexts: string[] = [];
      for (const candidate of [
        job.location?.name,
        extractGemLocText(job.location?.location),
        ...(job.offices ?? []).flatMap((o) => [o.name, extractGemLocText(o.location)])
      ]) {
        const cleaned = text(candidate);
        if (cleaned && !locationTexts.includes(cleaned)) locationTexts.push(cleaned);
      }

      const locTypeKey = (job.location_type ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
      const workplace =
        GEM_WORKPLACE[locTypeKey] ??
        workplaceFromText([job.location_type, job.title, ...locationTexts].filter((v): v is string => Boolean(v)));

      const empKey = (job.employment_type ?? "").trim().toLowerCase().replace(/[\s-]+/g, "_");
      const employmentType = GEM_EMPLOYMENT[empKey] ?? text(job.employment_type);

      const descriptionText = text(job.content_plain) ?? (job.content ? text(htmlToText(job.content)) : null);
      const rawUrl = text(job.absolute_url);
      const applyUrl =
        rawUrl && /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://jobs.gem.com/${ref}/${encodeURIComponent(externalId)}`;

      return {
        externalId,
        title: job.title.trim(),
        applyUrl,
        locationTexts,
        countryCodes: [],
        structuredCity: null,
        workplace,
        descriptionText,
        department: text(job.departments?.[0]?.name),
        employmentType,
        publishedAt: isoDate(job.first_published_at) ?? isoDate(job.created_at),
        validThrough: null,
        companyName: null,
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
