import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { brotliCompress, constants as zlibConstants, gzip } from "node:zlib";
import dotenv from "dotenv";
import {
  getJobsPage,
  getCategoryHubPage,
  knownCategoryHubTotal,
  refreshCategoryHubTotal,
  peekCategoryHubPage,
  getIntentPage,
  knownIntentTotal,
  getJobById,
  getHomeJobCounts,
  getHomeCompanies,
  getSitemapCompanies,
  getSupersedingTarget,
  isJobExpiredInPlace,
  getActiveCompanyNames,
  getCompanyGroup,
  queryCompanyJobsPage,
  searchActiveCompanies,
  searchOfficialCompanies,
  maskLockedFields,
  updateUserName,
  updateUserPreferredRoles,
  recordUserFirstTouch,
  SignupAttributionUnavailableError,
  getTransactionsForUser,
  streamCanonicalSitemapJobs,
  SitemapStreamAbortedError,
  getRecentSeoReadyJobs,
  warmEntryLevelSnapshot,
  peekRecentSeoReadyJobs
} from "./db/job-repository.js";
import { buildNewTodayBlock, type RecentReadyJob } from "./lib/recent-jobs.js";
import {
  buildLiveFactRows,
  faqPageJsonLd,
  latestPublishedLabel,
  salaryRangeFromJobs
} from "./lib/aeo-direct-answer.js";
import { buildFaqPageJsonLd } from "./lib/faq-content.js";
import { hubEnrichmentFor, hubVisibleFaqs, renderHubEnrichmentHtml } from "./lib/hub-enrichment.js";
import {
  buildCompanyBreadcrumbList,
  buildCompanyInsights,
  companyDirectoryPath,
  renderCompanyInsightsHtml,
  renderCompanyNotFoundHtml
} from "./lib/company-insights.js";
import {
  COMPANY_SITEMAP_MIN_JOBS,
  buildCompaniesSitemapXml,
  companySitemapEnabled,
  companySitemapUrls
} from "./lib/company-sitemap.js";
import {
  buildHubIntentLinks,
  buildIntentAnswer,
  buildIntentHreflangTags,
  intentCategoryForPath,
  intentFilters,
  intentPagesEnabled,
  empleosCoverageEnabled,
  intentRobots,
  isIntentIndexable,
  listIntentCategories,
  collectIndexableIntents,
  intentFaqItems,
  renderHubIntentLinksHtml,
  renderIntentAnswerHtml,
  siblingIntent,
  type IntentAnswer
} from "./lib/intent-pages.js";
import {
  EMPLEOS_INDEX_JOB_LIMIT,
  buildEmpleosIndexBreadcrumbList,
  buildEmpleosIndexHreflangTags,
  buildEmpleosIndexItemList,
  buildEmpleosIndexMeta,
  buildEmpleosIndexSections,
  empleosIndexCountryForPath,
  renderEmpleosIndexHtml,
  toEmpleosIndexJob,
  type EmpleosIndexCountry,
  type EmpleosIndexPayload
} from "./lib/empleos-index.js";
import { markRoleForImmediateRescan } from "./db/scheduler-repository.js";
import {
  listSavedJobs,
  saveJob,
  removeSavedJob,
  SavedJobsLimitError,
  SavedJobsUnavailableError,
  SAVED_JOBS_LIMIT
} from "./db/saved-jobs-repository.js";
import { fetchStatsJobs, upsertStatsRows } from "./db/employer-stats-repository.js";
import {
  createStatsFlusher,
  employerStatsEnabled,
  isLikelyBot,
  parseStatsBeacon,
  STATS_BODY_MAX_BYTES,
  STATS_FLUSH_INTERVAL_MS,
  STATS_RATE_LIMIT,
  STATS_RATE_WINDOW_MS,
  StatsBuffer
} from "./lib/employer-stats.js";
import {
  EmployerLeadsUnavailableError,
  insertEmployerLead
} from "./db/employer-leads-repository.js";
import { publicJobsMaxDepth } from "./lib/public-job-paging.js";
import {
  employerLeadsEnabled,
  LEAD_BODY_MAX_BYTES,
  LEAD_RATE_LIMIT,
  LEAD_RATE_WINDOW_MS,
  validateLead
} from "./lib/employers-page.js";
import {
  getOpinionsSummary,
  insertFeedback,
  listAnsweredQuestions,
  listOwnFeedback,
  listPublishedOpinions,
  SiteFeedbackUnavailableError
} from "./db/site-feedback-repository.js";
import {
  FEEDBACK_BODY_MAX_BYTES,
  FEEDBACK_LIMITS,
  formatRating,
  opinionCategoryLabel,
  publicDisplayName,
  validateFeedback
} from "./lib/site-feedback.js";
import type { AnsweredQuestion, OpinionsSummary, PublishedOpinion } from "./lib/site-feedback.js";
import { SITE_CHANGELOG, formatChangelogDate } from "./lib/site-changelog.js";
import { wasJobPurged } from "./db/indexing-repository.js";
import { wasJobArchived } from "./db/job-archive-repository.js";
import {
  getReputationForCompanies,
  resolveCompanyBySlug
} from "./db/company-reputation-repository.js";
import type { ReputationEntry } from "./db/company-reputation-repository.js";
import type { JobFilterParams } from "./lib/job-filters.js";
import { suggestSearch } from "./lib/search-suggestions.js";
import type { Job } from "./sources/types.js";
import { StaleWhileRevalidateCache } from "./lib/stale-while-revalidate-cache.js";
import { isPlaceholderEmployer } from "./lib/company-key.js";
import { COMPANY_LOGO_DOMAINS, getCompanyLogoUrl } from "./data/company-logo-domains.js";
import { handleLogoRoute, isLogoRoute } from "./server/routes/logo-proxy.js";
import type { HomeSsrSeed } from "./lib/home-ssr-seed.js";
import { getOfficialCareersUrl } from "./data/official-careers-links.js";
import {
  collectAllOfficialCompanyPages,
  mergeOfficialCompaniesWithVerifiedCatalog
} from "./data/verified-official-directory.js";
import { getCountryConfig } from "./countries/index.js";
import { CITY_OPTIONS } from "./lib/job-filters.js";
import { DEFAULT_ROLES_200 } from "./queue/scheduler.js";
import { PAYWALL_ENABLED } from "./config.js";
import { getHomeCities, isHomeCountry, type HomeData } from "./lib/home-stats.js";
import {
  escapeHtml,
  escapeJsonForScriptTag,
  isPubliclyDescribable,
  buildJobPath,
  buildJobSitemapEntry,
  JOBS_SITEMAP_HEADER,
  JOBS_SITEMAP_FOOTER,
  buildSitemapIndexXml,
  isUuid,
  resolveCategoryPath,
  isLegacyRemoteCopy,
  RETIRED_ROLE_SLUGS,
  buildCategoryMeta,
  buildCategoryInsights,
  buildCategoryStatsCopy,
  buildCategoryInternalLinks,
  buildRelatedCityLinks,
  buildCategorySectionHeadings,
  buildCategoryPath,
  buildCategoryBreadcrumbList,
  buildCategoryItemList,
  buildCategoriesSitemapXml,
  isGuardedCityHub,
  listGuardedCityHubs,
  type ResolvedCategory,
  resolveCompanyNameFromJobs,
  buildCompanyPath,
  buildCompanyMeta,
  buildCompanyOrganizationSchema,
  buildCompaniesItemList,
  SITE_URL
} from "./lib/job-seo.js";
import {
  CITY_HUB_PAGE_LIMIT,
  RELATED_JOBS_LIMIT,
  cityHubFilters,
  liveListingJobs,
  pickRelatedJobs,
  resolveJobCityHub
} from "./lib/job-internal-links.js";
import {
  buildCompanyJobsBlock,
  companyJobsScope,
  type CompanyJobsScope,
  type CompanyJobsSnapshot
} from "./lib/job-company-links.js";
import {
  reputationLabel,
  reputationReviewText,
  reputationScoreText
} from "./lib/reputation-labels.js";
import { verifyAuthUserId, verifySession } from "./auth/verify-session.js";
import { isNewAccount, parseFirstTouch, TIKTOK_SHORT_LINK_TARGET } from "./lib/first-touch.js";
import { startPaymentCheckout } from "./payments/checkout.js";
import { handleWompiWebhook } from "./payments/webhook.js";
import { handleRunsRoute, isRunsRoute } from "./server/routes/runs.js";
import { handleAdminPanelRoute, isAdminPanelPath } from "./server/routes/admin-panel.js";
import { handleMyApiRoute, MY_API_PATH } from "./server/routes/my-api.js";
import { partnerSitemapEntries } from "./partner-api/docs-seo.js";
import { handlePartnerRequest, isPartnerPath, startPartnerApi } from "./partner-api/router.js";
import {
  handleAgentReadinessRoute,
  sendStructuredApiError
} from "./server/routes/agent-readiness.js";
import {
  DISCOVERY_LINKS,
  NOT_FOUND_HTML,
  NOT_FOUND_MARKDOWN,
  SITE_ORIGIN,
  getHomeContent,
  injectPublicContent,
  injectRouteMeta,
  renderContentHtml,
  renderContentMarkdown,
  wantsMarkdown
} from "./lib/agent-readiness.js";
import {
  ROUTE_META,
  companiesDirectoryMeta,
  dashboardDescription,
  officialCompaniesDirectoryMeta
} from "./lib/page-meta.js";
import {
  SOURCE_DIRECTORY_SLUGS,
  SOURCES_PAGE_DESCRIPTION,
  SOURCES_PAGE_DISCLOSURES,
  SOURCES_PAGE_HEADING,
  SOURCES_PAGE_INTRO,
  SOURCES_PAGE_LINKS,
  SOURCES_PAGE_ORIGINS,
  SOURCES_PAGE_ORIGINS_HEADING,
  SOURCES_PAGE_PATH,
  SOURCES_PAGE_PROBLEMS,
  SOURCES_PAGE_PROBLEMS_HEADING,
  SOURCES_PAGE_TITLE,
  getSourcesPageSources
} from "./lib/sources-page.js";
import {
  respondToUnexpectedError,
  checkSensitiveRateLimit,
  readJsonBodyCapped
} from "./server/http-helpers.js";
import {
  getClientIp,
  checkRateLimit,
  isBlocked,
  recordSuspiciousEvent
} from "./lib/security-monitor.js";
import { isAdEligibleListing, markAdEligible } from "./lib/ad-eligibility.js";
import { renderJobPageHtml } from "./lib/job-page-render.js";
import { isExcludedFromGoogleIndex, thirdPartyExcerptEnabled } from "./lib/third-party-excerpt.js";
import { getPublishedGuides } from "./server/guides-store.js";
import { renderToolLinksHtml } from "./lib/tool-links.js";
import {
  guidesSitemapEntries,
  handleGuidesRoute,
  isGuidesRoute,
  relatedGuidesSnippet
} from "./server/routes/guides.js";
import { guideCountryOf, guideTagsForHub, guideTagsForJob } from "./lib/guides.js";
import { handleToolsRoute, isToolsRoute } from "./server/routes/tools.js";
import { classifyModality } from "./lib/job-modality.js";
import { experienceFilterFromParam } from "./lib/job-entry-level.js";
import { withServerText } from "./lib/route-server-text.js";
import {
  buildHomeMarketFigures,
  buildHubComparison,
  buildMarketReportContent,
  buildMarketReportIndexContent,
  knownStaticHubTotal,
  buildMarketCityReportContent,
  marketCityBreadcrumbJsonLd,
  marketCityEditionPath,
  marketCityReportJsonLd,
  marketCitySlug,
  marketPeriodLabel,
  previousCityReport,
  marketEditionPath,
  marketReportBreadcrumbJsonLd,
  marketReportIndexJsonLd,
  marketReportJsonLd,
  marketReportSitemapEntries,
  marketReportsEnabled,
  parseMarketReportPath,
  previousEdition,
  staticHubRobots,
  MARKET_REPORT_INDEX_PATH
} from "./lib/market-report.js";
import {
  companyProgramFor,
  companyProgramSlug,
  FEATURED_LABEL,
  VERIFIED_LABEL,
  withFeaturedFirst
} from "./lib/employer-programs.js";
import {
  getMarketCityFiles,
  getMarketEditions,
  latestMarketSnapshot
} from "./server/market-reports.js";
import { HOME_POPULAR_ROLES } from "./lib/home-stats.js";
import type { PublicContent } from "./lib/agent-readiness.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PUBLIC_DIR = path.join(__dirname, "..", "public");
const PORT = process.env.PORT || 3000;
const MAX_CONCURRENT_SITEMAP_STREAMS = 1;
const SITEMAP_MAX_DURATION_MS = 30_000;
let activeSitemapStreams = 0;
// Last COMPLETE sitemap-jobs.xml body this process produced. When a fresh
// read can't be served (DB statement_timeout under load, or a concurrent
// stream), crawlers get this instead of a 503 — Search Console treats a
// failed fetch as "couldn't read", and before this existed the timeout path
// even leaked a truncated 200 that Cloudflare cached (parse error, 0 URLs).
// ~200 B per URL, so ≤ ~10 MB at the 50k cap.
let lastGoodJobsSitemap: Buffer | null = null;
let lastGoodJobsSitemapAt = 0;
const MAX_STALE_SITEMAP_AGE_MS = 60 * 60_000;
const STALE_SITEMAP_CACHE_CONTROL = "public, max-age=60, s-maxage=60";
const SPA_ROUTES = new Set([
  "/login",
  "/reset-password",
  "/auth/callback",
  "/pricing",
  "/legal/terminos",
  "/legal/privacidad",
  "/legal/uso-aceptable",
  "/legal/cookies",
  "/cuenta",
  "/cuenta/ai/providers",
  "/como-funciona",
  "/fuentes",
  "/preguntas",
  "/opiniones",
  "/para-empresas"
]);

// "Opiniones y ayuda": 5 messages per IP every 10 minutes is plenty for a
// person and keeps a script from filling the table.
const FEEDBACK_RATE_LIMIT = 5;
const FEEDBACK_RATE_WINDOW_MS = 10 * 60 * 1000;
const OPINIONS_CACHE_TTL_MS = 5 * 60 * 1000;
type OpinionsPayload = {
  opinions: PublishedOpinion[];
  summary: OpinionsSummary;
  questions: AnsweredQuestion[];
};
const EMPTY_OPINIONS: OpinionsPayload = {
  opinions: [],
  summary: { count: 0, average: null, distribution: [0, 0, 0, 0, 0] },
  questions: []
};
let opinionsCache: { at: number; value: OpinionsPayload } | null = null;

// Published opinions change only when someone publishes one by hand, so a
// 5-minute copy serves both /api/opinions and the /opiniones server HTML.
// Before the migration (or on a DB error) the page renders with none.
async function getPublishedOpinionsCached(): Promise<OpinionsPayload> {
  if (opinionsCache && Date.now() - opinionsCache.at < OPINIONS_CACHE_TTL_MS)
    return opinionsCache.value;
  try {
    const [opinions, summary, questions] = await Promise.all([
      listPublishedOpinions(),
      getOpinionsSummary(),
      listAnsweredQuestions()
    ]);
    const value = { opinions, summary, questions };
    opinionsCache = { at: Date.now(), value };
    return value;
  } catch (error) {
    if (error instanceof SiteFeedbackUnavailableError) {
      opinionsCache = { at: Date.now(), value: EMPTY_OPINIONS };
      return EMPTY_OPINIONS;
    }
    throw error;
  }
}

// Server HTML of /opiniones beyond its H1/intro: the rating summary, the
// published opinions and the changelog as plain text (escaped by
// renderContentHtml), so crawlers read what the React page shows. No
// Review or AggregateRating markup: Google shows no review stars for
// reviews of an Organization placed on its own site ("self-serving").
async function opinionsPageSections(): Promise<Array<{ heading: string; paragraphs: string[] }>> {
  let payload = EMPTY_OPINIONS;
  try {
    payload = await getPublishedOpinionsCached();
  } catch {
    payload = EMPTY_OPINIONS;
  }
  const { opinions, summary, questions } = payload;
  return [
    {
      heading: "Opiniones publicadas",
      paragraphs: opinions.length
        ? [
            ...(summary.average !== null
              ? [
                  `Calificación promedio: ${formatRating(summary.average)} de 5, con ${summary.count} ${summary.count === 1 ? "opinión" : "opiniones"} publicadas.`
                ]
              : []),
            ...opinions.map(
              (o) =>
                `${o.rating} de 5 estrellas · ${opinionCategoryLabel(o.category)} — «${o.message}» ${o.displayName}, cuenta registrada.` +
                (o.teamReply ? ` Respuesta del equipo: ${o.teamReply}` : "")
            )
          ]
        : [
            questions.length
              ? "Aún no hay opiniones con calificación publicadas. Más abajo están las preguntas que nos hicieron y lo que respondimos."
              : "Todavía no hay opiniones publicadas. Puedes escribir la primera desde esta página."
          ]
    },
    // Answered questions the owner chose to publish, anonymous (no name,
    // city or stars): only when there is at least one.
    ...(questions.length
      ? [
          {
            heading: "Preguntas y respuestas",
            paragraphs: questions.map(
              (q) =>
                `Una persona nos escribió${q.rating ? ` (${q.rating} de 5 estrellas)` : ""}: «${q.message}» Respuesta del equipo: ${q.teamReply}`
            )
          }
        ]
      : []),
    {
      heading: "Lo que mejoramos",
      paragraphs: SITE_CHANGELOG.slice(0, 6).map(
        (entry) => `${formatChangelogDate(entry.date)}: ${entry.text}`
      )
    }
  ];
}

const MIN_COMPRESSIBLE_BYTES = 1024;
const COMPRESSIBLE_CONTENT_TYPE = /^(?:text\/|application\/(?:javascript|json|xml))/i;
const STATIC_FILE_CACHE = new Map<string, Buffer>();
const ENCODED_STATIC_CACHE = new Map<string, Promise<Buffer>>();

type SupportedContentEncoding = "br" | "gzip";

function acceptedContentEncoding(req: http.IncomingMessage): SupportedContentEncoding | null {
  const accepted = String(req.headers["accept-encoding"] || "")
    .toLowerCase()
    .split(",")
    .map((value) => value.trim().split(";")[0]);
  if (accepted.includes("br")) return "br";
  if (accepted.includes("gzip")) return "gzip";
  return null;
}

function compressBody(body: Buffer, encoding: SupportedContentEncoding): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const done = (error: Error | null, result: Buffer) => (error ? reject(error) : resolve(result));
    if (encoding === "br") {
      brotliCompress(body, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 4 } }, done);
      return;
    }
    gzip(body, { level: 6 }, done);
  });
}

function mergeVary(existing: string | string[] | number | undefined, value: string): string {
  const names = `${Array.isArray(existing) ? existing.join(",") : existing || ""},${value}`
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);
  return [...new Map(names.map((name) => [name.toLowerCase(), name])).values()].join(", ");
}

async function sendBody(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  status: number,
  headers: http.OutgoingHttpHeaders,
  body: string | Buffer,
  staticCacheKey?: string
): Promise<void> {
  const rawBody = Buffer.isBuffer(body) ? body : Buffer.from(body, "utf8");
  const contentType = String(headers["Content-Type"] || headers["content-type"] || "");
  const encoding =
    rawBody.length >= MIN_COMPRESSIBLE_BYTES && COMPRESSIBLE_CONTENT_TYPE.test(contentType)
      ? acceptedContentEncoding(req)
      : null;
  let responseBody = rawBody;
  const responseHeaders: http.OutgoingHttpHeaders = { ...headers };

  if (encoding) {
    try {
      const cacheKey = staticCacheKey ? `${staticCacheKey}:${encoding}` : null;
      let compressed = cacheKey ? ENCODED_STATIC_CACHE.get(cacheKey) : undefined;
      if (!compressed) {
        compressed = compressBody(rawBody, encoding);
        if (cacheKey) ENCODED_STATIC_CACHE.set(cacheKey, compressed);
      }
      responseBody = await compressed;
      responseHeaders["Content-Encoding"] = encoding;
      responseHeaders.Vary = mergeVary(responseHeaders.Vary, "Accept-Encoding");
    } catch (error) {
      if (staticCacheKey) ENCODED_STATIC_CACHE.delete(`${staticCacheKey}:${encoding}`);
      console.warn("[server] No se pudo comprimir una respuesta; se enviará sin comprimir.", error);
    }
  }

  responseHeaders["Content-Length"] = String(responseBody.length);
  res.writeHead(status, responseHeaders);
  res.end(req.method === "HEAD" ? undefined : responseBody);
}

async function readStaticFile(filePath: string): Promise<Buffer> {
  const cached = STATIC_FILE_CACHE.get(filePath);
  if (cached) return cached;
  const content = await fs.promises.readFile(filePath);
  STATIC_FILE_CACHE.set(filePath, content);
  return content;
}

function writeWithBackpressure(
  res: http.ServerResponse,
  chunk: string,
  signal: AbortSignal
): Promise<void> {
  if (signal.aborted) return Promise.reject(new SitemapStreamAbortedError());
  if (res.write(chunk)) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const cleanup = () => {
      res.off("drain", onDrain);
      signal.removeEventListener("abort", onAbort);
    };
    const onDrain = () => {
      cleanup();
      resolve();
    };
    const onAbort = () => {
      cleanup();
      reject(new SitemapStreamAbortedError());
    };
    res.once("drain", onDrain);
    signal.addEventListener("abort", onAbort, { once: true });
  });
}

