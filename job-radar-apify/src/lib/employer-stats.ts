// First-party employer and demand counters (B2B M2,
// docs/comercial/DIAGNOSTICO-B2B-2026-12.md).
//
// GA4 hides small numbers behind thresholds and loses visitors to blockers,
// so it can't back a number we show an employer. The browser sends a tiny
// beacon (POST /api/metrics) when someone opens a posting, clicks through to
// apply, or opens a company page. The server only counts in memory, in a
// bounded map, and flushes ONE batched upsert every few minutes into
// employer_daily_stats: one row per day x country x dimension x metric,
// never one row per event, and nothing about the visitor (no IP, no user
// id, no user agent is stored).

import { DEFAULT_ROLES_200 } from "../queue/scheduler.js";
import { isPlaceholderEmployer } from "./company-key.js";
import { roleTitleMatcher } from "./job-filters.js";
import { resolveJobCityHub } from "./job-internal-links.js";
import { slugify } from "./job-seo.js";

export const STATS_METRICS = ["job_view", "outbound_apply", "company_page_view"] as const;
export type StatsMetric = (typeof STATS_METRICS)[number];
export type StatsDimension = "total" | "company" | "city" | "category";
export type StatsCountry = "CO" | "VE";

export const STATS_BODY_MAX_BYTES = 512;
export const STATS_MAX_KEYS = 5000;
export const STATS_FLUSH_INTERVAL_MS = 5 * 60 * 1000;
export const STATS_RATE_LIMIT = 120;
export const STATS_RATE_WINDOW_MS = 10 * 60 * 1000;
export const STATS_FETCH_CHUNK = 500;
export const STATS_DIM_KEY_MAX = 160;
/** Consecutive failed flushes before the held counts are dropped (so one bad batch can't wedge the counters). */
export const STATS_MAX_FLUSH_FAILURES = 3;

/** Off unless EMPLOYER_STATS_ENABLED is exactly true/1/on: nothing is counted or written. */
export function employerStatsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = (env.EMPLOYER_STATS_ENABLED || "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "on";
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export type StatsBeacon =
  | { metric: "job_view" | "outbound_apply"; jobId: string }
  | { metric: "company_page_view"; companySlug: string; country: StatsCountry };

/** The beacon body as the browser sends it: {m, j} or {m: "company_page_view", c, k}. */
export function parseStatsBeacon(raw: unknown): StatsBeacon | null {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return null;
  const body = raw as Record<string, unknown>;
  if (body.m === "job_view" || body.m === "outbound_apply") {
    const jobId = typeof body.j === "string" ? body.j.toLowerCase() : "";
    return UUID.test(jobId) ? { metric: body.m, jobId } : null;
  }
  if (body.m === "company_page_view") {
    const slug = typeof body.c === "string" ? body.c : "";
    const country = body.k === "VE" ? "VE" : body.k === "CO" ? "CO" : null;
    if (!country || slug.length === 0 || slug.length > 120 || !SLUG.test(slug)) return null;
    return { metric: "company_page_view", companySlug: slug, country };
  }
  return null;
}

const BOT_UA = /bot|crawl|spider|slurp|headless|lighthouse|pagespeed|preview|fetch|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|scrapy|phantom|selenium|puppeteer|playwright/i;

/** Requests that are clearly not a person: no user agent, or a known automated one. */
export function isLikelyBot(userAgent: string | undefined | null): boolean {
  const ua = (userAgent || "").trim();
  return ua.length < 10 || BOT_UA.test(ua);
}

/**
 * In-memory counts between flushes. Bounded: once maxKeys distinct keys are
 * held, new keys are dropped (existing ones still count) so a flood of
 * random ids can't grow memory.
 */
export class StatsBuffer {
  private counts = new Map<string, number>();
  dropped = 0;
  constructor(private readonly maxKeys = STATS_MAX_KEYS) {}

  add(beacon: StatsBeacon): boolean {
    const key =
      beacon.metric === "company_page_view"
        ? `company_page_view|c|${beacon.country}|${beacon.companySlug}`
        : `${beacon.metric}|j|${beacon.jobId}`;
    const current = this.counts.get(key);
    if (current === undefined && this.counts.size >= this.maxKeys) {
      this.dropped++;
      return false;
    }
    this.counts.set(key, (current ?? 0) + 1);
    return true;
  }

  get size(): number {
    return this.counts.size;
  }

  /** Hands the counts over and starts empty. */
  drain(): Map<string, number> {
    const out = this.counts;
    this.counts = new Map();
    this.dropped = 0;
    return out;
  }

  /** Puts counts back after a failed flush (still bounded). */
  restore(counts: Map<string, number>): void {
    for (const [key, n] of counts) {
      const current = this.counts.get(key);
      if (current === undefined && this.counts.size >= this.maxKeys) continue;
      this.counts.set(key, (current ?? 0) + n);
    }
  }
}

export function jobIdsIn(counts: Map<string, number>): string[] {
  const ids = new Set<string>();
  for (const key of counts.keys()) {
    const [, kind, id] = key.split("|");
    if (kind === "j" && id) ids.add(id);
  }
  return [...ids];
}

// Built once: one Intl formatter per call is what took Render down on
// 2026-11-06 (memory note in docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).
const BOGOTA_DAY = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Bogota",
  year: "numeric",
  month: "2-digit",
  day: "2-digit"
});

/** Calendar day in Bogotá, YYYY-MM-DD (Venezuela is one hour ahead; one day key for both is enough). */
export function statsDay(now: Date): string {
  return BOGOTA_DAY.format(now);
}

