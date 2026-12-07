import { z } from "zod";
import { matchColombia } from "../colombia-location.js";
import { htmlToText, isoDate, safeJson, text } from "../text.js";
import type { BoardListing, HttpGet, ListOptions, RawAtsPosting } from "../types.js";

/**
 * Workable public jobs widget (`GET /api/v1/widget/accounts/{slug}`),
 * docs/source-catalog/workable.md. Returns the entire published board in one
 * unpaginated JSON response, including structured country_code, city,
 * telecommuting flag, shortcode and created_at. When knownIds/detailBudget are
 * supplied, fetches descriptions for NEW or previously undescribed
 * Colombia-matching postings via `/api/v2/accounts/{slug}/jobs/{shortcode}`
 * without failing the listing if detail calls are skipped or fail.
 */

export const WORKABLE_REF = /^(?:[a-z0-9][a-z0-9-]{0,99}|company\/[A-Za-z0-9]{10,40})$/i;

export function isWorkableCompanyHashRef(ref: string): boolean {
  return /^company\//i.test(ref);
}

const WORKABLE_WORKPLACE: Record<string, RawAtsPosting["workplace"]> = {
  remote: "remote",
  hybrid: "hybrid",
  on_site: "onsite",
  "on-site": "onsite",
  onsite: "onsite"
};

const MAX_PUBLIC_COMPANY_PAGES = 40;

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
    description: z.string().nullable().optional(),
    requirements: z.string().nullable().optional(),
    benefits: z.string().nullable().optional(),
    workplace: z.string().nullable().optional(),
    remote: z.boolean().nullable().optional(),
    type: z.string().nullable().optional()
  })
  .passthrough();

const WorkablePublicLocation = z
  .object({
    city: z.string().nullable().optional(),
    subregion: z.string().nullable().optional(),
    countryName: z.string().nullable().optional(),
    countryCode: z.string().nullable().optional()
  })
  .passthrough();

const WorkablePublicJob = z
  .object({
    id: z.string(),
    title: z.string(),
    state: z.string().nullable().optional(),
    url: z.string(),
    description: z.string().nullable().optional(),
    requirementsSection: z.string().nullable().optional(),
    benefitsSection: z.string().nullable().optional(),
    employmentType: z.string().nullable().optional(),
    department: z.union([z.string(), z.array(z.string())]).nullable().optional(),
    workplace: z.string().nullable().optional(),
    created: z.string().nullable().optional(),
    updated: z.string().nullable().optional(),
    location: WorkablePublicLocation.nullable().optional(),
    locations: z.array(z.union([z.string(), WorkablePublicLocation])).nullable().optional(),
    company: z.object({ title: z.string().nullable().optional() }).passthrough().nullable().optional()
  })
  .passthrough();

const WorkablePublicCompanyResponse = z
  .object({
    title: z.string().nullable().optional(),
    totalSize: z.number().nullable().optional(),
    nextPageToken: z.string().nullable().optional(),
    jobs: z.array(WorkablePublicJob)
  })
  .passthrough();

function extractPublicCountryCode(loc: z.infer<typeof WorkablePublicLocation>): string | null {
  const code = text(loc.countryCode)?.toUpperCase();
  if (code && /^[A-Z]{2}$/.test(code)) return code;
  const countryName = text(loc.countryName);
  if (countryName && /^colombia$/i.test(countryName)) return "CO";
  return null;
}

function publicJobLocations(job: z.infer<typeof WorkablePublicJob>): {
  locationTexts: string[];
  countryCodes: string[];
  structuredCity: string | null;
} {
  const locationTexts: string[] = [];
  const seenTexts = new Set<string>();
  const countryCodes: string[] = [];
  const seenCodes = new Set<string>();
  const colombiaCities: string[] = [];

  const pushText = (val: string | null) => {
    if (!val) return;
    const key = val.toLowerCase();
    if (!seenTexts.has(key)) {
      seenTexts.add(key);
      locationTexts.push(val);
    }
  };
  const pushCode = (code: string | null) => {
    if (code && !seenCodes.has(code)) {
      seenCodes.add(code);
      countryCodes.push(code);
    }
  };

  const addLocationObj = (loc: z.infer<typeof WorkablePublicLocation> | null | undefined) => {
    if (!loc) return;
    const parts = [text(loc.city), text(loc.subregion), text(loc.countryName)].filter((v): v is string => v !== null);
    if (parts.length > 0) pushText(parts.join(", "));
    const code = extractPublicCountryCode(loc);
    pushCode(code);
    if (code === "CO") {
      const city = text(loc.city);
      if (city) colombiaCities.push(city);
    }
  };

  addLocationObj(job.location);
  for (const entry of job.locations ?? []) {
    if (typeof entry === "string") {
      const trimmed = text(entry);
      if (!trimmed || trimmed.toUpperCase() === "TELECOMMUTE") continue;
      if (/^colombia$/i.test(trimmed)) pushCode("CO");
      pushText(trimmed);
    } else {
      addLocationObj(entry);
    }
  }

  const primaryCode = job.location ? extractPublicCountryCode(job.location) : null;
  const primaryCity = primaryCode === "CO" ? text(job.location?.city) : null;
  const uniqueColombiaCities = [...new Set(colombiaCities)];
  const structuredCity = primaryCity ?? (uniqueColombiaCities.length === 1 ? uniqueColombiaCities[0] : null);
  return { locationTexts, countryCodes, structuredCity };
}