// Reputación de empleador (docs/COMPANY-REPUTATION-PLAN.md, Fase R2) — one
// batched query for however many jobs are in the caller's current page
// (never the whole corpus, never N+1 per job). A job whose company has no
// confirmed alias just gets an empty array, never a guessed/fuzzy result.
async function attachReputation<T extends { company: string | null }>(
  jobs: T[]
): Promise<(T & { reputation: ReputationEntry[] })[]> {
  const companies = jobs.flatMap((job) => (job.company ? [job.company] : []));
  const reputationMap = await getReputationForCompanies(companies);
  return jobs.map((job) => ({
    ...job,
    reputation: job.company ? reputationMap.get(job.company) || [] : []
  }));
}

interface CompanyView {
  displayName: string;
  logoUrl: string | null;
  reputation: ReputationEntry[];
  /** The employer's own careers search, for employers whose vacancies can't be read (src/data/official-careers-links.ts). */
  officialCareersUrl: string | null;
}

// Company page (API + SSR): one employer, whatever spelling the slug came
// from. The curated reputation alias table is keyed by exact raw names, so
// reputation is looked up for every live spelling (plus the resolved name)
// and kept once per source — the badge must not vanish just because the
// display name is "Accenture Colombia" while the alias row says "Accenture".
async function resolveCompanyReputation(names: string[]): Promise<ReputationEntry[]> {
  const reputationMap = await getReputationForCompanies(names);
  const seenSources = new Set<string>();
  const reputation: ReputationEntry[] = [];
  for (const name of names) {
    for (const entry of reputationMap.get(name) || []) {
      if (seenSources.has(entry.source)) continue;
      seenSources.add(entry.source);
      reputation.push(entry);
    }
  }
  return reputation;
}

type CompanyPageResult =
  | { kind: "unknown" }
  | { kind: "placeholder" }
  | { kind: "found"; view: CompanyView; jobs: Job[]; total: number };

// Two-step slug resolution: the curated alias table first (the ~116
// companies with real Merco/GPTW reputation — resolveCompanyBySlug), then
// any real company in the country-scoped live corpus. Only a slug matching
// neither is unknown — never a guessed/invented page. Scoping the fallback
// by country means a slug that only exists in the other country's jobs
// never resolves here.
async function queryCompanyPage(
  slug: string,
  country: string | undefined
): Promise<CompanyPageResult> {
  const resolvedName =
    (await resolveCompanyBySlug(slug)) ||
    resolveCompanyNameFromJobs(
      slug,
      (await getActiveCompanyNames(country)).map((company) => ({ company }))
    );
  if (!resolvedName) return { kind: "unknown" };
  // An undisclosed employer ("Confidencial", "Confidential Careers") is not
  // a company: no profile.
  if (isPlaceholderEmployer(resolvedName)) return { kind: "placeholder" };
  // Same employer grouping as the /empresas directory.
  const group = await getCompanyGroup(resolvedName, country, Object.keys(COMPANY_LOGO_DOMAINS));
  const displayName = group?.displayName ?? resolvedName;
  const names = [...new Set([displayName, ...(group?.variants ?? []), resolvedName])];
  // Reputation and jobs only need the display name, so they run together.
  const [reputation, matched] = await Promise.all([
    resolveCompanyReputation(names),
    queryCompanyJobsPage(displayName, country, 60)
  ]);
  const logoUrl = names.map((name) => getCompanyLogoUrl(name)).find(Boolean) ?? null;
  return {
    kind: "found",
    view: { displayName, logoUrl, reputation, officialCareersUrl: getOfficialCareersUrl(names) },
    jobs: matched.jobs,
    total: matched.total
  };
}

// A cold company page ran five to six queries one after another (1-4 s in
// production, 2026-10-27), and every visit paid them again. Whole results —
// unknown slugs included — get the dashboard's freshness policy in their
// own bounded cache, so company traffic never evicts the warmed dashboard
// pages. Tier masking happens per request, after the cache.
const companyPageCache = new StaleWhileRevalidateCache<string, CompanyPageResult>({
  freshForMs: 5 * 60_000,
  staleForMs: 6 * 60 * 60_000,
  maxEntries: 128,
  clone: (value) => structuredClone(value),
  onBackgroundRefreshError: () => {
    // The key holds a URL slug; keep it out of the log.
    console.warn("[company-page-cache] Background refresh failed; serving the last valid page.");
  }
});

function loadCompanyPage(slug: string, country: string | undefined): Promise<CompanyPageResult> {
  return companyPageCache.get(`${country?.toUpperCase() ?? ""}|${slug}`, () =>
    queryCompanyPage(slug, country)
  );
}

// Block B1 of a job page (openspec/changes/job-page-differentiation): the
// employer's other live vacancies. Its own small cache, never
// companyPageCache (job traffic would evict real company pages) nor the
// dashboard LRU (docs/DASHBOARD-PERFORMANCE-RUNBOOK.md), and no startup
// warmup. The job route only peeks: a cold employer shows just its company
// link while one background load fills the entry.
const COMPANY_JOBS_SNAPSHOT_ROWS = 24;
const companyJobsCache = new StaleWhileRevalidateCache<string, CompanyJobsSnapshot>({
  freshForMs: 5 * 60_000,
  staleForMs: 6 * 60 * 60_000,
  maxEntries: 512,
  clone: (value) => ({ total: value.total, jobs: value.jobs.map((job) => ({ ...job })) }),
  onBackgroundRefreshError: (error) => {
    if (error === COMPANY_JOBS_BUSY) return;
    // The key holds an employer name; keep it out of the log.
    console.warn(
      "[company-jobs-cache] Background load failed; the job page shows only the company link."
    );
  }
});

// A crawl touches thousands of employers. The pool has 5 connections and
// the response's own queries must never queue behind these loads: at most
// one runs at a time, and a load requested while it runs is dropped (the
// next visit to that employer asks again).
const COMPANY_JOBS_BUSY = new Error("company-jobs-cache busy");
let companyJobsLoading = false;

async function loadCompanyJobs(scope: CompanyJobsScope): Promise<CompanyJobsSnapshot> {
  if (companyJobsLoading) throw COMPANY_JOBS_BUSY;
  companyJobsLoading = true;
  try {
    // Same query and employer grouping as the /empresas/:slug page it links.
    const page = await queryCompanyJobsPage(scope.name, scope.country, COMPANY_JOBS_SNAPSHOT_ROWS);
    return {
      total: page.total,
      jobs: page.jobs.map((job) => ({
        jobId: job.jobId,
        title: job.title,
        location: job.location,
        url: job.url,
        isLocked: job.isLocked
      }))
    };
  } finally {
    companyJobsLoading = false;
  }
}

// A cold load waits until this response is sent, so it never competes with
// the response's own queries for a connection (measured: the first request
// of a cold process got slower when both ran together).
function peekCompanyJobs(
  scope: CompanyJobsScope,
  res: http.ServerResponse
): CompanyJobsSnapshot | undefined {
  return companyJobsCache.peek(scope.key, async () => {
    if (!res.writableFinished && !res.destroyed)
      await new Promise((resolve) => res.once("close", resolve));
    return loadCompanyJobs(scope);
  });
}

// A route's own validation always returns its own specific, safe 400
// before ever reaching a catch block — so whatever lands here is either a
// JSON.parse SyntaxError (generic message, safe to show verbatim) or an
// unexpected failure from a DB/network call. The latter's real message
// (a raw pg error can name a table, column or constraint) is never sent to
// the client — only logged server-side, where it's actually actionable.
// General cap on the whole /api/* surface (scraping-scale abuse, blind
// endpoint hammering) — the per-route limits below (sensitive writes) are
// tighter and checked separately inside those routes.
const GENERAL_API_RATE_LIMIT = 120;
const GENERAL_API_RATE_WINDOW_MS = 60 * 1000;
const CHECKOUT_START_BODY_MAX_BYTES = 1 * 1024;
// Signup first touch (src/lib/first-touch.ts): five short strings and a date.
const FIRST_TOUCH_BODY_MAX_BYTES = 2 * 1024;
const SAVED_JOB_BODY_MAX_BYTES = 1 * 1024; // { applied?: boolean }
const PROFILE_BODY_MAX_BYTES = 4 * 1024; // { name } or { roles: string[] } (<= 10 x 100 chars)
const RUN_SCRAPER_BODY_MAX_BYTES = 4 * 1024; // { keywords: string[] }
const RUN_SCRAPER_MAX_KEYWORDS = 10;
const WOMPI_WEBHOOK_BODY_MAX_BYTES = 64 * 1024; // a Wompi event is a few KB

