import crypto from "crypto";
import dotenv from "dotenv";
import { pool } from "./client.js";
import type { Job } from "../sources/types.js";
import { normalizeJobUrl, resolveOutboundUrl } from "../sources/types.js";
import { getCountryConfig } from "../countries/index.js";
import { saveRunToCache } from "../cache-manager.js";
import { validateJobs } from "./job-validator.js";
import { PAYWALL_ENABLED } from "../config.js";
import { getRoleMatchWords } from "../lib/job-filters.js";
import {
  buildSearchPlan,
  planIndexQuery,
  SEARCH_WORDS_SQL,
  roleTitleFilter,
  roleTitlesIndexQuery,
  sqlLowerText,
  sqlPrefilterText,
  sqlSearchTitle,
  type IndexQuery,
  type ResidualWord,
  type SearchPlan,
  type TitlePattern
} from "../lib/job-search-intent.js";
import type { JobFilterParams } from "../lib/job-filters.js";
import { interpretSearch } from "../lib/job-search-query.js";
import { FREELANCE_SOURCES, modalityForFilter, sqlJobModality } from "../lib/job-modality.js";
import { initialDetailStatus, refreshGoogleReadinessInTransaction } from "./job-readiness-repository.js";
import { sourceSupportsDetail } from "../sources/detail-capability.js";
import { seoReadySql } from "../lib/google-job-readiness.js";
import { experienceForFilter, sqlSinExperiencia } from "../lib/job-experience.js";
import { sqlParaEmpezar, sqlTitleIsEntryLevel } from "../lib/job-entry-level.js";
import { scheduleForFilter, scheduleIndexQuery, sqlSchedule } from "../lib/job-schedule.js";
import { INTENT_PAGE_CACHE_ENTRIES } from "../lib/intent-pages.js";
import { liveJobSql } from "../lib/job-freshness.js";
import { findExpiredUrlHashes } from "./expired-job-repository.js";
import { StaleWhileRevalidateCache } from "../lib/stale-while-revalidate-cache.js";
import { clipVarchar } from "../lib/varchar.js";
import type { MarketRow } from "../lib/market-report.js";
import { RECENT_SITEMAP_WINDOW_HOURS, type RecentReadyJob } from "../lib/recent-jobs.js";
import { copySpecificCityMismatchSql } from "../lib/official-copy-location.js";
import { trustedEmploymentType } from "../lib/employment-type-trust.js";
import {
  VACANCY_IDENTITY_KEYS,
  companyKeySql,
  storedCompanyKeySql,
  foldSearchText,
  foldedCompanySql,
  isPlaceholderCompanyKeySql,
  vacancyGroupKeySql,
  vacancyIdentitySourceSql
} from "../lib/company-identity.js";

dotenv.config();

export type SubscriptionTier = "free" | "pro" | "pro_max";

// SHA256 helper for url_hash. Delegates URL normalization to
// normalizeJobUrl (sources/types.ts) so the DB-level hash and the
// in-memory per-adapter dedup (deduplicateJobs) always agree on what
// counts as "the same URL" — they used to have separate, drifting
// implementations, which is how a job id living in the query string
// (e.g. Indeed's `?jk=`) went unnoticed on one side.
export function computeUrlHash(url: string): string {
  return crypto.createHash("sha256").update(normalizeJobUrl(url)).digest("hex");
}

/**
 * Secondary dedup key based on content (title + company + location).
 * Catches the same posting even when its URL varies between searches.
 */
// Fallback is the job's own country's name — NOT a literal "colombia" — so a
// Venezuela job with no location can never collide with a Colombia job with
// no location just because they share the same fallback bucket (they used
// to, before jobs.country existed). This is provably a no-op for every row
// that predates the Venezuela expansion: pre-existing rows all have
// country='CO' (or NULL, meaning remote), and getCountryConfig treats both
// as Colombia (see countries/index.ts's DEFAULT_COUNTRY) — same as
// getCountryConfig('CO').name.toLowerCase() === "colombia", the exact
// literal this replaces. See scripts/verify-fingerprint-compat.ts, which
// confirms that empirically against the real corpus before this ships.
/**
 * Runs `sql`; if the official-vacancy projection columns are not migrated yet
 * (ADR 0006 §10, error 42703), runs it again without the copy clause, so a
 * deploy that lands before the migration never breaks scraping.
 */
async function queryWithProjectionFallback(sql: string, params: unknown[]) {
  try {
    return await pool.query(sql, params);
  } catch (error) {
    if ((error as { code?: string })?.code !== "42703") throw error;
    return pool.query(sql.replace("(is_active = TRUE OR superseded_by IS NOT NULL)", "is_active = TRUE").replace("ORDER BY is_active DESC", ""), params);
  }
}

