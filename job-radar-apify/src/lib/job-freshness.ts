/**
 * The single definition of "a job that may be shown" (ADR 0005).
 *
 * A job — whether scraped from a third-party board or projected from a
 * verified official ATS portal — is live only while BOTH hold:
 *   - it was published within the last MAX_JOB_AGE_DAYS (30) days, and
 *   - the source's own expiration date (`valid_through`), when it states one,
 *     has not passed.
 *
 * Every public read path filters with liveJobSql(), purgeOldJobs() archives
 * what fails it, selectColombianPostings() / validateJobs() refuse to ingest
 * stale rows, and syncProjections() retires projections past 30 days — one
 * shared rule across SQL and TypeScript.
 *
 * `published_at` is set once at first sighting and never refreshed on a
 * re-scrape, preserving truthful `datePosted` in JobPosting JSON-LD.
 */

export const MAX_JOB_AGE_DAYS = 30;

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * SQL predicate, true for a live `jobs` row. `alias` is the jobs table alias in
 * the calling query, or "" for an unaliased `FROM jobs`. The comparison on
 * valid_through matches seoReadySql() (src/lib/google-job-readiness.ts).
 */
export function liveJobSql(alias = ""): string {
  const col = (name: string) => (alias ? `${alias}.${name}` : name);
  return `(${col("published_at")} >= NOW() - INTERVAL '${MAX_JOB_AGE_DAYS} days' AND (${col("valid_through")} IS NULL OR ${col("valid_through")} > NOW()))`;
}

/** Why a job may not be shown, or null when it is live. Pure twin of liveJobSql(). */
export function jobStaleReason(
  publishedAt: string | Date | null | undefined,
  validThrough: string | Date | null | undefined,
  now: Date = new Date()
): string | null {
  if (publishedAt) {
    const published = new Date(publishedAt).getTime();
    if (Number.isFinite(published) && published < now.getTime() - MAX_JOB_AGE_DAYS * DAY_MS) {
      return `publicada hace más de ${MAX_JOB_AGE_DAYS} días`;
    }
  }
  if (validThrough) {
    const expires = new Date(validThrough).getTime();
    if (Number.isFinite(expires) && expires <= now.getTime()) return "vencida según la fuente (validThrough)";
  }
  return null;
}