// Reads a request body up to maxBytes; null when it's larger (the rest is
// discarded, never buffered).
function readSmallBody(req: http.IncomingMessage, maxBytes: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    let tooLarge = false;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        tooLarge = true;
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(tooLarge ? null : Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
} // { plan?: "pro" | "pro_max" } — tiny payload, generous cap

// Every figure the homepage shows, for GET /api/home-stats and for the
// server render of "/" and "/ve". Both queries are cached in the repository
// (homeJobCountsCache / homeCompaniesCache). A part whose query fails comes
// back null/empty and `complete` is false.
async function loadHomeStats(country: string): Promise<{ body: HomeData; complete: boolean }> {
  const cities = getHomeCities(country);
  const [counts, companies] = await Promise.allSettled([
    getHomeJobCounts(country, cities),
    getHomeCompanies(country, 12, Object.keys(COMPANY_LOGO_DOMAINS))
  ]);
  const jobs = counts.status === "fulfilled" ? counts.value : null;
  const companyPage = companies.status === "fulfilled" ? companies.value : null;
  const latest = jobs ? liveListingJobs(maskLockedFields(jobs.latestJobs, "free")) : [];
  const body: HomeData = {
    totalJobs: jobs?.totalJobs ?? null,
    last7Days: jobs?.last7Days ?? null,
    last24Hours: jobs?.last24Hours ?? null,
    onSite: jobs?.onSite ?? null,
    remote: jobs?.remote ?? null,
    totalCompanies: companyPage?.total ?? null,
    cityCounts: Object.fromEntries(cities.map((city) => [city, jobs?.cityCounts[city] ?? null])),
    latestJobs: latest.map((job) => ({
      jobId: job.jobId,
      title: job.title,
      company: job.company,
      location: job.location,
      source: job.source,
      dateText: job.dateText,
      publishedAt: job.publishedAt
    })),
    companies: (companyPage?.companies ?? []).map((item) => ({
      company: item.company,
      count: item.count,
      logoUrl: getCompanyLogoUrl(item.company)
    })),
    // adsense-readiness F4 (SP-6): role figures from the newest frozen
    // edition, in memory. Null when there is none: the chips stay bare.
    market: buildHomeMarketFigures(latestMarketSnapshot(country), HOME_POPULAR_ROLES)
  };
  if (!jobs || !companyPage) {
    console.warn(
      JSON.stringify({
        ts: new Date().toISOString(),
        event: "home_stats_partial",
        country,
        countsFailed: !jobs,
        companiesFailed: !companyPage
      })
    );
  }
  return { body, complete: Boolean(jobs && companyPage) };
}

// Server render of the homepage (src/server/home-ssr.tsx) — the real page
// instead of the plain snippet React used to replace on mount (the unstyled
// text visitors saw flash). Loaded lazily so server startup and every other
// route are untouched; any failure falls back to the snippet. Figures wait
// at most HOME_SSR_DATA_WAIT_MS on a cold cache, then the page renders
// without them and the browser fetches them as before.
//
// Cache per country × layout so the home never waits on the database once
// warm: one render in flight per key (concurrent misses share it), an
// expired entry is served immediately while it refreshes in the background
// (stale-while-revalidate), and a render missing figures (slow or failing
// DB) only lives HOME_SSR_PARTIAL_TTL_MS so it is retried soon without
// making every request pay the wait.
const HOME_SSR_DATA_WAIT_MS = 1200;
const HOME_SSR_HTML_TTL_MS = 60_000;
const HOME_SSR_PARTIAL_TTL_MS = 15_000;
type HomeSsrResult = { html: string; seed: HomeSsrSeed; expiresAt: number };
const homeSsrCache = new Map<string, HomeSsrResult>();
const homeSsrInFlight = new Map<string, Promise<HomeSsrResult | null>>();

function isMobileRequest(req: http.IncomingMessage): boolean {
  const hint = req.headers["sec-ch-ua-mobile"];
  if (hint === "?1") return true;
  if (hint === "?0") return false;
  // Android phones say "Mobile"; bare "Android" is a tablet → desktop layout.
  return /Mobi|iPhone|iPod|Opera Mini|IEMobile/i.test(req.headers["user-agent"] || "");
}

async function renderHomeSsr(
  country: "CO" | "VE",
  desktop: boolean
): Promise<HomeSsrResult | null> {
  const key = `${country}:${desktop ? "d" : "m"}`;
  const cached = homeSsrCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached;
  let pending = homeSsrInFlight.get(key);
  if (!pending) {
    pending = buildHomeSsr(country, desktop)
      .then((result) => {
        if (result) homeSsrCache.set(key, result);
        return result;
      })
      .finally(() => homeSsrInFlight.delete(key));
    homeSsrInFlight.set(key, pending);
  }
  // Stale entry: answer now, the refresh above completes in the background.
  if (cached) return cached;
  return pending;
}

async function buildHomeSsr(country: "CO" | "VE", desktop: boolean): Promise<HomeSsrResult | null> {
  try {
    const stats = await Promise.race([
      loadHomeStats(country),
      new Promise<null>((resolve) => setTimeout(() => resolve(null), HOME_SSR_DATA_WAIT_MS).unref())
    ]);
    const { renderHomeAppHtml } = await import("./server/home-ssr.js");
    const seed = {
      country,
      data: stats?.body ?? EMPTY_HOME_DATA,
      desktop,
      now: new Date().toISOString()
    };
    const html = renderHomeAppHtml(country === "VE" ? "/ve" : "/", seed);
    return {
      html,
      seed,
      expiresAt: Date.now() + (stats?.complete ? HOME_SSR_HTML_TTL_MS : HOME_SSR_PARTIAL_TTL_MS)
    };
  } catch (error) {
    console.error(
      JSON.stringify({
        ts: new Date().toISOString(),
        event: "home_ssr_failed",
        country,
        error: error instanceof Error ? error.message : String(error)
      })
    );
    return null;
  }
}

const EMPTY_HOME_DATA: HomeData = {
  totalJobs: null,
  last7Days: null,
  last24Hours: null,
  onSite: null,
  remote: null,
  totalCompanies: null,
  cityCounts: {},
  latestJobs: [],
  companies: [],
  market: null
};

// Native Node HTTP Server
const server = http.createServer((req, res) => {
  void handleRequest(req, res).catch((error: unknown) => {
    console.error("[server] Error no capturado en una solicitud:", error);
    if (!res.headersSent) {
      res.writeHead(500, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Error interno del servidor." }));
    } else if (!res.writableEnded) {
      res.end();
    }
  });
});

async function handleRequest(req: http.IncomingMessage, res: http.ServerResponse): Promise<void> {
  const parsedUrl = new URL(req.url || "/", `http://${req.headers.host || "localhost"}`);
  const pathname = parsedUrl.pathname;
  const method = req.method || "GET";
  const requestStartedAt = Date.now();
  const clientIp = getClientIp(req);

  // Partner API (docs/adr/0017-partner-api.md): before the public cache
  // headers, the request log that can block an IP, and the site's limits.
  // Off (PARTNER_API_ENABLED unset) = falls through to the ordinary 404.
  if (isPartnerPath(pathname) && (await handlePartnerRequest(req, res, parsedUrl, clientIp)))
    return;

  // Production is behind Render's edge. Hashed Vite assets are immutable,
  // while public HTML can be shared briefly without making vacancies stale.
  // Personalized APIs must never enter a shared cache.
  if (method === "GET" || method === "HEAD") {
    if (pathname.startsWith("/assets/") || pathname.startsWith("/fonts/")) {
      // /fonts/ files are never edited in place: a new font gets a new name.
      res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    } else if (pathname.startsWith("/api/")) {
      res.setHeader("Cache-Control", "private, no-store");
    } else if (pathname.startsWith("/sitemap")) {
      res.setHeader(
        "Cache-Control",
        "public, max-age=300, s-maxage=900, stale-while-revalidate=900"
      );
    } else {
      res.setHeader("Cache-Control", "public, max-age=0, s-maxage=300, stale-while-revalidate=600");
    }
  }

  // Minimal structured request/security log — one JSON line per response,
  // to stdout (Render and most hosts capture that as searchable logs with
  // no extra service needed). 401/403 flag auth-bypass attempts; a 404 on
  // /api/* flags enumeration against a real route shape with a guessed
  // resource (e.g. /api/companies/:slug, /api/jobs/:id with a made-up
  // value — both return a real 404 from inside their own handler). Does
  // NOT catch someone probing a path that matches no route at all
  // (/api/whatever-i-guessed) — the SPA fallback at the bottom of this
  // handler serves index.html (200) for anything unmatched, same as a
  // normal page nav; that's a real gap, not something this check pretends
  // to cover. 401/403 also feed recordSuspiciousEvent, same counter the
  // rate limiter's rejections feed — either kind of abuse can trip the
  // alert/auto-block thresholds in security-monitor.ts.
  res.on("finish", () => {
    const status = res.statusCode;
    const suspicious =
      status === 401 || status === 403 || (status === 404 && pathname.startsWith("/api/"));
    if (status === 401 || status === 403) {
      recordSuspiciousEvent(clientIp, `${method} ${pathname} -> ${status}`);
    }
    const logLine = {
      ts: new Date().toISOString(),
      method,
      path: pathname,
      status,
      durationMs: Date.now() - requestStartedAt,
      ip: clientIp
    };
    (suspicious ? console.warn : console.log)(JSON.stringify(logLine));
  });

  // 1b. Temporary auto-block (Fase L3) — checked before anything else, so a
  // blocked IP never reaches a route handler at all. Time-boxed and
  // in-memory (see security-monitor.ts) — never a permanent ban list.
  if (isBlocked(clientIp)) {
    if (pathname.startsWith("/api/v1/")) {
      res.setHeader("Retry-After", "900");
      await sendStructuredApiError(
        req,
        res,
        sendBody,
        429,
        "rate_limit_exceeded",
        "Demasiadas solicitudes.",
        "Espera 15 minutos antes de volver a intentarlo."
      );
    } else {
      res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "900" });
      res.end(JSON.stringify({ error: "Demasiadas solicitudes — intenta de nuevo más tarde." }));
    }
    return;
  }

  // B2B M2 counters (docs/comercial/DIAGNOSTICO-B2B-2026-12.md): the
  // browser's beacon when someone opens a posting, clicks to apply or opens
  // a company page. Handled BEFORE the general /api limit so beacons never
  // eat a visitor's budget for real API calls, with their own per-IP limit.
  // Always 204 and never recordSuspiciousEvent: a shared mobile IP going
  // over the limit just stops being counted, it must never get blocked.
  // Off (nothing counted) unless EMPLOYER_STATS_ENABLED=true.
  if (pathname === "/api/metrics") {
    if (method !== "POST") {
      res.writeHead(405, { "Content-Type": "application/json", Allow: "POST" });
      res.end(JSON.stringify({ error: "Método no permitido" }));
      return;
    }
    const sameSite = String(req.headers["sec-fetch-site"] || "same-origin") === "same-origin";
    // navigator.sendBeacon(url, string) sends text/plain; JSON also accepted.
    const contentType = String(req.headers["content-type"] || "").toLowerCase();
    const isJson =
      contentType.startsWith("text/plain") || contentType.startsWith("application/json");
    if (
      employerStatsEnabled() &&
      sameSite &&
      isJson &&
      !isLikelyBot(req.headers["user-agent"]) &&
      checkRateLimit(clientIp, STATS_RATE_LIMIT, STATS_RATE_WINDOW_MS, "metrics")
    ) {
      const bodyText = await readSmallBody(req, STATS_BODY_MAX_BYTES);
      if (bodyText) {
        try {
          const beacon = parseStatsBeacon(JSON.parse(bodyText));
          if (beacon) employerStatsBuffer.add(beacon);
        } catch {
          // Malformed beacon: ignored.
        }
      }
    } else {
      req.resume();
    }
    res.writeHead(204, { "Cache-Control": "no-store" });
    res.end();
    return;
  }

  // 1c. General rate limit across all of /api/* (Fase L1) — checked once
  // here rather than per-route, since it's meant to catch corpus-scale
  // scraping/hammering regardless of which specific endpoint it's aimed at.
  // /api/health is exempt: hosting platforms and uptime monitors typically
  // poll it every few seconds, well past what any user-facing limit should
  // allow — rate-limiting it would produce false "service down" alerts, not
  // catch an attacker.
  if (
    pathname.startsWith("/api/") &&
    pathname !== "/api/health" &&
    !checkRateLimit(clientIp, GENERAL_API_RATE_LIMIT, GENERAL_API_RATE_WINDOW_MS, "general")
  ) {
    recordSuspiciousEvent(clientIp, `rate-limit general ${pathname}`);
    if (pathname.startsWith("/api/v1/")) {
      res.setHeader("Retry-After", "60");
      await sendStructuredApiError(
        req,
        res,
        sendBody,
        429,
        "rate_limit_exceeded",
        "Demasiadas solicitudes.",
        "Espera un minuto antes de volver a intentarlo."
      );
    } else {
      res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "60" });
      res.end(JSON.stringify({ error: "Demasiadas solicitudes — intenta de nuevo en un minuto." }));
    }
    return;
  }

  // Curated company/portal favicons, same-origin (see logo-proxy.ts).
  if (isLogoRoute(pathname)) {
    await handleLogoRoute(req, res, { pathname, method });
    return;
  }

  // /guias editorial layer (adsense-readiness F3): its own module, no DB,
  // no job cache. Every /guias path is a real 404 while GUIDES_ENABLED is
  // off or no guide carries the owner's approval.
  if (isGuidesRoute(pathname)) {
    await handleGuidesRoute(req, res, {
      pathname,
      method,
      guides: getPublishedGuides(),
      loadIndexHtml: async () =>
        (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString("utf8"),
      sendBody
    });
    return;
  }

  // /herramientas calculators (adsense-readiness F5): static pages, no DB,
  // no job cache. The calculation runs in the visitor's browser.
  if (isToolsRoute(pathname)) {
    await handleToolsRoute(req, res, {
      pathname,
      method,
      guides: getPublishedGuides(),
      loadIndexHtml: async () =>
        (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString("utf8"),
      sendBody
    });
    return;
  }

  if (
    await handleAgentReadinessRoute(req, res, {
      pathname,
      method,
      parsedUrl,
      clientIp,
      loadIndexHtml: async () =>
        (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString("utf8"),
      sendBody
    })
  ) {
    return;
  }

  // F4 market report routes (openspec adsense-readiness): frozen editions
  // read once from data/market-reports (src/server/market-reports.ts). No
  // database query here and no ad marker (the design keeps reports out of
  // the AdSense allowlist until it says otherwise). REPORTS_ENABLED=false
  // turns every one of these URLs into a real 404 and empties the sitemap.
  if (await handleMarketReportRoute(req, res, pathname, method)) return;
  // end F4 market report routes

  // 2. Health Check Endpoint
  if (pathname === "/api/health" && method === "GET") {
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        status: "ok",
        uptime: process.uptime(),
        timestamp: new Date().toISOString(),
        memory: process.memoryUsage()
      })
    );
    return;
  }

  // 3. GET /api/runs (public-safe) + GET /api/admin/runs[/:id] (operator
  //    token) — persisted run observability, see server/routes/runs.ts (P2).
  if (isRunsRoute(pathname) && (await handleRunsRoute(req, res, { pathname, method, parsedUrl }))) {
    return;
  }

  // Owner admin panel (src/lib/admin-access.ts): /admin and /api/panel/*.
  // ADMIN_USER_ID unset = this never answers and both fall through to the
  // ordinary 404, so production is byte-identical until the owner turns it on.
  if (
    isAdminPanelPath(pathname) &&
    (await handleAdminPanelRoute(req, res, {
      pathname,
      method,
      parsedUrl,
      loadIndexHtml: async () =>
        (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString("utf8"),
      verifyAuthUserId
    }))
  ) {
    return;
  }

  // 3z. GET /api/home-stats?country=CO|VE — every figure the homepage shows,
  //     in one response (it used to be ~13 /api/jobs + /api/companies/search
  //     calls per visit). Same payload for every visitor: no session lookup,
  //     only known countries and the homepage's own city list, so it can't be
  //     turned into an arbitrary-filter query. A part whose query fails comes
  //     back null/empty (the page hides it) and the response is then never
  //     shared by the edge.
  if (pathname === "/api/home-stats" && method === "GET") {
    const country = (parsedUrl.searchParams.get("country") || "").toUpperCase();
    if (!isHomeCountry(country)) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "País no soportado" }));
      return;
    }
    const { body, complete } = await loadHomeStats(country);
    await sendBody(
      req,
      res,
      200,
      {
        "Content-Type": "application/json",
        "Cache-Control": complete
          ? "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
          : "private, no-store"
      },
      JSON.stringify(body)
    );
    return;
  }

  // 4a-bis. GET /api/empleos-index?country=CO|VE — the client fallback of
  //     the /empleos index page (a client-side navigation has no SSR
  //     payload). Same data and the same public, anonymous view.
  if (pathname === "/api/empleos-index" && method === "GET") {
    const requested = (parsedUrl.searchParams.get("country") || "CO").toUpperCase();
    if (!empleosCoverageEnabled() || (requested !== "CO" && requested !== "VE")) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Página desconocida" }));
      return;
    }
    await sendBody(
      req,
      res,
      200,
      {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
      },
      JSON.stringify(await loadEmpleosIndexPayload(requested))
    );
    return;
  }

  // 4a. GET /api/intent-page?path=<path> — the client fallback of an intent
  //     page (CategoryLanding after a client-side navigation), served from
  //     the same intent cache as the SSR page. Only the whitelisted intent
  //     paths are accepted, so it can never run an arbitrary filter
  //     (ADR 0012 §6). Same public, anonymous view as the SSR page.
  if (pathname === "/api/intent-page" && method === "GET") {
    const intent = intentPagesEnabled()
      ? intentCategoryForPath(parsedUrl.searchParams.get("path") || "")
      : null;
    if (!intent) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Página de intención desconocida" }));
      return;
    }
    const result = await getIntentPage(intentFilters(intent), CITY_HUB_PAGE_LIMIT);
    const jobs = liveListingJobs(
      maskLockedFields(result.jobs, "free").filter(isPubliclyDescribable)
    );
    const answer = isLegacyRemoteCopy(intent)
      ? null
      : buildIntentAnswer(intent, result.total, jobs);
    const newToday = buildNewTodayBlock(intent, jobs.map(toRecentReadyJob));
    await sendBody(
      req,
      res,
      200,
      {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=60, s-maxage=300, stale-while-revalidate=600"
      },
      JSON.stringify({
        country: intent.country,
        intent: intent.intent,
        jobs,
        total: result.total,
        indexable: isIntentIndexable(result.total),
        insights: buildCategoryInsights(intent, result.total, jobs),
        ...(answer ? { answer } : {}),
        ...(newToday ? { newToday } : {})
      })
    );
    return;
  }

  // 4. GET /api/jobs — tier is always resolved server-side from a verified
  //    session; free/anonymous callers get the 48h freshness paywall masking.
  //    PostgreSQL filters/counts/paginates; only the requested page enters
  //    the Node heap.
  if (pathname === "/api/jobs" && method === "GET") {
    const session = await verifySession(req);
    const tier = session?.tier || "free";
    const params = parsedUrl.searchParams;
    const filters: JobFilterParams = {
      search: params.get("search") || undefined,
      sources: params.getAll("sources").length ? params.getAll("sources") : undefined,
      cities: params.getAll("cities").length ? params.getAll("cities") : undefined,
      modality: params.get("modality") || undefined,
      freshness: params.get("freshness") || undefined,
      roleTitles: params.getAll("roles").length ? params.getAll("roles") : undefined,
      company: params.get("company") || undefined,
      country: params.get("country") || undefined,
      experienceLevel: experienceFilterFromParam(params.get("experience"))
    };
    const limit = Math.min(Math.max(parseInt(params.get("limit") || "24", 10) || 24, 1), 100);
    const offset = Math.max(parseInt(params.get("offset") || "0", 10) || 0, 0);
    // Past the bound the list simply ends; no query runs.
    const maxDepth = publicJobsMaxDepth();
    if (offset >= maxDepth) {
      await sendBody(
        req,
        res,
        200,
        { "Content-Type": "application/json" },
        JSON.stringify({ jobs: [], count: 0, hasMore: false })
      );
      return;
    }
    const result = await getJobsPage({
      filters,
      preferredRoles: session?.preferredRoles,
      limit,
      offset,
      includeDetails: true
    });
    const visibleJobs = maskLockedFields(result.jobs, tier);
    const page = await attachReputation(visibleJobs);
    // A manual role filter (checked in FilterBar) is an explicit, stronger
    // signal than the soft onboarding preference — only reorder by
    // preference when the caller didn't already filter by role themselves.
    await sendBody(
      req,
      res,
      200,
      { "Content-Type": "application/json" },
      JSON.stringify({
        jobs: page,
        count: page.length,
        total: result.total,
        hasMore: offset + page.length < Math.min(result.total, maxDepth),
        // "¿Quisiste decir…?" only for an empty first page: a closed
        // dictionary in memory, no query (search-suggestions.ts).
        ...(result.total === 0 && offset === 0 && filters.search
          ? { suggestion: suggestSearch(filters.search) }
          : {})
      })
    );
    return;
  }

  // 4a. GET /api/jobs/:id — used by the apply-gate flow to re-fetch one
  //     specific job by id after login, independent of whatever page of the
  //     paginated list the browser last had loaded (that job may not even
  //     be on the first page once preference-sorted).
  if (pathname.startsWith("/api/jobs/") && method === "GET") {
    const id = pathname.slice("/api/jobs/".length);
    const session = await verifySession(req);
    const tier = session?.tier || "free";
    // Gate on membership in the deduped light corpus, not just "the row
    // exists" — getJobById() reads straight off `jobs` by primary key, which
    // would also return a row DISTINCT ON collapsed as a non-canonical
    // duplicate (same (title, company, location) group, older/losing
    // published_at). Serving that id 200 would resurrect exactly the
    // soft-404/near-duplicate class §1.18 fixed, just for this API instead
    // of the SSR page.
    let job = await getJobById(id);
    if (!job) {
      // A job-board copy replaced by the company's official vacancy (ADR 0006
      // §10.7): the apply-gate re-fetch gets the official one instead.
      const superseded = await getSupersedingTarget(id);
      if (superseded?.target) job = await getJobById(superseded.target.jobId);
    }
    if (!job) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Vacante no encontrada" }));
      return;
    }
    const [visible] = maskLockedFields([job], tier);
    const [withReputation] = await attachReputation([visible]);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ job: withReputation }));
    return;
  }

  // 4a-search. GET /api/companies/search?q=&limit=&offset= — company
  // autocomplete for the /dashboard filter (Fase E4) AND the paginated
  // /empresas directory (Fase E5, infinite scroll). Exact pathname check,
  // checked BEFORE the :slug route below — "/api/companies/search" also
  // matches that route's startsWith("/api/companies/") prefix, so this
  // must win first or "search" gets treated as a company slug.
  if (pathname === "/api/companies/search" && method === "GET") {
    const params = parsedUrl.searchParams;
    const q = params.get("q") || "";
    const limit = Math.min(Math.max(parseInt(params.get("limit") || "20", 10) || 20, 1), 100);
    const offset = Math.max(parseInt(params.get("offset") || "0", 10) || 0, 0);
    const country = params.get("country") || undefined;
    const onlyOfficial =
      params.get("onlyOfficial") === "true" || params.get("onlyOfficial") === "1";
    const includeVerifiedCatalog =
      onlyOfficial &&
      (country === "CO" || !country) &&
      (params.get("includeVerifiedCatalog") === "true" ||
        params.get("includeVerifiedCatalog") === "1");
    const prioritized = Object.keys(COMPANY_LOGO_DOMAINS);
    if (includeVerifiedCatalog) {
      const liveOfficialCompanies = await collectAllOfficialCompanyPages((pageLimit, pageOffset) =>
        searchOfficialCompanies("", "CO", pageLimit, pageOffset, prioritized)
      );
      const mergedPage = mergeOfficialCompaniesWithVerifiedCatalog(
        liveOfficialCompanies,
        q,
        limit,
        offset
      );
      const companies = mergedPage.companies.map((item) => ({
        ...item,
        logoUrl: getCompanyLogoUrl(item.company)
      }));
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          companies,
          total: mergedPage.total,
          activeOfficialTotal: mergedPage.activeOfficialTotal,
          hasMore: mergedPage.hasMore
        })
      );
      return;
    }
    const companyPage = onlyOfficial
      ? await searchOfficialCompanies(q, country, limit, offset, prioritized)
      : await searchActiveCompanies(q, country, limit, offset, prioritized);
    // Country-scoped same as GET /api/jobs (country = $1 OR country IS NULL)
    // — a company directory browsed from Venezuela must never surface a
    // Colombia-only employer, and vice versa (remote-hiring companies still
    // show in both, same as remote jobs do).
    const companies = companyPage.companies.map((item) => ({
      ...item,
      logoUrl: getCompanyLogoUrl(item.company)
    }));
    const total = companyPage.total;

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ companies, total, hasMore: offset + limit < total }));
    return;
  }

  // 4a-bis. GET /api/companies/:slug — company page (dashboard navigation,
  // see docs/COMPANY-REPUTATION-PLAN.md's "empresas" note; not one of the
  // R0-R5 reputation fases, a later extension reusing that pipeline).
  // Two-step resolution: try the curated alias table first (the ~116
  // companies with real Merco/GPTW reputation — resolveCompanyBySlug),
  // then fall back to matching any real company from the live job corpus
  // (resolveCompanyNameFromJobs) so every company a job actually links to
  // gets a working page, just without a reputation section when there's
  // no curated data for it. Only a slug matching neither is a real 404 —
  // never a guessed/invented page.
  if (pathname.startsWith("/api/companies/") && method === "GET") {
    const slug = pathname.slice("/api/companies/".length);
    const country = parsedUrl.searchParams.get("country") || undefined;

    // A slug that spells a placeholder employer is a 404 before any query.
    if (isPlaceholderEmployer(slug.replace(/-/g, " "))) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Empresa no encontrada" }));
      return;
    }
    const [session, companyPage] = await Promise.all([
      verifySession(req),
      loadCompanyPage(slug, country)
    ]);
    const tier = session?.tier || "free";
    // resolveCompanyBySlug() (the curated Merco/GPTW alias table) is
    // country-agnostic, so it can resolve a real companyName that simply
    // has no jobs in this country's scoped view (e.g. a Colombia-only
    // curated company hit while browsing from /ve/empresas). Treating that
    // as "not found here" — not an empty-but-200 company page — is what
    // keeps the two countries' directories from ever cross-linking.
    if (companyPage.kind !== "found" || (country && companyPage.total === 0)) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Empresa no encontrada" }));
      return;
    }
    const companyView = companyPage.view;
    const companyName = companyView.displayName;
    const matched = { jobs: companyPage.jobs, total: companyPage.total };
    const listed = liveListingJobs(maskLockedFields(matched.jobs, tier));
    // B2B M4 (dormant): null unless EMPLOYER_PROGRAMS_ENABLED and a reviewed
    // record exist, and then the payload is exactly what it was before.
    // Eligibility uses the same anonymous list the SSR page shows, so the
    // API and the server HTML always agree on which job is featured.
    const program =
      country === "CO" || country === "VE"
        ? companyProgramFor(
            companyProgramSlug(companyName, country),
            country,
            liveListingJobs(
              maskLockedFields(matched.jobs, "free").filter(isPubliclyDescribable)
            ).map((job) => job.jobId)
          )
        : null;
    const page = withFeaturedFirst(listed, program?.featuredJobId);

    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        companyName,
        logoUrl: companyView.logoUrl,
        reputation: companyView.reputation,
        officialCareersUrl: companyView.officialCareersUrl,
        jobs: page,
        total: matched.total,
        ...(program ? { program } : {})
      })
    );
    return;
  }

  // 4b. GET /api/me — returns the caller's verified profile/tier (never trusts the client)
  if (pathname === "/api/me" && method === "GET") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(
      JSON.stringify({
        id: session.id,
        email: session.email,
        name: session.name,
        tier: session.tier,
        subscriptionEnd: session.subscriptionEnd,
        preferredRoles: session.preferredRoles
      })
    );
    return;
  }

  // 4b-bis. /api/me/saved-jobs — "Mis vacantes" (saved + applied) of the
  // signed-in user. The user is always the one verifySession resolved from
  // the JWT, and the job snapshot comes from `jobs`, never the body. Until
  // scripts/migrate-saved-jobs.ts runs, every call answers 503 and the
  // client hides the feature.
  if (pathname === "/api/me/saved-jobs" || pathname.startsWith("/api/me/saved-jobs/")) {
    const json = (status: number, body?: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store"
      });
      res.end(body === undefined ? undefined : JSON.stringify(body));
    };
    const session = await verifySession(req);
    if (!session) return json(401, { error: "No autenticado" });
    const jobId =
      pathname === "/api/me/saved-jobs" ? null : pathname.slice("/api/me/saved-jobs/".length);

    try {
      if (jobId === null && method === "GET") {
        return json(200, { savedJobs: await listSavedJobs(session.id), limit: SAVED_JOBS_LIMIT });
      }
      if (jobId === null || !isUuid(jobId))
        return json(jobId === null ? 405 : 400, { error: "Vacante no válida" });

      if (method === "DELETE") {
        await removeSavedJob(session.id, jobId);
        res.writeHead(204, { "Cache-Control": "private, no-store" });
        res.end();
        return;
      }
      if (method !== "PUT") return json(405, { error: "Método no permitido" });

      const bodyText = await readSmallBody(req, SAVED_JOB_BODY_MAX_BYTES);
      if (bodyText === null) return json(413, { error: "Cuerpo demasiado grande" });
      let parsed: { applied?: unknown };
      try {
        parsed = JSON.parse(bodyText || "{}");
      } catch {
        return json(400, { error: "JSON inválido" });
      }
      if (parsed.applied !== undefined && typeof parsed.applied !== "boolean") {
        return json(400, { error: "applied debe ser true o false" });
      }
      const saved = await saveJob(session.id, jobId, parsed.applied as boolean | undefined);
      if (!saved) return json(404, { error: "Vacante no encontrada" });
      return json(200, { savedJob: saved });
    } catch (e) {
      if (e instanceof SavedJobsUnavailableError)
        return json(503, { error: "Las vacantes guardadas aún no están disponibles." });
      if (e instanceof SavedJobsLimitError)
        return json(409, { error: `Puedes guardar hasta ${SAVED_JOBS_LIMIT} vacantes.` });
      respondToUnexpectedError(
        res,
        e,
        "/api/me/saved-jobs",
        "No se pudieron actualizar tus vacantes guardadas."
      );
      return;
    }
  }

  // 4b-ter. /api/feedback and /api/opinions — "Opiniones y ayuda"
  // (/opiniones). Outside /api/v1 on purpose: the public agent API stays
  // read-only. POST is anonymous, so: its own rate limit, a JSON-only
  // content type (a cross-site form can't send it without CORS, which this
  // server never grants), a small body cap, a honeypot and allowlists
  // (validateFeedback). Opinions are stored as pending; nothing is
  // published automatically. Until scripts/migrate-site-feedback.ts runs,
  // both answer 503 and the page falls back to the contact email.
  // /para-empresas lead form (B2B M3). GET says whether the form is on;
  // POST stores a business contact. Off unless EMPLOYER_LEADS_ENABLED=true
  // (owner approval of the privacy text first): then GET says
  // enabled:false, POST answers 404 and the page shows the contact email.
  // Same guards as /api/feedback: own rate limit, JSON only, small body,
  // honeypot, allowlists (validateLead).
  if (pathname === "/api/employer-leads") {
    const json = (status: number, body: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store"
      });
      res.end(JSON.stringify(body));
    };
    try {
      if (method === "GET") return json(200, { enabled: employerLeadsEnabled() });
      if (method !== "POST") return json(405, { error: "Método no permitido" });
      if (!employerLeadsEnabled()) return json(404, { error: "No disponible" });
      if (!checkRateLimit(clientIp, LEAD_RATE_LIMIT, LEAD_RATE_WINDOW_MS, "employer-leads")) {
        recordSuspiciousEvent(clientIp, "rate-limit POST /api/employer-leads");
        res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "600" });
        res.end(
          JSON.stringify({
            error: "Recibimos varios mensajes seguidos. Intenta de nuevo en unos minutos."
          })
        );
        return;
      }
      if (
        !String(req.headers["content-type"] || "")
          .toLowerCase()
          .startsWith("application/json")
      ) {
        return json(415, { error: "Formato no soportado" });
      }
      const bodyText = await readSmallBody(req, LEAD_BODY_MAX_BYTES);
      if (bodyText === null) return json(413, { error: "Mensaje demasiado largo" });
      let parsed: unknown;
      try {
        parsed = JSON.parse(bodyText || "{}");
      } catch {
        return json(400, { error: "JSON inválido" });
      }
      const result = validateLead(parsed);
      if (!result.ok) return json(400, { error: result.error });
      if ("spam" in result) return json(201, { ok: true });
      await insertEmployerLead(result.value);
      return json(201, { ok: true });
    } catch (error) {
      if (error instanceof EmployerLeadsUnavailableError)
        return json(503, { error: "No disponible por ahora" });
      return respondToUnexpectedError(
        res,
        error,
        "/api/employer-leads",
        "No se pudo enviar tu mensaje."
      );
    }
  }

  if (pathname === "/api/feedback" || pathname === "/api/opinions") {
    const json = (status: number, body: unknown, cacheControl = "private, no-store") => {
      res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": cacheControl });
      res.end(JSON.stringify(body));
    };
    try {
      if (pathname === "/api/opinions") {
        if (method !== "GET") return json(405, { error: "Método no permitido" });
        return json(200, await getPublishedOpinionsCached(), "public, max-age=300");
      }
      if (method !== "POST") return json(405, { error: "Método no permitido" });
      if (!checkRateLimit(clientIp, FEEDBACK_RATE_LIMIT, FEEDBACK_RATE_WINDOW_MS, "feedback")) {
        recordSuspiciousEvent(clientIp, "rate-limit POST /api/feedback");
        res.writeHead(429, { "Content-Type": "application/json", "Retry-After": "600" });
        res.end(
          JSON.stringify({
            error: "Recibimos varios mensajes seguidos. Intenta de nuevo en unos minutos."
          })
        );
        return;
      }
      if (
        !String(req.headers["content-type"] || "")
          .toLowerCase()
          .startsWith("application/json")
      ) {
        return json(415, { error: "Formato no soportado" });
      }
      const bodyText = await readSmallBody(req, FEEDBACK_BODY_MAX_BYTES);
      if (bodyText === null) return json(413, { error: "Mensaje demasiado largo" });
      let parsed: unknown;
      try {
        parsed = JSON.parse(bodyText || "{}");
      } catch {
        return json(400, { error: "JSON inválido" });
      }
      const result = validateFeedback(parsed);
      if (!result.ok) return json(400, { error: result.error });
      if ("spam" in result) return json(201, { ok: true });
      // Opinions and stars only from registered accounts (owner decision
      // 2026-11-03): the account comes from the JWT, and the public name
      // from that account, never from the body. Problem reports stay open
      // to everyone (someone the app fails for may not be able to sign in);
      // their stars are kept only when signed in.
      const session = await verifySession(req);
      if (result.value.kind === "opinion" && !session) {
        return json(401, {
          error: "Inicia sesión o crea tu cuenta gratis para calificar y dejar tu opinión."
        });
      }
      const value =
        result.value.kind === "opinion"
          ? { ...result.value, displayName: publicDisplayName(session!.name) }
          : result.value;
      const userAgent =
        value.pagePath || value.search
          ? String(req.headers["user-agent"] || "").slice(0, FEEDBACK_LIMITS.userAgent) || null
          : null;
      await insertFeedback(value, userAgent, session?.id ?? null);
      return json(201, { ok: true });
    } catch (e) {
      if (e instanceof SiteFeedbackUnavailableError)
        return json(503, { error: "Aún no podemos recibir mensajes aquí." });
      respondToUnexpectedError(res, e, pathname, "No se pudo enviar tu mensaje.");
      return;
    }
  }

  // 4b-quater. GET /api/me/feedback — the signed-in account's own reports
  // and opinions with the team's reply (/cuenta "Mis mensajes"). Only rows
  // of the account verifySession resolved; never cached or shared.
  if (pathname === "/api/me/feedback" && method === "GET") {
    const session = await verifySession(req);
    const json = (status: number, body: unknown) => {
      res.writeHead(status, {
        "Content-Type": "application/json",
        "Cache-Control": "private, no-store"
      });
      res.end(JSON.stringify(body));
    };
    if (!session) return json(401, { error: "No autenticado" });
    try {
      return json(200, { messages: await listOwnFeedback(session.id) });
    } catch (e) {
      if (e instanceof SiteFeedbackUnavailableError) return json(200, { messages: [] });
      return respondToUnexpectedError(res, e, pathname, "No se pudieron cargar tus mensajes.");
    }
  }

  // The signed-in user's own access to the partner API (/cuenta#api).
  if (pathname === MY_API_PATH)
    return handleMyApiRoute(req, res, { clientIp, verifySession, readSmallBody });

  // 4c. PATCH /api/me — lets a user edit their own display name. The id
  // updated is always the one verifySession resolved from the JWT, never
  // anything from the request body.
  if (pathname === "/api/me" && method === "PATCH") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }

    const body = await readJsonBodyCapped(req, PROFILE_BODY_MAX_BYTES);
    if (!body.ok) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Cuerpo de la solicitud inválido." }));
      return;
    }
    {
      try {
        const parsed = (body.value ?? {}) as { name?: unknown };
        const name = typeof parsed.name === "string" ? parsed.name.trim().slice(0, 255) : "";
        if (!name) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "El nombre no puede estar vacío" }));
          return;
        }

        const updated = await updateUserName(session.id, name);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: updated.id,
            email: updated.email,
            name: updated.name,
            tier: updated.subscriptionTier,
            subscriptionEnd: updated.subscriptionEnd
          })
        );
      } catch (e) {
        respondToUnexpectedError(res, e, "PATCH /api/me", "No se pudo actualizar el nombre.");
      }
    }
    return;
  }

  // 4c-bis. PATCH /api/me/roles — saves the roles picked in the post-signup
  // onboarding step. Same id-from-session rule as PATCH /api/me: never a
  // client-supplied id. An empty array is a valid, deliberate choice.
  if (pathname === "/api/me/roles" && method === "PATCH") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }

    const body = await readJsonBodyCapped(req, PROFILE_BODY_MAX_BYTES);
    if (!body.ok) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Cuerpo de la solicitud inválido." }));
      return;
    }
    {
      try {
        const parsed = (body.value ?? {}) as { roles?: unknown };
        if (!Array.isArray(parsed.roles)) {
          res.writeHead(400, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "roles debe ser un arreglo" }));
          return;
        }
        const roles = Array.from(
          new Set<string>(
            parsed.roles
              .filter((r: unknown) => typeof r === "string")
              .map((r: string) => r.trim())
              .filter((r: string) => r.length > 0 && r.length <= 100)
          )
        ).slice(0, 10);

        const updated = await updateUserPreferredRoles(session.id, roles);
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            id: updated.id,
            email: updated.email,
            name: updated.name,
            tier: updated.subscriptionTier,
            subscriptionEnd: updated.subscriptionEnd,
            preferredRoles: updated.preferredRoles
          })
        );
      } catch (e) {
        respondToUnexpectedError(
          res,
          e,
          "PATCH /api/me/roles",
          "No se pudieron guardar los puestos."
        );
      }
    }
    return;
  }

  // 4c-ter. POST /api/me/first-touch — signup attribution (Fase A). The
  // browser sends where the visitor first came from (src/lib/first-touch.ts)
  // right after the account is created. Written once per account, only for
  // accounts younger than 24 h (an old account that logs in again is not a
  // new signup), every field re-sanitized here. Always 204 to the client:
  // attribution must never surface as an error in the signup flow.
  if (pathname === "/api/me/first-touch" && method === "POST") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }
    const body = await readJsonBodyCapped(req, FIRST_TOUCH_BODY_MAX_BYTES);
    const now = new Date();
    const touch = body.ok ? parseFirstTouch(body.value, now) : null;
    if (touch && isNewAccount(session.authCreatedAt, now)) {
      try {
        await recordUserFirstTouch(session.id, touch);
      } catch (e) {
        if (!(e instanceof SignupAttributionUnavailableError)) {
          console.warn("[first-touch] no se pudo guardar:", (e as Error)?.message || e);
        }
      }
    }
    res.writeHead(204, { "Cache-Control": "no-store" });
    res.end();
    return;
  }

  // 4d. GET /api/transactions — payment history for the caller's own Account
  // page, scoped to their verified id (never a client-supplied one).
  if (pathname === "/api/transactions" && method === "GET") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }
    const transactions = await getTransactionsForUser(session.id);
    res.writeHead(200, { "Content-Type": "application/json" });
    res.end(JSON.stringify({ transactions }));
    return;
  }

  // 5. POST /api/run-scraper (requiere sesión autenticada) — scraping always
  // runs out-of-process now (GitHub Actions tick, see scripts/run-scrape-tick.ts),
  // never inline on the web dyno. This just marks the requested role(s) as
  // due-now so the next scheduled tick (within ~15 min) picks them up.
  if (pathname === "/api/run-scraper" && method === "POST") {
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }
    if (!checkSensitiveRateLimit(clientIp, res, "POST /api/run-scraper")) return;

    const body = await readJsonBodyCapped(req, RUN_SCRAPER_BODY_MAX_BYTES);
    {
      const requested = body.ok
        ? (body.value as { keywords?: unknown } | null)?.keywords
        : undefined;
      // Only short strings, deduplicated, and a bounded count: each one is a
      // database write.
      const keywords: string[] = Array.isArray(requested)
        ? [
            ...new Set(
              requested
                .filter((k): k is string => typeof k === "string")
                .map((k) => k.trim())
                .filter((k) => k.length > 0 && k.length <= 100)
            )
          ].slice(0, RUN_SCRAPER_MAX_KEYWORDS)
        : [];

      if (keywords.length === 0) {
        res.writeHead(400, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ error: "Falta 'keywords' (roles a re-escanear)" }));
        return;
      }

      for (const roleName of keywords) {
        await markRoleForImmediateRescan(roleName);
      }

      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(
        JSON.stringify({
          status: "ok",
          message:
            "Marcado para el próximo ciclo programado (~15 min), no se ejecuta en este proceso."
        })
      );
    }
    return;
  }

  // 6. POST /api/checkout/start (requiere sesión autenticada) — inicia un
  //    Wompi Web Checkout real (sandbox) para el plan Pro o Pro Max mensual.
  if (pathname === "/api/checkout/start" && method === "POST") {
    // The service is free while the paywall is off (config.ts), so no
    // payment can start; the same flag brings checkout back with the paid
    // plans. The Wompi webhook below stays live on purpose: it only ever
    // confirms a payment that some earlier checkout started.
    if (!PAYWALL_ENABLED) {
      res.writeHead(404, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Los pagos no están disponibles por ahora." }));
      return;
    }
    const session = await verifySession(req);
    if (!session) {
      res.writeHead(401, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "No autenticado" }));
      return;
    }
    if (!checkSensitiveRateLimit(clientIp, res, "POST /api/checkout/start")) return;

    const body = await readJsonBodyCapped(req, CHECKOUT_START_BODY_MAX_BYTES);
    if (!body.ok) {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Cuerpo de la solicitud inválido." }));
      return;
    }
    // Nunca confiar en un valor de plan arbitrario del cliente (AGENTS.md
    // implícito en todo este archivo) — solo estos dos strings exactos
    // resuelven a un monto real; cualquier otra cosa cae a "pro", nunca
    // a un monto inventado por el cliente.
    const requestedPlan = (body.value as { plan?: unknown } | null | undefined)?.plan;
    const plan: "pro" | "pro_max" = requestedPlan === "pro_max" ? "pro_max" : "pro";

    try {
      const checkout = await startPaymentCheckout({
        userId: session.id,
        userEmail: session.email,
        plan
      });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(checkout));
    } catch (e) {
      respondToUnexpectedError(
        res,
        e,
        "POST /api/checkout/start",
        "No se pudo iniciar el checkout."
      );
    }
    return;
  }

  // 7. POST /api/webhooks/wompi — endpoint público, la confianza viene de la
  //    verificación de firma (nunca del payload por sí solo).
  if (pathname === "/api/webhooks/wompi" && method === "POST") {
    const body = await readJsonBodyCapped(req, WOMPI_WEBHOOK_BODY_MAX_BYTES);
    if (!body.ok || !body.value || typeof body.value !== "object") {
      res.writeHead(400, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ error: "Payload inválido." }));
      return;
    }
    {
      try {
        const result = await handleWompiWebhook(
          body.value as Parameters<typeof handleWompiWebhook>[0]
        );
        if (!result.verified) {
          res.writeHead(401, { "Content-Type": "application/json" });
          res.end(JSON.stringify({ error: "Firma inválida" }));
          return;
        }
        res.writeHead(200, { "Content-Type": "application/json" });
        res.end(JSON.stringify({ status: "ok" }));
      } catch (e) {
        respondToUnexpectedError(res, e, "POST /api/webhooks/wompi", "Payload inválido.");
      }
    }
    return;
  }

  if (pathname.startsWith("/api/")) {
    await sendStructuredApiError(
      req,
      res,
      sendBody,
      404,
      "route_not_found",
      "La ruta API solicitada no existe.",
      "Consulta /openapi.json o /docs para ver los endpoints públicos disponibles."
    );
    return;
  }

  // 7a. /empleos and /ve/empleos — the national index page
  // (seo-empleos-coverage, ADR 0014). No query of its own on the request
  // path: the total and the recent jobs are the dashboard's first page (the
  // entry the startup warmup loads), and the links to guarded pages come
  // from their last known totals. A failed read keeps the page up with its
  // links and no number.
  if (
    (pathname === "/empleos/" || pathname === "/ve/empleos/") &&
    (method === "GET" || method === "HEAD") &&
    empleosCoverageEnabled()
  ) {
    res.writeHead(301, {
      Location: pathname.slice(0, -1),
      "Cache-Control": "public, max-age=3600"
    });
    res.end();
    return;
  }
  const empleosIndexCountry = empleosIndexCountryForPath(pathname);
  if (empleosIndexCountry && method === "GET" && empleosCoverageEnabled()) {
    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }
    const payload = await loadEmpleosIndexPayload(empleosIndexCountry);
    const meta = buildEmpleosIndexMeta(empleosIndexCountry, payload.total);
    const itemList = buildEmpleosIndexItemList(payload);
    indexHtml = indexHtml
      .replace(
        '<div id="app"></div>',
        () => `<div id="app">${renderEmpleosIndexHtml(payload)}</div>`
      )
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`)
      .replace(
        /<meta[^>]*name=["']description["'][^>]*>/,
        () => `<meta name="description" content="${escapeHtml(meta.description)}" />`
      )
      .replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        () =>
          `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />\n${buildEmpleosIndexHreflangTags()}`
      )
      .replace(
        /<meta[^>]*property=["']og:title["'][^>]*>/,
        () => `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:description["'][^>]*>/,
        () => `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:url["'][^>]*>/,
        () => `<meta property="og:url" content="${escapeHtml(meta.canonicalUrl)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:title["'][^>]*>/,
        () => `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:description["'][^>]*>/,
        () => `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
      )
      .replace(
        "</head>",
        () =>
          `  <script>window.__SSR_EMPLEOS__=${escapeJsonForScriptTag(payload)};</script>\n` +
          `  <script type="application/ld+json">${escapeJsonForScriptTag(buildEmpleosIndexBreadcrumbList(empleosIndexCountry))}</script>\n` +
          (itemList
            ? `  <script type="application/ld+json">${escapeJsonForScriptTag(itemList)}</script>\n`
            : "") +
          `</head>`
      );
    if (isAdEligibleListing(payload.total, null)) indexHtml = markAdEligible(indexHtml);
    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
    return;
  }

  // 7b. GET /empleos/:id/:slug — server-rendered per-job page for
  // crawlers (SEO Fase 1, ver docs/SEO-PLAN.md). The `:slug` segment is
  // purely decorative for click-through readability; matching is always by
  // `:id` (a jobId, stable), so a stale slug from a since-edited title never
  // 404s — the canonical tag below just points at the freshly computed one.
  // Reuses the same getJobById()+maskLockedFields() the public /api/jobs/:id
  // route already uses, so a crawler (unauthenticated, same as an anonymous
  // visitor) can never see more than a real visitor would — no separate
  // cloaking-risk logic to keep in sync if PAYWALL_ENABLED is ever turned
  // back on.
  // Handles both the Colombia (unprefixed) and Venezuela (/ve-prefixed)
  // category pages under one branch — job DETAIL pages never get the /ve
  // prefix (see the guard just below), only the city/role "hub" pages do,
  // and only for roles (city pages have exactly one URL each, see
  // ResolvedCategory's comment in job-seo.ts).
  const isVeEmpleos = pathname.startsWith("/ve/empleos/");
  if ((pathname.startsWith("/empleos/") || isVeEmpleos) && method === "GET") {
    const basePath = isVeEmpleos ? pathname.slice(3) : pathname;
    const segments = basePath.slice("/empleos/".length).split("/").filter(Boolean);
    const id = segments[0];

    // A job's real URL is always the unprefixed /empleos/:id — there's no
    // /ve/empleos/:id equivalent (see job-seo.ts's buildJobPath, unchanged
    // by the Venezuela work). A UUID under the /ve prefix isn't a route
    // this app ever generates a link to, so it's a real 404, not a
    // fallthrough to the job-detail lookup below with an ambiguous id.
    if (isVeEmpleos && isUuid(id || "")) {
      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Página no encontrada | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Página no encontrada</h1><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
      );
      return;
    }

    // 7b-cat. Category "hub" pages (SEO Fase 4, ver docs/SEO-PLAN.md §4.4).
    // A jobId is always a UUID (gen_random_uuid()) — a city/role slug never
    // is, so isUuid() alone disambiguates this from the job-detail branch
    // below without a new route prefix. Always the public (tier: "free")
    // view, same as the sitemap routes: a category page has no session-
    // specific content to gate, only the same maskLockedFields output any
    // anonymous visitor already gets.
    if (id && !isUuid(id)) {
      const requestCountry = isVeEmpleos ? "VE" : "CO";
      // Intent pages (ADR 0012): /empleos/<intent>, /ve/empleos/<intent> and
      // the whitelisted /empleos/<city>/<intent>. Any other second segment
      // keeps the first segment's page, as before.
      const resolved = resolveCategoryPath(segments, requestCountry);
      let category = resolved;
      if (resolved?.kind === "intencion" && !intentPagesEnabled()) {
        // Rollback (ADR 0012 §10): remoto goes back to the CO "Remoto" city
        // bucket; the URLs that only exist as intent pages answer 410 so
        // Google drops them cleanly.
        if (resolved.intent === "remoto" && !resolved.city) {
          category = { kind: "ciudad", label: "Remoto", country: "CO" };
        } else {
          res.writeHead(410, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "private, no-store"
          });
          res.end(
            '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Categoría ya no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta categoría ya no está disponible</h1><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
          );
          return;
        }
      }
      if (!category) {
        // A role slug that used to resolve (crawled/sitemapped before a
        // taxonomy swap, see job-seo.ts's RETIRED_ROLE_SLUGS comment) is a
        // real "no longer here", not the same as a slug that never existed
        // — same distinction wasJobPurged() already makes for job URLs.
        if (RETIRED_ROLE_SLUGS.has(id.toLowerCase())) {
          res.writeHead(410, {
            "Content-Type": "text/html; charset=utf-8",
            "Cache-Control": "private, no-store"
          });
          res.end(
            '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Categoría ya no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta categoría ya no está disponible</h1><p>El rol fue retirado de la lista de búsqueda activa.</p><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
          );
          return;
        }
        res.writeHead(404, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store"
        });
        res.end(
          '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Categoría no encontrada | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Categoría no encontrada</h1><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
        );
        return;
      }

      // country is always set here — for "ciudad" it's the matched city's
      // own country (Bogotá/Caracas are never ambiguous), for "rol" it's
      // requestCountry. Before this field existed, a role page had no
      // country filter at all and would silently mix both countries' jobs
      // under a URL whose own heading claimed just one — see
      // ResolvedCategory's comment.
      const isIntent = category.kind === "intencion";
      // Guarded city hubs (ADR 0014): the same city filter as any hub, but
      // read from the intent cache (never the dashboard's LRU) and indexable
      // only from 10 jobs. With the rollback flag off they answer 410.
      const isGuardedCity = isGuardedCityHub(category);
      if (isGuardedCity && !empleosCoverageEnabled()) {
        res.writeHead(410, {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store"
        });
        res.end(
          '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Categoría ya no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta categoría ya no está disponible</h1><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
        );
        return;
      }
      const filterParams: JobFilterParams = isIntent
        ? intentFilters(category)
        : staticHubPageOptions(category).filters;
      // isPubliclyDescribable filters out any locked job the same way
      // buildJobsSitemapXml/the job-detail branch already do — a category
      // page must never list a job it can't also link a working page for.
      // Job pages peek this same cache entry for their related links.
      // Intent pages read their own small cache (ADR 0012 §6), never the
      // dashboard's 64-entry LRU.
      const matched =
        isIntent || isGuardedCity
          ? await getIntentPage(filterParams, CITY_HUB_PAGE_LIMIT)
          : await getCategoryHubPage({ ...staticHubPageOptions(category), offset: 0 });
      // CX-9: a cached page never links a row already past the freshness rule.
      const page = liveListingJobs(
        maskLockedFields(matched.jobs, "free").filter(isPubliclyDescribable)
      );
      const total = matched.total;
      // Intent pages only: the guard (total = Google-ready rows), the answer
      // block from the rows already loaded, and the sibling country's total
      // for hreflang, from the same cache (a failure only drops hreflang).
      const intentAnswer: IntentAnswer | null =
        isIntent && !isLegacyRemoteCopy(category) ? buildIntentAnswer(category, total, page) : null;
      const sibling = isIntent ? siblingIntent(category) : null;
      let siblingTotal = 0;
      if (sibling) {
        try {
          siblingTotal = (await getIntentPage(intentFilters(sibling), CITY_HUB_PAGE_LIMIT)).total;
        } catch {
          siblingTotal = 0;
        }
      }
      // City hubs (and the national «sin experiencia» page, for its own city
      // versions) link the intent pages that pass the guard, from their last
      // known total (never a query of the hub's own): an unknown count means
      // no link yet, never a guess.
      const hubIntentLinks =
        (category.kind === "ciudad" || isIntent) && intentPagesEnabled()
          ? buildHubIntentLinks(category, (intent) =>
              knownIntentTotal(intentFilters(intent), CITY_HUB_PAGE_LIMIT)
            )
          : [];

      let indexHtml: string;
      try {
        indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
      } catch {
        res.writeHead(500, { "Content-Type": "text/plain" });
        res.end("Server Error: build not found");
        return;
      }

      const meta = buildCategoryMeta(category, total);
      const insights = buildCategoryInsights(category, total, page);
      const internalLinks = buildCategoryInternalLinks(category);
      const relatedCityLinks = buildRelatedCityLinks(category);
      const sectionHeadings = buildCategorySectionHeadings(category);

      // Same "real links in the raw HTML" pattern /dashboard already uses
      // (see 7c below) — this page's whole SEO value is being a crawlable
      // hub linking into the individual job pages, unlike the job-detail
      // branch below (which only needs JSON-LD in <head>, no visible list).
      const items = page
        .map((job) => {
          const href = buildJobPath(job);
          const title = escapeHtml(job.title);
          const company = escapeHtml(job.company || "Confidencial");
          const location = escapeHtml(
            job.location || getCountryConfig(job.country || category.country).name
          );
          const source = escapeHtml(job.source || "");
          return `<li><a href="${href}">${title}</a> — ${company} · ${location} · ${source}</li>`;
        })
        .join("\n");
      const emptyNotice = total === 0 ? "<p>No hay vacantes en esta categoría por ahora.</p>" : "";
      const overviewHtml = `<section data-category-overview aria-label="Resumen de las vacantes">
  <p>${escapeHtml(insights.intro)}</p>
  <dl>
    <div><dt>Empresas en la muestra</dt><dd>${insights.companyCount}</dd></div>
    <div><dt>Fuentes verificables</dt><dd>${insights.sources.length}</dd></div>
    <div><dt>Publicadas en 7 días</dt><dd>${escapeHtml(insights.freshLast7DaysLabel)}</dd></div>
  </dl>
  ${insights.sources.length > 0 ? `<p><strong>Fuentes:</strong> ${escapeHtml(insights.sources.join(", "))}.</p>` : ""}
  ${insights.modalities.length > 0 ? `<p><strong>Modalidades:</strong> ${escapeHtml(insights.modalities.map((item) => `${item.label} (${item.count})`).join(", "))}.</p>` : ""}
  ${insights.latestPublishedLabel ? `<p><strong>Última publicación visible:</strong> ${escapeHtml(insights.latestPublishedLabel)}.</p>` : ""}
  <nav aria-label="Explorar más empleos">${internalLinks.map((link) => `<a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a>`).join(" · ")}</nav>
</section>`;
      // Hub statistics from the same cached page (no extra query): every
      // number comes from `total` and the rows rendered below.
      const statsCopy = buildCategoryStatsCopy(category, insights);
      const statsHtml = statsCopy
        ? `<section data-category-stats aria-label="${escapeHtml(statsCopy.heading)}">
  <h2>${escapeHtml(statsCopy.heading)}</h2>
  <p>${escapeHtml(statsCopy.summary)}</p>
  ${statsCopy.companies.length > 0 ? `<h3>${escapeHtml(statsCopy.companiesHeading)}</h3><ul>${statsCopy.companies.map((item) => `<li>${escapeHtml(item)}</li>`).join("")}</ul>` : ""}
  ${statsCopy.roles.length > 0 ? `<h3>${escapeHtml(statsCopy.rolesHeading)}</h3><ul>${statsCopy.roles.map((role) => `<li><a href="${escapeHtml(role.href)}">${escapeHtml(role.label)}</a></li>`).join("")}</ul>` : ""}
  ${statsCopy.salary ? `<p>${escapeHtml(statsCopy.salary)}</p>` : ""}
  <p>${escapeHtml(statsCopy.basis)}</p>
</section>\n`
        : "";
      // adsense-readiness F4 (CX-6, SP-2): a paragraph of this hub against
      // the country, from the newest frozen edition (in memory, never a query).
      const hubComparison = buildHubComparison({
        category,
        total,
        jobs: page,
        national: latestMarketSnapshot(category.country)
      });
      // A city with its own report links to it from the comparison block.
      const hubCityReport = hubComparison ? cityReportLink(category) : null;
      const hubReportLink = hubCityReport ?? {
        href: MARKET_REPORT_INDEX_PATH,
        label: "Informe del mercado laboral"
      };
      const hubComparisonHtml = hubComparison
        ? `<section data-hub-comparison aria-label="Comparación con el país"><h2>Comparación con el país</h2><p>${escapeHtml(hubComparison)}</p><p><a href="${escapeHtml(hubReportLink.href)}">${escapeHtml(hubReportLink.label)}</a></p></section>\n`
        : "";
      const jobsHeading = page.length > 0 ? `<h2>${escapeHtml(sectionHeadings.jobs)}</h2>\n` : "";
      const relatedCitiesHtml =
        relatedCityLinks.length > 0
          ? `\n<section data-related-cities aria-label="${escapeHtml(sectionHeadings.relatedCities)}"><h2>${escapeHtml(sectionHeadings.relatedCities)}</h2><ul>${relatedCityLinks.map((link) => `<li><a href="${escapeHtml(link.href)}">${escapeHtml(link.label)}</a></li>`).join("")}</ul></section>`
          : "";
      // Cities may also surface unseen jobs from the last 72 hours,
      // with an explicit heading (ADR 0011). Other hubs use the local day.
      // peek() never waits on Postgres: a cold snapshot just omits the block
      // and loads in the background, so the hub's TTFB is unchanged.
      // Intent pages read «Nuevas hoy» from their own rows, already filtered
      // by their SQL (sorted newest first), so no other snapshot is needed.
      const recent = isIntent ? page.map(toRecentReadyJob) : peekRecentSeoReadyJobs();
      const excerptEnabled = thirdPartyExcerptEnabled();
      const newToday = buildNewTodayBlock(
        category,
        excerptEnabled ? recent?.filter((job) => !isExcludedFromGoogleIndex(job, true)) : recent,
        new Date(),
        category.kind === "ciudad" ? new Set(page.map((job) => job.jobId)) : undefined
      );
      const newTodayHtml = newToday
        ? `<section data-category-new-today aria-label="${escapeHtml(newToday.heading)}"><h2>${escapeHtml(newToday.heading)}</h2><ul>${newToday.links.map((link) => `<li><a href="${escapeHtml(link.path)}">${escapeHtml(link.title)}</a> — ${escapeHtml(link.company)} · ${escapeHtml(link.location)}</li>`).join("")}</ul></section>\n`
        : "";
      const intentAnswerHtml = intentAnswer
        ? `<section data-intent-answer aria-label="${escapeHtml(intentAnswer.heading)}">${renderIntentAnswerHtml(intentAnswer)}</section>\n`
        : "";
      const hubEnrichment = hubEnrichmentFor(pathname);
      const hubEnrichmentHtml = hubEnrichment
        ? `${renderHubEnrichmentHtml(hubEnrichment, buildLiveFactRows({ total, companyCount: insights.companyCount, salaryRange: insights.salaryRange, updatedLabel: insights.latestPublishedLabel }))}\n`
        : "";
      const hubIntentLinksHtml = renderHubIntentLinksHtml(hubIntentLinks);
      // adsense-readiness F3: 2–3 related guides (static tag mapping, no query).
      const hubGuides = relatedGuidesSnippet(
        getPublishedGuides(),
        guideTagsForHub(category),
        pathname,
        guideCountryOf(category.country)
      );
      const ssrSnippet = `<h1>${escapeHtml(meta.heading)}</h1>\n${intentAnswerHtml}${hubEnrichmentHtml}${emptyNotice}${overviewHtml}${newTodayHtml}${statsHtml}${hubComparisonHtml}${jobsHeading}<nav aria-label="Vacantes"><ul>\n${items}\n</ul></nav>${relatedCitiesHtml}${hubIntentLinksHtml}${hubGuides.html}${renderToolLinksHtml(category.country)}`;
      indexHtml = indexHtml.replace(
        '<div id="app"></div>',
        () => `<div id="app">${ssrSnippet}</div>`
      );
      if (hubGuides.head)
        indexHtml = indexHtml.replace("</head>", () => `${hubGuides.head}</head>`);

      // Same fix /dashboard already had (Fase 1, §5.4) applied here too —
      // CategoryLanding.tsx previously always re-fetched /api/jobs on
      // mount even though this response already has the real data,
      // discarding a perfectly good SSR page if that redundant client
      // fetch failed for ANY reason (rate limit, a network hiccup, a slow
      // response Google's crawler gave up waiting on). That's exactly how
      // a real, populated category page turns into a false "esta
      // categoría no existe" in front of a crawler that only ever sees
      // the final DOM — confirmed happening in production
      // (https://buscotrabajo.co/empleos/caracas showed "0 vacantes" +
      // soft-404 in Search Console's URL Inspection while the SSR route
      // itself was serving real data the whole time). Embedding it here
      // removes the redundant fetch's failure mode entirely for the
      // common case.
      const ssrCategoryPayload = escapeJsonForScriptTag({
        // A city × intent page carries both segments, so the Bogotá hub's
        // client never mistakes it for its own payload (and vice versa).
        slug: isIntent && category.city ? `${segments[0]}/${segments[1]}` : id,
        country: category.country,
        jobs: page,
        total,
        insights,
        ...(newToday ? { newToday } : {}),
        ...(hubComparison ? { comparison: hubComparison } : {}),
        ...(hubCityReport ? { comparisonReport: hubCityReport } : {}),
        ...(isIntent
          ? {
              intent: category.intent,
              indexable: isIntentIndexable(total),
              ...(intentAnswer ? { answer: intentAnswer } : {})
            }
          : {}),
        ...(hubIntentLinks.length > 0 ? { intentLinks: hubIntentLinks } : {})
      });
      indexHtml = indexHtml.replace(
        "</head>",
        () => `  <script>window.__SSR_CATEGORY__=${ssrCategoryPayload};</script>\n</head>`
      );

      // BreadcrumbList + ItemList (SEO Fase 6, seo-technical §1.7's flagged
      // gap: category pages carried no listing schema of their own). Built
      // from the exact same `meta`/`page` this branch already renders into
      // the visible <nav> above — no separate query, nothing that could
      // drift from what a visitor/crawler actually sees on the page.
      const categoryBreadcrumb = buildCategoryBreadcrumbList(meta, category);
      const categoryItemList = buildCategoryItemList(meta, page);
      const categoryFaqItems = [
        ...(intentAnswer ? intentFaqItems(intentAnswer) : []),
        ...(hubEnrichment ? hubVisibleFaqs(hubEnrichment) : [])
      ];
      indexHtml = indexHtml.replace(
        "</head>",
        () =>
          `  <script type="application/ld+json">${escapeJsonForScriptTag(categoryBreadcrumb)}</script>\n` +
          `  <script type="application/ld+json">${escapeJsonForScriptTag(categoryItemList)}</script>\n` +
          (categoryFaqItems.length > 0
            ? `  <script type="application/ld+json">${escapeJsonForScriptTag(faqPageJsonLd(categoryFaqItems))}</script>\n`
            : "") +
          `</head>`
      );

      indexHtml = indexHtml
        .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`)
        .replace(
          /<meta[^>]*name=["']description["'][^>]*>/,
          () => `<meta name="description" content="${escapeHtml(meta.description)}" />`
        )
        .replace(
          /<link[^>]*rel=["']canonical["'][^>]*>/,
          () => `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`
        );

      // Hreflang: role pages only ("rol"), never city pages. A role label
      // genuinely has two URLs — /empleos/<rol> (CO) and /ve/empleos/<rol>
      // (VE), see ResolvedCategory's comment — so they're real regional
      // alternates of each other, same situation as "/"/"/ve" (§5.7 riesgo
      // 1) and the /dashboard pair fixed above. A city page has no sibling
      // at all (buildCategoryPath's comment: "/empleos/caracas" is the only
      // URL for Caracas) — emitting a self-only hreflang set there would be
      // exactly what seo-hreflang flags as Critical (missing reciprocal),
      // so this must stay gated on kind === "rol".
      // Intent pages: reciprocal es-CO/es-VE only when both national pages
      // pass the guard; city × intent pages never (design D5).
      if (isIntent) {
        const intentHreflangTags = buildIntentHreflangTags(
          category,
          category.country === "VE"
            ? { CO: siblingTotal, VE: total }
            : { CO: total, VE: siblingTotal }
        );
        if (intentHreflangTags) {
          indexHtml = indexHtml.replace(
            /<link[^>]*rel=["']canonical["'][^>]*>/,
            (canonicalTag) => `${canonicalTag}\n${intentHreflangTags}`
          );
        }
      }
      if (category.kind === "rol") {
        const coRoleUrl = `${SITE_URL}${buildCategoryPath({ ...category, country: "CO" })}`;
        const veRoleUrl = `${SITE_URL}${buildCategoryPath({ ...category, country: "VE" })}`;
        const roleHreflangTags =
          `    <link rel="alternate" hreflang="es-CO" href="${coRoleUrl}" />\n` +
          `    <link rel="alternate" hreflang="es-VE" href="${veRoleUrl}" />\n` +
          `    <link rel="alternate" hreflang="x-default" href="${coRoleUrl}" />`;
        indexHtml = indexHtml.replace(
          /<link[^>]*rel=["']canonical["'][^>]*>/,
          (canonicalTag) => `${canonicalTag}\n${roleHreflangTags}`
        );
      }

      indexHtml = indexHtml
        .replace(
          /<meta[^>]*property=["']og:title["'][^>]*>/,
          () => `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
        )
        .replace(
          /<meta[^>]*property=["']og:description["'][^>]*>/,
          () => `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
        )
        .replace(
          /<meta[^>]*name=["']twitter:title["'][^>]*>/,
          () => `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
        )
        .replace(
          /<meta[^>]*name=["']twitter:description["'][^>]*>/,
          () => `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
        );

      // Empty category (0 real matches today): a valid 200, honest copy,
      // but noindex — same "thin content" mitigation docs/SEO-PLAN.md §6
      // already applies elsewhere, so an empty category never sits in
      // Google's index looking like a doorway page until it fills up.
      // Intent pages: the inventory guard (design D2) — below 10 Google-ready
      // jobs, a 200 with noindex,follow, out of the sitemap and unlinked.
      // adsense-readiness F4 (SP-2): plain city/role hubs follow the same
      // inventory guard as intent pages (below 10 jobs: noindex,follow).
      const categoryRobots =
        isIntent || isGuardedCity ? intentRobots(total) : staticHubRobots(total);
      if (categoryRobots) {
        indexHtml = indexHtml
          .replace(/<meta[^>]*name=["']robots["'][^>]*>/i, "")
          .replace("</head>", () => `  <meta name="robots" content="${categoryRobots}">\n</head>`);
      }
      if (isAdEligibleListing(total, categoryRobots)) indexHtml = markAdEligible(indexHtml);

      await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
      return;
    }

    const session = await verifySession(req);
    const tier = session?.tier || "free";
    // Single-row fetch (getJobById), not the full cached corpus — this route
    // only ever needs one job's body. The light corpus below is still loaded
    // for the same-company count, which never needs description/requirements
    // — AND to gate `job`: getJobById() reads straight off `jobs` by primary
    // key, which would also return a row DISTINCT ON collapsed as a
    // non-canonical duplicate of some other row's (title, company, location)
    // group (older/losing published_at). Serving that id 200 with a full
    // JobPosting would resurrect exactly the soft-404/near-duplicate class
    // §1.18 fixed — only an id that's still the canonical pick in `jobs`
    // (the same deduped view the sitemap/links are built from) may resolve.
    const job = await getJobById(id);

    if (!id || !job) {
      // SEO Fase 5 (docs/SEO-PLAN.md §5.6): distinguish "this id existed and
      // expired" (410 — a real, permanent removal Google should trust and
      // drop, not keep re-checking) from "this id never existed" (plain
      // 404). `id` is always a real UUID here — the category branch above
      // already intercepted any non-UUID segment — so this only ever
      // queries wasJobPurged() with a well-formed jobId. A row that already
      // expired (src/lib/job-freshness.ts) but awaits the next purge is the
      // same permanent removal, so it answers 410 too.
      // A job-board copy replaced by the company's official vacancy (ADR 0006
      // §10.7): 301 to the official page while it is live, so no indexed URL
      // breaks; 410 once the official version closed — never a 404.
      const superseded = id ? await getSupersedingTarget(id) : undefined;
      if (superseded?.target) {
        res.writeHead(301, { Location: buildJobPath(superseded.target) });
        res.end();
        return;
      }
      if (
        id &&
        (superseded ||
          (await wasJobArchived(id)) ||
          (await wasJobPurged(id)) ||
          (await isJobExpiredInPlace(id)))
      ) {
        res.writeHead(410, { "Content-Type": "text/html; charset=utf-8" });
        res.end(
          '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Vacante ya no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta vacante ya no está disponible</h1><p>Consulta otras ofertas activas.</p><p><a href="/dashboard">Ver vacantes activas</a></p></body></html>'
        );
        return;
      }

      res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Vacante no encontrada | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Vacante no encontrada</h1><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
      );
      return;
    }

    const [visible] = maskLockedFields([job], tier);

    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }

    if (!isPubliclyDescribable(visible)) {
      // <48h and the paywall is active for this caller — same info an
      // anonymous visitor already gets on the dashboard's PaywallCard, no
      // more. Deliberately not indexed: there isn't enough public data yet
      // to justify a page a crawler should rank, and it'll get a full page
      // once it ages past the lock window (or PAYWALL_ENABLED is off, as
      // it is today, in which case this branch never triggers).
      const title = `Vacante reservada para suscriptores Pro | BuscoTrabajo`;
      indexHtml = indexHtml
        .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(title)}</title>`)
        .replace(/<meta[^>]*name=["']robots["'][^>]*>/i, "")
        .replace("</head>", () => `  <meta name="robots" content="noindex">\n</head>`);
      await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
      return;
    }

    // Job SEO V2: USER_VISIBLE and GOOGLE_READY are separate. Every visible
    // job gets the same readable body with the source link in raw HTML; the
    // stored verdict of the shared gate (isGoogleEligiblePage) alone decides
    // robots and JobPosting — the same verdict the sitemap and the Indexing
    // API read, so the four consumers can never disagree. renderJobPageHtml()
    // applies it (and D1(b), off by default: adsense-readiness F2).
    // Link the page back into its city hub (docs/SEO-JOB-LINK-GRAPH-2026-10-29.md).
    // Related jobs come only from the hub's already-cached first page: a cold
    // cache yields none now and warms in the background, never adding a
    // Postgres round trip to this response. Ranked by role proximity to this
    // job (CX-5) and never past the freshness rule (CX-9).
    const cityHub = resolveJobCityHub(visible);
    const hubPage = cityHub
      ? peekCategoryHubPage({
          filters: cityHubFilters(cityHub),
          limit: CITY_HUB_PAGE_LIMIT,
          includeDetails: false
        })
      : undefined;
    const related = hubPage
      ? pickRelatedJobs(
          visible.jobId,
          liveListingJobs(maskLockedFields(hubPage.jobs, "free").filter(isPubliclyDescribable)),
          RELATED_JOBS_LIMIT,
          visible.title
        )
      : [];
    // B1: the employer's other vacancies, peeked like the hub above — never
    // a query this response waits for, never for a placeholder employer.
    const companyScope = companyJobsScope(visible);
    const companySnapshot = companyScope ? peekCompanyJobs(companyScope, res) : undefined;
    const companyJobs = buildCompanyJobsBlock(
      visible,
      companySnapshot && {
        total: companySnapshot.total,
        jobs: maskLockedFields(companySnapshot.jobs, "free")
      }
    );
    // Google blocks /api/jobs under robots.txt. Without this snapshot React
    // discarded a real SSR job and rendered a false "no longer available".
    // Only embed anonymous, already-public fields; authenticated clients refetch.
    // Preserve the public badges previously obtained by the detail API (B2:
    // now also in the raw HTML). One company lookup, never a corpus scan, and
    // only for anonymous visitors — a session's page is rebuilt by the API;
    // optional enrichment may fail without making an otherwise healthy
    // vacancy unavailable.
    const publicJob = session
      ? null
      : (await attachReputation([visible]).catch(() => [visible]))[0];
    // Ads only on the employer's own vacancy; a copy from another job
    // board is replicated content (adsense-readiness PP-4).
    // adsense-readiness F3: 2–3 related guides (static tag mapping, no query).
    const guides = relatedGuidesSnippet(
      getPublishedGuides(),
      guideTagsForJob({ modality: classifyModality(visible), country: visible.country }),
      pathname,
      guideCountryOf(visible.country)
    );
    indexHtml = renderJobPageHtml(indexHtml, {
      job: visible,
      publicJob,
      related,
      companyJobs,
      guides: { html: guides.html + renderToolLinksHtml(visible.country), head: guides.head }
    });

    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
    return;
  }

  // 7b-bis. GET /fuentes — a crawlable, self-canonical source-transparency
  // page. This route used to fall through to the generic SPA shell, so its
  // raw HTML inherited the homepage title/canonical and contained no H1 or
  // meaningful copy. Keep this content aligned with SourcesAndProblem.tsx
  // through the shared constants in sources-page.ts.
  if (pathname === SOURCES_PAGE_PATH && (method === "GET" || method === "HEAD")) {
    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }

    const sources = getSourcesPageSources("CO");
    const sourcesList = sources.map((source) => `<li>${escapeHtml(source)}</li>`).join("\n");
    const disclosures = SOURCES_PAGE_DISCLOSURES.map(
      (disclosure) => `<li>${escapeHtml(disclosure)}</li>`
    ).join("\n");
    const links = SOURCES_PAGE_LINKS.map(
      (link) => `<li><a href="${link.href}">${escapeHtml(link.label)}</a></li>`
    ).join("\n");
    const ssrSnippet =
      `<article data-sources-page>` +
      `<h1>${escapeHtml(SOURCES_PAGE_HEADING)}</h1>` +
      `<p>${escapeHtml(SOURCES_PAGE_INTRO)}</p>` +
      `<section><h2>Fuentes disponibles en Colombia</h2><ul>${sourcesList}</ul></section>` +
      `<section><h2>Qué significa que rastreamos una fuente</h2><ul>${disclosures}</ul></section>` +
      `<section><h2>${escapeHtml(SOURCES_PAGE_ORIGINS_HEADING)}</h2>${SOURCES_PAGE_ORIGINS.map((item) => `<p>${escapeHtml(item)}</p>`).join("")}</section>` +
      `<section><h2>${escapeHtml(SOURCES_PAGE_PROBLEMS_HEADING)}</h2>${SOURCES_PAGE_PROBLEMS.map((item) => `<h3>${escapeHtml(item.title)}</h3><p>${escapeHtml(item.description)}</p>`).join("")}</section>` +
      `<nav aria-label="Explorar BuscoTrabajo"><ul>${links}</ul></nav>` +
      `</article>`;
    indexHtml = indexHtml.replace(
      '<div id="app"></div>',
      () => `<div id="app">${ssrSnippet}</div>`
    );

    const canonicalUrl = `${SITE_URL}${SOURCES_PAGE_PATH}`;
    indexHtml = indexHtml
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(SOURCES_PAGE_TITLE)}</title>`)
      .replace(
        /<meta[^>]*name=["']description["'][^>]*>/,
        () => `<meta name="description" content="${escapeHtml(SOURCES_PAGE_DESCRIPTION)}" />`
      )
      .replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        () => `<link rel="canonical" href="${escapeHtml(canonicalUrl)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:title["'][^>]*>/,
        () => `<meta property="og:title" content="${escapeHtml(SOURCES_PAGE_TITLE)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:description["'][^>]*>/,
        () => `<meta property="og:description" content="${escapeHtml(SOURCES_PAGE_DESCRIPTION)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:title["'][^>]*>/,
        () => `<meta name="twitter:title" content="${escapeHtml(SOURCES_PAGE_TITLE)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:description["'][^>]*>/,
        () =>
          `<meta name="twitter:description" content="${escapeHtml(SOURCES_PAGE_DESCRIPTION)}" />`
      )
      .replace(
        "</head>",
        () => `  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />\n</head>`
      );

    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
    return;
  }

  const renderCompaniesDirectoryHtml = (
    templateHtml: string,
    options: {
      heading: string;
      title: string;
      description: string;
      canonicalUrl: string;
      companies: Array<{ company: string; count: number; logoUrl: string | null }>;
      total: number;
      requestCountry: string;
      onlyOfficial: boolean;
      hreflangTags?: string;
    }
  ): string => {
    const items = options.companies
      .map((c) => {
        const baseHref = buildCompanyPath(c.company, options.requestCountry);
        const href = options.onlyOfficial ? `${baseHref}?origen=oficial` : baseHref;
        return `<li><a href="${href}">${escapeHtml(c.company)}</a> — ${c.count} vacante${c.count === 1 ? "" : "s"}</li>`;
      })
      .join("\n");
    const navLabel = options.onlyOfficial ? "Empresas con portal oficial" : "Empresas";
    const ssrSnippet = `<h1>${escapeHtml(options.heading)}</h1>\n<nav aria-label="${navLabel}"><ul>\n${items}\n</ul></nav>`;
    let html = templateHtml.replace(
      '<div id="app"></div>',
      () => `<div id="app">${ssrSnippet}</div>`
    );

    const ssrCompaniesPayload = escapeJsonForScriptTag({
      companies: options.companies,
      total: options.total,
      hasMore: 48 < options.total,
      country: options.requestCountry,
      ...(options.onlyOfficial ? { onlyOfficial: true } : {})
    });
    html = html.replace(
      "</head>",
      () => `  <script>window.__SSR_COMPANIES__=${ssrCompaniesPayload};</script>\n</head>`
    );

    const companiesItemList = buildCompaniesItemList(
      options.heading,
      options.companies,
      options.requestCountry
    );
    html = html.replace(
      "</head>",
      () =>
        `  <script type="application/ld+json">${escapeJsonForScriptTag(companiesItemList)}</script>\n</head>`
    );

    html = html
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(options.title)}</title>`)
      .replace(
        /<meta[^>]*name=["']description["'][^>]*>/,
        () => `<meta name="description" content="${escapeHtml(options.description)}" />`
      )
      .replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        () => `<link rel="canonical" href="${escapeHtml(options.canonicalUrl)}" />`
      );

    if (options.hreflangTags) {
      html = html.replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        (canonicalTag) => `${canonicalTag}\n${options.hreflangTags}`
      );
    }

    html = html
      .replace(
        /<meta[^>]*property=["']og:title["'][^>]*>/,
        () => `<meta property="og:title" content="${escapeHtml(options.title)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:description["'][^>]*>/,
        () => `<meta property="og:description" content="${escapeHtml(options.description)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:title["'][^>]*>/,
        () => `<meta name="twitter:title" content="${escapeHtml(options.title)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:description["'][^>]*>/,
        () => `<meta name="twitter:description" content="${escapeHtml(options.description)}" />`
      );
    if (isAdEligibleListing(options.total, null)) html = markAdEligible(html);
    return html;
  };

  if (pathname.startsWith("/empresas-oficiales/") && method === "GET") {
    res.writeHead(404, { "Content-Type": "text/html; charset=utf-8" });
    res.end(
      '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Página no encontrada | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Página no encontrada</h1><p><a href="/empresas-oficiales">Ver empresas con portal oficial</a></p></body></html>'
    );
    return;
  }

  if (pathname === "/empresas-oficiales" && method === "GET") {
    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }
    const requestCountry = "CO";
    const countryConfig = getCountryConfig(requestCountry);
    const companyPage = await searchOfficialCompanies(
      "",
      requestCountry,
      48,
      0,
      Object.keys(COMPANY_LOGO_DOMAINS)
    );
    const companies = companyPage.companies.map((item) => ({
      ...item,
      logoUrl: getCompanyLogoUrl(item.company)
    }));
    const directoryMeta = officialCompaniesDirectoryMeta(countryConfig.name);
    const rendered = renderCompaniesDirectoryHtml(indexHtml, {
      heading: directoryMeta.heading,
      title: directoryMeta.title,
      description: directoryMeta.description,
      canonicalUrl: `${SITE_URL}/empresas-oficiales`,
      companies,
      total: companyPage.total,
      requestCountry,
      onlyOfficial: true
    });
    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, rendered);
    return;
  }

  // 7b-ter. GET /empresas, /ve/empresas (directory) and
  // /empresas/:slug, /ve/empresas/:slug (individual company) — same SSR
  // principle as /empleos/:id/:slug and the category branch above, applied
  // to a page type that was deliberately left CSR-only when it first
  // shipped (see docs/COMPANY-REPUTATION-PLAN.md §8: "sin SSR todavía —
  // es navegación de dashboard, no una fase SEO"). Confirmed live via the
  // real Search Console API (SEO-IMPROVEMENT-PLAN.md §1.15) that
  // `/empresas` was "unknown to Google" — this closes that gap the same
  // way §1.1 closed it for /dashboard.
  const isVeEmpresas = pathname === "/ve/empresas" || pathname.startsWith("/ve/empresas/");
  if (
    (pathname === "/empresas" || pathname.startsWith("/empresas/") || isVeEmpresas) &&
    method === "GET"
  ) {
    const basePath = isVeEmpresas ? pathname.slice(3) : pathname;
    const slug =
      basePath === "/empresas" ? null : basePath.slice("/empresas/".length).split("/")[0] || null;
    const requestCountry = isVeEmpresas ? "VE" : "CO";
    const countryConfig = getCountryConfig(requestCountry);

    // Search Console still sees historical source names under the employer
    // directory (notably /empresas/elempleo). A source is not an employer
    // profile, so consolidate these stable aliases into the transparent
    // /fuentes page instead of returning a thin 404 or fabricating a page.
    if (!isVeEmpresas && slug && SOURCE_DIRECTORY_SLUGS.has(slug)) {
      res.writeHead(301, { Location: SOURCES_PAGE_PATH });
      res.end();
      return;
    }

    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }

    if (!slug) {
      // Directory hub — same PAGE_SIZE the client's first paint already
      // uses (CompaniesDirectory.tsx), so the SSR payload matches what
      // the client would have fetched anyway instead of a different page.
      const companyPage = await searchActiveCompanies(
        "",
        requestCountry,
        48,
        0,
        Object.keys(COMPANY_LOGO_DOMAINS)
      );
      const companies = companyPage.companies.map((item) => ({
        ...item,
        logoUrl: getCompanyLogoUrl(item.company)
      }));
      const total = companyPage.total;
      const directoryMeta = companiesDirectoryMeta(countryConfig.name);
      const heading = directoryMeta.heading;
      const coEmpresasUrl = `${SITE_URL}/empresas`;
      const veEmpresasUrl = `${SITE_URL}/ve/empresas`;
      const empresasHreflangTags =
        `    <link rel="alternate" hreflang="es-CO" href="${coEmpresasUrl}" />\n` +
        `    <link rel="alternate" hreflang="es-VE" href="${veEmpresasUrl}" />\n` +
        `    <link rel="alternate" hreflang="x-default" href="${coEmpresasUrl}" />`;
      const rendered = renderCompaniesDirectoryHtml(indexHtml, {
        heading,
        title: directoryMeta.title,
        description: directoryMeta.description,
        canonicalUrl: `${SITE_URL}${isVeEmpresas ? "/ve" : ""}/empresas`,
        companies,
        total,
        requestCountry,
        onlyOfficial: false,
        hreflangTags: empresasHreflangTags
      });

      await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, rendered);
      return;
    }

    // Placeholder employers ("Confidencial", "Confidential Careers",
    // "Empresa Reservada") had indexable 200 pages because job cards linked
    // them. They name no company, so the URL is gone for good: 410 +
    // noindex, decided before any query (same contract as RETIRED_ROLE_SLUGS).
    if (isPlaceholderEmployer(slug.replace(/-/g, " "))) {
      res.writeHead(410, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Empresa no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta empresa no está disponible</h1><p>La fuente no publicó el nombre del empleador, así que no existe una página de empresa para estas vacantes.</p><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
      );
      return;
    }

    // Individual company page — exact same two-step resolution and
    // country-scoping rules as GET /api/companies/:slug (server.ts's own
    // API handler below), so SSR never disagrees with what the client
    // fetch would have shown.
    const companyPage = await loadCompanyPage(slug, requestCountry);
    if (companyPage.kind === "unknown") {
      await sendBody(
        req,
        res,
        404,
        { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
        renderCompanyNotFoundHtml(indexHtml, slug, requestCountry)
      );
      return;
    }
    if (companyPage.kind === "placeholder") {
      res.writeHead(410, { "Content-Type": "text/html; charset=utf-8" });
      res.end(
        '<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Empresa no disponible | BuscoTrabajo</title><meta name="robots" content="noindex"></head><body><h1>Esta empresa no está disponible</h1><p>La fuente no publicó el nombre del empleador, así que no existe una página de empresa para estas vacantes.</p><p><a href="/dashboard">Ver todas las vacantes</a></p></body></html>'
      );
      return;
    }
    // Every spelling of the employer ("accenture" and "accenture-colombia")
    // renders the same page under the directory's display name, and its
    // canonical URL points at that one slug.
    const companyView = companyPage.view;
    const companyName = companyView.displayName;
    const matched = { jobs: companyPage.jobs, total: companyPage.total };
    // A curated (resolveCompanyBySlug) company can resolve to a real name
    // that simply has no jobs in this country's scoped view — treated as
    // "not found here", never an empty-but-200 page, same rule the API
    // enforces (server.ts's /api/companies/:slug handler).
    if (matched.total === 0) {
      await sendBody(
        req,
        res,
        404,
        { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store" },
        renderCompanyNotFoundHtml(indexHtml, slug, requestCountry)
      );
      return;
    }
    // Never link a job in the visible SSR list that wouldn't also render
    // for the same anonymous visitor — same filter the sitemap/category
    // branches already apply.
    const listed = liveListingJobs(
      maskLockedFields(matched.jobs, "free").filter(isPubliclyDescribable)
    );
    // B2B M4 (dormant): same rule as the API handler; null changes nothing.
    const program = companyProgramFor(
      companyProgramSlug(companyName, requestCountry),
      requestCountry,
      listed.map((job) => job.jobId)
    );
    const page = withFeaturedFirst(listed, program?.featuredJobId);

    const reputation = companyView.reputation;
    const meta = buildCompanyMeta(companyName, matched.total, requestCountry);

    const reputationItems = reputation
      .map((r) => {
        // Same labels and "score null -> Certificación" rule as
        // ReputationBadges.tsx, from the shared reputation-labels.ts.
        return `<li>${escapeHtml(reputationLabel(r.source))}: ${escapeHtml(reputationScoreText(r))}${reputationReviewText(r)}</li>`;
      })
      .join("\n");
    const jobItems = page
      .map((job) => {
        const href = buildJobPath(job);
        const featured =
          program?.featuredJobId === job.jobId ? ` (${escapeHtml(FEATURED_LABEL)})` : "";
        return `<li><a href="${href}">${escapeHtml(job.title)}</a> — ${escapeHtml(job.location || countryConfig.name)}${featured}</li>`;
      })
      .join("\n");
    const companyEnrichment = hubEnrichmentFor(pathname);
    const companyEnrichmentHtml = companyEnrichment
      ? `${renderHubEnrichmentHtml(companyEnrichment, buildLiveFactRows({ total: matched.total, salaryRange: salaryRangeFromJobs(page), updatedLabel: latestPublishedLabel(page) }))}\n`
      : "";
    const insights = buildCompanyInsights(companyName, matched.total, page, requestCountry);
    const ssrSnippet =
      `<nav aria-label="Ruta"><a href="${companyDirectoryPath(requestCountry)}">Empresas</a></nav>\n` +
      `<h1>${escapeHtml(companyName)}</h1>\n` +
      companyEnrichmentHtml +
      (program?.verified ? `<p>${escapeHtml(VERIFIED_LABEL)}</p>\n` : "") +
      (reputationItems
        ? `<h2>Reputación de ${escapeHtml(companyName)}</h2>\n<ul aria-label="Reputación">\n${reputationItems}\n</ul>`
        : "") +
      (companyView.officialCareersUrl
        ? `<p><a href="${escapeHtml(companyView.officialCareersUrl)}" rel="nofollow noopener" target="_blank">Ver todas sus vacantes en su portal oficial</a></p>\n`
        : "") +
      `<h2>Vacantes activas de ${escapeHtml(companyName)}</h2>\n<nav aria-label="Vacantes"><ul>\n${jobItems}\n</ul></nav>` +
      renderCompanyInsightsHtml(insights);
    indexHtml = indexHtml.replace(
      '<div id="app"></div>',
      () => `<div id="app">${ssrSnippet}</div>`
    );

    const ssrCompanyPayload = escapeJsonForScriptTag({
      slug,
      country: requestCountry,
      companyName,
      logoUrl: companyView.logoUrl,
      reputation,
      officialCareersUrl: companyView.officialCareersUrl,
      jobs: page,
      total: matched.total,
      ...(program ? { program } : {})
    });
    indexHtml = indexHtml.replace(
      "</head>",
      () => `  <script>window.__SSR_COMPANY__=${ssrCompanyPayload};</script>\n</head>`
    );

    const organizationSchema = buildCompanyOrganizationSchema(companyName, meta, reputation);
    indexHtml = indexHtml.replace(
      "</head>",
      () =>
        `  <script type="application/ld+json">${escapeJsonForScriptTag(organizationSchema)}</script>\n` +
        (companyEnrichment
          ? `  <script type="application/ld+json">${escapeJsonForScriptTag(faqPageJsonLd(hubVisibleFaqs(companyEnrichment)))}</script>\n`
          : "") +
        `  <script type="application/ld+json">${escapeJsonForScriptTag(buildCompanyBreadcrumbList(companyName, requestCountry))}</script>\n</head>`
    );

    indexHtml = indexHtml
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(meta.title)}</title>`)
      .replace(
        /<meta[^>]*name=["']description["'][^>]*>/,
        () => `<meta name="description" content="${escapeHtml(meta.description)}" />`
      )
      .replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        () => `<link rel="canonical" href="${escapeHtml(meta.canonicalUrl)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:title["'][^>]*>/,
        () => `<meta property="og:title" content="${escapeHtml(meta.title)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:description["'][^>]*>/,
        () => `<meta property="og:description" content="${escapeHtml(meta.description)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:title["'][^>]*>/,
        () => `<meta name="twitter:title" content="${escapeHtml(meta.title)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:description["'][^>]*>/,
        () => `<meta name="twitter:description" content="${escapeHtml(meta.description)}" />`
      );
    if (isAdEligibleListing(matched.total, null)) indexHtml = markAdEligible(indexHtml);

    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
    return;
  }

  // 7c. GET /dashboard and /ve/dashboard — same SSR principle as
  // /empleos/:id/:slug above, applied to the dashboard itself. Confirmed via
  // Search Console (2026-07) that Google's own rendered snapshot of this
  // page showed "0 de 0 vacantes": the real listings only ever existed
  // behind the browser's fetch() to /api/jobs, and whatever rendering
  // budget Googlebot allotted ran out before that fetch resolved. This
  // injects the same first page /api/jobs would return directly into the
  // HTML, so a crawler sees real vacancies immediately regardless of
  // JS/API timing. React still owns the interactive experience —
  // createRoot().render() (not hydrateRoot) replaces this markup the
  // instant the bundle executes, so a real visitor sees at most a brief
  // flash of it, never a mismatch warning.
  const isVeDashboard = pathname === "/ve/dashboard";
  if ((pathname === "/dashboard" || isVeDashboard) && method === "GET") {
    // SEO fix (2026-08-04): this branch used to only ever handle the
    // unprefixed "/dashboard" (Colombia) — "/ve/dashboard" fell through to
    // the generic SPA static-file fallback further down, which serves
    // index.html completely unmodified. That meant Googlebot's first,
    // non-JS pass on /ve/dashboard saw Colombia's <title> and a
    // canonical of "https://buscotrabajo.co/" — telling Google to treat
    // Venezuela's own dashboard as a duplicate of the homepage instead of
    // indexing it, until Dashboard.tsx's usePageMeta() effect corrected it
    // client-side. Extending this branch (same head-tag-rewrite pattern
    // job/category pages already use, filtered by the real country) closes
    // that gap the same way it was already closed for /dashboard's job
    // list content in the original session.
    const country = isVeDashboard ? "VE" : "CO";
    const countryConfig = getCountryConfig(country);

    // Note on tier: verifySession() reads the Authorization header, which a
    // plain page navigation never carries (only the client's own later
    // fetch() calls attach it) — so `tier` here is always "free" regardless
    // of who's actually visiting. That's fine for the crawler-facing
    // markup below (a crawler is anonymous anyway) and is exactly why the
    // embedded JSON further down is only ever consumed client-side for an
    // anonymous, default-filter first load — see Dashboard.tsx's comment
    // where it reads window.__SSR_JOBS__. A real Pro session always
    // re-fetches for real once its token resolves, same as it already did
    // before this change.
    const session = await verifySession(req);
    const tier = session?.tier || "free";
    const result = await getJobsPage({
      filters: { country },
      limit: 24,
      offset: 0,
      includeDetails: true
    });
    const visibleJobs = maskLockedFields(result.jobs, tier);
    // Filtered by the real requested country — without this the embedded
    // window.__SSR_JOBS__ payload would mix both countries, which
    // Dashboard.tsx's SSR shortcut would then trust verbatim on first
    // paint — exactly the CO/VE mixing this app's country separation
    // exists to prevent.
    // Reputation attached here too (not just /api/jobs) so the very first
    // anonymous paint — which reads window.__SSR_JOBS__ below instead of
    // re-fetching /api/jobs, see Dashboard.tsx — can show it immediately
    // if that first page's selected job happens to have it.
    const firstPage = await attachReputation(visibleJobs);
    const total = result.total;
    const hasMore = total > firstPage.length;

    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }

    // Locked jobs (isLocked, only possible if PAYWALL_ENABLED is ever
    // turned back on) never had company/location/url unmasked — no link to
    // build, so they're skipped here entirely rather than linked with
    // placeholder data. The JSON embed below keeps them (with nulled
    // fields, same as /api/jobs) since the client already knows how to
    // render PaywallCard for those.
    const items = firstPage
      .filter((job) => isPubliclyDescribable(job))
      .map((job) => {
        const href = buildJobPath(job);
        const title = escapeHtml(job.title);
        const company = escapeHtml(job.company || "Confidencial");
        const location = escapeHtml(job.location || countryConfig.name);
        const source = escapeHtml(job.source || "");
        return `<li><a href="${href}">${title}</a> — ${company} · ${location} · ${source}</li>`;
      })
      .join("\n");

    // <h1> added alongside the existing nav (2026-08-04 fix, see comment
    // above) — the baseline drift capture (Fase 2) showed this page's raw
    // HTML had zero heading elements. Real per-country text, mirrored
    // verbatim by Dashboard.tsx's own sr-only <h1> so the DOM never
    // disagrees with itself once React replaces this markup.
    const dashboardHeading = `Vacantes de Empleo en ${countryConfig.name}`;
    const ssrSnippet = `<h1>${escapeHtml(dashboardHeading)}</h1>\n<nav aria-label="Vacantes recientes"><ul>\n${items}\n</ul></nav>`;
    indexHtml = indexHtml.replace(
      '<div id="app"></div>',
      () => `<div id="app">${ssrSnippet}</div>`
    );

    // Head tags: same real facts Dashboard.tsx's usePageMeta() already
    // computes and applies client-side post-hydration (src/lib/use-page-
    // meta.ts) — this just makes them true in the raw HTML too, instead of
    // only after JS runs.
    const dashboardTitle = `Vacantes de Empleo en ${countryConfig.name} | BuscoTrabajo`;
    const dashboardDescriptionText = dashboardDescription(country, countryConfig.name);
    const dashboardCanonical = `${SITE_URL}${pathname}`;
    indexHtml = indexHtml
      .replace(/<title>[\s\S]*?<\/title>/, () => `<title>${escapeHtml(dashboardTitle)}</title>`)
      .replace(
        /<meta[^>]*name=["']description["'][^>]*>/,
        () => `<meta name="description" content="${escapeHtml(dashboardDescriptionText)}" />`
      )
      .replace(
        /<link[^>]*rel=["']canonical["'][^>]*>/,
        () => `<link rel="canonical" href="${escapeHtml(dashboardCanonical)}" />`
      );

    // Self + reciprocal + x-default hreflang — same trio "/" and "/ve"
    // already carry (§5.7 riesgo 1). Needed here specifically because this
    // change just gave "/ve/dashboard" its own self-canonical for the first
    // time (it used to canonicalize to "/", so it never competed with
    // "/dashboard" for ranking); without this pair Google would see two
    // near-duplicate, both-self-canonical pages with nothing declaring them
    // as regional alternates of each other — trading the old duplicate-
    // content problem for a new one instead of fixing it.
    const dashboardHreflangTags =
      `    <link rel="alternate" hreflang="es-CO" href="${SITE_URL}/dashboard" />\n` +
      `    <link rel="alternate" hreflang="es-VE" href="${SITE_URL}/ve/dashboard" />\n` +
      `    <link rel="alternate" hreflang="x-default" href="${SITE_URL}/dashboard" />`;
    indexHtml = indexHtml.replace(
      /<link[^>]*rel=["']canonical["'][^>]*>/,
      (canonicalTag) => `${canonicalTag}\n${dashboardHreflangTags}`
    );

    indexHtml = indexHtml
      .replace(
        /<meta property="og:locale" content="[^"]*" \/>/,
        () => `<meta property="og:locale" content="${country === "VE" ? "es_VE" : "es_CO"}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:title["'][^>]*>/,
        () => `<meta property="og:title" content="${escapeHtml(dashboardTitle)}" />`
      )
      .replace(
        /<meta[^>]*property=["']og:description["'][^>]*>/,
        () => `<meta property="og:description" content="${escapeHtml(dashboardDescriptionText)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:title["'][^>]*>/,
        () => `<meta name="twitter:title" content="${escapeHtml(dashboardTitle)}" />`
      )
      .replace(
        /<meta[^>]*name=["']twitter:description["'][^>]*>/,
        () =>
          `<meta name="twitter:description" content="${escapeHtml(dashboardDescriptionText)}" />`
      );

    // Lets the client skip its own redundant first fetch to /api/jobs when
    // nothing (auth, filters) has changed what it would ask for — see the
    // safety notes above and in Dashboard.tsx. escapeJsonForScriptTag (not
    // plain JSON.stringify) matters here for the same reason it does on
    // the /empleos/ route: job titles are scraped, untrusted text.
    // `country` stamped alongside the jobs so the client's gate
    // (Dashboard.tsx) can check "is this payload for the country I'm
    // actually mounted at" directly, instead of inferring it from which
    // exact-match route served the response — a visitor whose stored
    // country preference differs from the URL they first hit can still
    // land on this component with a different `country` than the request
    // that embedded this script tag (see Dashboard.tsx's comment), so the
    // payload has to describe itself rather than be trusted by pathname.
    const ssrJobsPayload = escapeJsonForScriptTag({ jobs: firstPage, total, hasMore, country });
    indexHtml = indexHtml.replace(
      "</head>",
      () => `  <script>window.__SSR_JOBS__=${ssrJobsPayload};</script>\n</head>`
    );

    await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8" }, indexHtml);
    return;
  }

  // 7d. Sitemap (SEO Fase 2, ver docs/SEO-PLAN.md). /sitemap.xml — the URL
  // robots.txt already points at — is now an index instead of a flat list,
  // referencing the static marketing pages (unchanged, still the source
  // file at static/sitemap.xml) and a dynamic one for every job. All three
  // routes intercept ahead of the static-file fallback below, which would
  // otherwise just serve the old flat public/sitemap.xml verbatim (it still
  // exists on disk — this only changes what's served at that URL).
  if (pathname === "/sitemap.xml" && method === "GET") {
    const xml = buildSitemapIndexXml([
      "https://buscotrabajo.co/sitemap-pages.xml",
      "https://buscotrabajo.co/sitemap-jobs.xml",
      "https://buscotrabajo.co/sitemap-jobs-recent.xml",
      "https://buscotrabajo.co/sitemap-categories.xml",
      ...(companySitemapEnabled() ? ["https://buscotrabajo.co/sitemap-companies.xml"] : []),
      ...guidesSitemapEntries(getPublishedGuides())
    ]);
    await sendBody(req, res, 200, { "Content-Type": "application/xml; charset=utf-8" }, xml);
    return;
  }

  if (pathname === "/sitemap-pages.xml" && method === "GET") {
    // The static marketing-page list itself didn't change — just serving
    // the already-built file (public/sitemap.xml, copied verbatim from
    // static/sitemap.xml at build time) under its new URL instead of
    // duplicating that list here.
    let staticSitemap: string;
    try {
      staticSitemap = fs.readFileSync(path.join(PUBLIC_DIR, "sitemap.xml"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }
    // F4: the market reports, only once an edition exists (an empty index
    // is thin) and never with REPORTS_ENABLED=false.
    const extraEntries = [
      ...marketReportSitemapEntries(
        marketReportsEnabled(),
        getMarketEditions("CO").map((edition) => edition.period),
        getMarketCityFiles()
      ),
      ...partnerSitemapEntries()
    ];
    if (extraEntries.length > 0) {
      staticSitemap = staticSitemap.replace(
        "</urlset>",
        () =>
          `${extraEntries.map((entry) => `  <url>\n    <loc>${SITE_URL}${entry}</loc>\n  </url>`).join("\n")}\n</urlset>`
      );
    }
    await sendBody(
      req,
      res,
      200,
      { "Content-Type": "application/xml; charset=utf-8" },
      staticSitemap
    );
    return;
  }

  if (pathname === "/sitemap-jobs.xml" && method === "GET") {
    // Always the public (tier: "free") view, same as any anonymous
    // crawler — a sitemap has no session to resolve a real tier from
    // anyway, and it must never list a page (see isPubliclyDescribable
    // inside buildJobsSitemapXml) it wouldn't also show that visitor.
    const sendLastGoodSitemap = async (): Promise<boolean> => {
      if (lastGoodJobsSitemap === null) return false;
      if (Date.now() - lastGoodJobsSitemapAt > MAX_STALE_SITEMAP_AGE_MS) {
        lastGoodJobsSitemap = null;
        return false;
      }
      await sendBody(
        req,
        res,
        200,
        {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": STALE_SITEMAP_CACHE_CONTROL
        },
        lastGoodJobsSitemap
      );
      return true;
    };

    if (activeSitemapStreams >= MAX_CONCURRENT_SITEMAP_STREAMS) {
      if (await sendLastGoodSitemap()) return;
      res.writeHead(503, {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "30",
        "Cache-Control": "no-store"
      });
      res.end("Sitemap temporalmente ocupado; intenta de nuevo en unos segundos.");
      return;
    }

    activeSitemapStreams += 1;
    const controller = new AbortController();
    let headersStarted = false;
    const abort = () => controller.abort();
    const timeout = setTimeout(abort, SITEMAP_MAX_DURATION_MS);
    req.once("aborted", abort);
    res.once("close", abort);
    // Compact the fallback copy without retaining up to 50,000 XML string
    // trees. The client still receives each entry with backpressure.
    const blocks: Buffer[] = [];
    const pending: string[] = [];
    const flushBlock = () => {
      if (!pending.length) return;
      blocks.push(Buffer.from(pending.join(""), "utf8"));
      pending.length = 0;
    };
    const write = async (chunk: string) => {
      pending.push(chunk);
      if (pending.length >= 250) flushBlock();
      await writeWithBackpressure(res, chunk, controller.signal);
    };
    try {
      let wroteEntry = false;
      const excerptEnabled = thirdPartyExcerptEnabled();
      await streamCanonicalSitemapJobs({
        signal: controller.signal,
        limit: 50_000,
        batchSize: 250,
        statementTimeoutMs: 10_000,
        onReady: async () => {
          res.writeHead(200, {
            "Content-Type": "application/xml; charset=utf-8"
          });
          headersStarted = true;
          await write(JOBS_SITEMAP_HEADER);
        },
        onJob: async (job) => {
          // D1(b), off by default: a third-party copy shown as an excerpt is noindex.
          if (isExcludedFromGoogleIndex(job, excerptEnabled)) return;
          const [visibleJob] = maskLockedFields([job], "free");
          const entry = buildJobSitemapEntry({
            ...visibleJob,
            contentUpdatedAt: job.contentUpdatedAt
          });
          if (!entry) return;
          await write(`${wroteEntry ? "\n" : ""}${entry}`);
          wroteEntry = true;
        }
      });
      await write(JOBS_SITEMAP_FOOTER);
      res.end();
      flushBlock();
      lastGoodJobsSitemap = Buffer.concat(blocks);
      lastGoodJobsSitemapAt = Date.now();
    } catch (error) {
      if (error instanceof SitemapStreamAbortedError || controller.signal.aborted) {
        if (!res.writableEnded) res.destroy();
      } else if (!headersStarted) {
        console.error("[sitemap-jobs] No se pudo iniciar el stream:", error);
        if (await sendLastGoodSitemap()) return;
        res.writeHead(503, {
          "Content-Type": "text/plain; charset=utf-8",
          "Retry-After": "60",
          "Cache-Control": "no-store"
        });
        res.end("Sitemap temporalmente no disponible.");
      } else {
        console.error("[sitemap-jobs] El stream falló después de iniciar la respuesta:", error);
        res.destroy();
      }
    } finally {
      clearTimeout(timeout);
      req.off("aborted", abort);
      res.off("close", abort);
      activeSitemapStreams -= 1;
    }
    return;
  }

  // SEO Fase B: Google-ready jobs published in the last 72 h. A subset of
  // sitemap-jobs.xml with the same <loc>/<lastmod> (test:seo checks it), so a
  // crawler that re-reads this small file often finds new jobs sooner. Served
  // from the shared 10-minute snapshot (src/lib/recent-jobs.ts); a failed cold
  // read is a 503 no-store, never a truncated 200.
  if (pathname === "/sitemap-jobs-recent.xml" && method === "GET") {
    let recent: Awaited<ReturnType<typeof getRecentSeoReadyJobs>>;
    try {
      recent = await getRecentSeoReadyJobs();
    } catch (error) {
      console.error(
        "[sitemap-jobs-recent] No se pudo leer:",
        error instanceof Error ? error.message : "error"
      );
      res.writeHead(503, {
        "Content-Type": "text/plain; charset=utf-8",
        "Retry-After": "60",
        "Cache-Control": "no-store"
      });
      res.end("Sitemap temporalmente no disponible.");
      return;
    }
    const excerptEnabled = thirdPartyExcerptEnabled();
    const entries = recent
      .filter((job) => !isExcludedFromGoogleIndex(job, excerptEnabled))
      .map((job) => buildJobSitemapEntry(job))
      .filter((entry): entry is string => entry !== null);
    await sendBody(
      req,
      res,
      200,
      { "Content-Type": "application/xml; charset=utf-8" },
      `${JOBS_SITEMAP_HEADER}${entries.join("\n")}${JOBS_SITEMAP_FOOTER}`
    );
    return;
  }

  if (pathname === "/sitemap-categories.xml" && method === "GET") {
    // Static taxonomy (CITY_OPTIONS + DEFAULT_ROLES_200), plus the intent
    // pages that pass the inventory guard right now (ADR 0012). Their counts
    // are awaited from the intent cache, never peeked: a cold start must not
    // publish a sitemap without them that Cloudflare then keeps. A failed
    // count is a 503 no-store, never a 200 missing URLs.
    let xml: string;
    if (intentPagesEnabled()) {
      try {
        // One count at a time: a cold intent query takes 0.9–2 s in
        // production (validation.md §2) and the pool has 5 connections, so
        // five at once would make dashboard and job requests queue behind
        // the sitemap. Googlebot waits for a sitemap; visitors don't.
        // seo-intent-wave2 (SIW-033): with ~10 pages, the totals the keeper
        // already loaded are reused, and only the unknown ones are queried.
        const indexable = await collectIndexableIntents(
          listIntentCategories(),
          (intent) => knownIntentTotal(intentFilters(intent), CITY_HUB_PAGE_LIMIT),
          async (intent) => (await getIntentPage(intentFilters(intent), CITY_HUB_PAGE_LIMIT)).total
        );
        // Guarded city hubs and the /empleos index pages (ADR 0014): same
        // rule, known total first, otherwise one count at a time.
        const coverage = empleosCoverageEnabled();
        const guardedCities = coverage
          ? await collectIndexableIntents(
              listGuardedCityHubs(),
              (hub) => knownIntentTotal(cityHubFilters(hub), CITY_HUB_PAGE_LIMIT),
              async (hub) => (await getIntentPage(cityHubFilters(hub), CITY_HUB_PAGE_LIMIT)).total
            )
          : [];
        xml = buildCategoriesSitemapXml({
          intents: indexable,
          guardedCities,
          indexPaths: coverage ? ["/empleos", "/ve/empleos"] : [],
          knownTotal: knownHubTotalFromEditions
        });
      } catch {
        res.writeHead(503, {
          "Content-Type": "text/plain; charset=utf-8",
          "Cache-Control": "no-store",
          "Retry-After": "60"
        });
        res.end("Sitemap temporalmente no disponible");
        return;
      }
    } else {
      xml = buildCategoriesSitemapXml({ knownTotal: knownHubTotalFromEditions });
    }
    await sendBody(req, res, 200, { "Content-Type": "application/xml; charset=utf-8" }, xml);
    return;
  }

  if (pathname === "/sitemap-companies.xml" && method === "GET" && companySitemapEnabled()) {
    // Company pages with enough live vacancies (company-page-content). One
    // country at a time: the pool has 5 connections and visitors come first.
    // A failed query is a 503 no-store, never a 200 missing URLs.
    try {
      const prioritized = Object.keys(COMPANY_LOGO_DOMAINS);
      const CO = await getSitemapCompanies("CO", COMPANY_SITEMAP_MIN_JOBS, prioritized);
      const VE = await getSitemapCompanies("VE", COMPANY_SITEMAP_MIN_JOBS, prioritized);
      await sendBody(
        req,
        res,
        200,
        { "Content-Type": "application/xml; charset=utf-8" },
        buildCompaniesSitemapXml(companySitemapUrls({ CO, VE }))
      );
    } catch {
      res.writeHead(503, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
        "Retry-After": "60"
      });
      res.end("Sitemap temporalmente no disponible");
    }
    return;
  }

  // 5b. Home ("/" and "/ve") — SEO Fase 9 (docs/SEO-PLAN.md §9.3/§5.7 risk 1).
  // Neither route had server-side head injection before this: both served
  // the exact same static index.html, which (a) hardcoded the Colombia
  // canonical on "/ve" too — telling Google "/ve" is a duplicate to
  // consolidate into "/", the opposite of what's wanted — and (b) had no
  // hreflang linking the two regional variants at all. This only rewrites
  // <head> tags (title/description/og/canonical/hreflang); it does not
  // attempt full SSR of the landing content (§5.7 risk 2, still open).
  if ((pathname === "/" || pathname === "/ve") && (method === "GET" || method === "HEAD")) {
    const isVe = pathname === "/ve";
    const homeContent = getHomeContent(isVe ? "VE" : "CO");
    if (wantsMarkdown(req.headers.accept)) {
      await sendBody(
        req,
        res,
        200,
        {
          "Content-Type": "text/markdown; charset=utf-8",
          "Cache-Control": "private, no-store",
          Vary: "Accept",
          Link: DISCOVERY_LINKS
        },
        renderContentMarkdown(homeContent)
      );
      return;
    }
    let indexHtml: string;
    try {
      indexHtml = fs.readFileSync(path.join(PUBLIC_DIR, "index.html"), "utf-8");
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
      return;
    }

    // SEO fix (2026-08-04): this route only ever rewrote <head> tags (the
    // §5.7 "no SSR for the landing" risk docs/SEO-PLAN.md already flags as
    // known/deferred) — <div id="app"> stayed completely empty until
    // HeroDemo.tsx mounted, so the baseline drift capture (Fase 2) showed
    // zero heading elements on both "/" and "/ve". This does not attempt
    // the full landing SSR that risk defers — only the same real <h1> text
    // HeroDemo.tsx already renders client-side, verbatim, so raw HTML and
    // post-hydration DOM never disagree.
    indexHtml = injectPublicContent(indexHtml, homeContent);

    // Real page instead of that snippet when the server render succeeds
    // (src/server/home-ssr.tsx): same H1 text, plus every section the
    // visitor sees, and index.tsx hydrates it instead of replacing it — no
    // unstyled flash, and LCP is the server-painted node. The seed lets the
    // client's first render match the HTML exactly. On failure the snippet
    // above stays, exactly as before.
    const ssr = await renderHomeSsr(isVe ? "VE" : "CO", !isMobileRequest(req));
    if (ssr) {
      const snippetDiv = `<div id="app">${renderContentHtml(homeContent)}</div>`;
      if (indexHtml.includes(snippetDiv)) {
        indexHtml = indexHtml
          .replace(snippetDiv, () => `<div id="app" data-ssr="home">${ssr.html}</div>`)
          // The page is already painted from this HTML; the app bundle only
          // hydrates it. Low fetch priority keeps it out of the way of the
          // CSS and the first paint on slow phones.
          .replace(
            /<script type="module" crossorigin src="/g,
            '<script type="module" fetchpriority="low" crossorigin src="'
          )
          .replace(
            /<link rel="modulepreload" crossorigin href="/g,
            '<link rel="modulepreload" fetchpriority="low" crossorigin href="'
          )
          .replace(
            "</head>",
            () =>
              `  <script>window.__SSR_HOME__=${escapeJsonForScriptTag(ssr.seed)};</script>\n</head>`
          );
      }
    }

    const selfUrl = isVe ? `${SITE_URL}/ve` : `${SITE_URL}/`;
    indexHtml = indexHtml.replace(
      /<link[^>]*rel=["']canonical["'][^>]*>/,
      () => `<link rel="canonical" href="${escapeHtml(selfUrl)}" />`
    );

    // Self + reciprocal + x-default — the three checks seo-hreflang (the
    // claude-seo skill this session cross-referenced) flags first: a
    // missing self-referencing tag or a one-directional pair (A→B without
    // B→A) are both "Critical" there. x-default points at "/" (Colombia)
    // since it's this site's original/primary market, not a country guess.
    const hreflangTags =
      `    <link rel="alternate" hreflang="es-CO" href="${SITE_URL}/" />\n` +
      `    <link rel="alternate" hreflang="es-VE" href="${SITE_URL}/ve" />\n` +
      `    <link rel="alternate" hreflang="x-default" href="${SITE_URL}/" />`;
    indexHtml = indexHtml.replace(
      /<link[^>]*rel=["']canonical["'][^>]*>/,
      (canonicalTag) => `${canonicalTag}\n${hreflangTags}`
    );

    // The homepage's desktop LCP is its dashboard screenshot
    // (HomeLanding.tsx), which the client-rendered page would otherwise
    // only request after the JS bundle runs. Wide screens only: phones
    // never render that art.
    indexHtml = indexHtml.replace(
      "</head>",
      () =>
        `    <link rel="preload" as="image" href="/home/dash-desktop.webp" imagesrcset="/home/dash-desktop-960.webp 960w, /home/dash-desktop.webp 1600w" imagesizes="680px" type="image/webp" media="(min-width: 768px)" fetchpriority="high" />\n</head>`
    );

    if (isVe) {
      // Real, already-established facts only (AGENTS.md #5): VE's own
      // source list (SOURCES_BY_COUNTRY.VE — 7 sources, not CO's 10; no
      // Elempleo/Magneto/Workana coverage for Venezuela today), never a
      // find-and-replace of the Colombia copy. Without this, Googlebot's
      // first (non-JS) look at "/ve" saw a title/description that literally
      // said "Colombia" — a content-parity problem, not just a linking one.
      // injectPublicContent() already applied Venezuela's shared canonical
      // title and description. Only the Open Graph locale differs here —
      // keeping one content model prevents SSR and React from drifting.
      indexHtml = indexHtml.replace(
        /<meta property="og:locale" content="[^"]*" \/>/,
        () => `<meta property="og:locale" content="es_VE" />`
      );
    }
    // The home is our own copy (intro, how it works, city discovery).
    indexHtml = markAdEligible(indexHtml);

    await sendBody(
      req,
      res,
      200,
      {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        // Layout (desktop art or not) is chosen from Sec-CH-UA-Mobile / UA.
        Vary: "Accept, User-Agent, Sec-CH-UA-Mobile",
        Link: DISCOVERY_LINKS
      },
      indexHtml
    );
    return;
  }

  // /tiktok — short link for the TikTok bio and videos (Fase A/F): lands on
  // the homepage tagged with utm_*, so GA4 and the signup's first touch
  // stop counting TikTok as Direct. A 302 (the target may change), never
  // indexed and absent from every sitemap.
  if (pathname === "/tiktok" && (method === "GET" || method === "HEAD")) {
    res.writeHead(302, {
      Location: TIKTOK_SHORT_LINK_TARGET,
      "Cache-Control": "no-store",
      "X-Robots-Tag": "noindex, nofollow"
    });
    res.end();
    return;
  }

  // /pricing sells the Pro plans, which unlock nothing while the paywall is
  // off (job-repository.ts gives every tier every job). Send old links and
  // bookmarks home instead of to a live checkout for an empty plan. Same
  // flag as the client route, so turning the paywall back on restores the
  // page; the bounded max-age keeps browsers from pinning the 301 forever.
  if (pathname === "/pricing" && !PAYWALL_ENABLED && (method === "GET" || method === "HEAD")) {
    res.writeHead(301, { Location: "/", "Cache-Control": "public, max-age=3600" });
    res.end();
    return;
  }

  // 6. Static Files (HTML, CSS, JS) + SPA fallback. Any path without a file
  // extension is a client-side route (/dashboard, /pricing, /legal/terminos,
  // etc.) — those must serve index.html so React Router can mount and take
  // over, otherwise a refresh or direct link on any non-"/" route 404s.
  const hasFileExtension = path.extname(pathname) !== "";
  if (!hasFileExtension && !SPA_ROUTES.has(pathname)) {
    const markdown = wantsMarkdown(req.headers.accept);
    await sendBody(
      req,
      res,
      404,
      {
        "Content-Type": markdown ? "text/markdown; charset=utf-8" : "text/html; charset=utf-8",
        "Cache-Control": "private, no-store",
        Vary: "Accept"
      },
      markdown ? NOT_FOUND_MARKDOWN : NOT_FOUND_HTML
    );
    return;
  }

  // Client-rendered routes with no SSR body of their own (/como-funciona,
  // /preguntas, /legal/*, sign-in/account pages): they used to ship the
  // homepage's <title>, description and canonical="/" — every one of them
  // declared itself a duplicate of the home. Inject their own head (and H1
  // where they have one) from the same registry the React pages read.
  const routeMeta = !hasFileExtension ? ROUTE_META[pathname] : undefined;
  if (routeMeta && (method === "GET" || method === "HEAD")) {
    try {
      const indexHtml = (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString(
        "utf-8"
      );
      await sendBody(
        req,
        res,
        200,
        {
          "Content-Type": "text/html; charset=utf-8",
          "Cache-Control": "private, no-store",
          Vary: "Accept"
        },
        injectRouteMeta(
          indexHtml,
          pathname,
          pathname === "/opiniones"
            ? { ...routeMeta, sections: await opinionsPageSections() }
            : pathname === "/preguntas"
              ? { ...withServerText(pathname, routeMeta), extraJsonLd: [buildFaqPageJsonLd("CO")] }
              : withServerText(pathname, routeMeta)
        )
      );
    } catch {
      res.writeHead(500, { "Content-Type": "text/plain" });
      res.end("Server Error: build not found");
    }
    return;
  }

  const filePath = path.join(PUBLIC_DIR, hasFileExtension ? pathname : "index.html");

  const ext = path.extname(filePath);
  const mimeTypes: Record<string, string> = {
    ".html": "text/html",
    ".css": "text/css",
    ".js": "application/javascript",
    ".json": "application/json",
    ".png": "image/png",
    ".svg": "image/svg+xml",
    // sitemap.xml was falling back to text/plain (the default below), which
    // is exactly the kind of thing Search Console's sitemap validator
    // rejects as "invalid" — robots.txt is correctly text/plain already.
    ".xml": "application/xml",
    ".txt": "text/plain",
    // Homepage images (static/home/). Without these they fell through to
    // text/plain, which browsers may refuse to render as an image.
    ".webp": "image/webp",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".ico": "image/x-icon",
    // Self-hosted web fonts (static/fonts/).
    ".woff2": "font/woff2"
  };

  const contentType = mimeTypes[ext] || "text/plain";

  try {
    const content = await readStaticFile(filePath);
    await sendBody(
      req,
      res,
      200,
      { "Content-Type": contentType },
      content,
      pathname.startsWith("/assets/") ? filePath : undefined
    );
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code;
    // A missing or unreadable file must never inherit the year-long
    // `immutable` header set above for /assets/ and /fonts/. During a deploy
    // the old instance answers 404 to the new build's hashed CSS; with that
    // header the 404 stayed in browsers and in Cloudflare for a year, and the
    // page rendered without styles (/empleos, 2026-11-11).
    if (code === "ENOENT") {
      res.writeHead(404, { "Content-Type": "text/html", "Cache-Control": "no-store" });
      res.end("<h1>404 Not Found</h1>");
    } else {
      res.writeHead(500, { "Cache-Control": "no-store" });
      res.end(`Server Error: ${code || "UNKNOWN"}`);
    }
  }
}

async function warmDashboardFirstPages(): Promise<void> {
  const startedAt = Date.now();
  for (const country of ["CO", "VE"] as const) {
    await getJobsPage({
      filters: { country },
      limit: 24,
      offset: 0,
      includeDetails: true
    });
  }
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      event: "dashboard_cache_warmed",
      durationMs: Date.now() - startedAt,
      countries: ["CO", "VE"]
    })
  );
}

// Render only routes production traffic to a new instance after it starts
// listening. Warm the two public dashboard projections first so the first
// visitor after a deploy (or an edge cache MISS) does not pay for the full
// canonical DISTINCT/COUNT query. Tests use disposable databases and do not
// need this production readiness step.
if (!process.env.JOB_RADAR_TEST_MODE) {
  const warmup = warmDashboardFirstPages();
  const timeout = new Promise<"timeout">((resolve) => {
    const timer = setTimeout(() => resolve("timeout"), 20_000);
    timer.unref();
  });
  const outcome = await Promise.race([
    warmup.then(() => "ready" as const).catch(() => "failed" as const),
    timeout
  ]);
  if (outcome === "timeout") {
    console.warn("[dashboard-cache] Warmup exceeded 20 seconds; starting while it finishes.");
    void warmup.catch(() => {
      console.warn("[dashboard-cache] Warmup failed; the first request will retry normally.");
    });
  } else if (outcome === "failed") {
    console.warn("[dashboard-cache] Warmup failed; the first request will retry normally.");
  }

  // SEO Fase B: load the recent Google-ready snapshot AFTER the dashboard
  // warmup (never competing with it) and before listening, so the first hub
  // requests only peek() it instead of racing its query. Bounded to 5 s; on
  // timeout or failure the hubs simply omit «Nuevas hoy» until it loads.
  if (outcome === "ready") {
    const recentStartedAt = Date.now();
    const recentOutcome = await Promise.race([
      getRecentSeoReadyJobs()
        .then((jobs) => jobs.length)
        .catch(() => "failed" as const),
      new Promise<"timeout">((resolve) => setTimeout(() => resolve("timeout"), 5_000).unref())
    ]);
    console.log(
      JSON.stringify({
        ts: new Date().toISOString(),
        event: "recent_ready_cache_warmed",
        durationMs: Date.now() - recentStartedAt,
        outcome: typeof recentOutcome === "number" ? "ready" : recentOutcome,
        jobs: typeof recentOutcome === "number" ? recentOutcome : null
      })
    );
  }
}

/**
 * Data of the /empleos index page (ADR 0014). The jobs and the total are the
 * dashboard's first page of the country: the same cache entry the startup
 * warmup fills, so this adds no query of its own. Links to guarded pages use
 * their last known totals only (never a query here).
 */
async function loadEmpleosIndexPayload(country: EmpleosIndexCountry): Promise<EmpleosIndexPayload> {
  let total: number | null = null;
  let jobs: EmpleosIndexPayload["jobs"] = [];
  try {
    const firstPage = await getJobsPage({
      filters: { country },
      limit: 24,
      offset: 0,
      includeDetails: true
    });
    total = firstPage.total;
    jobs = liveListingJobs(maskLockedFields(firstPage.jobs, "free"))
      .filter(isPubliclyDescribable)
      .slice(0, EMPLEOS_INDEX_JOB_LIMIT)
      .map((job) => toEmpleosIndexJob(job, country));
  } catch {
    console.warn("[empleos-index] Jobs unavailable; serving the page with links only.");
  }
  const knownTotal = (category: ResolvedCategory): number | undefined =>
    category.kind === "intencion"
      ? intentPagesEnabled()
        ? knownIntentTotal(intentFilters(category), CITY_HUB_PAGE_LIMIT)
        : undefined
      : knownIntentTotal(cityHubFilters(category), CITY_HUB_PAGE_LIMIT);
  return { country, total, jobs, sections: buildEmpleosIndexSections(country, knownTotal) };
}

// City hubs only READ the intent totals (knownIntentTotal), on purpose: a hub
// that started intent queries got slower (cold Caracas 44 → 84 ms). So after a
// restart a hub had no «Búsquedas populares» links until something else loaded
// the totals (an intent-page visit or the sitemap); on 2026-11-07 the Bogotá
// hub lacked its /empleos/bogota/sin-experiencia link right after the deploy.
// This keeper loads them off the request path: once, 60 s after listening, then
// every 3 h. That is inside the totals' ~6 h validity, so the links never lapse.
// It runs the intent queries serially (same as the sitemap: the pool is small).
// It does ~5 queries per run, served from Postgres's cache (0 disk reads,
// seo-intent-pages validation.md §2).
const INTENT_TOTALS_FIRST_RUN_MS = 60_000;
const ENTRY_LEVEL_WARMUP_MS = 5_000;
const INTENT_TOTALS_INTERVAL_MS = 3 * 60 * 60_000;

async function refreshIntentTotals(): Promise<void> {
  if (!intentPagesEnabled()) return;
  for (const intent of listIntentCategories()) {
    try {
      await getIntentPage(intentFilters(intent), CITY_HUB_PAGE_LIMIT);
    } catch {
      console.warn("[intent-totals] Refresh failed; hubs keep their last known links.");
      return;
    }
  }
  // Guarded city hubs (ADR 0014): /empleos links them and the sitemap lists
  // them from these totals, so they are kept the same way.
  if (!empleosCoverageEnabled()) return;
  for (const hub of listGuardedCityHubs()) {
    try {
      await getIntentPage(cityHubFilters(hub), CITY_HUB_PAGE_LIMIT);
    } catch {
      console.warn(
        "[intent-totals] Guarded city refresh failed; /empleos keeps its last known links."
      );
      return;
    }
  }
}

// B2B M2: in-memory counts, flushed with one batched upsert every 5 minutes.
// Counts since the last flush are lost on a restart/deploy (accepted: no
// shutdown hook, so a deploy never waits on the database).
const employerStatsBuffer = new StatsBuffer();
const employerStatsFlusher = createStatsFlusher({
  buffer: employerStatsBuffer,
  fetchJobs: fetchStatsJobs,
  upsert: upsertStatsRows
});

function startEmployerStatsFlusher(): void {
  if (!employerStatsEnabled()) return;
  // Only the isolated test suite may shorten the interval.
  const testInterval =
    process.env.NODE_ENV === "test" ? Number(process.env.EMPLOYER_STATS_FLUSH_MS) : NaN;
  const interval =
    Number.isFinite(testInterval) && testInterval >= 500 ? testInterval : STATS_FLUSH_INTERVAL_MS;
  setInterval(() => void employerStatsFlusher.flush(), interval).unref();
}

// Plain hubs of a country with no fresh market snapshot (today: VE) have no
// count for the sitemap guard until someone opens them, and that in-memory
// total is lost on every deploy. Without this keeper a small VE hub went
// back into sitemap-categories.xml while serving noindex,follow. One count
// at a time with a pause (the pool has 5 connections and dashboard latency
// is protected), never through the hub cache, every 3 h (totals live ~6 h).
const HUB_TOTALS_FIRST_RUN_MS = 5 * 60_000;
const HUB_TOTALS_PAUSE_MS = 500;

function staticHubsWithoutSnapshot(): ResolvedCategory[] {
  const hubs: ResolvedCategory[] = [];
  for (const country of ["CO", "VE"] as const) {
    const snapshot = latestMarketSnapshot(country);
    if (snapshot && Date.now() - Date.parse(snapshot.cutoff) <= MARKET_SITEMAP_MAX_AGE_MS) continue;
    const cities =
      country === "CO"
        ? CITY_OPTIONS.filter((label) => label !== "Remoto")
        : getCountryConfig("VE").cities;
    hubs.push(...cities.map((label) => ({ kind: "ciudad" as const, label, country })));
    hubs.push(...DEFAULT_ROLES_200.map((label) => ({ kind: "rol" as const, label, country })));
  }
  return hubs;
}

async function refreshStaticHubTotals(): Promise<void> {
  for (const hub of staticHubsWithoutSnapshot()) {
    try {
      await refreshCategoryHubTotal(staticHubPageOptions(hub));
    } catch {
      console.warn("[hub-totals] Refresh failed; the sitemap keeps the last known totals.");
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, HUB_TOTALS_PAUSE_MS).unref());
  }
}