// Most specific role first, so "auxiliar administrativo" wins over "auxiliar".
let roleMatchers: Array<{ slug: string; matches: (title: string) => boolean }> | null = null;
function getRoleMatchers() {
  if (!roleMatchers) {
    roleMatchers = [...DEFAULT_ROLES_200]
      .sort((a, b) => b.split(/\s+/).length - a.split(/\s+/).length || b.length - a.length)
      .map((role) => ({ slug: slugify(role), matches: roleTitleMatcher(role) }));
  }
  return roleMatchers;
}

/** Same slugs as the /empleos/<rol> pages; "otros" when no role matches. */
export function statsCategory(title: string | null | undefined): string {
  const text = (title || "").trim();
  if (!text) return "otros";
  for (const role of getRoleMatchers()) if (role.matches(text)) return role.slug;
  return "otros";
}

export interface StatsJob {
  id: string;
  title: string | null;
  company: string | null;
  location: string | null;
  country: string | null;
}

export interface StatsRow {
  day: string;
  country: StatsCountry;
  dimType: StatsDimension;
  dimKey: string;
  metric: StatsMetric;
  count: number;
}

/**
 * Turns the drained counts into upsert rows. A posting view counts once for
 * the country total, its employer (same slug as /empresas/<slug>; skipped
 * for "Confidencial" and the like), its city hub and its role category.
 * Ids no longer in `jobs` (purged) are ignored.
 */
export function buildStatsRows(day: string, counts: Map<string, number>, jobs: Map<string, StatsJob>): StatsRow[] {
  const rows = new Map<string, StatsRow>();
  const bump = (country: StatsCountry, dimType: StatsDimension, rawKey: string, metric: StatsMetric, n: number) => {
    // Truncate BEFORE merging: two keys that only differ past the column
    // limit must become one row, or the batched upsert hits the same
    // primary key twice and Postgres rejects the whole batch.
    const dimKey = rawKey.slice(0, STATS_DIM_KEY_MAX);
    const key = `${country}|${dimType}|${dimKey}|${metric}`;
    const row = rows.get(key);
    if (row) row.count += n;
    else rows.set(key, { day, country, dimType, dimKey, metric, count: n });
  };
  for (const [key, n] of counts) {
    const parts = key.split("|");
    const metric = parts[0] as StatsMetric;
    if (parts[1] === "c") {
      bump(parts[2] as StatsCountry, "company", parts[3], "company_page_view", n);
      continue;
    }
    const job = jobs.get(parts[2]);
    if (!job) continue;
    // country NULL = remote posting (shown in both countries): counted under CO.
    const country: StatsCountry = (job.country || "CO").toUpperCase() === "VE" ? "VE" : "CO";
    bump(country, "total", "all", metric, n);
    if (job.company && !isPlaceholderEmployer(job.company)) {
      const slug = slugify(job.company);
      if (slug) bump(country, "company", slug, metric, n);
    }
    const city = resolveJobCityHub({ location: job.location, country })?.label;
    bump(country, "city", city ? slugify(city) : "sin-ciudad", metric, n);
    bump(country, "category", statsCategory(job.title), metric, n);
  }
  return [...rows.values()];
}

export interface StatsFlusherDeps {
  buffer: StatsBuffer;
  fetchJobs: (ids: string[]) => Promise<Map<string, StatsJob>>;
  upsert: (rows: StatsRow[]) => Promise<void>;
  now?: () => Date;
  log?: (message: string) => void;
}

/** Error the repository throws when the migration hasn't run (table missing). */
export class EmployerStatsUnavailableError extends Error {}

/**
 * One flush at a time; a failed flush puts the counts back. If the table
 * doesn't exist yet, the flusher switches itself off (logged once) and
 * stops touching the database.
 */
export function createStatsFlusher(deps: StatsFlusherDeps) {
  let running = false;
  let disabled = false;
  let failures = 0;
  const log = deps.log ?? ((message: string) => console.log(message));
  return {
    get disabled() {
      return disabled;
    },
    async flush(): Promise<number> {
      if (running || disabled || deps.buffer.size === 0) return 0;
      running = true;
      const dropped = deps.buffer.dropped;
      const counts = deps.buffer.drain();
      try {
        const ids = jobIdsIn(counts);
        const jobs = new Map<string, StatsJob>();
        for (let i = 0; i < ids.length; i += STATS_FETCH_CHUNK) {
          for (const [id, job] of await deps.fetchJobs(ids.slice(i, i + STATS_FETCH_CHUNK))) jobs.set(id, job);
        }
        const rows = buildStatsRows(statsDay((deps.now ?? (() => new Date()))()), counts, jobs);
        if (rows.length > 0) await deps.upsert(rows);
        failures = 0;
        log(`[employer-stats] flushed keys=${counts.size} rows=${rows.length} dropped=${dropped}`);
        return rows.length;
      } catch (error) {
        if (error instanceof EmployerStatsUnavailableError) {
          disabled = true;
          log("[employer-stats] employer_daily_stats no existe todavía; contadores desactivados hasta el próximo arranque.");
          return 0;
        }
        failures++;
        const message = (error as Error)?.message || String(error);
        if (failures >= STATS_MAX_FLUSH_FAILURES) {
          failures = 0;
          log(`[employer-stats] flush failed ${STATS_MAX_FLUSH_FAILURES} times in a row, ${counts.size} keys dropped: ${message}`);
          return 0;
        }
        deps.buffer.restore(counts);
        log(`[employer-stats] flush failed, counts kept: ${message}`);
        return 0;
      } finally {
        running = false;
      }
    }
  };
}
