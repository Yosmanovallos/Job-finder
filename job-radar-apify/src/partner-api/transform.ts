import { applyJobFilters, CITY_OPTIONS, roleTitleMatcher } from "../lib/job-filters.js";
import { getCountryConfig } from "../countries/index.js";
import { foldSearchText } from "../lib/company-identity.js";
import { isPlaceholderKey } from "../lib/company-key.js";
import { cityHubFilters } from "../lib/job-internal-links.js";
import { classifyModality } from "../lib/job-modality.js";
import { buildJobUrl } from "../lib/job-seo.js";
import { trustedEmploymentType } from "../lib/employment-type-trust.js";
import { DEFAULT_ROLES_200 } from "../queue/scheduler.js";
import { resolveOutboundUrl, type Job } from "../sources/types.js";
import type { JobRecord, PartnerJob, WorkplaceType } from "./types.js";

/**
 * Part of every content hash. Raise it when the code below changes what a
 * vacancy looks like: the next refresh then rewrites every row once.
 */
export const TRANSFORM_VERSION = "1";

export const OFFICIAL_SOURCE = "Portal oficial";

/** Columns of `jobs` a vacancy is built from. */
export interface RawJob {
  id: string;
  title: string;
  company: string | null;
  company_key: string;
  location: string | null;
  country: string | null;
  url: string;
  source: string;
  sources: unknown;
  published_at: Date | string;
  created_at: Date | string;
  valid_through: Date | string | null;
  description: string | null;
  requirements: unknown;
  technologies: unknown;
  employment_type: string | null;
  salary_min: string | number | null;
  salary_max: string | number | null;
  salary_currency: string | null;
  salary_raw: string | null;
  remote_type: string | null;
  vacancy_key: string;
  content_hash: string;
}

const OMITTED = "[contacto omitido]";
const EMAIL = /[a-z0-9._%+-]+\s?(?:@|\(at\)|\[at\])\s?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}/gi;
const CHAT_LINK = /(?:https?:\/\/)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|t\.me)\/\S+/gi;
// Colombian mobile (3xx) and landline (60x), Venezuelan 02xx/04xx, optional
// country code. Separators never join a longer number, so amounts such as
// 3.500.000 (7 digits) or a 12-digit reference stay untouched.
const PHONE =
  /(?<![\d.,$])(?:(?:\(?\+?57\)?[\s.-]?)?\(?(?:3\d{2}|60\d)\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}|(?:\(?\+?58\)?[\s.-]?)?\(?0?[24]\d{2}\)?[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2})(?![\d]|[.,]\d)/g;

/** Removes e-mail addresses, phone numbers and chat links from free text. */
export function stripContacts(text: string): string {
  return text.replace(CHAT_LINK, OMITTED).replace(EMAIL, OMITTED).replace(PHONE, OMITTED);
}

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() ? value.trim() : null;
}

function textList(value: unknown): string[] {
  return Array.isArray(value) ? value.map(text).filter((item): item is string => item !== null) : [];
}

function amount(value: string | number | null): number | null {
  const number = value === null ? NaN : Number(value);
  return Number.isFinite(number) && number > 0 ? number : null;
}

const iso = (value: Date | string) => new Date(value).toISOString();

export function cityLabels(country: string | null): string[] {
  const co = CITY_OPTIONS.filter((label) => label !== "Remoto");
  const ve = [...getCountryConfig("VE").cities];
  return country === "CO" ? co : country === "VE" ? ve : [...co, ...ve];
}

export const ROLE_LABELS: readonly string[] = [...new Set(DEFAULT_ROLES_200)];

const roleMatchers = ROLE_LABELS.map((label) => ({ label, matches: roleTitleMatcher(label) }));

function rolesForTitle(title: string): string[] {
  return roleMatchers.filter((role) => role.matches(title)).map((role) => role.label);
}

/** City labels per row, with the same filter the dashboard applies. */
function citiesForRows(rows: readonly RawJob[]): Map<string, string[]> {
  const out = new Map<string, string[]>();
  for (const country of ["CO", "VE"] as const) {
    const jobs = rows
      .filter((row) => row.country === country)
      .map((row) => ({ jobId: row.id, title: row.title, location: row.location ?? "", country, source: row.source }) as Job);
    if (jobs.length === 0) continue;
    for (const label of cityLabels(country)) {
      for (const job of applyJobFilters(jobs, cityHubFilters({ kind: "ciudad", label, country }))) {
        out.set(job.jobId, [...(out.get(job.jobId) ?? []), label]);
      }
    }
  }
  return out;
}