function startHubTotalsKeeper(): void {
  setTimeout(() => {
    void refreshStaticHubTotals();
    setInterval(() => void refreshStaticHubTotals(), INTENT_TOTALS_INTERVAL_MS).unref();
  }, HUB_TOTALS_FIRST_RUN_MS).unref();
}

function startIntentTotalsKeeper(): void {
  setTimeout(() => {
    void refreshIntentTotals();
    setInterval(() => void refreshIntentTotals(), INTENT_TOTALS_INTERVAL_MS).unref();
  }, INTENT_TOTALS_FIRST_RUN_MS).unref();
}

// adsense-readiness F4 (SP-2): a static hub's count in the newest frozen
// edition decides whether the sitemap lists it. An edition older than this
// is ignored (every hub stays listed, as before), so a stale month never
// keeps a hub that grew past the guard out of the sitemap for long.
const MARKET_SITEMAP_MAX_AGE_MS = 45 * 24 * 60 * 60_000;

/**
 * The first-page options of a plain city/role hub. One definition for the
 * hub route and the sitemap's known-total lookup: the cache key is built
 * from these exact filters, so any drift would silently never match.
 */
function staticHubPageOptions(category: ResolvedCategory): {
  filters: JobFilterParams;
  limit: number;
  includeDetails: false;
} {
  const filters: JobFilterParams =
    category.kind === "ciudad"
      ? cityHubFilters(category)
      : { roles: [category.label], country: category.country };
  return { filters, limit: CITY_HUB_PAGE_LIMIT, includeDetails: false };
}