export function computeContentFingerprint(job: Job): string {
  const normalized = [
    job.title.toLowerCase().trim(),
    (job.company || "confidencial").toLowerCase().trim(),
    (job.location || getCountryConfig(job.country).name).toLowerCase().trim()
  ].join("|");
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

/**
 * Saves a list of scraped jobs to Postgres with url_hash deduplication and sources array merging.
 */
export interface InsertedJobRef {
  id: string;
  url: string;
  source: string;
}

export async function saveJobs(
  jobs: Job[],
  roleOrigin: string = "General"
): Promise<{ savedCount: number; duplicateCount: number; validCount: number; insertedJobs: InsertedJobRef[] }> {
  let savedCount = 0;
  let duplicateCount = 0;
  // Job SEO V2: new rows are evaluated by the shared Google readiness gate
  // right after insert (refreshGoogleReadiness), which is the ONLY path that
  // may queue URL_UPDATED. A thin row is saved and user-visible, but never
  // notified — the old "enqueue every describable new row" block is gone.
  // Fase de enriquecimiento (fuentes HTML con fetch de detalle) — solo las
  // filas realmente nuevas de esta corrida, nunca las re-vistas. Ver
  // ScrapeWorker.processRoleJob, que es el único consumidor.
  const insertedJobs: InsertedJobRef[] = [];

  const { valid, discarded } = validateJobs(jobs);
  if (discarded.length > 0) {
    console.warn(
      `🛑 [Reviewer] ${discarded.length} vacante(s) descartada(s) por no cumplir el contrato:`
    );
    for (const { job, reason } of discarded) {
      console.warn(`   - "${job.title || "(sin título)"}" (${job.source || "?"}): ${reason}`);
    }
  }

  // A URL purged as expired never comes back as "new" (src/lib/job-freshness.ts):
  // a source that keeps listing an old posting without its own date would
  // otherwise re-insert it with published_at = now on the very next tick.
  const expiredHashes = await findExpiredUrlHashes(valid.map((job) => computeUrlHash(job.url)));
  if (expiredHashes.size > 0) {
    console.warn(`🧹 [Reviewer] ${expiredHashes.size} URL(s) ya vencida(s) omitida(s) — no se reinsertan.`);
  }

  for (const job of valid) {
    const hash = computeUrlHash(job.url);
    if (expiredHashes.has(hash)) continue;
    const fingerprint = computeContentFingerprint(job);
    const publishedAt =
      job.publishedAt && !isNaN(new Date(job.publishedAt).getTime())
        ? new Date(job.publishedAt).toISOString()
        : new Date().toISOString();

    // Check content fingerprint FIRST — if a job with the same
    // title+company+location already exists (regardless of URL), just
    // merge the source and skip insertion entirely.
    const existingByFingerprint = await queryWithProjectionFallback(
      // A copy superseded by an official vacancy (ADR 0006 §10.6) still
      // absorbs its re-scrapes: otherwise a new URL for the same posting
      // would insert a second, ACTIVE copy next to the official one.
      `SELECT id, url_hash, sources, source FROM jobs
       WHERE content_fingerprint = $1 AND url_hash != $2 AND (is_active = TRUE OR superseded_by IS NOT NULL)
       ORDER BY is_active DESC
       LIMIT 1`,
      [fingerprint, hash]
    );

    if (existingByFingerprint.rows.length > 0) {
      // Duplicate by content: merge source into the existing record
      const existing = existingByFingerprint.rows[0];
      const sources: string[] = Array.isArray(existing.sources) ? existing.sources : [];
      // last_seen_at bumped unconditionally (not just when sources[] grows)
      // — the whole point is "this job was rediscovered just now," which is
      // true on every match here, source-array change or not. See
      // docs/SEO-PLAN.md §9.2 / migrate-last-seen-at.ts.
      if (!sources.includes(job.source)) {
        await pool.query(
          `UPDATE jobs SET sources = sources || to_jsonb($2::text), last_seen_at = NOW() WHERE id = $1`,
          [existing.id, job.source]
        );
      } else {
        await pool.query(`UPDATE jobs SET last_seen_at = NOW() WHERE id = $1`, [existing.id]);
      }
      duplicateCount++;
      continue;
    }

    // Never "public by default" for Google: the detail state is decided at
    // insert — complete listing text, a pending detail fetch, or unsupported.
    const initial = initialDetailStatus(job, sourceSupportsDetail(job.source));
    const result = await (async () => {
      const client = await pool.connect();
      try {
        await client.query("BEGIN");
        const inserted = await client.query(
      `INSERT INTO jobs (url_hash, content_fingerprint, title, company, location, url, source, sources, date_text, published_at, role_origin, country,
                          description, requirements, technologies, employment_type, salary_min, salary_max, salary_currency, salary_raw, applicant_count,
                          description_source, description_kind, remote_type, applicant_countries, valid_through,
                          detail_status, detail_last_error, detail_next_attempt_at, description_fetched_at)
       VALUES ($1, $11, $2, $3, $4, $5, $6, jsonb_build_array($10::text), $7, $8, $9, $12,
               $13, $14::jsonb, $15::jsonb, $16, $17, $18, $19, $20, $21,
               CASE WHEN $13::text IS NOT NULL THEN 'listing' END, $22::text, $23::text, $24::jsonb, $25::timestamptz,
               $26::text, $27::text, CASE WHEN $26::text = 'pending' THEN NOW() END,
               CASE WHEN $13::text IS NOT NULL THEN NOW() END)
       ON CONFLICT (url_hash) DO UPDATE SET
         sources = CASE
           WHEN jobs.sources @> to_jsonb(EXCLUDED.source::text) THEN jobs.sources
           ELSE jobs.sources || to_jsonb(EXCLUDED.source::text)
         END,
         -- The fix for the URL-churn bug (docs/SEO-PLAN.md §9.2): this was
         -- the missing line. Without it, a job re-scraped every 15 minutes
         -- for months still looked "first seen 30+ days ago" to
         -- purgeOldJobs(), got hard-deleted, and came back with a brand-new
         -- id/URL on the very next tick — resetting any indexing signal
         -- Google had accumulated on the old URL. created_at intentionally
         -- stays untouched (it answers "when was this job first posted,"
         -- not "is it still live").
         --
         -- Deliberately NOT setting description/requirements/technologies/
         -- employment_type/salary_*/applicant_count here: those only get
         -- written on first INSERT of a genuinely new row. A job re-seen on
         -- a later tick is already in the table — it keeps whatever detail
         -- (or lack of it) it had when first captured, never backfilled.
         last_seen_at = NOW()
       RETURNING id, (xmax = 0) AS inserted`,
      [
        hash,
        job.title,
        clipVarchar(job.company),
        clipVarchar(job.location),
        job.url,
        job.source,
        job.dateText,
        publishedAt,
        clipVarchar(roleOrigin),
        job.source,
        fingerprint,
        // undefined -> NULL (pg driver), same as any other unset field —
        // callers that don't stamp country (tests, ad-hoc scripts) simply
        // get a NULL row, same as a remote job. ON CONFLICT deliberately
        // does NOT update country on a re-scrape of an existing URL: a
        // job's country is a fact about where it was posted, not about
        // which tick most recently re-discovered it.
        job.country ?? null,
        job.description ?? null,
        JSON.stringify(job.requirements ?? []),
        JSON.stringify(job.technologies ?? []),
        job.employmentType ?? null,
        job.salaryMin ?? null,
        job.salaryMax ?? null,
        job.salaryCurrency ?? null,
        clipVarchar(job.salaryRaw ?? null),
        job.applicantCount ?? null,
        job.description ? job.descriptionKind ?? "full" : null,
        job.remoteType ?? null,
        job.applicantCountries && job.applicantCountries.length > 0 ? JSON.stringify(job.applicantCountries) : null,
        job.validThrough ?? null,
        initial.status,
        initial.lastError
      ]
        );
        if (inserted.rows[0]?.inserted) {
          await refreshGoogleReadinessInTransaction(client, inserted.rows[0].id, { contentObtained: true });
        }
        await client.query("COMMIT");
        return inserted;
      } catch (error) {
        await client.query("ROLLBACK").catch(() => undefined);
        throw error;
      } finally {
        client.release();
      }
    })();

    if (result.rows[0]?.inserted) {
      savedCount++;
      insertedJobs.push({ id: result.rows[0].id, url: job.url, source: job.source });
    } else {
      duplicateCount++;
    }
  }

  // Also persist run metadata to local JSON cache for GET /api/runs (history
  // browsing, not paywall-relevant). `data/jobs-cache.json` is tracked in
  // git — description/requirements can run into thousands of characters
  // per job across hundreds of roles, so they're stripped here rather than
  // let this file balloon; the full detail already lives in Postgres.
  try {
    const runId = `run_${Date.now()}`;
    const lightweightJobs = jobs.map(({ description: _description, requirements: _requirements, ...rest }) => rest);
    saveRunToCache({
      id: runId,
      name: `${roleOrigin} (${jobs.length} Vacantes)`,
      role: roleOrigin,
      timestamp: new Date().toISOString(),
      jobs: lightweightJobs
    });
  } catch (e) {
    console.warn("[JobRepository] Warning: Could not save run to local cache file:", e);
  }

  console.log(
    `💾 [JobRepository] Guardado en Postgres: ${savedCount} nuevas vacantes, ${duplicateCount} fusionadas en deduplicación.`
  );
  // validCount: jobs that passed validateJobs — lets run telemetry (P2) tell
  // "source returned nothing" apart from "everything it returned was rejected".
  return { savedCount, duplicateCount, validCount: valid.length, insertedJobs };
}

// The active corpus is inherently bounded — `purgeOldJobs` deletes anything
// older than 30 days — so this comfortably covers the full corpus in one
// response without needing real pagination. The dashboard's filters are
// designed to run instantly client-side over the whole array (see
// `tests/validate-dashboard-filters.ts`); a default this low used to mean
// `/api/jobs` silently returned only the 100 most-recent jobs, so any search
// or filter that didn't match one of those happened to return nothing even
// though matching jobs existed elsewhere in the table.
const DEFAULT_JOBS_LIMIT = 5000;

/**
 * Retrieves jobs from Postgres with real, unmasked data — used by internal
 * consumers (social digest generator, admin tooling, tests) that need the
 * actual company/location/url. `isLocked` (published within the last 48h) is
 * computed in SQL so callers can decide what to do with it; the paywall
 * masking itself lives in `maskLockedFields`, applied only to the public
 * `/api/jobs` HTTP response — never here, so internal jobs never see nulls.
 */
export async function getJobs(
  limit: number = DEFAULT_JOBS_LIMIT,
  offset: number = 0
) {
  // The shared identity keys collapse board URL variants. Official rows with
  // different descriptions remain separate; exact official reposts collapse.
  // The subquery picks the most-recently-published row for each group; the outer query re-sorts
  // chronologically so the dashboard's default order is preserved.
  const result = await pool.query(
    `SELECT * FROM (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              id, url_hash, title, company, location, url, source, sources, date_text, published_at, role_origin, country,
              description, requirements, technologies, employment_type, salary_min, salary_max, salary_currency, salary_raw, applicant_count,
              (published_at > NOW() - INTERVAL '48 hours') AS is_locked
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ) deduped
     ORDER BY published_at DESC, id DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return result.rows.map((row) => {
    const sources: string[] = Array.isArray(row.sources) ? row.sources : [];
    const alsoIn = sources.filter((s) => s !== row.source);

    return {
      jobId: row.id,
      title: row.title,
      company: row.company,
      location: row.location,
      url: resolveOutboundUrl(row.url),
      dateText: row.date_text,
      source: row.source,
      sources,
      alsoIn,
      role_origin: row.role_origin,
      country: row.country,
      publishedAt: row.published_at,
      isLocked: row.is_locked,
      description: row.description,
      requirements: Array.isArray(row.requirements) ? row.requirements : [],
      technologies: Array.isArray(row.technologies) ? row.technologies : [],
      employmentType: trustedEmploymentType(row.source, row.employment_type),
      applicantCount: row.applicant_count,
      salary: buildSalaryLabel(row)
    };
  });
}

// Same DISTINCT ON dedupe as getJobs(), but omits description/requirements/
// technologies from the SELECT list. Those three columns (jsonb + long text)
// are most of getJobs()'s row weight at this corpus size, yet most callers
// (sitemap, category hub pages, /empresas, /dashboard SSR, company search)
// only ever read title/company/location/url/salary — never the job body.
// Egress incident 2026-08-15: those callers' shared cache (getJobsCached)
// was refetching the full heavy corpus every 120s regardless, and public
// bot/crawler traffic (not the 32 real MAU) drove that into 81GB/5GB quota
// exceeded. Callers that DO need the body for one specific job (the
// /empleos/:id and /api/jobs/:id detail routes) use getJobById() instead of
// pulling every row's description just to find one.
export async function getJobsLight(
  limit: number = DEFAULT_JOBS_LIMIT,
  offset: number = 0
) {
  const result = await pool.query(
    `SELECT * FROM (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              id, url_hash, title, company, location, url, source, sources, date_text, published_at, role_origin, country,
              employment_type, salary_min, salary_max, salary_currency, salary_raw, applicant_count,
              (published_at > NOW() - INTERVAL '48 hours') AS is_locked
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ) deduped
     ORDER BY published_at DESC, id DESC
     LIMIT $1 OFFSET $2`,
    [limit, offset]
  );

  return result.rows.map((row) => {
    const sources: string[] = Array.isArray(row.sources) ? row.sources : [];
    const alsoIn = sources.filter((s) => s !== row.source);

    return {
      jobId: row.id,
      title: row.title,
      company: row.company,
      location: row.location,
      url: resolveOutboundUrl(row.url),
      dateText: row.date_text,
      source: row.source,
      sources,
      alsoIn,
      role_origin: row.role_origin,
      country: row.country,
      publishedAt: row.published_at,
      isLocked: row.is_locked,
      description: null,
      requirements: [] as string[],
      technologies: [] as string[],
      employmentType: trustedEmploymentType(row.source, row.employment_type),
      applicantCount: row.applicant_count,
      salary: buildSalaryLabel(row)
    };
  });
}

export interface CanonicalSitemapJob {
  jobId: string;
  title: string;
  company: string | null;
  location: string | null;
  url: string | null;
  publishedAt: string | Date;
  isLocked: boolean;
  /** Real content-change time; NULL for legacy rows (then <lastmod> is omitted). */
  contentUpdatedAt: string | Date | null;
  /** Provenance for D1(b) (adsense-readiness F2): a third-party copy may be left out. */
  source: string | null;
}

export interface SitemapStreamOptions {
  onReady?: () => void | Promise<void>;
  onJob: (job: CanonicalSitemapJob) => void | Promise<void>;
  signal?: AbortSignal;
  limit?: number;
  batchSize?: number;
  statementTimeoutMs?: number;
}

export class SitemapStreamAbortedError extends Error {
  constructor() {
    super("La descarga del sitemap fue cancelada.");
    this.name = "SitemapStreamAbortedError";
  }
}

interface SitemapJobRow {
  id: string;
  title: string;
  company: string | null;
  location: string | null;
  url: string | null;
  published_at: string | Date;
  is_locked: boolean;
  content_updated_at: string | Date | null;
  source: string | null;
}

/**
 * Reads the canonical job view through a server-side cursor. At most one
 * small batch is retained while the caller writes it, so slow clients apply
 * backpressure all the way to PostgreSQL instead of filling the Node heap.
 */
export async function streamCanonicalSitemapJobs(options: SitemapStreamOptions): Promise<number> {
  const limit = Math.min(Math.max(options.limit ?? 50_000, 1), 50_000);
  const batchSize = Math.min(Math.max(options.batchSize ?? 250, 1), 1_000);
  const statementTimeoutMs = Math.min(
    Math.max(options.statementTimeoutMs ?? 10_000, 1_000),
    30_000
  );
  if (options.signal?.aborted) throw new SitemapStreamAbortedError();

  const client = await pool.connect();
  let transactionOpen = false;
  let completed = false;
  let backendPid: number | null = null;
  let cancelPromise: Promise<unknown> | null = null;
  const cancelBackend = () => {
    if (completed || cancelPromise || backendPid === null) return;
    cancelPromise = pool
      .query("SELECT pg_cancel_backend($1)", [backendPid])
      .catch(() => undefined);
  };
  options.signal?.addEventListener("abort", cancelBackend, { once: true });

  try {
    if (options.signal?.aborted) throw new SitemapStreamAbortedError();
    await client.query("BEGIN READ ONLY");
    transactionOpen = true;
    const backend = await client.query<{ pid: number }>("SELECT pg_backend_pid() AS pid");
    backendPid = backend.rows[0]?.pid ?? null;
    await client.query("SELECT set_config('statement_timeout', $1, true)", [
      `${statementTimeoutMs}ms`
    ]);
    await client.query(
      `DECLARE sitemap_jobs_cursor NO SCROLL CURSOR FOR
       SELECT id, title, company, location, url, published_at, content_updated_at, source,
              (published_at > NOW() - INTERVAL '48 hours') AS is_locked
       FROM (
         SELECT DISTINCT ON (lower(trim(title)), lower(trim(COALESCE(company, 'confidencial'))), lower(trim(COALESCE(location, CASE country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END))))
                id, title, company, location, url, published_at, content_updated_at, source,
                seo_ready, is_active, valid_through, direct_job_id
         FROM jobs
         WHERE is_active = TRUE AND ${liveJobSql()}
         ORDER BY lower(trim(title)), lower(trim(COALESCE(company, 'confidencial'))), lower(trim(COALESCE(location, CASE country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END))), published_at DESC, id DESC
       ) canonical
       -- Job SEO V2: canonical first, THEN the shared Google gate — a ready
       -- but non-canonical row can never slip into the sitemap.
       WHERE ${seoReadySql("canonical")}
       ORDER BY published_at DESC, id DESC
       LIMIT ${limit}`
    );
    const fetchBatch = async () =>
      (await client.query(`FETCH FORWARD ${batchSize} FROM sitemap_jobs_cursor`)).rows as SitemapJobRow[];

    // The outer ORDER BY makes the FIRST fetch run the whole DISTINCT ON +
    // sort; later fetches only read the materialized result. Fetch it BEFORE
    // onReady so a statement_timeout here still becomes a clean 503 no-store.
    // Sending 200 + the XML header first turned such failures into a
    // truncated 200 that Cloudflare cached and served to Google as an empty
    // sitemap (observed 2026-09-26/27: Search Console read 0 job URLs).
    let rows = await fetchBatch();
    await options.onReady?.();

    let count = 0;
    while (count < limit) {
      if (options.signal?.aborted) throw new SitemapStreamAbortedError();
      for (const row of rows) {
        if (options.signal?.aborted) throw new SitemapStreamAbortedError();
        await options.onJob({
          jobId: row.id,
          title: row.title,
          company: row.company,
          location: row.location,
          url: row.url ? resolveOutboundUrl(row.url) : row.url,
          publishedAt: row.published_at,
          isLocked: row.is_locked,
          contentUpdatedAt: row.content_updated_at,
          source: row.source
        });
        count += 1;
      }
      if (rows.length < batchSize || count >= limit) break;
      rows = await fetchBatch();
    }

    await client.query("CLOSE sitemap_jobs_cursor");
    await client.query("COMMIT");
    transactionOpen = false;
    completed = true;
    return count;
  } catch (error) {
    if (transactionOpen) {
      try {
        await client.query("ROLLBACK");
      } catch {
        // The connection may already have been canceled or closed.
      }
    }
    if (options.signal?.aborted) throw new SitemapStreamAbortedError();
    throw error;
  } finally {
    completed = true;
    options.signal?.removeEventListener("abort", cancelBackend);
    await cancelPromise;
    client.release();
  }
}

// --- SEO Fase B: recent Google-ready jobs (src/lib/recent-jobs.ts) ----------

interface RecentReadyRow extends SitemapJobRow {
  country: string | null;
}

/**
 * The rows sitemap-jobs.xml lists (same DISTINCT ON identity, same
 * "canonical first, THEN seoReadySql" order as streamCanonicalSitemapJobs),
 * restricted to rows published in the last `windowHours`. Restricting the
 * DISTINCT ON input to the window keeps the canonical pick identical: the
 * newest row of a group that has any row in the window is itself in the
 * window. test:seo checks every URL here is in sitemap-jobs.xml with the
 * same <lastmod>. Read-only, bounded by a statement timeout.
 */
export async function queryRecentSeoReadyJobs(
  windowHours: number = RECENT_SITEMAP_WINDOW_HOURS,
  options: { limit?: number; statementTimeoutMs?: number } = {}
): Promise<RecentReadyJob[]> {
  const hours = Math.min(Math.max(Math.floor(windowHours), 1), RECENT_SITEMAP_WINDOW_HOURS);
  const limit = Math.min(Math.max(options.limit ?? 10_000, 1), 10_000);
  const statementTimeoutMs = Math.min(Math.max(options.statementTimeoutMs ?? 10_000, 1_000), 30_000);
  const client = await pool.connect();
  try {
    await client.query("BEGIN READ ONLY");
    await client.query("SELECT set_config('statement_timeout', $1, true)", [`${statementTimeoutMs}ms`]);
    const result = await client.query<RecentReadyRow>(
      `SELECT id, title, company, location, url, country, published_at, content_updated_at, source,
              (published_at > NOW() - INTERVAL '48 hours') AS is_locked
       FROM (
         SELECT DISTINCT ON (lower(trim(title)), lower(trim(COALESCE(company, 'confidencial'))), lower(trim(COALESCE(location, CASE country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END))))
                id, title, company, location, url, country, published_at, content_updated_at, source,
                seo_ready, is_active, valid_through, direct_job_id
         FROM jobs
         WHERE is_active = TRUE AND ${liveJobSql()} AND published_at >= NOW() - ($1::int * INTERVAL '1 hour')
         ORDER BY lower(trim(title)), lower(trim(COALESCE(company, 'confidencial'))), lower(trim(COALESCE(location, CASE country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END))), published_at DESC, id DESC
       ) canonical
       WHERE ${seoReadySql("canonical")}
       ORDER BY published_at DESC, id DESC
       LIMIT ${limit}`,
      [hours]
    );
    await client.query("COMMIT");
    const jobs: RecentReadyJob[] = result.rows.map((row) => ({
      jobId: row.id,
      title: row.title,
      company: row.company,
      location: row.location,
      url: row.url ? resolveOutboundUrl(row.url) : row.url,
      country: row.country,
      publishedAt: row.published_at,
      isLocked: row.is_locked,
      contentUpdatedAt: row.content_updated_at,
      source: row.source
    }));
    // Same public view as the sitemap and hubs (anonymous visitor).
    return maskLockedFields(jobs, "free");
  } catch (error) {
    try {
      await client.query("ROLLBACK");
    } catch {
      // The connection may already be closed.
    }
    throw error;
  } finally {
    client.release();
  }
}

// One shared snapshot (not one per hub): ~1.5k light rows, refreshed at most
// every 10 minutes. Its own cache instance, so it never competes with the
// dashboard first pages in jobsPageCache (DASHBOARD-PERFORMANCE-RUNBOOK.md).
// Rows are frozen and shared, so reads do not copy them.
const RECENT_READY_CACHE_KEY = "recent";
const recentReadyCache = new StaleWhileRevalidateCache<string, readonly RecentReadyJob[]>({
  freshForMs: 10 * 60_000,
  staleForMs: 2 * 60 * 60_000,
  maxEntries: 1,
  clone: (value) => value,
  onBackgroundRefreshError: () => {
    console.warn("[recent-ready-cache] Background refresh failed; serving the last valid snapshot.");
  }
});

async function loadRecentReadyJobs(): Promise<readonly RecentReadyJob[]> {
  const jobs = await queryRecentSeoReadyJobs(RECENT_SITEMAP_WINDOW_HOURS);
  return Object.freeze(jobs.map((job) => Object.freeze(job)));
}

/** Recent Google-ready jobs; waits on Postgres only when the snapshot is cold (sitemap route). */
export function getRecentSeoReadyJobs(): Promise<readonly RecentReadyJob[]> {
  return recentReadyCache.get(RECENT_READY_CACHE_KEY, loadRecentReadyJobs);
}

/** Never waits: the snapshot if cached, else undefined (and one background load starts). Hubs use this. */
export function peekRecentSeoReadyJobs(): readonly RecentReadyJob[] | undefined {
  return recentReadyCache.peek(RECENT_READY_CACHE_KEY, loadRecentReadyJobs);
}

export interface JobsPageOptions {
  filters?: JobFilterParams;
  preferredRoles?: string[] | null;
  limit?: number;
  offset?: number;
  includeDetails?: boolean;
}

export interface JobsPage {
  jobs: Job[];
  total: number;
}

// The Render edge keeps public HTML for five minutes. Keeping the underlying
// projection fresh for the same interval means an edge MISS never has to
// rebuild the 61k-row canonical set synchronously. After that interval the
// last successful page remains safe to serve while one background refresh
// updates it. The cache stays bounded: 64 API-sized pages are only a small
// fraction of the 512 MB Starter instance and cover the common country,
// preference and filter combinations without retaining the full corpus.
const JOBS_PAGE_CACHE_FRESH_MS = 5 * 60_000;
const JOBS_PAGE_CACHE_STALE_MS = 6 * 60 * 60_000;
const JOBS_PAGE_CACHE_MAX_ENTRIES = 64;

function cloneJobsPage(page: JobsPage): JobsPage {
  return {
    total: page.total,
    jobs: page.jobs.map((job) => ({
      ...job,
      sources: Array.isArray(job.sources) ? [...job.sources] : job.sources,
      alsoIn: Array.isArray(job.alsoIn) ? [...job.alsoIn] : job.alsoIn,
      requirements: Array.isArray(job.requirements) ? [...job.requirements] : job.requirements,
      technologies: Array.isArray(job.technologies) ? [...job.technologies] : job.technologies
    }))
  };
}

const jobsPageCache = new StaleWhileRevalidateCache<string, JobsPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: JOBS_PAGE_CACHE_MAX_ENTRIES,
  clone: cloneJobsPage,
  onBackgroundRefreshError: () => {
    // The stale page remains usable; keep the log deliberately free of the
    // cache key because filters can contain arbitrary user-entered text.
    console.warn("[jobs-page-cache] Background refresh failed; serving the last valid page.");
  }
});

// "TI", " ti " and "empleo TI" are one search: one cached page.
function cacheFilters(filters: JobFilterParams): JobFilterParams {
  const meant = interpretSearch(filters);
  return meant.search ? { ...meant, search: meant.search.toLowerCase() } : meant;
}

function jobsPageCacheKey(options: JobsPageOptions): string {
  return JSON.stringify({
    filters: cacheFilters(options.filters || {}),
    preferredRoles: options.preferredRoles || [],
    limit: options.limit ?? 24,
    offset: options.offset ?? 0,
    includeDetails: options.includeDetails !== false
  });
}

interface JobPageRow {
  id: string;
  title: string;
  company: string;
  location: string;
  url: string;
  source: string;
  sources: unknown;
  date_text: string;
  published_at: string;
  role_origin: string | null;
  country: string | null;
  employment_type: string | null;
  salary_min: string | number | null;
  salary_max: string | number | null;
  salary_currency: string | null;
  salary_raw: string | null;
  applicant_count: number | null;
  remote_type: Job["remoteType"] | null;
  is_locked: boolean;
  description: string | null;
  requirements: unknown;
  technologies: unknown;
  total_count?: string | number;
}

interface SqlParts {
  values: unknown[];
  param(value: unknown): string;
}

function createSqlParts(): SqlParts {
  const values: unknown[] = [];
  return {
    values,
    param(value: unknown) {
      values.push(value);
      return `$${values.length}`;
    }
  };
}

function escapePostgresRegex(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function titleWordPredicate(sql: SqlParts, word: string, column = "title"): string {
  const pattern = `(^|[^a-z0-9_])${escapePostgresRegex(word.toLowerCase())}([^a-z0-9_]|$)`;
  return `LOWER(${column}) ~ ${sql.param(pattern)}`;
}

function rolePredicate(sql: SqlParts, role: string, column = "title"): string {
  const match = getRoleMatchWords(role);
  if (match.words.length === 0) return "FALSE";
  const joiner = match.mode === "any" ? " OR " : " AND ";
  return `(${match.words.map((word) => titleWordPredicate(sql, word, column)).join(joiner)})`;
}

// Only for a query without a single searchable word ("de la", "???").
function literalTextPredicate(sql: SqlParts, text: string): string {
  const like = sql.param(`%${text.toLowerCase()}%`);
  return `(LOWER(title) LIKE ${like} OR LOWER(COALESCE(company, '')) LIKE ${like} OR LOWER(COALESCE(location, '')) LIKE ${like})`;
}

function titleLikeAny(sql: SqlParts, pattern: TitlePattern, column = "title"): string {
  return `${sqlSearchTitle(column)} LIKE ANY (${sql.param(pattern.like)}::text[])`;
}

// CASE keeps the evaluation order: the cheap prefilter discards most rows
// before the (costlier) normalized text is ever built.
function familyColumnPredicate(sql: SqlParts, family: SearchPlan["families"][number], column: string): string {
  const matched = family.exclude
    ? `CASE WHEN ${familyLikeAny(sql, family.match, column)} THEN NOT (${titleLikeAny(sql, family.exclude, column)}) ELSE FALSE END`
    : familyLikeAny(sql, family.match, column);
  return `CASE WHEN ${prefilterPredicate(sql, family.match, column)} THEN ${matched} ELSE FALSE END`;
}

// Postgres hashes a constant list of 9 or more words.
function titleHasWord(sql: SqlParts, words: string[], column: string): string {
  return `EXISTS (SELECT 1 FROM unnest(string_to_array(${sqlSearchTitle(column)}, ' ')) title_word WHERE title_word = ANY (${sql.param(words)}::text[]))`;
}

// titleLikeAny() for a family's whole vocabulary: in a large one, most titles
// are settled by a single word ("% software %"), tested by hash.
function familyLikeAny(sql: SqlParts, pattern: TitlePattern, column: string): string {
  if (pattern.stems.length <= PREFILTER_MAX_STEMS) return titleLikeAny(sql, pattern, column);
  const words: string[] = [];
  const phrases: string[] = [];
  for (const like of pattern.like) {
    const word = /^% ([^ %]+) %$/.exec(like);
    if (word) words.push(word[1]);
    else phrases.push(like);
  }
  return `(${titleHasWord(sql, words, column)} OR ${sqlSearchTitle(column)} LIKE ANY (${sql.param(phrases)}::text[]))`;
}

// Above this many stems, hashing the title's words is cheaper than testing
// each stem (measured on 50k titles; small families stay on stems).
const PREFILTER_MAX_STEMS = 60;

function prefilterPredicate(sql: SqlParts, pattern: TitlePattern, column: string): string {
  if (pattern.stems.length > PREFILTER_MAX_STEMS) {
    const title = sqlSearchTitle(column);
    const words = titleHasWord(sql, pattern.keyWords, column);
    return pattern.keyPrefixes.length ? `${words} OR ${title} LIKE ANY (${sql.param(pattern.keyPrefixes)}::text[])` : words;
  }
  const prefilter = [`${sqlPrefilterText(column)} LIKE ANY (${sql.param(pattern.stems)}::text[])`];
  if (pattern.shortWords) prefilter.push(`${sqlLowerText(column)} ~ ${sql.param(pattern.shortWords)}`);
  return prefilter.join(" OR ");
}

// "Rol buscado" and the onboarding preference, same as job-filters.ts
// jobMatchesRoleTitle().
function roleTitlePredicate(sql: SqlParts, role: string): string {
  const filter = roleTitleFilter(role);
  if (!filter) return rolePredicate(sql, role);
  const checks = [
    ...filter.match.map((pattern) => titleLikeAny(sql, pattern)),
    ...filter.exclude.map((pattern) => `NOT (${titleLikeAny(sql, pattern)})`)
  ];
  // The last pattern is a family's own vocabulary, the one with a prefilter.
  const family = filter.match[filter.match.length - 1];
  return `CASE WHEN ${prefilterPredicate(sql, family, "title")} THEN ${checks.join(" AND ")} ELSE FALSE END`;
}

// Same as job-search-intent.ts textContainsResidual() on any of the three
// columns; CASE keeps the cheap stem test before the normalized text.
function residualWordPredicate(sql: SqlParts, word: ResidualWord): string {
  const stems = sql.param(word.stems);
  const like = sql.param(word.like);
  return `(${["title", "company", "location"]
    .map((column) => `CASE WHEN ${sqlPrefilterText(column)} LIKE ANY (${stems}::text[]) THEN ${sqlSearchTitle(column)} LIKE ANY (${like}::text[]) ELSE FALSE END`)
    .join(" OR ")})`;
}

// Industry families (matchCompany) also accept the employer's name.
function familyPlanPredicate(sql: SqlParts, plan: SearchPlan): string {
  const parts = plan.families.map((family) =>
    family.matchCompany
      ? `${familyColumnPredicate(sql, family, "title")} OR ${familyColumnPredicate(sql, family, "company")}`
      : familyColumnPredicate(sql, family, "title")
  );
  // The other words first: "ti medellín" tests the area on Medellín rows only.
  parts.unshift(...plan.residual.map((word) => residualWordPredicate(sql, word)));
  return parts.map((part) => `(${part})`).join(" AND ");
}

// Same ranks as job-filters.ts searchRankForJob(): -1 employer named by the
// whole query, 0 exact role, 1 same family, 2 related family. Only evaluated
// for rows that already passed the WHERE, so a row that isn't the employer
// matched the families. Null for any other search (or none), so those
// queries keep their exact previous SQL.
function searchRankSql(filters: JobFilterParams, sql: SqlParts): string | null {
  const plan = buildSearchPlan(filters.search);
  if (!plan) return null;
  const all = (patterns: TitlePattern[]) => patterns.map((pattern) => titleLikeAny(sql, pattern)).join(" AND ");
  const employer = plan.companyPhrase
    ? `WHEN ${sqlSearchTitle("company")} LIKE ${sql.param(plan.companyPhrase)} THEN -1 `
    : "";
  const demoted = plan.demote ? `WHEN ${titleLikeAny(sql, plan.demote)} THEN 2 ` : "";
  // No pattern to rank by (a city alone): every row is equal, as in JS.
  return `CASE ${employer}${demoted}WHEN ${all(plan.exact) || "TRUE"} THEN 0 WHEN ${all(plan.core) || "TRUE"} THEN 1 ELSE 2 END`;
}

// Within a rank, a job-title search lists employment before freelance
// projects (Workana): "community manager" showed video-editing gigs for
// clients abroad ahead of the actual Community Manager vacancy. Nothing is
// hidden, and searches by other text keep their order.
function freelanceRankSql(): string {
  return `CASE WHEN source IN (${FREELANCE_SOURCES.map((name) => `'${name}'`).join(", ")}) THEN 1 ELSE 0 END`;
}

// A company filter/page matches every spelling of the same employer
// ("Accenture", "Accenture Colombia", "ACCENTURE LTDA" — company-identity.ts),
// except placeholder employers ("Empresa Confidencial"), which only ever
// match their exact spelling so unrelated anonymous employers never merge.
function companyMatchSql(nameParam: string): string {
  const targetKey = companyKeySql(`${nameParam}::text`);
  return (
    `(company = ${nameParam} OR (NOT ${isPlaceholderCompanyKeySql(targetKey)} AND ` +
    `${storedCompanyKeySql()} = ${targetKey}))`
  );
}

// "Para empezar" / "sin experiencia" reads the description of every job whose
// title doesn't settle it: 5 s in production for "trabajo sin experiencia".
// The ids that pass are few (~3k uuids), so one snapshot serves every
// combination of filters. Rows created or re-described after it was taken are
// tested in the query itself; one that stops saying so leaves at the next
// refresh (two hours).
export interface EntryLevelSnapshot {
  ids: string[];
  takenAt: string;
}

const ENTRY_LEVEL_KEY = "entry-level";
const entryLevelCache = new StaleWhileRevalidateCache<string, EntryLevelSnapshot>({
  freshForMs: 2 * 60 * 60_000,
  staleForMs: 10 * 60 * 60_000,
  maxEntries: 1,
  // Read-only and large: shared, never copied.
  clone: (value) => value,
  onBackgroundRefreshError: () => {
    console.warn("[entry-level-cache] Background refresh failed; the filter reads descriptions until the next one.");
  }
});

export async function loadEntryLevelSnapshot(): Promise<EntryLevelSnapshot> {
  // Ten minutes back: a scraper transaction still open now commits rows whose
  // created_at is its start time.
  const result = await pool.query<{ ids: string[] | null; taken_at: string }>(
    `SELECT array_agg(id::text) FILTER (WHERE ${sqlParaEmpezar("title", "description")}) AS ids,
            (NOW() - INTERVAL '10 minutes')::text AS taken_at
     FROM jobs WHERE is_active = TRUE`
  );
  return { ids: result.rows[0].ids ?? [], takenAt: result.rows[0].taken_at };
}

/** Server startup, in the background: the first visitor finds it ready. */
export async function warmEntryLevelSnapshot(): Promise<number> {
  return (await entryLevelCache.get(ENTRY_LEVEL_KEY, loadEntryLevelSnapshot)).ids.length;
}

function entryLevelSnapshotSql(snapshot: EntryLevelSnapshot, sql: SqlParts): string {
  const since = sql.param(snapshot.takenAt);
  return (
    `(id = ANY (${sql.param(snapshot.ids)}::uuid[]) OR id IN (SELECT entry_row.id FROM jobs entry_row ` +
    `WHERE (entry_row.created_at > ${since}::timestamptz OR entry_row.content_updated_at > ${since}::timestamptz) ` +
    `AND ${sqlParaEmpezar("entry_row.title", "entry_row.description")}))`
  );
}

function buildJobWhere(filters: JobFilterParams, sql: SqlParts, entryLevel?: EntryLevelSnapshot): string[] {
  const where: string[] = [];
  const rawSearch = filters.search?.trim();

  const searchPlan = rawSearch ? buildSearchPlan(rawSearch) : null;
  if (searchPlan) {
    // Job-family search (job-search-intent.ts): the job is matched in the
    // title, other words also in company/location; ranked by searchRankSql().
    const familyMatch = `(${familyPlanPredicate(sql, searchPlan)})`;
    where.push(
      INDEXED + (searchPlan.companyPhrase
        ? `(${familyMatch} OR ${sqlSearchTitle("company")} LIKE ${sql.param(searchPlan.companyPhrase)})`
        : familyMatch)
    );
  } else if (rawSearch) {
    where.push(literalTextPredicate(sql, rawSearch));
  }

  if (filters.sources?.length) {
    const wanted = sql.param(filters.sources);
    where.push(`(source = ANY(${wanted}::text[]) OR sources ?| ${wanted}::text[])`);
  }

  if (filters.cities?.length) {
    const cityPredicates = filters.cities.map((city) => {
      const normalized = city.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
      const like = sql.param(`%${normalized}%`);
      return (
        `LOWER(TRANSLATE(COALESCE(location, ''), ` +
        `'áéíóúüñÁÉÍÓÚÜÑ', 'aeiouunAEIOUUN')) LIKE ${like}`
      );
    });
    where.push(`(${cityPredicates.join(" OR ")})`);
  }

  // Same classifier as job-filters.ts applyJobFilters (job-modality.ts).
  const modality = modalityForFilter(filters.modality);
  if (modality) where.push(`${sqlJobModality()} = ${sql.param(modality)}`);

  if (filters.freshness && filters.freshness !== "all") {
    const hours = filters.freshness === "24h" ? 24 : filters.freshness === "48h" ? 48 : 168;
    where.push(`published_at >= NOW() - (${sql.param(hours)}::int * INTERVAL '1 hour')`);
  }

  if (filters.roles?.length) {
    where.push(`(${filters.roles.map((role) => rolePredicate(sql, role)).join(" OR ")})`);
  }

  if (filters.roleTitles?.length) {
    where.push(`${INDEXED}(${filters.roleTitles.map((role) => roleTitlePredicate(sql, role)).join(" OR ")})`);
  }

  if (filters.company) where.push(companyMatchSql(sql.param(filters.company)));
  if (filters.country) {
    where.push(`(country IS NULL OR country = ${sql.param(filters.country.toUpperCase())})`);
  }

  // Schedule intent pages (seo-intent-wave2): title only, so it runs on the
  // canonical row like the modality classifier, never on descriptions.
  const schedule = scheduleForFilter(filters.schedule);
  if (schedule) where.push(INDEXED + sqlSchedule(schedule, "title"));

  // Intent pages (ADR 0012). The canonical CTE carries neither seo_ready nor
  // the description, so both are read with ONE primary-key probe per row
  // that already passed every other filter (country, modality, city), never
  // inside the materialized projection, which would read every description.
  // Only queryJobsPage's `filtered` CTE uses these filters.
  const experience = experienceForFilter(filters.experience);
  if (filters.googleReady || experience) {
    const checks = [
      ...(filters.googleReady ? ["intent_row.seo_ready = TRUE"] : []),
      ...(experience ? [sqlSinExperiencia("intent_row.title", "intent_row.description")] : [])
    ];
    where.push(`${CANONICAL_ONLY}EXISTS (SELECT 1 FROM jobs intent_row WHERE intent_row.id = canonical.id AND ${checks.join(" AND ")})`);
  }

  // Dashboard "Para empezar" (job-entry-level.ts): the title test runs on
  // the canonical row; only rows whose title doesn't settle it pay one
  // primary-key probe for the description, like the intent filter above.
  // It names canonical.id, so the search_hits prefilter of queryJobsPage
  // (plain jobs rows) leaves it out: CANONICAL_ONLY marks it.
  if (filters.experienceLevel === "para-empezar" && entryLevel) {
    where.push(entryLevelSnapshotSql(entryLevel, sql));
  } else if (filters.experienceLevel === "para-empezar") {
    where.push(
      `${CANONICAL_ONLY}(${sqlTitleIsEntryLevel("title")} OR EXISTS (SELECT 1 FROM jobs entry_row WHERE entry_row.id = canonical.id AND ${sqlSinExperiencia("entry_row.title", "entry_row.description")}))`
    );
  }
  return where;
}

/** Marks the predicates whose words searchIndexQuery() looks up. */
const INDEXED = "/* indexed */ ";

/** Marks a predicate that only makes sense on the canonical CTE. */
const CANONICAL_ONLY = "/* canonical-only */ ";

/**
 * Filters, counts and paginates in Postgres. Only the requested page enters
 * the Node heap; detail columns are joined after the bounded page is chosen.
 */
export async function getJobsPage(options: JobsPageOptions = {}): Promise<JobsPage> {
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);
  const block = jobsBlockFor(offset, limit);
  if (block === null) {
    const cacheKey = jobsPageCacheKey(options);
    return jobsPageCache.get(cacheKey, () => queryJobsPage(options));
  }
  const blockOptions = { ...options, limit: JOBS_BLOCK_SIZE, offset: block };
  const page = await jobsPageCache.get(jobsPageCacheKey(blockOptions), () => queryJobsPage(blockOptions));
  // `get` already returned a private copy, so slicing it is safe.
  return { jobs: page.jobs.slice(offset - block, offset - block + limit), total: page.total };
}

// Intent pages (ADR 0012 §6) keep their own small cache, outside the 64-entry
// LRU above: 10 keys of page traffic must never evict the warmed dashboard
// pages (same precedent as the homepage and company caches). Same freshness
// policy and single-flight refresh. One entry is the first page of 60 rows
// and its total, which is also the inventory guard's count.
const intentPageCache = new StaleWhileRevalidateCache<string, JobsPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: INTENT_PAGE_CACHE_ENTRIES,
  clone: cloneJobsPage,
  onBackgroundRefreshError: () => {
    console.warn("[intent-page-cache] Background refresh failed; serving the last valid page.");
  }
});

// Last total each intent page served, for the links from city hubs. Hubs
// only read it: they never start an intent query, so a cold hub request
// never competes with background loads (measured locally: a cold Caracas hub
// went from 44 to 84 ms when hubs peeked the intent cache). Filled by the
// intent page itself, the sitemap and /api/intent-page; expires with the
// cache's stale window.
const intentTotals = new Map<string, { total: number; at: number }>();

export async function getIntentPage(filters: JobFilterParams, limit: number): Promise<JobsPage> {
  const options: JobsPageOptions = { filters, limit, offset: 0, includeDetails: false };
  const key = jobsPageCacheKey(options);
  const page = await intentPageCache.get(key, () => queryJobsPage(options));
  intentTotals.set(key, { total: page.total, at: Date.now() });
  return page;
}

/** The intent page's last known total, or undefined; never queries. */
export function knownIntentTotal(filters: JobFilterParams, limit: number): number | undefined {
  const known = intentTotals.get(jobsPageCacheKey({ filters, limit, offset: 0, includeDetails: false }));
  if (!known || Date.now() - known.at > JOBS_PAGE_CACHE_FRESH_MS + JOBS_PAGE_CACHE_STALE_MS) return undefined;
  return known.total;
}

/**
 * The first page getJobsPage() would return, but only if it is already
 * cached; never waits on Postgres. A cold key is loaded in the background so
 * the next request finds it. Same cache key as getJobsPage(offset 0).
 */
export function peekJobsPage(options: Omit<JobsPageOptions, "offset">): JobsPage | undefined {
  const firstPage: JobsPageOptions = { ...options, offset: 0 };
  return jobsPageCache.peek(jobsPageCacheKey(firstPage), () => queryJobsPage(firstPage));
}

// Category/role/city hubs (phase-1 hygiene) keep their own 120-entry cache,
// outside the dashboard's 64-entry LRU (`jobsPageCache`): hub crawlers and
// job-detail peeks must never evict the warmed CO/VE dashboard first pages.
const CATEGORY_HUB_CACHE_ENTRIES = 120;
const categoryHubCache = new StaleWhileRevalidateCache<string, JobsPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: CATEGORY_HUB_CACHE_ENTRIES,
  clone: cloneJobsPage,
  onBackgroundRefreshError: () => {
    console.warn("[category-hub-cache] Background refresh failed; serving the last valid page.");
  }
});

// The last total each plain city/role hub served (first page only), so
// sitemap-categories.xml can leave out a hub that its own page marks
// noindex,follow without ever querying or peeking the hub cache (which would
// load up to ~400 hubs into a 120-entry cache on one sitemap fetch). Same
// pattern and expiry as intentTotals. A hub nobody has opened since the
// process started stays unknown, and an unknown hub stays listed, as before.
const categoryHubTotals = new Map<string, { total: number; at: number }>();

export async function getCategoryHubPage(options: JobsPageOptions = {}): Promise<JobsPage> {
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);
  const normalized: JobsPageOptions = { ...options, limit, offset };
  const key = jobsPageCacheKey(normalized);
  const page = await categoryHubCache.get(key, () => queryJobsPage(normalized));
  if (offset === 0) categoryHubTotals.set(key, { total: page.total, at: Date.now() });
  return page;
}

/**
 * Background keeper only (server.ts): refreshes a plain hub's known total
 * without touching the 120-entry hub cache. The total is COUNT(*) OVER() of
 * the same WHERE, independent of LIMIT, so one row is enough; it is stored
 * under the hub page's own key so knownCategoryHubTotal() finds it.
 */
export async function refreshCategoryHubTotal(options: Omit<JobsPageOptions, "offset">): Promise<number> {
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const { total } = await queryJobsPage({ ...options, limit: 1, offset: 0 });
  categoryHubTotals.set(jobsPageCacheKey({ ...options, limit, offset: 0 }), { total, at: Date.now() });
  return total;
}

/** A plain hub's last known total (first page), or undefined; never queries. */
export function knownCategoryHubTotal(options: Omit<JobsPageOptions, "offset">): number | undefined {
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const known = categoryHubTotals.get(jobsPageCacheKey({ ...options, limit, offset: 0 }));
  if (!known || Date.now() - known.at > JOBS_PAGE_CACHE_FRESH_MS + JOBS_PAGE_CACHE_STALE_MS) return undefined;
  return known.total;
}

export function peekCategoryHubPage(options: Omit<JobsPageOptions, "offset">): JobsPage | undefined {
  const firstPage: JobsPageOptions = { ...options, offset: 0 };
  return categoryHubCache.peek(jobsPageCacheKey(firstPage), () => queryJobsPage(firstPage));
}

// Infinite scroll asks for 24 jobs at a time, and every new offset used to
// be its own cold run of the canonical projection (~1 s in production, 6 s
// under load). Pages after the first now come from blocks of 96 rows that
// start right after it (24-119, 120-215, ...): one cold query serves the
// next four pages, and the projection costs the same with LIMIT 96 as with
// LIMIT 24. The first page (offset 0) keeps its exact query and cache key,
// so the startup warmup and the SSR/category/company first pages are
// untouched (docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).
const JOBS_BLOCK_SIZE = 96;
const JOBS_BLOCK_START = 24;

function jobsBlockFor(offset: number, limit: number): number | null {
  if (offset < JOBS_BLOCK_START) return null;
  const block = JOBS_BLOCK_START + Math.floor((offset - JOBS_BLOCK_START) / JOBS_BLOCK_SIZE) * JOBS_BLOCK_SIZE;
  // A page that would cross into the next block keeps its own query.
  return offset - block + limit <= JOBS_BLOCK_SIZE ? block : null;
}

// The words a matching row must contain (idx_jobs_search_words).
function searchIndexQuery(filters: JobFilterParams): IndexQuery {
  const plan = buildSearchPlan(filters.search);
  // One without vocabulary would lose its predicate in search_hits, which is
  // still a superset: the other one narrows.
  const schedule = scheduleForFilter(filters.schedule);
  return [
    ...(plan ? planIndexQuery(plan) : []),
    ...(filters.roleTitles?.length ? roleTitlesIndexQuery(filters.roleTitles) : []),
    ...(schedule ? [[scheduleIndexQuery(schedule)]] : [])
  ];
}

// Searches work with or without the index (scripts/migrate-search-words.ts),
// so code and migration can ship in any order. Looked up at most every five
// minutes until it exists; a dropped index only makes the query slower.
const INDEX_RECHECK_MS = 5 * 60_000;
let searchWordsIndex = { exists: false, checkedAt: 0 };
async function hasSearchWordsIndex(): Promise<boolean> {
  if (searchWordsIndex.exists || Date.now() - searchWordsIndex.checkedAt < INDEX_RECHECK_MS) return searchWordsIndex.exists;
  const result = await pool.query(
    "SELECT 1 FROM pg_index WHERE indexrelid = to_regclass('idx_jobs_search_words') AND indisvalid AND indisready"
  );
  searchWordsIndex = { exists: result.rows.length > 0, checkedAt: Date.now() };
  return searchWordsIndex.exists;
}

// Matching rows above which a search skips the narrowing in queryJobsPage().
// Measured on 50k synthetic rows: 5.7k hits still ran ~40 % faster narrowed,
// ~33k hits (nearly every row) ran ~45 % slower.
const SEARCH_NARROW_MAX_HITS = 10_000;
// Finding them costs next to nothing with the word index.
const INDEXED_NARROW_MAX_HITS = 20_000;

/**
 * Test-only: queryJobsPage() without the cache and, with `narrowSearch:
 * false`, without the search narrowing below, so the integration suite can
 * prove both return the same rows in the same order.
 */
export function queryJobsPageForParity(options: JobsPageOptions, narrowSearch: boolean): Promise<JobsPage> {
  return queryJobsPage(options, narrowSearch);
}

async function queryJobsPage(options: JobsPageOptions, narrowSearch = true): Promise<JobsPage> {
  const filters = interpretSearch(options.filters || {});
  const limit = Math.min(Math.max(options.limit ?? 24, 1), 100);
  const offset = Math.max(options.offset ?? 0, 0);
  const indexQuery = narrowSearch ? searchIndexQuery(filters) : [];
  const indexed = indexQuery.length > 0 && (await hasSearchWordsIndex());
  const sql = createSqlParts();
  // Never waits: while the snapshot is cold, the query reads descriptions.
  const entryLevel = narrowSearch && filters.experienceLevel === "para-empezar"
    ? entryLevelCache.peek(ENTRY_LEVEL_KEY, loadEntryLevelSnapshot)
    : undefined;
  const where = buildJobWhere(filters, sql, entryLevel);
  const preferredRoles = filters.roles?.length || filters.roleTitles?.length ? [] : options.preferredRoles || [];
  const preferencePredicate = preferredRoles.length
    ? `(${preferredRoles.map((role) => roleTitlePredicate(sql, role)).join(" OR ")})`
    : "FALSE";
  const searchRank = searchRankSql(filters, sql);
  const limitParam = sql.param(limit);
  const offsetParam = sql.param(offset);
  const detailColumns = options.includeDetails === false
    ? "NULL::text AS description, NULL::jsonb AS requirements, NULL::jsonb AS technologies"
    : "details.description, details.requirements, details.technologies";

  // A search keeps a few thousand of the ~45k live rows, but the canonical
  // projection (sort + DISTINCT ON over every live row) cost ~380 ms of a
  // ~500 ms search. With a search, it now reads only the identity groups
  // (vacancyGroupKeySql) that hold at least one row passing the same WHERE.
  // Every row that decides a kept group's canonical row is in that group, so
  // the canonical rows, the WHERE below, the total and the order are exactly
  // the same as before (tests/validate-search-narrowing.ts).
  // A broad search ("colombia" in the location) gains nothing from it, so
  // once SEARCH_NARROW_MAX_HITS rows match, the scan for hits stops and the
  // projection reads every live row as before. Below that, search_hits holds
  // every matching row (the LIMIT was never reached).
  // With the word index, its candidates come first and the scan is gone.
  // Searches (and, indexed, "Rol buscado") only: the dashboard, warmup, category and company pages keep
  // their exact previous SQL.
  const live = `is_active = TRUE AND ${liveJobSql()}`;
  // search_hits reads plain jobs rows: canonical-only predicates stay out of
  // it (it only narrows; the full WHERE still runs on the canonical rows).
  // With the index, its candidates replace the search's own predicates here:
  // they hold every matching row, and running the rules twice cost more.
  const rowWhere = where.filter(
    (predicate) => !predicate.startsWith(CANONICAL_ONLY) && !(indexed && predicate.startsWith(INDEXED))
  );
  // Each lookup is its own MATERIALIZED step. In one WHERE with other
  // conditions, Postgres sometimes read the index for "medellín" only and
  // built the words of all those rows for the rest (3 s instead of 0.4 s).
  const wordHits = indexed
    ? indexQuery.map((group) => group.map((query) => `${SEARCH_WORDS_SQL} @@ ${sql.param(query)}::tsquery`).join(" OR "))
    : [];
  rowWhere.push(...wordHits.map((_, i) => `id IN (SELECT id FROM word_hits_${i})`));
  const narrowToMatches = narrowSearch && (indexed || entryLevel !== undefined || Boolean(filters.search?.trim())) && rowWhere.length > 0;
  const maxHits = indexed ? INDEXED_NARROW_MAX_HITS : SEARCH_NARROW_MAX_HITS;
  const groupKey = vacancyGroupKeySql();
  const sourceWhere = narrowToMatches
    ? `${live} AND ((SELECT COUNT(*) FROM search_hits) > ${maxHits} ` +
      `OR (${groupKey}) IN (SELECT * FROM search_hits))`
    : live;

  // The normalized title is built once per canonical row, not once per rule.
  const titleText = sqlSearchTitle("title");
  const onCanonical = (predicate: string) => (searchRank ? predicate.replaceAll(titleText, "search_title") : predicate);

  const result = await pool.query(
    `WITH ${wordHits.map((words, i) => `word_hits_${i} AS MATERIALIZED (SELECT id FROM jobs WHERE ${words}), `).join("")}${narrowToMatches ? `search_hits (identity_title, identity_company, identity_instance) AS MATERIALIZED (
       SELECT ${groupKey} FROM jobs WHERE ${live} AND ${rowWhere.join(" AND ")}
       LIMIT ${maxHits + 1}
     ), ` : ""}canonical AS MATERIALIZED (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              id, title, company, company_key, location, url, source, sources, date_text, published_at,
              role_origin, country, employment_type, salary_min, salary_max,
              salary_currency, salary_raw, applicant_count, remote_type,
              (published_at > NOW() - INTERVAL '48 hours') AS is_locked${searchRank ? `, ${titleText} AS search_title` : ""}
       FROM ${vacancyIdentitySourceSql(sourceWhere)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ), filtered AS (
       SELECT canonical.*,
              CASE WHEN ${onCanonical(preferencePredicate)} THEN 0 ELSE 1 END AS preference_rank,${searchRank ? `
              ${onCanonical(searchRank)} AS search_rank,
              ${freelanceRankSql()} AS freelance_rank,` : ""}
              COUNT(*) OVER() AS total_count
       FROM canonical
       ${where.length ? `WHERE ${where.map(onCanonical).join(" AND ")}` : ""}
     ), page AS (
       SELECT * FROM filtered
       ORDER BY ${searchRank ? "search_rank, freelance_rank, " : ""}preference_rank, published_at DESC, id DESC
       LIMIT ${limitParam} OFFSET ${offsetParam}
     )
     SELECT page.*, ${detailColumns}
     FROM page
     JOIN jobs details ON details.id = page.id
     ORDER BY ${searchRank ? "page.search_rank, page.freelance_rank, " : ""}page.preference_rank, page.published_at DESC, page.id DESC`,
    sql.values
  );

  const rows = result.rows as JobPageRow[];
  const jobs = rows.map((row) => {
    const sources: string[] = Array.isArray(row.sources) ? row.sources : [];
    return {
      jobId: row.id,
      title: row.title,
      company: row.company,
      location: row.location,
      url: resolveOutboundUrl(row.url),
      dateText: row.date_text,
      source: row.source,
      sources,
      alsoIn: sources.filter((source) => source !== row.source),
      role_origin: row.role_origin ?? undefined,
      country: row.country,
      publishedAt: row.published_at,
      isLocked: row.is_locked,
      description: row.description ?? undefined,
      requirements: Array.isArray(row.requirements) ? row.requirements : [],
      technologies: Array.isArray(row.technologies) ? row.technologies : [],
      employmentType: trustedEmploymentType(row.source, row.employment_type),
      applicantCount: row.applicant_count ?? undefined,
      remoteType: row.remote_type ?? undefined,
      salary: buildSalaryLabel(row),
      // Already selected above; city hubs summarize them (job-seo.ts
      // buildSalaryRange). Same rule as buildSalaryLabel: no currency, no number.
      ...publishedSalaryNumbers(row)
    };
  });

  if (rows.length === 0 && offset > 0) {
    const first = await queryJobsPage({ ...options, limit: 1, offset: 0, includeDetails: false }, narrowSearch);
    return { jobs: [], total: first.total };
  }
  return { jobs, total: Number(rows[0]?.total_count || 0) };
}

export interface CompanyPage {
  companies: Array<{ company: string; count: number }>;
  total: number;
}

// One directory entry per employer, not per spelling: rows are grouped by
// the employer key (company-identity.ts) and shown under one display name
// (DISPLAY_NAME_ORDER below). Placeholder employers ("Empresa Confidencial",
// "-Confidencial-", ...) are never listed as a company. The search term is
// matched against ANY spelling of the group (HAVING, not a row WHERE), so
// typing "colombia" still shows Accenture's full count, not only its
// "Accenture Colombia" rows.
export async function searchActiveCompanies(
  query: string,
  country: string | undefined,
  limit: number,
  offset: number,
  prioritizedCompanies: string[] = []
): Promise<CompanyPage> {
  const cacheKey = JSON.stringify({
    query: foldSearchText(query),
    country: country?.toUpperCase() || null,
    limit,
    offset,
    prioritizedCompanies
  });
  return companySearchCache.get(cacheKey, () =>
    querySearchActiveCompanies(query, country, limit, offset, prioritizedCompanies)
  );
}

/**
 * Isolated directory query for `/empresas-oficiales`: returns only employers
 * with live direct-employer (`direct_job_id IS NOT NULL`) postings, counting
 * only those official vacancies without touching `companySearchCache`.
 */
export async function searchOfficialCompanies(
  query: string,
  country: string | undefined,
  limit: number,
  offset: number,
  prioritizedCompanies: string[] = []
): Promise<CompanyPage> {
  const cacheKey = JSON.stringify({
    query: foldSearchText(query),
    country: country?.toUpperCase() || null,
    limit,
    offset,
    prioritizedCompanies
  });
  return officialCompanySearchCache.get(cacheKey, () =>
    querySearchActiveCompanies(query, country, limit, offset, prioritizedCompanies, "direct_job_id IS NOT NULL")
  );
}

function cloneCompanyPage(page: CompanyPage): CompanyPage {
  return { total: page.total, companies: page.companies.map((item) => ({ ...item })) };
}

// Same stale-while-revalidate policy as getJobsPage(): the grouping runs the
// identity expressions over every live row, and /empresas SSR, its infinite
// scroll and the dashboard autocomplete all call this.
const companySearchCache = new StaleWhileRevalidateCache<string, CompanyPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: JOBS_PAGE_CACHE_MAX_ENTRIES,
  clone: cloneCompanyPage,
  onBackgroundRefreshError: () => {
    // Same reasoning as jobsPageCache: the key can hold user-typed text.
    console.warn("[company-search-cache] Background refresh failed; serving the last valid page.");
  }
});

const officialCompanySearchCache = new StaleWhileRevalidateCache<string, CompanyPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: JOBS_PAGE_CACHE_MAX_ENTRIES,
  clone: cloneCompanyPage,
  onBackgroundRefreshError: () => {
    console.warn("[official-company-search-cache] Background refresh failed; serving the last valid page.");
  }
});

// Canonical vacancies (same dedupe as the dashboard) -> one row per
// (employer key, spelling) with its vacancy count.
function companyVariantsCte(rowWhere: string[], prioritizedParam: string, prefilter = "TRUE"): string {
  return `canonical AS MATERIALIZED (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              id, company, company_key, country, published_at
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()} AND ${prefilter}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ), variants AS (
       SELECT ${storedCompanyKeySql()} AS company_key, company, COUNT(*) AS count,
              bool_or(company = ANY(${prioritizedParam}::text[])) AS prioritized
       FROM canonical
       WHERE ${rowWhere.join(" AND ")}
       GROUP BY 1, company
     )`;
}

// Display-name preference inside one employer group. It names the company
// page's canonical URL, so it deliberately ignores vacancy counts (two
// spellings' counts crossing would flip the canonical back and forth): a
// name with a known logo, then a trimmed, mixed-case spelling ("Terpel" over
// "TERPEL "), then the shortest ("Accenture" over "Accenture Colombia").
const DISPLAY_NAME_ORDER =
  "prioritized DESC, (company = trim(company)) DESC, (company = upper(company)) ASC, length(company), company";

async function querySearchActiveCompanies(
  query: string,
  country: string | undefined,
  limit: number,
  offset: number,
  prioritizedCompanies: string[],
  prefilter = "TRUE"
): Promise<CompanyPage> {
  const sql = createSqlParts();
  const rowWhere = ["company IS NOT NULL", "trim(company) <> ''"];
  if (country) rowWhere.push(`(country IS NULL OR country = ${sql.param(country.toUpperCase())})`);
  const prioritizedParam = sql.param(prioritizedCompanies);
  const having = [`NOT ${isPlaceholderCompanyKeySql("company_key")}`];
  const folded = foldSearchText(query);
  if (folded.length >= 2) having.push(`bool_or(${foldedCompanySql()} LIKE ${sql.param(`%${folded}%`)})`);
  const limitParam = sql.param(Math.min(Math.max(limit, 1), 100));
  const offsetParam = sql.param(Math.max(offset, 0));
  const result = await pool.query(
    `WITH ${companyVariantsCte(rowWhere, prioritizedParam, prefilter)}, grouped AS (
       SELECT (array_agg(company ORDER BY ${DISPLAY_NAME_ORDER}))[1] AS company,
              SUM(count) AS count,
              bool_or(prioritized) AS prioritized
       FROM variants
       GROUP BY company_key
       HAVING ${having.join(" AND ")}
     )
     SELECT company, count, COUNT(*) OVER() AS total_count
     FROM grouped
     ORDER BY CASE WHEN prioritized THEN 0 ELSE 1 END,
              count DESC, LOWER(company), company
     LIMIT ${limitParam} OFFSET ${offsetParam}`,
    sql.values
  );
  const rows = result.rows as Array<{ company: string; count: string | number; total_count: string | number }>;
  if (rows.length === 0 && offset > 0) {
    const first = await querySearchActiveCompanies(query, country, 1, 0, prioritizedCompanies, prefilter);
    return { companies: [], total: first.total };
  }
  return {
    companies: rows.map((row) => ({ company: row.company, count: Number(row.count) })),
    total: Number(rows[0]?.total_count || 0)
  };
}

/**
 * Employers with at least `minJobs` live vacancies, for sitemap-companies.xml:
 * same grouping, count and display name as the directory, so each URL is the
 * page's own canonical. The 503-or-fresh rule is the route's.
 */
export async function getSitemapCompanies(
  country: string,
  minJobs: number,
  prioritizedCompanies: string[]
): Promise<Array<{ company: string; count: number }>> {
  const code = country.toUpperCase();
  return sitemapCompaniesCache.get(`${code}|${minJobs}`, async () => {
    const sql = createSqlParts();
    const rowWhere = ["company IS NOT NULL", "trim(company) <> ''", `(country IS NULL OR country = ${sql.param(code)})`];
    const prioritizedParam = sql.param(prioritizedCompanies);
    const result = await pool.query(
      `WITH ${companyVariantsCte(rowWhere, prioritizedParam)}
       SELECT (array_agg(company ORDER BY ${DISPLAY_NAME_ORDER}))[1] AS company, SUM(count) AS count
       FROM variants
       GROUP BY company_key
       HAVING NOT ${isPlaceholderCompanyKeySql("company_key")} AND SUM(count) >= ${sql.param(minJobs)}
       ORDER BY 2 DESC, 1
       LIMIT 5000`,
      sql.values
    );
    return (result.rows as Array<{ company: string; count: string | number }>).map((row) => ({
      company: row.company,
      count: Number(row.count)
    }));
  });
}

// The grouping reads every live row, and a sitemap doesn't need minute-level
// freshness: one query per country every 6 h at most, in its own two entries
// (never companySearchCache nor the dashboard LRU).
const sitemapCompaniesCache = new StaleWhileRevalidateCache<string, Array<{ company: string; count: number }>>({
  freshForMs: 6 * 60 * 60_000,
  staleForMs: 24 * 60 * 60_000,
  maxEntries: 2,
  clone: (rows) => rows.map((row) => ({ ...row })),
  onBackgroundRefreshError: () => {
    console.warn("[sitemap-companies-cache] Background refresh failed; serving the last valid list.");
  }
});

export interface HomeJobCounts {
  totalJobs: number;
  last7Days: number;
  last24Hours: number;
  onSite: number;
  remote: number;
  cityCounts: Record<string, number>;
  latestJobs: Array<{
    jobId: string;
    title: string;
    company: string;
    location: string;
    source: string;
    dateText: string;
    publishedAt: string;
    isLocked: boolean;
  }>;
}

// The homepage's figures. They used to be ~13 separate /api/jobs and
// /api/companies/search calls per visit, each one a key in the 64-entry
// LRU that keeps the dashboard's warmed first page, so homepage traffic
// could evict it. They now live in their own small caches (two keys per
// country) with the dashboard's freshness policy, and the job figures come
// from ONE pass over the canonical set instead of one projection per count.
const homeJobCountsCache = new StaleWhileRevalidateCache<string, HomeJobCounts>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: 8,
  clone: (value) => ({
    ...value,
    cityCounts: { ...value.cityCounts },
    latestJobs: value.latestJobs.map((job) => ({ ...job }))
  }),
  onBackgroundRefreshError: () => {
    console.warn("[home-stats-cache] Background refresh failed; serving the last valid counts.");
  }
});

const homeCompaniesCache = new StaleWhileRevalidateCache<string, CompanyPage>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: 8,
  clone: cloneCompanyPage,
  onBackgroundRefreshError: () => {
    console.warn("[home-companies-cache] Background refresh failed; serving the last valid page.");
  }
});

export async function getHomeJobCounts(country: string, cities: string[]): Promise<HomeJobCounts> {
  const key = JSON.stringify({ country: country.toUpperCase(), cities });
  return homeJobCountsCache.get(key, () => queryHomeJobCounts(country, cities));
}

// Same query and ordering as the /empresas directory's first page, outside
// companySearchCache for the same reason as the counts above.
export async function getHomeCompanies(
  country: string,
  limit: number,
  prioritizedCompanies: string[]
): Promise<CompanyPage> {
  const key = JSON.stringify({ country: country.toUpperCase(), limit });
  return homeCompaniesCache.get(key, () =>
    querySearchActiveCompanies("", country, limit, 0, prioritizedCompanies)
  );
}

// Every count is buildJobWhere() — the predicates GET /api/jobs applies —
// over the same canonical projection as queryJobsPage(): DISTINCT ON across
// all live rows first, country scoping after, so each figure equals the
// `total` the dashboard shows for that filter. The latest jobs ride along
// as LATERAL rows (same ORDER BY as an unfiltered dashboard page), so the
// whole homepage reads the canonical set once.
async function queryHomeJobCounts(country: string, cities: string[]): Promise<HomeJobCounts> {
  const sql = createSqlParts();
  const scope = buildJobWhere({ country }, sql);
  const countWhere = (filters: JobFilterParams) =>
    `COUNT(*) FILTER (WHERE ${buildJobWhere(filters, sql).join(" AND ")})`;
  const metrics = [
    "COUNT(*) AS total_jobs",
    `${countWhere({ freshness: "7d" })} AS last_7_days`,
    `${countWhere({ freshness: "24h" })} AS last_24_hours`,
    `${countWhere({ modality: "presencial" })} AS on_site`,
    `${countWhere({ modality: "remoto" })} AS remote`,
    ...cities.map((city, index) => `${countWhere({ cities: [city] })} AS city_${index}`)
  ];

  const result = await pool.query(
    `WITH canonical AS MATERIALIZED (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              id, title, company, company_key, location, url, source, sources, date_text, published_at,
              role_origin, country, remote_type, (published_at > NOW() - INTERVAL '48 hours') AS is_locked
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ), scoped AS MATERIALIZED (
       SELECT * FROM canonical WHERE ${scope.join(" AND ")}
     ), counts AS (
       SELECT ${metrics.join(", ")} FROM scoped
     )
     SELECT counts.*, latest.id, latest.title, latest.company, latest.location, latest.source,
            latest.date_text, latest.published_at, latest.is_locked
     FROM counts
     LEFT JOIN LATERAL (
       SELECT id, title, company, location, source, date_text, published_at, is_locked
       FROM scoped
       ORDER BY published_at DESC, id DESC
       LIMIT 6
     ) latest ON TRUE
     ORDER BY latest.published_at DESC, latest.id DESC`,
    sql.values
  );

  const rows = result.rows as Array<Record<string, unknown>>;
  const first = rows[0] || {};
  const count = (column: string) => Number(first[column] || 0);
  const cityCounts: Record<string, number> = {};
  cities.forEach((city, index) => {
    cityCounts[city] = count(`city_${index}`);
  });
  return {
    totalJobs: count("total_jobs"),
    last7Days: count("last_7_days"),
    last24Hours: count("last_24_hours"),
    onSite: count("on_site"),
    remote: count("remote"),
    cityCounts,
    latestJobs: rows
      .filter((row) => row.id)
      .map((row) => ({
        jobId: String(row.id),
        title: String(row.title),
        company: row.company as string,
        location: row.location as string,
        source: String(row.source),
        dateText: row.date_text as string,
        publishedAt: row.published_at as string,
        isLocked: Boolean(row.is_locked)
      }))
  };
}

/** Read-only query client: the pool, or a client inside BEGIN READ ONLY. */
export interface MarketRowsClient {
  query(text: string, values?: unknown[]): Promise<{ rows: unknown[] }>;
}

/**
 * The live canonical vacancies of one country (remote rows with no country
 * included, as on the dashboard), only the columns the monthly report
 * aggregates — no URL, id or description. Same canonical projection and
 * country scope as queryHomeJobCounts(), so the report total equals the
 * home's and the dashboard's.
 *
 * Only scripts/build-market-report.ts calls this, once per run inside a READ
 * ONLY transaction with a statement_timeout. No request path calls it
 * (adsense-readiness F4; Supabase Disk IO incident, 2026-11-03).
 */
export async function queryMarketRows(client: MarketRowsClient, country: "CO" | "VE"): Promise<MarketRow[]> {
  const sql = createSqlParts();
  const scope = buildJobWhere({ country }, sql);
  const result = await client.query(
    `WITH canonical AS MATERIALIZED (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS})
              title, company, location, source, sources, remote_type, published_at, country,
              salary_min, salary_max, salary_currency
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     )
     SELECT title, company, location, source, sources, remote_type, published_at, country,
            salary_min, salary_max, salary_currency
     FROM canonical
     WHERE ${scope.join(" AND ")}`,
    sql.values
  );
  return (result.rows as Array<Record<string, unknown>>).map((row) => ({
    title: String(row.title ?? ""),
    company: (row.company as string | null) ?? null,
    location: (row.location as string | null) ?? null,
    source: String(row.source ?? ""),
    sources: Array.isArray(row.sources) ? (row.sources as unknown[]).filter((item): item is string => typeof item === "string") : [],
    remoteType: (row.remote_type as string | null) ?? null,
    publishedAt: new Date(row.published_at as string).toISOString(),
    country: (row.country as string | null) ?? null,
    salaryMin: row.salary_min === null || row.salary_min === undefined ? null : Number(row.salary_min),
    salaryMax: row.salary_max === null || row.salary_max === undefined ? null : Number(row.salary_max),
    salaryCurrency: (row.salary_currency as string | null) ?? null
  }));
}

export interface CompanyGroup {
  /** Name the directory card shows for this employer (h1, canonical URL, logo). */
  displayName: string;
  /** Every live spelling of the employer, display name first. */
  variants: string[];
}

/**
 * Resolves a raw company name (e.g. from a slug) to its employer group in
 * this country's live corpus — same grouping and display-name rule as
 * searchActiveCompanies(), so a company page and its directory card agree
 * on name and count. Placeholder employers resolve only to themselves.
 * Null when the employer has no live vacancy in this scope.
 */
export async function getCompanyGroup(
  companyName: string,
  country: string | undefined,
  prioritizedCompanies: string[] = []
): Promise<CompanyGroup | null> {
  const sql = createSqlParts();
  // The employer key is part of the vacancy identity, so narrowing to this
  // employer before DISTINCT ON keeps the same canonical rows for it.
  const match = companyMatchSql(sql.param(companyName));
  const rowWhere = ["company IS NOT NULL"];
  if (country) rowWhere.push(`(country IS NULL OR country = ${sql.param(country.toUpperCase())})`);
  const prioritizedParam = sql.param(prioritizedCompanies);
  const result = await pool.query(
    `WITH ${companyVariantsCte(rowWhere, prioritizedParam, match)}
     SELECT company FROM variants ORDER BY ${DISPLAY_NAME_ORDER}`,
    sql.values
  );
  const variants = (result.rows as Array<{ company: string }>).map((row) => row.company);
  if (variants.length === 0) return null;
  return { displayName: variants[0], variants };
}

// Every cold company page resolves its slug against this list, a DISTINCT
// over every live row (~30k), so it gets the same freshness policy as the
// other read projections (one key per country).
const activeCompanyNamesCache = new StaleWhileRevalidateCache<string, string[]>({
  freshForMs: JOBS_PAGE_CACHE_FRESH_MS,
  staleForMs: JOBS_PAGE_CACHE_STALE_MS,
  maxEntries: 4,
  clone: (names) => [...names],
  onBackgroundRefreshError: () => {
    console.warn("[company-names-cache] Background refresh failed; serving the last valid list.");
  }
});

export async function getActiveCompanyNames(country?: string): Promise<string[]> {
  const key = country?.toUpperCase() || "";
  return activeCompanyNamesCache.get(key, () => queryActiveCompanyNames(country));
}

// A company page's first jobs, without the dashboard LRU: company pages are
// cached whole by their caller (server.ts's companyPageCache), and thousands
// of employers would otherwise compete with — and evict — the warmed
// dashboard pages (docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).
export function queryCompanyJobsPage(company: string, country: string | undefined, limit: number): Promise<JobsPage> {
  return queryJobsPage({ filters: { company, country }, limit, offset: 0, includeDetails: false });
}

async function queryActiveCompanyNames(country?: string): Promise<string[]> {
  const values: unknown[] = [];
  const countryWhere = country ? "AND (country IS NULL OR country = $1)" : "";
  if (country) values.push(country.toUpperCase());
  const result = await pool.query(
    `SELECT DISTINCT company
     FROM jobs
     WHERE is_active = TRUE AND ${liveJobSql()} AND company IS NOT NULL ${countryWhere}`,
    values
  );
  return (result.rows as Array<{ company: string }>).map((row) => row.company);
}

export async function countCanonicalJobsByCompany(company: string): Promise<number> {
  const result = await pool.query(
    `SELECT COUNT(*) AS count FROM (
       SELECT DISTINCT ON (${VACANCY_IDENTITY_KEYS}) id
       FROM ${vacancyIdentitySourceSql(`is_active = TRUE AND ${liveJobSql()} AND ${companyMatchSql("$1")}`)} jobs
       ORDER BY ${VACANCY_IDENTITY_KEYS}, published_at DESC, id DESC
     ) canonical`,
    [company]
  );
  return Number(result.rows[0]?.count || 0);
}

/**
 * True when the row still exists but already fails liveJobSql() (older than
 * MAX_JOB_AGE_DAYS or past validThrough) and the next purge has not deleted
 * it yet. The detail route answers it 410, same as a purged id, instead of a
 * 404 that would tell Google "never existed" for up to one tick.
 */
/**
 * A job-board copy hidden because the company's official vacancy replaces it
 * (docs/adr/0006-direct-employers.md §10.6-10.7). `target` is the official
 * row when it is still live — the copy's URL then answers 301 there, so no
 * indexed URL breaks; null when the official version closed — 410.
 * Undefined when `id` is not such a copy.
 */
export async function getSupersedingTarget(
  id: string
): Promise<{ target: { jobId: string; title: string; location: string | null } | null } | undefined> {
  const result = await pool.query(
    `SELECT target.id, target.title, target.location
     FROM jobs copy
     LEFT JOIN jobs target ON target.id = copy.superseded_by AND target.is_active = TRUE AND ${liveJobSql("target")}
       AND NOT ((copy.country = 'CO' OR copy.country IS NULL) AND ${copySpecificCityMismatchSql("copy", "target")})
     WHERE copy.id = $1 AND copy.superseded_by IS NOT NULL AND copy.is_active = FALSE
     LIMIT 1`,
    [id]
  
  ).catch((error: { code?: string }) => {
    // Before the additive migration (column missing): no copy exists yet.
    if (error?.code === "42703") return { rows: [] as { id: string | null; title: string | null; location: string | null }[] };
    throw error;
  });
  if (result.rows.length === 0) return undefined;
  const row = result.rows[0];
  return { target: row.id ? { jobId: row.id, title: row.title, location: row.location } : null };
}

export async function isJobExpiredInPlace(id: string): Promise<boolean> {
  const result = await pool.query(`SELECT 1 FROM jobs WHERE id = $1 AND NOT ${liveJobSql()} LIMIT 1`, [id]);
  return (result.rowCount ?? 0) > 0;
}

/**
 * Single-row fetch for the job-detail routes (/empleos/:id, /api/jobs/:id):
 * these need the full body (description/requirements/technologies) for
 * exactly one job, never the whole corpus. `id` always comes from a link
 * this app itself generated (sitemap/list/category page). Board rows retain
 * the older exact title/company/location canonical check. Every active direct
 * posting keeps its stable detail URL: distinct official texts can appear as
 * separate cards, and an exact repost still occupies only one listing card.
 */
export async function getJobById(id: string) {
  const result = await pool.query(
    `SELECT candidate.id, candidate.url_hash, candidate.title, candidate.company, candidate.location,
            candidate.url, candidate.source, candidate.sources, candidate.date_text,
            candidate.published_at, candidate.role_origin, candidate.country,
            candidate.description, candidate.requirements, candidate.technologies,
            candidate.employment_type, candidate.salary_min, candidate.salary_max,
            candidate.salary_currency, candidate.salary_raw, candidate.applicant_count,
            candidate.is_active, candidate.seo_ready, candidate.seo_reasons, candidate.valid_through,
            candidate.remote_type, candidate.applicant_countries, candidate.description_kind,
            candidate.content_updated_at,
            (candidate.published_at > NOW() - INTERVAL '48 hours') AS is_locked
     FROM jobs candidate
     WHERE candidate.id = $1 AND candidate.is_active = TRUE AND ${liveJobSql("candidate")}
       AND (candidate.direct_job_id IS NOT NULL OR NOT EXISTS (
         SELECT 1
         FROM jobs newer
         WHERE newer.is_active = TRUE AND ${liveJobSql("newer")}
           AND lower(trim(newer.title)) = lower(trim(candidate.title))
           AND lower(trim(COALESCE(newer.company, 'confidencial'))) = lower(trim(COALESCE(candidate.company, 'confidencial')))
           AND lower(trim(COALESCE(newer.location, CASE newer.country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END))) =
               lower(trim(COALESCE(candidate.location, CASE candidate.country WHEN 'VE' THEN 'venezuela' ELSE 'colombia' END)))
           AND (newer.published_at, newer.id) > (candidate.published_at, candidate.id)
       ))
     LIMIT 1`,
    [id]
  );
  if (result.rows.length === 0) return null;

  const row = result.rows[0];
  const sources: string[] = Array.isArray(row.sources) ? row.sources : [];
  const alsoIn = sources.filter((s) => s !== row.source);

  return {
    jobId: row.id,
    title: row.title,
    company: row.company,
    location: row.location,
    url: resolveOutboundUrl(row.url),
    dateText: row.date_text,
    source: row.source,
    sources,
    alsoIn,
    role_origin: row.role_origin,
    country: row.country,
    publishedAt: row.published_at,
    isLocked: row.is_locked,
    description: row.description,
    requirements: Array.isArray(row.requirements) ? row.requirements : [],
    technologies: Array.isArray(row.technologies) ? row.technologies : [],
    employmentType: trustedEmploymentType(row.source, row.employment_type),
    applicantCount: row.applicant_count,
    salary: buildSalaryLabel(row),
    // Job SEO V2: the stored verdict of the shared gate (read through
    // isGoogleReadyNow), plus the source-stated facts JobPosting may use.
    isActive: row.is_active !== false,
    seoReady: row.seo_ready === true,
    seoReasons: Array.isArray(row.seo_reasons) ? row.seo_reasons : [],
    validThrough: row.valid_through,
    remoteType: row.remote_type,
    applicantCountries: Array.isArray(row.applicant_countries) ? row.applicant_countries : [],
    descriptionKind: row.description_kind,
    contentUpdatedAt: row.content_updated_at
  };
}

/**
 * Faithful, non-inventive salary label: uses the source's own free-text
 * (`salary_raw`, e.g. Remotive's "OTE $25k - $35k") when present, since
 * that's the exact string the source published. Falls back to formatting
 * salary_min/max with thousands separators — deliberately no compact
 * "9.5M" style rounding/scaling, since the unit (annual? monthly? USD?
 * local currency?) varies per source and guessing it would misrepresent
 * the number. Returns undefined (never a placeholder) when nothing real
 * is available.
 */
function publishedSalaryNumbers(row: {
  salary_min?: string | number | null;
  salary_max?: string | number | null;
  salary_currency?: string | null;
}): { salaryMin?: number; salaryMax?: number; salaryCurrency?: string } {
  if (!row.salary_currency) return {};
  const min = row.salary_min != null && Number(row.salary_min) > 0 ? Number(row.salary_min) : undefined;
  const max = row.salary_max != null && Number(row.salary_max) > 0 ? Number(row.salary_max) : undefined;
  if (min === undefined && max === undefined) return {};
  return { salaryMin: min, salaryMax: max, salaryCurrency: row.salary_currency };
}

function buildSalaryLabel(row: {
  salary_raw?: string | null;
  salary_min?: string | number | null;
  salary_max?: string | number | null;
  salary_currency?: string | null;
}): string | undefined {
  if (row.salary_raw) return row.salary_raw;

  // A bare number with no currency (e.g. GetOnBoard's min_salary/max_salary,
  // which never come with a currency in this API — confirmed live,
  // 2026-08-11) reads as more precise than it is and could be misread as
  // the wrong order of magnitude. Only render the min/max pair once a real
  // currency is attached; otherwise omit rather than show a naked number.
  if (!row.salary_currency) return undefined;

  // Defensivo además del fix en job-posting-jsonld.ts (2026-08-12): filas ya
  // guardadas antes de ese fix pueden tener un 0 literal como "no
  // especificado" (mismo sentinel que RemoteOK) — nunca se muestra como un
  // límite real.
  const min = row.salary_min != null && Number(row.salary_min) > 0 ? Number(row.salary_min) : null;
  const max = row.salary_max != null && Number(row.salary_max) > 0 ? Number(row.salary_max) : null;
  if (min == null && max == null) return undefined;

  const fmt = (n: number) => new Intl.NumberFormat("en-US").format(n);
  const currency = `${row.salary_currency} `;
  if (min != null && max != null && min !== max) return `${currency}${fmt(min)} – ${fmt(max)}`;
  return `${currency}${fmt(min ?? max ?? 0)}`;
}

/**
 * Applies the 48h freshness paywall to a jobs array for the public API response.
 * Pro sessions pass through unchanged; free/anonymous callers get sensitive
 * fields nulled out on locked (< 48h) jobs, keeping title/source visible so
 * the frontend can render a truthful (not invented) teaser.
 */
export function maskLockedFields<T extends object>(jobs: T[], tier: SubscriptionTier): T[] {
  if (!PAYWALL_ENABLED || tier === "pro" || tier === "pro_max") {
    for (const job of jobs) (job as { isLocked?: unknown }).isLocked = false;
    return jobs;
  }
  return jobs.map((job) => {
    if (!(job as { isLocked?: unknown }).isLocked) return job;
    return {
      ...job,
      company: null,
      location: null,
      url: null,
      dateText: null,
      // Rich detail is part of the same freshness gate as the rest of a
      // locked job's identifying info — a free-tier user shouldn't get the
      // full description/requirements/salary for a <48h posting just
      // because those fields happen to live on a different column set.
      description: null,
      requirements: [],
      technologies: [],
      employmentType: null,
      salary: null,
      salaryMin: null,
      salaryMax: null,
      salaryCurrency: null,
      applicantCount: null
    };
  });
}

/**
 * Test-only helper: empties the jobs table for isolated test runs. Wipes
 * REAL production data too since jobs share one table with no test schema —
 * blocked unless explicitly activated, so it can never fire from just
 * running `npm run test:*` out of habit.
 */
export async function clearRepository(): Promise<void> {
  if (process.env.ALLOW_TEST_DB_WIPE !== "true") {
    throw new Error(
      "[JobRepository] clearRepository() está desactivado — borraría TODAS las vacantes reales de la tabla `jobs`. " +
        "Para correr un test que lo necesita, actívalo explícitamente: ALLOW_TEST_DB_WIPE=true npm run <script>."
    );
  }
  await pool.query("TRUNCATE TABLE jobs CASCADE");
}

// --- Users / subscription tier -------------------------------------------------

export interface AppUser {
  id: string;
  email: string;
  name: string | null;
  subscriptionTier: SubscriptionTier;
  subscriptionEnd: string | null;
  preferredRoles: string[] | null;
}

function effectiveTier(row: {
  subscription_tier: string;
  subscription_end: string | null;
}): SubscriptionTier {
  // Bug real encontrado por el asesor antes de escribir el resto de Fase
  // 10 (docs/CV-GENERATION-PLAN.md §10): esta función hardcodeaba
  // `!== "pro"` y devolvía "pro" a secas — con `subscription_tier =
  // 'pro_max'` ya escrito en la fila, esto devolvía "free"
  // incondicionalmente. Sin este fix, un usuario que paga $29.900 por
  // Pro Max queda bloqueado de TODO lo que Pro Max debería desbloquear —
  // compilaría limpio, pero rompería el producto en producción real.
  if (row.subscription_tier !== "pro" && row.subscription_tier !== "pro_max") return "free";
  if (row.subscription_end && new Date(row.subscription_end).getTime() < Date.now()) return "free";
  return row.subscription_tier as SubscriptionTier;
}

