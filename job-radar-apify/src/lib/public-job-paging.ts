/**
 * How far the site's own list (GET /api/jobs) pages, in vacancies.
 * PUBLIC_JOBS_MAX_DEPTH unset or invalid = not applied. The minimum
 * keeps a typing mistake from cutting the dashboard short.
 */
const MIN_DEPTH = 500;

export function publicJobsMaxDepth(value = process.env.PUBLIC_JOBS_MAX_DEPTH): number {
  const depth = /^\d+$/.test(value ?? "") ? Number(value) : 0;
  return depth >= MIN_DEPTH ? depth : Infinity;
}
