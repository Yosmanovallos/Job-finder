const ACQUISITION_STORAGE_KEY = "bt_acquisition_v1";

const UTM_KEYS = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term"] as const;

type UtmKey = (typeof UTM_KEYS)[number];
export type AcquisitionParams = Partial<Record<UtmKey, string>>;

export type AnalyticsEventMap = {
  sign_up: { method: "email" | "google" };
  login: { method: "email" | "google" };
  onboarding_complete: { role_count: number; skipped: boolean };
  apply_gate_open: JobAnalyticsParams;
  outbound_apply: JobAnalyticsParams;
  share: JobAnalyticsParams & { method: "whatsapp" };
  search: { search_id: string; search_term: string };
  search_results: { search_id: string; search_term: string; results_count: number; filters_active: string; modality: string; has_suggestion: boolean };
  select_job: JobAnalyticsParams & { position: number };
  view_job: Omit<JobAnalyticsParams, "surface"> & { surface: "job_page" };
  employer_contact_click: { surface: "employers_page" };
  employer_lead_submit: { interest: string };
  page_view: {
    page_path: string;
    page_location: string;
    page_title: string;
  };
};

export interface JobAnalyticsParams {
  job_id: string;
  job_source: string;
  surface: "dashboard_card" | "dashboard_detail" | "job_page" | "apply_gate" | "post_signup";
  // Public facts of the posting (docs/ANALYTICS-FUNNEL.md): which employer
  // and which city a view or outbound click was for. "unknown" when the
  // posting is locked or the field is empty. Never anything about the user.
  job_company?: string;
  job_city?: string;
}

declare global {
  interface Window {
    dataLayer?: unknown[];
    gtag?: (...args: unknown[]) => void;
  }
}

function cleanCampaignValue(value: string | null): string | undefined {
  if (!value) return undefined;
  const cleaned = Array.from(value)
    .filter((character) => {
      const code = character.charCodeAt(0);
      return code > 31 && code !== 127;
    })
    .join("")
    .trim()
    .slice(0, 100);
  return cleaned || undefined;
}

export function parseAcquisition(search: string): AcquisitionParams {
  const params = new URLSearchParams(search);
  const acquisition: AcquisitionParams = {};
  for (const key of UTM_KEYS) {
    const value = cleanCampaignValue(params.get(key));
    if (value) acquisition[key] = value;
  }
  return acquisition;
}