/**
 * Upserts a user row keyed by the verified Supabase auth UID (never client-supplied).
 */
export async function getOrCreateUser(
  authUid: string,
  email: string,
  name?: string | null
): Promise<AppUser> {
  const result = await pool.query(
    `INSERT INTO users (id, email, name)
     VALUES ($1, $2, $3)
     ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email
     RETURNING id, email, name, subscription_tier, subscription_end, preferred_roles`,
    [authUid, email, name ?? null]
  );
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    subscriptionTier: effectiveTier(row),
    subscriptionEnd: row.subscription_end,
    preferredRoles: row.preferred_roles
  };
}

/**
 * Updates the display name for a user keyed by their verified Supabase auth
 * UID — callers must have already run this UID through verifySession, never
 * a client-supplied id.
 */
export async function updateUserName(authUid: string, name: string): Promise<AppUser> {
  const result = await pool.query(
    `UPDATE users SET name = $2 WHERE id = $1
     RETURNING id, email, name, subscription_tier, subscription_end, preferred_roles`,
    [authUid, name]
  );
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    subscriptionTier: effectiveTier(row),
    subscriptionEnd: row.subscription_end,
    preferredRoles: row.preferred_roles
  };
}

/**
 * Persists the roles a user picked in the post-signup onboarding step.
 * `roles` may be an empty array (user explicitly chose none) — that still
 * counts as "onboarding completed", distinct from the NULL default that
 * means the step hasn't been seen yet.
 */
