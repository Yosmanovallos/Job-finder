import type { Job } from "../sources/types.js";
import { DEFAULT_ROLES_200 } from "../queue/scheduler.js";
import { TRANSLATION_MAP } from "../ai-role-agent.js";
import { getCountryConfig } from "../countries/index.js";
import {
  buildSearchPlan,
  familyRank,
  textContainsResidual,
  titleMatchesFamilies,
  type SearchPlan
} from "./job-search-intent.js";
import { classifyModality, isFreelanceProject, modalityForFilter } from "./job-modality.js";
import type { ScheduleIntent } from "./job-schedule.js";
import { isParaEmpezar, type ExperienceFilter } from "./job-entry-level.js";

// Shared between the server (GET /api/jobs, so a 10k+ job corpus is filtered
// before it's ever serialized to the browser) and, previously, the client —
// keeping one copy avoids the filter logic silently drifting between them.

const ROLE_STOPWORDS = new Set(["de", "la", "el", "los", "las", "en", "y", "del", "para"]);

export function tokenizeJobSearch(search: string): string[] {
  return search
    .toLowerCase()
    .split(/\s+/)
    .filter((word) => word.length > 0 && !ROLE_STOPWORDS.has(word));
}

// role_origin only records which of the searched roles happened to discover
// a job's URL first (the dedup upsert never updates it on later
// re-discovery), and some sources match keyword variants loosely enough that
// a totally unrelated posting can end up permanently stamped with the wrong
// role_origin. Filtering on that field alone let jobs like "Jefe de
// enfermería" show up under a "QA Engineer" filter.
//
// A first attempt at fixing this (matching if the title contains ANY
// significant word from the role name) was still badly broken: "QA Engineer"
// and "Data Engineer" and "AI Engineer" all share the word "engineer", so
// matching on it alone made every one of those roles match every "Engineer"
// job site-wide — verified against the real corpus, "QA Engineer" matched 89
// titles that way, only 8 of which were actually QA-related.
//
// A word alone isn't enough vocabulary either — a title can legitimately be
// "Ingeniero de Calidad" for what we search as "QA Engineer", with zero words
// literally in common. Each role's own words are expanded through the same
// synonym dictionary the scraper uses to generate search keywords
// (ai-role-agent.ts), so a title only has to match the role in EITHER
// language/phrasing, not the exact words used in the role's display name.
export function expandRoleWords(role: string): string[] {
  const words = role
    .toLowerCase()
    .split(/\s+/)
    .filter((w) => w.length > 1 && !ROLE_STOPWORDS.has(w));
  const expanded = new Set(words);
  for (const w of words) {
    const synonyms = TRANSLATION_MAP[w];
    if (synonyms) for (const s of synonyms) expanded.add(s);
  }
  return Array.from(expanded);
}