async function listWorkablePublicCompany(hash: string, http: HttpGet, options: ListOptions): Promise<BoardListing> {
  const seenIds = new Set<string>();
  const seenTokens = new Set<string>();
  const postings: RawAtsPosting[] = [];
  let pageToken: string | null = null;
  let companyTitle: string | null = null;
  let firstEtag: string | null = null;
  let firstLastModified: string | null = null;

  for (let page = 0; page < MAX_PUBLIC_COMPANY_PAGES; page++) {
    const url =
      page === 0
        ? `https://jobs.workable.com/api/v1/companies/${hash}`
        : `https://jobs.workable.com/api/v1/companies/${hash}?pageToken=${encodeURIComponent(pageToken!)}`;
    const response = await http(
      url,
      page === 0 ? { ifNoneMatch: options.ifNoneMatch ?? undefined, ifModifiedSince: options.ifModifiedSince ?? undefined } : undefined
    );
    if (page === 0 && response.status === 304) {
      return {
        kind: "not_modified",
        detail: "HTTP 304 Not Modified",
        etag: response.headers?.etag ?? options.ifNoneMatch ?? null,
        lastModified: response.headers?.["last-modified"] ?? options.ifModifiedSince ?? null
      };
    }
    if (response.status === 404) {
      return { kind: "not_found", detail: "Workable respondió 404 para este tablero" };
    }
    if (response.status !== 200) {
      return { kind: "error", detail: `HTTP ${response.status} en la página ${page + 1}` };
    }
    if (page === 0) {
      firstEtag = response.headers?.etag ?? null;
      firstLastModified = response.headers?.["last-modified"] ?? null;
    }

    const parsed = WorkablePublicCompanyResponse.safeParse(safeJson(response.body));
    if (!parsed.success) {
      return { kind: "error", detail: `Workable devolvió forma inesperada en la página ${page + 1}` };
    }
    companyTitle = companyTitle ?? text(parsed.data.title);

    for (const job of parsed.data.jobs) {
      if (job.state && job.state.toLowerCase() !== "published") continue;
      if (seenIds.has(job.id)) continue;
      seenIds.add(job.id);

      const { locationTexts, countryCodes, structuredCity } = publicJobLocations(job);
      const sections = [job.description, job.requirementsSection, job.benefitsSection]
        .map((section) => (section ? htmlToText(section) : ""))
        .filter(Boolean);
      const descriptionText = sections.length > 0 ? sections.join("\n\n") : null;
      const department = Array.isArray(job.department)
        ? text(job.department.map(text).filter(Boolean).join(", "))
        : text(job.department);

      postings.push({
        externalId: job.id,
        title: job.title.trim(),
        applyUrl: job.url,
        locationTexts,
        countryCodes,
        structuredCity,
        workplace: WORKABLE_WORKPLACE[(job.workplace ?? "").trim().toLowerCase()] ?? null,
        descriptionText,
        department,
        employmentType: text(job.employmentType),
        publishedAt: isoDate(job.created ?? job.updated),
        validThrough: null,
        companyName: text(job.company?.title) ?? companyTitle,
        partial: descriptionText === null
      });
    }

    const next = text(parsed.data.nextPageToken);
    if (!next) {
      return {
        kind: "complete",
        boardTotal: postings.length,
        postings,
        etag: firstEtag,
        lastModified: firstLastModified
      };
    }
    if (seenTokens.has(next)) {
      return { kind: "error", detail: "paginación repetida en Workable: listado incompleto" };
    }
    seenTokens.add(next);
    pageToken = next;
  }

  return { kind: "error", detail: `más de ${MAX_PUBLIC_COMPANY_PAGES} páginas: listado incompleto` };
}

export async function listWorkable(ref: string, http: HttpGet, options: ListOptions = {}): Promise<BoardListing> {
  if (isWorkableCompanyHashRef(ref)) {
    const hash = ref.replace(/^company\//i, "");
    return listWorkablePublicCompany(hash, http, options);
  }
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
    let workplace: RawAtsPosting["workplace"] = job.telecommuting === true ? "remote" : null;
    let employmentType = text(job.employment_type);
    let partial = true;
    const isColombia =
      matchColombia({ locationTexts, countryCodes, structuredCity }) !== null;
    if (isColombia && budget > 0 && !known.has(job.shortcode)) {
      budget--;
      try {
        const detailResp = await http(`https://apply.workable.com/api/v2/accounts/${ref}/jobs/${job.shortcode}`);
        if (detailResp.status === 200) {
          const detailParsed = WorkableDetail.safeParse(safeJson(detailResp.body));
          if (detailParsed.success) {
            const detail = detailParsed.data;
            const sections = [detail.description, detail.requirements, detail.benefits]
              .map((section) => (section ? htmlToText(section) : ""))
              .filter(Boolean);
            descriptionText = sections.length > 0 ? sections.join("\n\n") : null;
            if (descriptionText) partial = false;
            const detailWorkplace = WORKABLE_WORKPLACE[(detail.workplace ?? "").trim().toLowerCase()];
            if (detailWorkplace) workplace = detailWorkplace;
            else if (detail.remote === true) workplace = "remote";
            employmentType = employmentType ?? text(detail.type);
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
      workplace,
      descriptionText,
      department: text(job.department),
      employmentType,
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