function readStoredAcquisition(): AcquisitionParams {
  if (typeof window === "undefined") return {};
  try {
    const raw = window.sessionStorage.getItem(ACQUISITION_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const acquisition: AcquisitionParams = {};
    for (const key of UTM_KEYS) {
      const value = typeof parsed[key] === "string" ? cleanCampaignValue(parsed[key]) : undefined;
      if (value) acquisition[key] = value;
    }
    return acquisition;
  } catch {
    return {};
  }
}

export function captureAcquisition(search?: string): AcquisitionParams {
  if (typeof window === "undefined") return {};
  const current = parseAcquisition(search ?? window.location.search);
  if (Object.keys(current).length === 0) return readStoredAcquisition();
  try {
    window.sessionStorage.setItem(ACQUISITION_STORAGE_KEY, JSON.stringify(current));
  } catch {
    // Analytics must never break navigation when storage is unavailable.
  }
  return current;
}

export function sanitizeAnalyticsPath(pathname: string): string {
  const withoutQuery = pathname.split(/[?#]/, 1)[0] || "/";
  return withoutQuery.startsWith("/") ? withoutQuery : "/";
}

/** Hosts allowed to send hits. The same check is inlined in index.html. */
export const GA4_PRODUCTION_HOSTS = ["buscotrabajo.co", "www.buscotrabajo.co"] as const;

export function isGa4ProductionHost(hostname: string): boolean {
  const host = hostname.trim().toLowerCase().replace(/\.$/, "");
  return (GA4_PRODUCTION_HOSTS as readonly string[]).includes(host);
}

/** /auth/callback redirects before the deferred gtag.js loader can run. */
export function shouldLoadGa4Immediately(pathname: string): boolean {
  return sanitizeAnalyticsPath(pathname) === "/auth/callback";
}

// ---- First-party employer counters (B2B M2, src/lib/employer-stats.ts) ----
// A same-origin beacon with the posting id only (or a company slug); the
// server counts it only when EMPLOYER_STATS_ENABLED is on and stores
// aggregates, never anything about the visitor. Fire-and-forget: a failure
// never affects the page.
const STATS_JOB_METRIC: Record<string, "job_view" | "outbound_apply"> = {
  view_job: "job_view",
  select_job: "job_view",
  outbound_apply: "outbound_apply"
};
const STATS_UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Once per posting/page and metric per tab: re-renders, auth resolving
// after the first paint, or clicking the same card again must not inflate
// a number an employer will see.
const sentStatsBeacons = new Set<string>();

export function resetStatsBeaconsForTest(): void {
  sentStatsBeacons.clear();
}

/** Sends the beacon once per key and tab; returns whether it went out. */
export function sendStatsBeacon(body: Record<string, string>): boolean {
  const key = Object.values(body).join("|");
  if (sentStatsBeacons.has(key)) return false;
  sentStatsBeacons.add(key);
  try {
    if (typeof navigator === "undefined" || typeof navigator.sendBeacon !== "function") return false;
    // A plain string goes as text/plain, a CORS-safelisted type sendBeacon
    // always accepts; the server checks Sec-Fetch-Site for cross-site use.
    return navigator.sendBeacon("/api/metrics", JSON.stringify(body));
  } catch {
    return false; // Counting is best-effort.
  }
}

/** Beacon body for a GA4 job event, or null when it isn't one we count. */
export function statsBeaconFor(name: string, params: Record<string, unknown>): Record<string, string> | null {
  const metric = STATS_JOB_METRIC[name];
  const jobId = typeof params.job_id === "string" ? params.job_id : "";
  return metric && STATS_UUID.test(jobId) ? { m: metric, j: jobId.toLowerCase() } : null;
}

export function trackCompanyPageView(slug: string, country: "CO" | "VE"): void {
  if (typeof window === "undefined" || !slug) return;
  sendStatsBeacon({ m: "company_page_view", c: slug, k: country });
}

function dispatch(name: string, params: Record<string, unknown>): void {
  if (typeof window === "undefined") return;
  if (typeof window.gtag === "function") {
    window.gtag("event", name, params);
    return;
  }
  window.dataLayer = window.dataLayer || [];
  window.dataLayer.push(["event", name, params]);
}

// ---- Search funnel (docs/ANALYTICS-SEARCH-EVENTS.md) ----
// One search_id per completed dashboard search; select_job, apply_gate_open
// and outbound_apply carry it while it is fresh, so GA4 can build the
// search → result click → outbound funnel without any personal data.
const SEARCH_CONTEXT_TTL_MS = 30 * 60 * 1000;
let searchContext: { id: string; at: number } | null = null;
const SEARCH_LINKED_EVENTS = new Set(["select_job", "apply_gate_open", "outbound_apply"]);

export function startSearchContext(now = Date.now()): string {
  const id = `${now.toString(36)}${Math.random().toString(36).slice(2, 8)}`;
  searchContext = { id, at: now };
  return id;
}

export function clearSearchContext(): void {
  searchContext = null;
}

export function currentSearchId(now = Date.now()): string | undefined {
  return searchContext && now - searchContext.at < SEARCH_CONTEXT_TTL_MS ? searchContext.id : undefined;
}

// The dashboard refetches 350 ms after the last keystroke, so a person
// typing "auxiliar" slowly produced search events for "a", "au", "aux"...
// The search/search_results pair is held until the query has stayed put for
// SEARCH_SETTLE_MS, and is sent at once if the person acts on the results
// (select_job, apply_gate_open, outbound_apply) or leaves the page.
export const SEARCH_SETTLE_MS = 2000;
let pendingSearch: { timer: ReturnType<typeof setTimeout>; emit: () => void } | null = null;

export function scheduleSettledSearch(emit: () => void, delayMs = SEARCH_SETTLE_MS): void {
  cancelPendingSearch();
  const entry = {
    emit,
    timer: setTimeout(() => {
      if (pendingSearch === entry) pendingSearch = null;
      emit();
    }, delayMs)
  };
  pendingSearch = entry;
}

export function flushPendingSearch(): void {
  const entry = pendingSearch;
  if (!entry) return;
  pendingSearch = null;
  clearTimeout(entry.timer);
  entry.emit();
}

export function cancelPendingSearch(): void {
  if (pendingSearch) clearTimeout(pendingSearch.timer);
  pendingSearch = null;
}

/**
 * The search term as GA4 may store it: lowercase, no e-mail-like tokens, no
 * URLs, no run of 5+ digits (phones, IDs), at most 100 characters.
 */
export function sanitizeSearchTerm(raw: string): string {
  return raw
    .normalize("NFKC")
    .toLowerCase()
    // Replace ASCII controls while retaining the existing handling of C1 characters.
    .replace(/\p{Cc}/gu, (character) => character.charCodeAt(0) < 128 ? " " : character)
    .split(/\s+/)
    .filter((token) => token && !token.includes("@") && !/^(https?:|www\.)/.test(token))
    .join(" ")
    .replace(/[+(]?\d[\d\s().-]*\d/g, (run) => ((run.match(/\d/g) || []).length >= 5 ? " " : run))
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 100);
}

export function trackEvent<Name extends keyof AnalyticsEventMap>(
  name: Name,
  params: AnalyticsEventMap[Name]
): void {
  if (typeof window === "undefined") return;
  const pagePath = sanitizeAnalyticsPath(window.location.pathname);
  const linked = SEARCH_LINKED_EVENTS.has(name);
  // The search that led here goes out before the click it led to.
  if (linked) flushPendingSearch();
  const searchId = linked ? currentSearchId() : undefined;
  dispatch(name, {
    ...captureAcquisition(),
    page_path: pagePath,
    ...(searchId ? { search_id: searchId } : {}),
    ...params,
    // beacon survives the redirect that follows a confirmed signup or login.
    ...(shouldLoadGa4Immediately(pagePath) ? { transport_type: "beacon" } : {})
  });
  const beacon = statsBeaconFor(name, params as Record<string, unknown>);
  if (beacon) sendStatsBeacon(beacon);
}

export function trackPageView(pathname: string, title = document.title): void {
  if (typeof window === "undefined") return;
  const pagePath = sanitizeAnalyticsPath(pathname);
  trackEvent("page_view", {
    page_path: pagePath,
    page_location: `${window.location.origin}${pagePath}`,
    page_title: title
  });
}

/**
 * A public job field as a GA4 dimension value: no control characters,
 * no e-mail-like tokens, collapsed spaces, at most `max` characters,
 * "unknown" when nothing is left.
 */
export function cleanJobDimension(raw: unknown, max = 100): string {
  if (typeof raw !== "string") return "unknown";
  const cleaned = raw
    .normalize("NFKC")
    .replace(/\p{Cc}/gu, " ")
    .split(/\s+/)
    .filter((token) => token && !token.includes("@"))
    .join(" ")
    .trim()
    .slice(0, max)
    .trim();
  return cleaned || "unknown";
}

/** "Bogotá, D.C., Colombia" -> "Bogotá"; "Remoto" -> "Remoto". */
export function jobCityDimension(location: unknown): string {
  if (typeof location !== "string") return "unknown";
  return cleanJobDimension(location.split(/[,|;(]/, 1)[0], 60);
}

export function jobAnalyticsParams(
  job: { jobId?: string; source?: string; company?: string | null; location?: string | null },
  surface: JobAnalyticsParams["surface"]
): JobAnalyticsParams {
  return {
    job_id: String(job.jobId || "unknown").slice(0, 100),
    job_source: String(job.source || "unknown").slice(0, 100),
    job_company: cleanJobDimension(job.company),
    job_city: jobCityDimension(job.location),
    surface
  };
}
