// Partner API settings (docs/adr/0017-partner-api.md). Every number an
// operator may want to change lives here or, per plan, in plans.ts.

export const PARTNER_BASE_PATH = "/partner";
export const PARTNER_API_PREFIX = "/partner/v1";
export const PARTNER_API_VERSION = "1.0.0";
export const PARTNER_PUBLIC_ORIGIN = "https://buscotrabajo.co";
export const PARTNER_CONTACT = "contacto@buscotrabajo.co";

export const PAGE_SIZE_DEFAULT = 50;
export const PAGE_SIZE_MAX = 500;

/** Closed vacancies stay in the change feed this long. */
export const CLOSED_RETENTION_DAYS = 60;
export const USAGE_RETENTION_DAYS = 400;
/** /status says `stale: true` when the last refresh is older than this. */
export const STALE_AFTER_HOURS = 30;

/** Vacancies per compressed part of the daily file. */
export const EXPORT_PART_SIZE = 1_000;

export const DB_POOL_MAX = 2;
export const DB_STATEMENT_TIMEOUT_MS = 8_000;
/** Requests working at the same time, for all clients together. */
export const GLOBAL_CONCURRENCY = 2;
/**
 * A slot rests this many times what its work took, so partner traffic leaves
 * most of the database to the site, and backs off by itself when it is slow.
 */
export const GLOBAL_REST_FACTOR = 3;
export const GLOBAL_REST_MAX_MS = 1_000;
/** Free trials that users may start by themselves, all together, per day. */
export const SELF_SERVICE_TRIALS_PER_DAY = 50;
/** Of those, how many may come from one IP (offices and mobile networks share one). */
export const SELF_SERVICE_TRIALS_PER_IP = 5;
export const SELF_SERVICE_KEYS_PER_DAY = 10;
export const SELF_SERVICE_REQUESTS_PER_MINUTE = 60;
export const GLOBAL_QUEUE_MAX = 20;
export const GLOBAL_QUEUE_WAIT_MS = 5_000;
/** Free trials have their own shorter line, so they never fill the shared one. */
export const TRIAL_CONCURRENCY = 1;
export const TRIAL_QUEUE_MAX = 5;
export const EXPORT_CONCURRENCY = 2;
/** A download that takes longer than this is cut. */
export const EXPORT_MAX_MS = 10 * 60_000;

/** A client that does not read its answer is cut after this. */
export const RESPONSE_MAX_MS = 30_000;

/** How long a key, its plan and its revocation may stay cached in memory. */
export const AUTH_CACHE_MS = 60_000;
export const STATE_CACHE_MS = 30_000;
export const USAGE_FLUSH_MS = 60_000;
/** Bad keys per IP before answering 429, per 5 minutes. */
export const AUTH_FAILURE_LIMIT = 20;
export const AUTH_FAILURE_WINDOW_MS = 5 * 60_000;
/** The list of keys that exist is re-read at most this often. */
export const KEY_LIST_MS = 5_000;
/** Docs, OpenAPI and requests without a valid key, per IP and minute. */
export const ANONYMOUS_REQUESTS_PER_MINUTE = 60;
/** The public test key has no client: it is limited per IP. */
export const SANDBOX_REQUESTS_PER_MINUTE = 30;

/** Smallest group with a published salary before a figure is given. */
export const MIN_SALARY_SAMPLE = 30;

export function partnerApiEnabled(env: NodeJS.ProcessEnv = process.env): boolean {
  return env.PARTNER_API_ENABLED === "true";
}
