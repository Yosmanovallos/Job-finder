// Browser-safe half of B2B M4 (employer-programs.ts holds the server side,
// which reads files). Server HTML and the React page both take their labels
// and their ordering from here, so the two never disagree.

export const VERIFIED_LABEL = "Empresa verificada";
export const FEATURED_LABEL = "Destacada por la empresa";

/** What the company page receives; absent from every payload unless something applies. */
export interface CompanyProgramView {
  verified: { verifiedAt: string; method: string } | null;
  featuredJobId: string | null;
}

/** Moves the featured job to the top; same array back when there is none. */
export function withFeaturedFirst<T extends { jobId: string }>(jobs: T[], featuredJobId: string | null | undefined): T[] {
  if (!featuredJobId) return jobs;
  const index = jobs.findIndex((job) => job.jobId === featuredJobId);
  if (index <= 0) return jobs;
  return [jobs[index], ...jobs.slice(0, index), ...jobs.slice(index + 1)];
}
