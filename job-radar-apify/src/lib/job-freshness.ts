/**
 * The single definition of "a job that may be shown" (ADR 0005 + ADR 0018).
 *
 * - Third-party job boards (`direct_job_id IS NULL`): live while published
 *   within the last MAX_JOB_AGE_DAYS (30) days and not past `valid_through`.
 * - Verified official ATS portals (`direct_job_id IS NOT NULL`, actively
 *   confirmed open on the employer's own career portal): live while published
 *   within MAX_DIRECT_JOB_AGE_DAYS (90) days — or up to
 *   MAX_DIRECT_DEADLINE_AGE_DAYS (180) days when the ATS declares an explicit
 *   future `valid_through` within MAX_TRUSTED_VALID_THROUGH_DAYS (365) days —
 *   and not past `valid_through`.
 *
 * Every public read path filters with liveJobSql(), purgeOldJobs() archives
 * what fails it, and validateJobs() refuses to ingest stale board rows — one
 * shared rule across SQL and TypeScript.
 *
 * `published_at` is set once at first sighting and never refreshed on a
 * re-scrape, preserving truthful `datePosted` in JobPosting JSON-LD.
 */

export const MAX_JOB_AGE_DAYS = 30;
export const MAX_DIRECT_JOB_AGE_DAYS = 90;
export const MAX_DIRECT_DEADLINE_AGE_DAYS = 180;
export const MAX_TRUSTED_VALID_THROUGH_DAYS = 365;

const DAY_MS = 24 * 60 * 60 * 1000;

export interface JobFreshnessOptions {
  /** True when the row is a verified official ATS vacancy (`direct_jobs` / `direct_job_id IS NOT NULL`). */
  official?: boolean;
}

/** Recognizes a projected official ATS row in memory (`direct_job_id` or `source === "Portal oficial"`). */
export function isOfficialJobLike(
  row:
    | {
        directJobId?: string | null;
        direct_job_id?: string | null;
        source?: string | null;
      }
    | null
    | undefined
): boolean {
  return Boolean(row && (row.directJobId || row.direct_job_id || row.source === "Portal oficial"));
}

/**
 * SQL predicate, true for a live `jobs` row. `alias` is the jobs table alias in
 * the calling query, or "" for an unaliased `FROM jobs`.
 */
export function liveJobSql(alias = ""): string {
  const col = (name: string) => (alias ? `${alias}.${name}` : name);
  const pub = col("published_at");
  const vt = col("valid_through");
  const directId = col("direct_job_id");
  const boardWindow = `(${directId} IS NULL AND ${pub} >= NOW() - INTERVAL '${MAX_JOB_AGE_DAYS} days')`;
  const officialWindow =
    `(${directId} IS NOT NULL AND (${pub} >= NOW() - INTERVAL '${MAX_DIRECT_JOB_AGE_DAYS} days'` +
    ` OR (${vt} IS NOT NULL AND ${vt} > NOW() AND ${vt} <= NOW() + INTERVAL '${MAX_TRUSTED_VALID_THROUGH_DAYS} days'` +
    ` AND ${pub} >= NOW() - INTERVAL '${MAX_DIRECT_DEADLINE_AGE_DAYS} days')))`;
  return `((${boardWindow} OR ${officialWindow}) AND (${vt} IS NULL OR ${vt} > NOW()))`;
}

/** Why a job may not be shown, or null when it is live. Pure twin of liveJobSql(). */
export function jobStaleReason(
  publishedAt: string | Date | null | undefined,
  validThrough: string | Date | null | undefined,
  now: Date = new Date(),
  options?: JobFreshnessOptions
): string | null {
  const nowMs = now.getTime();
  const expires = validThrough ? new Date(validThrough).getTime() : Number.NaN;
  const hasTrustedFutureDeadline =
    Number.isFinite(expires) && expires > nowMs && expires <= nowMs + MAX_TRUSTED_VALID_THROUGH_DAYS * DAY_MS;
  const maxAgeDays = options?.official
    ? hasTrustedFutureDeadline
      ? MAX_DIRECT_DEADLINE_AGE_DAYS
      : MAX_DIRECT_JOB_AGE_DAYS
    : MAX_JOB_AGE_DAYS;

  if (publishedAt) {
    const published = new Date(publishedAt).getTime();
    if (Number.isFinite(published) && published < nowMs - maxAgeDays * DAY_MS) {
      return `publicada hace más de ${maxAgeDays} días`;
    }
  }
  if (validThrough) {
    if (Number.isFinite(expires) && expires <= nowMs) return "vencida según la fuente (validThrough)";
  }
  return null;
}

/** Official-ATS freshness twin used by `direct_jobs` ingestion (ADR 0018). */
export function directJobStaleReason(
  publishedAt: string | Date | null | undefined,
  validThrough: string | Date | null | undefined,
  now: Date = new Date()
): string | null {
  return jobStaleReason(publishedAt, validThrough, now, { official: true });
}
