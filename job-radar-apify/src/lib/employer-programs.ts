// B2B M4 (docs/comercial/EMPLOYER-PROGRAMS.md): "Empresa verificada" badge
// and one "Destacada por la empresa" job on the company's own page.
//
// Dormant by design. Nothing changes anywhere unless BOTH:
//   1. EMPLOYER_PROGRAMS_ENABLED is exactly true/1/on, and
//   2. data/employer-programs.json has a complete record for that company.
// The JSON file in the repo IS the verification record: every badge traces
// back to a reviewed commit saying who verified the company, how and when.
// A record with a missing field shows nothing (fail closed), and a broken
// file switches the whole feature off (logged once) instead of crashing.
//
// Scope: only /empresas/:slug, /ve/empresas/:slug and /api/companies/:slug.
// The dashboard, its ranking, JobPosting schema, sitemaps and hubs never
// read this module. Server and React share the labels below so the server
// HTML and the hydrated page say the same thing.

import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import type { CompanyProgramView } from "./employer-programs-view.js";
import { slugify } from "./job-seo.js";

export { VERIFIED_LABEL, FEATURED_LABEL, withFeaturedFirst, type CompanyProgramView } from "./employer-programs-view.js";
export const PROGRAMS_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "..", "data", "employer-programs.json");

/** Tests point at their own file; production always reads the reviewed one in the repo. */
function programsFile(): string {
  return process.env.NODE_ENV === "test" && process.env.EMPLOYER_PROGRAMS_FILE ? process.env.EMPLOYER_PROGRAMS_FILE : PROGRAMS_FILE;
}

export type ProgramCountry = "CO" | "VE";

export interface EmployerProgramRecord {
  slug: string;
  country: ProgramCountry;
  verifiedAt: string;
  method: string;
  verifiedBy: string;
  featuredJobId: string | null;
  featuredFrom: string | null;
  featuredUntil: string | null;
}

/** Off unless EMPLOYER_PROGRAMS_ENABLED is exactly true/1/on. */
export function employerProgramsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = (env.EMPLOYER_PROGRAMS_ENABLED || "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "on";
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DAY = /^\d{4}-\d{2}-\d{2}$/;

function text(value: unknown, max: number): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 && trimmed.length <= max ? trimmed : null;
}

function day(value: unknown): string | null {
  if (typeof value !== "string" || !DAY.test(value)) return null;
  return Number.isNaN(Date.parse(`${value}T00:00:00Z`)) ? null : value;
}

/**
 * Validates the file's contents. Throws on a file that isn't the expected
 * shape at all; skips (and reports) single records that are incomplete.
 */
export function parseEmployerPrograms(raw: unknown): { records: EmployerProgramRecord[]; skipped: string[] } {
  if (!raw || typeof raw !== "object" || Array.isArray(raw) || !Array.isArray((raw as { programs?: unknown }).programs)) {
    throw new Error('employer-programs.json debe ser {"programs": [...]}');
  }
  const records: EmployerProgramRecord[] = [];
  const skipped: string[] = [];
  const seen = new Set<string>();
  for (const [index, entry] of ((raw as { programs: unknown[] }).programs).entries()) {
    const item = (entry && typeof entry === "object" ? entry : {}) as Record<string, unknown>;
    const slug = typeof item.slug === "string" && SLUG.test(item.slug) && item.slug.length <= 120 ? item.slug : null;
    const country = item.country === "CO" || item.country === "VE" ? item.country : null;
    const verifiedAt = day(item.verified_at);
    const method = text(item.method, 200);
    const verifiedBy = text(item.verified_by, 120);
    if (!slug || !country || !verifiedAt || !method || !verifiedBy) {
      skipped.push(`#${index}: falta slug, country, verified_at, method o verified_by`);
      continue;
    }
    const key = `${country}|${slug}`;
    if (seen.has(key)) {
      skipped.push(`#${index}: ${key} repetido`);
      continue;
    }
    seen.add(key);
    // A featured job needs its id and both dates; otherwise the company is
    // only verified (no pinned job).
    const featuredJobId = text(item.featured_job_id, 200);
    const featuredFrom = day(item.featured_from);
    const featuredUntil = day(item.featured_until);
    const featuredComplete = Boolean(featuredJobId && featuredFrom && featuredUntil && featuredFrom <= featuredUntil!);
    if (item.featured_job_id !== undefined && !featuredComplete) {
      skipped.push(`#${index}: destacada sin featured_job_id/featured_from/featured_until válidos (queda solo verificada)`);
    }
    records.push({
      slug,
      country,
      verifiedAt,
      method,
      verifiedBy,
      featuredJobId: featuredComplete ? featuredJobId : null,
      featuredFrom: featuredComplete ? featuredFrom : null,
      featuredUntil: featuredComplete ? featuredUntil : null
    });
  }
  return { records, skipped };
}

let cached: Map<string, EmployerProgramRecord> | null = null;

/** Reads the file once per process. Missing file = no programs; broken file = off, logged once. */
export function loadEmployerPrograms(
  file: string = programsFile(),
  log: (message: string) => void = (message) => console.log(message)
): Map<string, EmployerProgramRecord> {
  if (cached) return cached;
  const map = new Map<string, EmployerProgramRecord>();
  try {
    if (fs.existsSync(file)) {
      const { records, skipped } = parseEmployerPrograms(JSON.parse(fs.readFileSync(file, "utf-8")));
      for (const record of records) map.set(`${record.country}|${record.slug}`, record);
      for (const reason of skipped) log(`[employer-programs] registro ignorado ${reason}`);
    }
  } catch (error) {
    map.clear();
    log(`[employer-programs] archivo inválido, programas desactivados: ${(error as Error)?.message || String(error)}`);
  }
  cached = map;
  return map;
}

export function resetEmployerProgramsForTest(): void {
  cached = null;
}

// Built once (see employer-stats.ts: one Intl formatter per call took Render down on 2026-11-06).
const BOGOTA_DAY = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" });

/**
 * The view for one company page, or null when nothing applies (flag off,
 * no record). The featured job only counts when it is one of the jobs this
 * page is actually showing (so: active, this company, this country) and
 * today (Bogotá) is inside its dates.
 */
export function companyProgramFor(
  slug: string,
  country: ProgramCountry,
  pageJobIds: readonly string[],
  options: { enabled?: boolean; programs?: Map<string, EmployerProgramRecord>; now?: Date } = {}
): CompanyProgramView | null {
  if (!(options.enabled ?? employerProgramsEnabled())) return null;
  const record = (options.programs ?? loadEmployerPrograms()).get(`${country}|${slug}`);
  if (!record) return null;
  const today = BOGOTA_DAY.format(options.now ?? new Date());
  const featuredActive =
    record.featuredJobId !== null &&
    record.featuredFrom !== null &&
    record.featuredUntil !== null &&
    record.featuredFrom <= today &&
    today <= record.featuredUntil &&
    pageJobIds.includes(record.featuredJobId);
  return {
    verified: { verifiedAt: record.verifiedAt, method: record.method },
    featuredJobId: featuredActive ? record.featuredJobId : null
  };
}

/** Records are keyed by the canonical slug (the one /empresas links use), so every spelling of the employer matches. */
export function companyProgramSlug(companyName: string, _country: ProgramCountry): string {
  return slugify(companyName);
}