export async function updateUserPreferredRoles(authUid: string, roles: string[]): Promise<AppUser> {
  const result = await pool.query(
    `UPDATE users SET preferred_roles = $2::jsonb WHERE id = $1
     RETURNING id, email, name, subscription_tier, subscription_end, preferred_roles`,
    [authUid, JSON.stringify(roles)]
  );
  const row = result.rows[0];
  return {
    id: row.id,
    email: row.email,
    name: row.name,
    subscriptionTier: effectiveTier(row),
    subscriptionEnd: row.subscription_end,
    preferredRoles: row.preferred_roles
  };
}

/**
 * Signup attribution (Fase A): writes the first touch ONCE per account —
 * never overwrites (`first_touch_at IS NULL`). The caller has already
 * checked the account is new and sanitized every field
 * (src/lib/first-touch.ts). Returns false when nothing was written (already
 * set) and throws `SignupAttributionUnavailableError` while the migration
 * (scripts/migrate-signup-attribution.ts) has not run yet.
 */
export class SignupAttributionUnavailableError extends Error {}

export async function recordUserFirstTouch(
  authUid: string,
  touch: {
    landingPath: string;
    referrerHost: string | null;
    utmSource: string | null;
    utmMedium: string | null;
    utmCampaign: string | null;
    capturedAt: string;
  }
): Promise<boolean> {
  try {
    const result = await pool.query(
      `UPDATE users SET
         first_touch_path = $2,
         first_touch_referrer_host = $3,
         first_touch_utm_source = $4,
         first_touch_utm_medium = $5,
         first_touch_utm_campaign = $6,
         first_touch_at = $7
       WHERE id = $1 AND first_touch_at IS NULL`,
      [
        authUid,
        touch.landingPath,
        touch.referrerHost,
        touch.utmSource,
        touch.utmMedium,
        touch.utmCampaign,
        touch.capturedAt
      ]
    );
    return (result.rowCount ?? 0) > 0;
  } catch (error) {
    if ((error as { code?: string })?.code === "42703") {
      throw new SignupAttributionUnavailableError("signup-attribution columns missing");
    }
    throw error;
  }
}