const WORKPLACE: Record<string, WorkplaceType> = { remoto: "remote", freelance: "remote", hibrido: "hybrid", presencial: "onsite" };

/**
 * The one place where a `jobs` row becomes a partner vacancy. Nothing is
 * dropped or guessed: an absent fact is null and named in missing_fields.
 */
export function transformJobs(rows: readonly RawJob[], disabledSources: readonly string[] = []): JobRecord[] {
  const cityMap = citiesForRows(rows);
  const roleCache = new Map<string, string[]>();
  return rows.map((row) => {
    let roles = roleCache.get(row.title);
    if (!roles) roleCache.set(row.title, (roles = rolesForTitle(row.title)));

    const cities = cityMap.get(row.id) ?? [];
    const placeholder = isPlaceholderKey(row.company_key);
    const companyId = placeholder ? null : row.company_key;
    const companyName = placeholder ? null : text(row.company);
    const country = row.country === "CO" || row.country === "VE" ? row.country : null;
    const modality = classifyModality({ source: row.source, remoteType: row.remote_type, title: row.title, location: row.location });
    const sources = [...new Set([row.source, ...textList(row.sources)])].filter((name) => !disabledSources.includes(name));

    const min = amount(row.salary_min);
    const max = amount(row.salary_max);
    const currency = text(row.salary_currency);
    const raw = text(row.salary_raw);
    // A number without a currency can be read as the wrong amount: only the
    // source's own text is given then (same rule as the site).
    const numeric = currency !== null && (min !== null || max !== null);
    const salary = numeric
      ? { min, max, currency, raw: raw && stripContacts(raw) }
      : raw
        ? { min: null, max: null, currency: null, raw: stripContacts(raw) }
        : null;

    const description = text(row.description);
    const payload: PartnerJob = {
      id: row.id,
      status: "active",
      title: stripContacts(row.title.trim()),
      company: { id: companyId, name: companyName },
      location: { raw: text(row.location), city: cities[0] ?? null, country },
      workplace_type: WORKPLACE[modality] ?? null,
      freelance: modality === "freelance",
      employment_type: trustedEmploymentType(row.source, row.employment_type)?.trim() ?? null,
      roles,
      salary,
      description: description && stripContacts(description),
      requirements: textList(row.requirements).map(stripContacts),
      technologies: textList(row.technologies),
      source: { primary: row.source, all: sources, official: sources.includes(OFFICIAL_SOURCE) },
      links: {
        original: resolveOutboundUrl(row.url),
        buscotrabajo: buildJobUrl({ jobId: row.id, title: row.title, location: row.location ?? "" })
      },
      dates: {
        published: iso(row.published_at),
        first_seen: iso(row.created_at),
        last_seen: null,
        expires: row.valid_through ? iso(row.valid_through) : null,
        closed: null
      },
      missing_fields: []
    };
    payload.missing_fields = missingFields(payload);
    return {
      id: row.id,
      vacancy_key: row.vacancy_key,
      content_hash: row.content_hash,
      country,
      search_text: foldSearchText(`${payload.title} ${companyName ?? ""}`),
      cities,
      roles,
      company_id: companyId,
      company_name: companyName,
      source: row.source,
      sources,
      workplace_type: payload.workplace_type,
      employment_type: payload.employment_type,
      salary_low: numeric ? (min ?? max) : null,
      salary_top: numeric ? (max ?? min) : null,
      salary_currency: numeric ? currency : null,
      has_salary: salary !== null,
      has_description: description !== null,
      published_at: payload.dates.published,
      payload
    };
  });
}

function missingFields(job: PartnerJob): string[] {
  const absent: Array<[string, boolean]> = [
    ["company", job.company.name === null],
    ["location", job.location.raw === null],
    ["city", job.location.city === null],
    ["workplace_type", job.workplace_type === null],
    ["employment_type", job.employment_type === null],
    ["salary", job.salary === null],
    ["description", job.description === null],
    ["requirements", job.requirements.length === 0],
    ["technologies", job.technologies.length === 0]
  ];
  return absent.filter(([, missing]) => missing).map(([name]) => name);
}
