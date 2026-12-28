// Public shapes of the partner API. schemas.ts describes the same shapes for
// OpenAPI, and the tests check every response against them.

export type WorkplaceType = "remote" | "hybrid" | "onsite";
export type CloseReason = "replaced" | "no_longer_listed" | "source_disabled";

export interface PartnerJob {
  id: string;
  status: "active" | "closed";
  title: string;
  company: { id: string | null; name: string | null };
  location: { raw: string | null; city: string | null; country: "CO" | "VE" | null };
  workplace_type: WorkplaceType | null;
  freelance: boolean;
  employment_type: string | null;
  roles: string[];
  salary: { min: number | null; max: number | null; currency: string | null; raw: string | null } | null;
  description: string | null;
  requirements: string[];
  technologies: string[];
  source: { primary: string; all: string[]; official: boolean };
  links: { original: string; buscotrabajo: string };
  dates: {
    published: string;
    first_seen: string;
    last_seen: string | null;
    expires: string | null;
    closed: string | null;
  };
  missing_fields: string[];
}

export interface CountRow {
  name: string;
  open_jobs: number;
}

export interface PartnerCompany {
  id: string;
  name: string;
  aliases: string[];
  website: string | null;
  careers_url: string | null;
  careers_platform: string | null;
  open_jobs: { total: number; CO: number; VE: number };
  cities: CountRow[];
  roles: CountRow[];
  sources: CountRow[];
  reputation: Array<{ source: string; score: number | null; scale: string; reviews: number | null; url: string }>;
  links: { buscotrabajo: string | null };
}

export interface PartnerCatalog {
  cities: CountRow[];
  roles: CountRow[];
  sources: Array<CountRow & { last_seen: string | null }>;
  employment_types: CountRow[];
  workplace_types: CountRow[];
}

export interface SalaryRow {
  city: string | null;
  role: string | null;
  currency: string;
  sample: number;
  p25: number;
  median: number;
  p75: number;
}

/** A vacancy ready to be stored: filter columns plus the public payload. */
export interface JobRecord {
  id: string;
  vacancy_key: string;
  content_hash: string;
  country: string | null;
  search_text: string;
  cities: string[];
  roles: string[];
  company_id: string | null;
  company_name: string | null;
  source: string;
  sources: string[];
  workplace_type: WorkplaceType | null;
  employment_type: string | null;
  salary_low: number | null;
  salary_top: number | null;
  salary_currency: string | null;
  has_salary: boolean;
  has_description: boolean;
  published_at: string;
  payload: PartnerJob;
}

/** A stored vacancy as the endpoints read it. */
export interface StoredJob {
  num: number;
  added_seq: number;
  change_seq: number;
  active: boolean;
  published_ms: number;
  close_reason: CloseReason | null;
  replaced_by: string | null;
  payload: PartnerJob;
}

export interface CatalogState {
  refreshed_at: string;
  /** Highest change_seq a client on every refresh / once a day may see. */
  max_seq: number;
  daily_seq: number;
  /** Closures up to here were deleted: older cursors are expired. */
  pruned_seq: number;
  catalog_total: number;
  disabled_sources: string[];
}