export async function getUserTier(authUid: string): Promise<SubscriptionTier> {
  const result = await pool.query(
    `SELECT subscription_tier, subscription_end FROM users WHERE id = $1`,
    [authUid]
  );
  if (result.rows.length === 0) return "free";
  return effectiveTier(result.rows[0]);
}

export async function upgradeUserToPro(authUid: string, until: Date): Promise<void> {
  await pool.query(
    `UPDATE users SET subscription_tier = 'pro', subscription_end = $2 WHERE id = $1`,
    [authUid, until.toISOString()]
  );
}

/** Fase 10 (docs/CV-GENERATION-PLAN.md §10) — mismo patrón que
 * `upgradeUserToPro`, tier separado en vez de un parámetro genérico
 * para que ningún caller pueda pasar un string arbitrario a la columna. */
export async function upgradeUserToProMax(authUid: string, until: Date): Promise<void> {
  await pool.query(
    `UPDATE users SET subscription_tier = 'pro_max', subscription_end = $2 WHERE id = $1`,
    [authUid, until.toISOString()]
  );
}

// --- Payment transactions --------------------------------------------------------

export interface PendingTransactionInput {
  userId: string;
  reference: string;
  amountInCents: number;
  currency: string;
  /** Fase 10: qué tier este pago debe otorgar al aprobarse — el webhook
   * (`markTransactionApproved` abajo) lo devuelve para decidir entre
   * `upgradeUserToPro`/`upgradeUserToProMax`. Default 'pro' preserva el
   * comportamiento de todo caller anterior a Fase 10 sin tocarlos. */
  plan?: "pro" | "pro_max";
}