/**
 * Sitemap guard for plain hubs: the total the hub page itself last served
 * or that startHubTotalsKeeper() counted (it is what decides the page's
 * robots; never a query here). When neither is known, the fresh market
 * snapshot's count; when that is missing too, the hub stays listed.
 * Before this, a hub of a country with no snapshot (VE roles such as
 * /ve/empleos/cuidadora-de-adultos-mayores) stayed in sitemap-categories.xml
 * while its page said noindex,follow (Search Console: «Excluida por una
 * etiqueta noindex» on a submitted URL).
 */
function knownHubTotalFromEditions(category: ResolvedCategory): number | undefined {
  const snapshot = latestMarketSnapshot(category.country);
  const fromSnapshot =
    snapshot && Date.now() - Date.parse(snapshot.cutoff) <= MARKET_SITEMAP_MAX_AGE_MS
      ? knownStaticHubTotal(snapshot, category)
      : undefined;
  return knownCategoryHubTotal(staticHubPageOptions(category)) ?? fromSnapshot;
}

/** The newest city report of a Colombian city hub, when that city has one. */
function cityReportLink(category: ResolvedCategory): { href: string; label: string } | null {
  if (category.kind !== "ciudad" || category.country !== "CO" || !marketReportsEnabled())
    return null;
  const latest = getMarketCityFiles()[0];
  const slug = marketCitySlug(category.label);
  const city = latest?.cities.find((entry) => entry.slug === slug);
  if (!latest || !city) return null;
  return {
    href: marketCityEditionPath(city.slug, latest.period),
    label: `Informe de ${city.label} de ${marketPeriodLabel(latest.period)}`
  };
}

