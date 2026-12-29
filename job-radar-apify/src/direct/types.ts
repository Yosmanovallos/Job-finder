/**
 * Official vacancies read straight from each employer's ATS
 * (docs/adr/0006-direct-employers.md). A separate corpus from `jobs`: nothing
 * here is ever written to that table.
 */

export const DIRECT_ATS_TYPES = [
  "greenhouse",
  "lever",
  "ashby",
  "smartrecruiters",
  "successfactors",
  "teamtailor",
  "workday",
  "phenom",
  "eightfold",
  "magneto",
  "google",
  "tp",
  "workeando",
  "frisby",
  "altipal",
  "workable",
  "avature",
  "recruitee",
  "pinpoint",
  "breezy",
  "bamboohr",
  "rippling",
  "jsonld_site",
  "oracle",
  "jazzhr",
  "zohorecruit",
  "comeet",
  "aira",
  "hiringroom",
  "jobvite",
  "trakstar",
  "personio",
  "gem",
  "freshteam",
  "adp",
  "paylocity",
  "ultipro",
  "join",
  "manatal",
  "jobscore"
] as const;
export type DirectAtsType = (typeof DIRECT_ATS_TYPES)[number];

export type Workplace = "onsite" | "hybrid" | "remote";

/** One posting as the ATS states it, before the Colombia filter. */
export interface RawAtsPosting {
  externalId: string;
  title: string;
  applyUrl: string;
  /** Every location string the ATS lists for the posting. */
  locationTexts: string[];
  /** ISO-3166 alpha-2 codes the ATS states in a structured field (upper case); [] when it has none. */
  countryCodes: string[];
  /** Structured city when the ATS has one. */
  structuredCity: string | null;
  /** Workplace only when the ATS states it in a field. */
  workplace: Workplace | null;
  descriptionText: string | null;
  department: string | null;
  employmentType: string | null;
  /** Posting date as stated by the ATS; null when it states none. */
  publishedAt: string | null;
  validThrough: string | null;
  /** Employer name as the ATS writes it, when it has one. */
  companyName: string | null;
  /**
   * True when the posting comes from a listing that lacks the detail fields
   * (description, validThrough): storing it must keep what an earlier detail
   * read saved instead of blanking it.
   */
  partial?: boolean;
}

/** A posting that passed the Colombia filter, ready to store. */
export interface DirectPosting {
  externalId: string;
  title: string;
  applyUrl: string;
  locationRaw: string;
  city: string | null;
  country: "CO";
  workplace: Workplace | null;
  descriptionText: string | null;
  department: string | null;
  employmentType: string | null;
  publishedAt: string | null;
  validThrough: string | null;
  contentHash: string;
  /** See RawAtsPosting.partial. */
  partial: boolean;
}

/**
 * A board listing. `complete` is true only when every page came back 200
 * with the expected shape — closures are applied only to complete listings.
 */
export type BoardListing =
  | {
      kind: "complete";
      boardTotal: number;
      postings: RawAtsPosting[];
      /**
       * New postings left out of this read because the per-board detail
       * budget ran out: they never were stored, so leaving them out closes
       * nothing, and the next read fetches them.
       */
      deferred?: number;
      /**
       * True when the connector returned a verified subset/window of a larger
       * board (e.g. Magneto >20 rows when the vacancies API count differs or is
       * unavailable; ADR 0018): seen postings are stored/refreshed, while
       * unseen rows are never marked missing or mass-closed.
       */
      partialBoard?: boolean;
      etag?: string | null;
      lastModified?: string | null;
    }
  | { kind: "not_modified"; detail: string; etag?: string | null; lastModified?: string | null }
  | { kind: "not_found"; detail: string }
  | { kind: "error"; detail: string };

/**
 * What a read already knows. Connectors whose listing lacks a date or a
 * description fetch the posting's own page only for ids not stored yet,
 * at most `detailBudget` per read.
 */
export interface ListOptions {
  knownIds?: ReadonlySet<string>;
  detailBudget?: number;
  now?: Date;
  ifNoneMatch?: string | null;
  ifModifiedSince?: string | null;
  /** Optional override for transient gateway retry pause (ms) in connectors that support one retry. */
  retryPauseMs?: number;
}

export interface EmployerSourceRef {
  atsType: DirectAtsType;
  atsRef: string;
}

/** Minimal HTTP surface the connectors need, injectable for tests. */
export interface HttpResponse {
  status: number;
  body: string;
  /** Only pagination, redirect and conditional-cache headers used by public endpoints. */
  headers?: { "x-wp-total"?: string; "x-wp-totalpages"?: string; etag?: string; "last-modified"?: string; location?: string };
  /** Parsed HTTP Retry-After delay in milliseconds when provided by the host. */
  retryAfterMs?: number | null;
}
/**
 * GET by default. `json` turns it into a POST with a JSON body (Workday's
 * public search endpoint only answers POST); `accept` asks for HTML/XML
 * (career sites read through their sitemap or JSON-LD).
 */
export interface HttpRequestInit {
  json?: unknown;
  /** Asks for HTML/XML. Such requests never follow redirects: a 3xx comes back as is. */
  accept?: string;
  /** Optional ETag sent as If-None-Match on GET requests. */
  ifNoneMatch?: string;
  /** Optional Last-Modified sent as If-Modified-Since on GET requests. */
  ifModifiedSince?: string;
  /**
   * Callers that implement their own bounded 429 retry (Workday) pass true so
   * boundedGet does not stack an inner retry on top of the connector retry.
   */
  noRetryOn429?: boolean;
}
export type HttpGet = (url: string, init?: HttpRequestInit) => Promise<HttpResponse>;