export async function createPendingTransaction(input: PendingTransactionInput): Promise<void> {
  await pool.query(
    `INSERT INTO transactions (user_id, reference, amount_in_cents, currency, status, plan)
     VALUES ($1, $2, $3, $4, 'pending', $5)`,
    [input.userId, input.reference, input.amountInCents, input.currency, input.plan ?? "pro"]
  );
}

export interface TransactionRecord {
  id: string;
  reference: string;
  status: string;
  amountInCents: number;
  currency: string;
  plan: string;
  createdAt: string;
}

/** Payment history for a user's own Account page — newest first. */
export async function getTransactionsForUser(authUid: string): Promise<TransactionRecord[]> {
  const result = await pool.query(
    `SELECT id, reference, status, amount_in_cents, currency, plan, created_at
     FROM transactions
     WHERE user_id = $1
     ORDER BY created_at DESC
     LIMIT 50`,
    [authUid]
  );
  return result.rows.map((row) => ({
    id: row.id,
    reference: row.reference,
    status: row.status,
    amountInCents: Number(row.amount_in_cents),
    currency: row.currency,
    plan: row.plan,
    createdAt: row.created_at
  }));
}

/**
 * Marks a transaction approved idempotently — a webhook retry from Wompi
 * (they retry up to 3x on non-200) finds status already 'approved' and no-ops.
 */
export async function markTransactionApproved(
  reference: string,
  wompiTransactionId: string
): Promise<{ userId: string; plan: "pro" | "pro_max" } | null> {
  const result = await pool.query(
    `UPDATE transactions
     SET status = 'approved', wompi_transaction_id = $2, updated_at = NOW()
     WHERE reference = $1 AND status <> 'approved'
     RETURNING user_id, plan`,
    [reference, wompiTransactionId]
  );
  if (result.rows.length === 0) return null;
  return { userId: result.rows[0].user_id, plan: result.rows[0].plan };
}