// Word frequency across all configured roles' EXPANDED vocabularies is
// computed once so a word shared by 2+ roles (engineer, data, analyst,
// manager, auxiliar, designer, desarrollador, ingeniero, ...) is never
// trusted alone — only a role's genuinely distinctive word(s) can trigger a
// match by themselves. If every word in a role happens to be shared with
// another role (e.g. "Data Engineer" — both "data" and "engineer" are
// generic), it falls back to requiring all of them together instead of any
// one, which is stricter but still far more precise than matching on a
// single generic word.
const ROLE_WORD_FREQUENCY: Record<string, number> = {};
for (const role of DEFAULT_ROLES_200) {
  for (const w of new Set(expandRoleWords(role))) {
    ROLE_WORD_FREQUENCY[w] = (ROLE_WORD_FREQUENCY[w] || 0) + 1;
  }
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// Short synonym tokens (ti/it/ia/ai/qa/vp/hr, from TRANSLATION_MAP entries
// like software->["ti","it"] or ai<->ia) match as a raw substring inside
// completely unrelated words — "ia" alone sits inside 37% of all real job
// titles ("gerencia", "experiencia", "historia"...), so plain
// `.includes()` made "AI Engineer" and "Arquitecto de Software" match
// thousands of irrelevant titles like "Ejecutivo comercial". Matching on a
// word boundary instead is a strict subset of substring matching (anything
// `\bword\b` matches, `.includes(word)` also matches) so this can only
// ever remove false positives, never introduce new ones.
const wordBoundaryCache = new Map<string, RegExp>();
function titleContainsWord(title: string, word: string): boolean {
  let re = wordBoundaryCache.get(word);
  if (!re) {
    re = new RegExp(`\\b${escapeRegExp(word)}\\b`);
    wordBoundaryCache.set(word, re);
  }
  return re.test(title);
}

export function jobMatchesRole(role: string, job: { title?: string | null }): boolean {
  return roleTitleMatcher(role)(job.title);
}

/**
 * jobMatchesRole() with the role's match plan built once, for callers that
 * test one role against many titles (city hub statistics).
 */
export function roleTitleMatcher(role: string): (title: string | null | undefined) => boolean {
  const match = getRoleMatchWords(role);
  return (rawTitle) => {
    const title = (rawTitle || "").toLowerCase();
    if (match.mode === "any") return match.words.some((word) => titleContainsWord(title, word));
    return match.words.every((word) => titleContainsWord(title, word));
  };
}

/** Canonical role-match plan shared by the in-memory and SQL matchers. */
export function getRoleMatchWords(role: string): { mode: "any" | "all"; words: string[] } {
  const words = expandRoleWords(role);
  const distinctive = words.filter((word) => (ROLE_WORD_FREQUENCY[word] || 0) < 2);
  return distinctive.length > 0
    ? { mode: "any", words: distinctive }
    : { mode: "all", words };
}

// The card's "Remoto/Híbrido/Presencial/Sin especificar" tag and the
// modality filter share one classifier (job-modality.ts), so a job's label
// always agrees with what filtering on that label returns.
export { getJobModalityLabel } from "./job-modality.js";

// Raw `location` values are messy free text (hundreds of variants like
// "Bogotá, D.C., Capital District, Colombia" vs plain "Bogotá"), so this is a
// substring bucket per major city rather than an exact-match dropdown over
// the raw field. Lives here (not FilterBar.tsx) so server.ts can import it
// without pulling in React/Radix — this file is already the shared
// server+client home for filtering/taxonomy logic.
// Expanded 2026-08-05: real corpus check showed the original 8 cities
// covered only 70% of Colombia job postings by location — 6,670 jobs sat
// in cities a user could never select in the filter (confirmed via a live
// query, not guessed), including real department-capital-tier cities with
// meaningful volume (Cúcuta 105, Villavicencio 124, Ibagué 107...). Added
// the cities with real, substantial volume; deliberately left out Bogotá/
// Medellín satellite towns (Chía, Funza, Mosquera, Cota, Rionegro,
// Envigado, Itagüí, Bello, Soacha, Floridablanca) — those would read as
// near-duplicate category-page content next to their parent metro's page
// (seo-programmatic's thin-content risk), and most job-seekers already
// treat "Bogotá"/"Medellín" as covering their metro area.
export const CITY_OPTIONS = [
  "Bogotá",
  "Medellín",
  "Cali",
  "Barranquilla",
  "Cartagena",
  "Bucaramanga",
  "Pereira",
  "Manizales",
  "Villavicencio",
  "Ibagué",
  "Cúcuta",
  "Armenia",
  "Neiva",
  "Santa Marta",
  "Pasto",
  "Montería",
  "Popayán",
  "Valledupar",
  "Tunja",
  "Palmira",
  "Remoto"
];

// Country-aware equivalent of CITY_OPTIONS above, for the multi-country
// dashboard/FilterBar (see backlog/venezuela-expansion.md). CITY_OPTIONS
// itself is left untouched — job-seo.ts's category pages/sitemap still
// resolve against it directly and must keep working exactly as they do
// today for Colombia.
export function getCityOptionsForCountry(country: string | undefined | null): string[] {
  return [...getCountryConfig(country).cities, "Remoto"];
}

export interface JobFilterParams {
  search?: string;
  sources?: string[];
  cities?: string[];
  modality?: string;
  freshness?: string;
  roles?: string[];
  // Exact (not fuzzy, not case-insensitive) match against job.company —
  // used by the /empresas/:slug company page (company-reputation-repository.ts's
  // getReputationForCompanies/resolveCompanyBySlug key reputation by this
  // same exact raw string, e.g. "TERPEL " with a trailing space; any other
  // matching semantics here would drift out of sync with that pipeline).
  company?: string;
  // ISO 3166-1 alpha-2 ('CO'/'VE'). A job with country IS NULL (remote —
  // see schema.sql's jobs.country comment) always passes regardless of this
  // filter's value — remote postings are meant to show for every country,
  // not just the one whose tick happened to discover them. Never filter on
  // `country === value` alone; that silently drops every remote job (see
  // GET /api/jobs in server.ts for the same rule applied server-side).
  country?: string;
  // Intent pages only (ADR 0012), never from a request parameter:
  // "sin-experiencia" (job-experience.ts) and Google-ready rows only.
  experience?: "sin-experiencia";
  // Intent pages only (seo-intent-wave2), never from a request parameter:
  // explicit title phrases of job-schedule.ts.
  schedule?: ScheduleIntent;
  googleReady?: boolean;
  // Dashboard "Experiencia" filter (job-entry-level.ts), from the
  // whitelisted ?experience= parameter of GET /api/jobs.
  experienceLevel?: ExperienceFilter;
}

const normalizeText = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

/** One word of a literal (multi-word) search: the word plus its synonyms. */
export function literalSearchForms(word: string): string[] {
  // expandRoleWords applies its own length/stopword filter, so it can
  // return [] for a short word even though we already decided to require
  // it — fall back to the literal word so it's still checked, just without
  // synonym expansion.
  const candidates = expandRoleWords(word);
  return candidates.length > 0 ? candidates : [word];
}

function literalWordMatchesJob(word: string, job: Job): boolean {
  const title = (job.title || "").toLowerCase();
  const company = (job.company || "").toLowerCase();
  const location = (job.location || "").toLowerCase();
  return literalSearchForms(word).some(
    (form) => title.includes(form) || company.includes(form) || location.includes(form)
  );
}

function residualWordMatchesJob(word: string, job: Job): boolean {
  return literalSearchForms(word).some(
    (form) =>
      textContainsResidual(job.title, form) ||
      textContainsResidual(job.company, form) ||
      textContainsResidual(job.location, form)
  );
}

/**
 * Null when the job doesn't match a family search; otherwise -1 employer
 * named by the whole query, 0 exact role, 1 same family, 2 related family.
 */
export function searchRankForJob(plan: SearchPlan, job: Job): number | null {
  if (plan.companyPhrase && (job.company || "").toLowerCase().includes(plan.companyPhrase)) return -1;
  if (titleMatchesFamilies(plan, job.title, job.company) && plan.residual.every((word) => residualWordMatchesJob(word, job))) {
    return familyRank(plan, job.title);
  }
  return null;
}

/**
 * Applies every corpus-wide filter (search/sources/cities/modality/
 * freshness/roles) in one pass. Deliberately excludes savedOnly/appliedOnly
 * — those depend on client-only session state (never persisted server-side
 * today), so the caller applies them itself on top of whatever page is
 * already loaded.
 */
export function applyJobFilters(jobs: Job[], filters: JobFilterParams): Job[] {
  let result = jobs;

  const rawSearch = filters.search?.trim();
  const searchPlan = rawSearch ? buildSearchPlan(rawSearch) : null;
  if (searchPlan) {
    // The query names a job family ("AI Engineer", "QA", "enfermera"):
    // title-only family match, best-ranked first (job-search-intent.ts).
    // Within a rank, employment before freelance projects (same order as
    // job-repository.ts freelanceRankSql).
    const ranked: Array<{ job: Job; rank: number; freelance: number }> = [];
    for (const job of result) {
      const rank = searchRankForJob(searchPlan, job);
      if (rank !== null) ranked.push({ job, rank, freelance: isFreelanceProject(job) ? 1 : 0 });
    }
    result = ranked.sort((a, b) => a.rank - b.rank || a.freelance - b.freelance).map((entry) => entry.job);
  } else if (rawSearch) {
    const search = rawSearch.toLowerCase();
    // Only drop genuine stopwords ("de", "la", ...) — NOT short words. A
    // 1-2 char query ("r", "go") is a legitimate literal search and must
    // still be required below; dropping it here would leave searchWords
    // empty and match the entire corpus instead of nothing extra.
    const searchWords = tokenizeJobSearch(search);

    if (searchWords.length <= 1) {
      // Single word (or only stopwords): unchanged from before this fix —
      // plain substring PLUS jobMatchesRole's synonym-aware OR. Left
      // exactly as-is because jobMatchesRole's "distinctive word" gate is
      // load-bearing here: a bare word like "desarrollador" expands (via
      // TRANSLATION_MAP) to also include "engineer", which is shared by
      // dozens of tracked roles (QA/Data/AI Engineer, ...) — the gate
      // excludes it from matching alone specifically so a lone
      // "desarrollador" search doesn't pull in every unrelated Engineer
      // posting. That guard only makes sense with nothing else narrowing
      // the query, which is exactly the single-word case.
      result = result.filter(
        (j) =>
          (j.title && j.title.toLowerCase().includes(search)) ||
          (j.company && j.company.toLowerCase().includes(search)) ||
          (j.location && j.location.toLowerCase().includes(search)) ||
          jobMatchesRole(rawSearch, j)
      );
    } else {
      // 2+ words: require EACH word independently (AND across words), using
      // the full synonym set per word (expandRoleWords, unfiltered by
      // jobMatchesRole's frequency gate) for recall — e.g. "ingeniería" also
      // matching "ingeniero"/"engineer". This is safe to be permissive on a
      // single word's synonyms specifically because another word in the
      // query still has to match too: "ingeniería civil" only matches
      // "Civil Engineer" because "civil" independently confirms it, not
      // because "ingeniería" alone decided it. The bug this replaces was
      // passing the WHOLE multi-word phrase to jobMatchesRole, which ORs
      // together words the 200 tracked role names don't share — "ingeniería"
      // and "civil" both counted as "distinctive" (neither appears in any
      // tracked role name, those are English, e.g. "QA Engineer") and got
      // OR'd, so any "ingeniería" job matched regardless of "civil": the
      // second word never actually narrowed anything.
      result = result.filter((j) => searchWords.every((word) => literalWordMatchesJob(word, j)));
    }
  }

  if (filters.sources && filters.sources.length > 0) {
    const wanted = new Set(filters.sources);
    result = result.filter(
      (j) =>
        wanted.has(j.source) ||
        (Array.isArray(j.sources) && j.sources.some((s: string) => wanted.has(s))) ||
        (Array.isArray(j.alsoIn) && j.alsoIn.some((s: string) => wanted.has(s)))
    );
  }

  if (filters.cities && filters.cities.length > 0) {
    const wanted = filters.cities.map(normalizeText);
    result = result.filter((j) => {
      if (!j.location) return false;
      const loc = normalizeText(j.location);
      return wanted.some((c) => loc.includes(c));
    });
  }

  const modality = modalityForFilter(filters.modality);
  if (modality) result = result.filter((j) => classifyModality(j) === modality);

  if (filters.freshness && filters.freshness !== "all") {
    const maxAgeHours =
      filters.freshness === "24h" ? 24 : filters.freshness === "48h" ? 48 : 24 * 7;
    result = result.filter((j) => {
      if (!j.publishedAt) return false;
      const ageHours = (Date.now() - new Date(j.publishedAt).getTime()) / (1000 * 60 * 60);
      return ageHours <= maxAgeHours;
    });
  }

  if (filters.roles && filters.roles.length > 0) {
    const roles = filters.roles;
    result = result.filter((j) => roles.some((role) => jobMatchesRole(role, j)));
  }

  if (filters.company) {
    const company = filters.company;
    result = result.filter((j) => j.company === company);
  }

  if (filters.country) {
    const wanted = filters.country.toUpperCase();
    result = result.filter((j) => j.country == null || j.country === wanted);
  }

  if (filters.experienceLevel === "para-empezar") {
    result = result.filter((j) => isParaEmpezar({ title: j.title, description: j.description }));
  }

  return result;
}

/**
 * Stable-partitions an already-filtered/sorted job list so postings matching
 * the caller's onboarding role preferences surface first, WITHOUT dropping
 * anything else — the onboarding modal (RoleOnboardingModal.tsx) promises
 * "te mostramos primero las vacantes que más te interesan", not "solo tus
 * vacantes". Each partition keeps its incoming relative order (newest-first,
 * from the caller's ORDER BY), so within "matches" and within "the rest" the
 * newest scraped postings still show up first — this only ever reorders
 * across the two groups, never within one.
 *
 * Only meaningful when the caller hasn't already filtered by roles
 * explicitly (see GET /api/jobs) — a manual role filter is a stronger,
 * intentional signal than a soft onboarding preference.
 */
export function sortByPreferredRoles(jobs: Job[], preferredRoles: string[] | null): Job[] {
  if (!preferredRoles || preferredRoles.length === 0) return jobs;
  const matches: Job[] = [];
  const rest: Job[] = [];
  for (const job of jobs) {
    if (preferredRoles.some((role) => jobMatchesRole(role, job))) matches.push(job);
    else rest.push(job);
  }
  return [...matches, ...rest];
}