// F4 market report pages. Only the Colombia report exists. Everything comes
// from the frozen editions in memory; nothing here reaches the database.
async function handleMarketReportRoute(
  req: http.IncomingMessage,
  res: http.ServerResponse,
  pathname: string,
  method: string
): Promise<boolean> {
  const isApi = pathname.startsWith("/api/informes");
  const route = parseMarketReportPath(isApi ? pathname.slice("/api".length) : pathname);
  if (!route) return false;
  if (method !== "GET" && (isApi || method !== "HEAD")) return false;
  const notFound = async () => {
    if (isApi) {
      res.writeHead(404, { "Content-Type": "application/json; charset=utf-8" });
      res.end(JSON.stringify({ error: "Informe no encontrado." }));
      return;
    }
    await sendBody(req, res, 404, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", Vary: "Accept" }, NOT_FOUND_HTML);
  };
  if (!marketReportsEnabled()) {
    await notFound();
    return true;
  }
  const editions = getMarketEditions("CO");
  const periods = editions.map((edition) => edition.period);
  let content: PublicContent | null = null;
  let noindex = false;
  let jsonLd: Record<string, unknown>[] = [];
  if (route.kind === "latest") {
    if (!editions[0]) {
      await notFound();
      return true;
    }
    res.writeHead(302, {
      Location: marketEditionPath(editions[0].period),
      "Cache-Control": "public, max-age=300"
    });
    res.end();
    return true;
  }
  if (route.kind === "index") {
    content = buildMarketReportIndexContent(
      editions[0] ?? null,
      periods,
      getMarketCityFiles()[0] ?? null
    );
    // An index with no edition yet is a 200 for the footer link, but thin:
    // noindex and out of the sitemap until the first edition exists.
    noindex = editions.length === 0;
    // Structured data only once the index is indexable (first edition exists).
    if (!noindex)
      jsonLd = [
        marketReportIndexJsonLd(periods, SITE_ORIGIN),
        marketReportBreadcrumbJsonLd(null, SITE_ORIGIN)
      ];
  } else if (route.kind === "city") {
    const cityFiles = getMarketCityFiles();
    const file = cityFiles.find((entry) => entry.period === route.period);
    const city = file?.cities.find((entry) => entry.slug === route.slug);
    if (file && city) {
      content = buildMarketCityReportContent(
        file,
        city,
        previousCityReport(cityFiles, city.slug, file.period),
        periods
      );
      jsonLd = [
        ...marketCityReportJsonLd(file, city, SITE_ORIGIN),
        marketCityBreadcrumbJsonLd(file, city, SITE_ORIGIN)
      ];
    }
  } else {
    const snapshot = editions.find((edition) => edition.period === route.period);
    if (snapshot) {
      content = buildMarketReportContent(
        snapshot,
        previousEdition(editions, snapshot.period),
        periods
      );
      jsonLd = [
        ...marketReportJsonLd(snapshot, SITE_ORIGIN),
        marketReportBreadcrumbJsonLd(snapshot.period, SITE_ORIGIN)
      ];
    }
  }
  if (!content) {
    await notFound();
    return true;
  }
  if (isApi) {
    await sendBody(
      req,
      res,
      200,
      { "Content-Type": "application/json; charset=utf-8" },
      JSON.stringify({ content, noindex })
    );
    return true;
  }
  if (wantsMarkdown(req.headers.accept)) {
    // Same as "/" and PUBLIC_PAGES: the edge ignores Vary: Accept, so the
    // Markdown variant must never be cached under the HTML URL.
    await sendBody(
      req,
      res,
      200,
      {
        "Content-Type": "text/markdown; charset=utf-8",
        "Cache-Control": "private, no-store",
        Vary: "Accept",
        Link: DISCOVERY_LINKS
      },
      renderContentMarkdown(content)
    );
    return true;
  }
  let html: string;
  try {
    html = injectPublicContent(
      (await readStaticFile(path.join(PUBLIC_DIR, "index.html"))).toString("utf8"),
      content
    );
  } catch {
    res.writeHead(500, { "Content-Type": "text/plain" });
    res.end("Server Error: build not found");
    return true;
  }
  html = html.replace(
    "</head>",
    () =>
      (noindex ? `  <meta name="robots" content="noindex,follow">\n` : "") +
      jsonLd
        .map(
          (data) =>
            `  <script type="application/ld+json">${escapeJsonForScriptTag(data)}</script>\n`
        )
        .join("") +
      `  <script>window.__SSR_REPORT__=${escapeJsonForScriptTag({ pathname, content, noindex })};</script>\n</head>`
  );
  await sendBody(req, res, 200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store", Vary: "Accept" }, html);
  return true;
}

server.listen(PORT, () => {
  startIntentTotalsKeeper();
  // After the dashboard warmup and before the keepers: "sin experiencia"
  // searches (job-repository.ts entryLevelCache). A failure only means the
  // first such search loads it.
  setTimeout(
    () =>
      void warmEntryLevelSnapshot().catch(() => console.warn("[entry-level-cache] Warmup failed.")),
    ENTRY_LEVEL_WARMUP_MS
  ).unref();
  startHubTotalsKeeper();
  startEmployerStatsFlusher();
  startPartnerApi();
  console.log(`\n==================================================`);
  console.log(`🚀 JOB RADAR DASHBOARD RUNNING AT: http://localhost:${PORT}`);
  console.log(`==================================================\n`);
  console.log(
    "ℹ️  El scraping corre fuera de este proceso (GitHub Actions, scripts/run-scrape-tick.ts) — el servidor web nunca scrapea."
  );
});

// An intent page's own rows, in the shape buildNewTodayBlock() reads (ADR
// 0012: «Nuevas hoy» of an intent page comes from its already-filtered rows).
function toRecentReadyJob(job: Job): RecentReadyJob {
  return {
    jobId: job.jobId,
    title: job.title,
    company: job.company ?? null,
    location: job.location ?? null,
    url: job.url ?? null,
    country: job.country ?? null,
    publishedAt: job.publishedAt ?? "",
    isLocked: Boolean((job as { isLocked?: boolean }).isLocked),
    contentUpdatedAt: null
  };
}
