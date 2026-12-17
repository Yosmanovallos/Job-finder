import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { useNavigate, useSearchParams, useLocation, Link } from "react-router-dom";
import { PRO_MONTHLY_PRICE_COP, formatCOP, PAYWALL_ENABLED } from "../config.js";
import { JobCard } from "../components/JobCard.js";
import { PaywallCard } from "../components/PaywallCard.js";
import { ApplyGateModal } from "../components/ApplyGateModal.js";
import { JobListItem } from "../components/JobListItem.js";
import { JobDetailPanel } from "../components/JobDetailPanel.js";
import { FilterBar, FilterState, EMPTY_FILTERS } from "../components/FilterBar.js";
import { StatsBar } from "../components/StatsBar.js";
import { useAuth } from "../auth/auth-provider.js";
import { usePageMeta } from "../lib/use-page-meta.js";
import { dashboardDescription } from "../lib/page-meta.js";
import { cancelPendingSearch, clearSearchContext, flushPendingSearch, jobAnalyticsParams, sanitizeSearchTerm, scheduleSettledSearch, startSearchContext, trackEvent } from "../lib/analytics.js";
import { getCityOptionsForCountry } from "../lib/job-filters.js";
import { getCountryConfig } from "../countries/index.js";
import { Input } from "../components/ui/input.js";
import { Button } from "../components/ui/button.js";
import { Search, SlidersHorizontal, Unlock, ArrowUpRight, X } from "lucide-react";
import type { Job } from "../sources/types.js";
import type { FeedbackLinkState } from "../lib/site-feedback.js";
import { useSavedJobs } from "../lib/saved-jobs.js";

type CheckoutBannerState = "confirming" | "success" | "pending" | null;

// Shape of the first-page payload the server inlines for anonymous SSR.
type SsrJobsWindow = Window & {
  __SSR_JOBS__?: { country?: string; jobs?: Job[]; total?: number; hasMore?: boolean };
};

const PAGE_SIZE = 24;
// How far below the viewport the next page starts loading (it's usually
// prefetched already by then).
const LOAD_MORE_MARGIN_PX = 1200;
// Debounce the free-text search box so we don't fire a request per keystroke
// — everything else (checkboxes/radios) triggers immediately since those are
// discrete, deliberate clicks.
const SEARCH_DEBOUNCE_MS = 350;

export default function Dashboard() {
  // /dashboard (Colombia, default) vs /ve/dashboard (Venezuela) — same
  // component, distinguished by path prefix rather than a route param, so
  // this stays a plain literal-path addition in App.tsx instead of an
  // optional-segment route (which would risk ambiguity against the existing
  // static "/dashboard" route). See backlog/venezuela-expansion.md's Día 3+
  // URL-shape decision (path prefix, not subdomain/query param).
  const location = useLocation();
  const country = location.pathname.startsWith("/ve") ? "VE" : "CO";
  const countryConfig = getCountryConfig(country);
  const cityOptions = useMemo(() => getCityOptionsForCountry(country), [country]);

  usePageMeta({
    title: `Vacantes de Empleo en ${countryConfig.name} | BuscoTrabajo`,
    description: dashboardDescription(country, countryConfig.name)
  });

  const { tier, isAuthenticated, accessToken, user, refreshTier } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  // The landing hero's search box and quick chips ("Últimas 48h", "Remoto",
  // "Bogotá") link here with query params — read once on mount so following
  // that link actually lands on the matching results instead of the
  // unfiltered dashboard.
  const [filters, setFilters] = useState<FilterState>(() => ({
    ...EMPTY_FILTERS,
    search: searchParams.get("search") || "",
    modality: searchParams.get("modality") || "all",
    freshness: searchParams.get("freshness") || "all",
    experience: searchParams.get("experience") === "para-empezar" ? "para-empezar" : "all",
    cities: searchParams.get("cities") ? [searchParams.get("cities") as string] : [],
    company: searchParams.get("company") || ""
  }));
  const [debouncedSearch, setDebouncedSearch] = useState(() => searchParams.get("search") || "");
  const [jobs, setJobs] = useState<Job[]>([]);
  const [total, setTotal] = useState(0);
  // Closed-dictionary correction the server sends with an empty result
  // ("markerting" → "marketing"); shown as a choice, never applied by itself.
  const [suggestion, setSuggestion] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  // Saved/applied marks live in the account (src/lib/saved-jobs.tsx).
  const { mode: savedMode, savedIds: savedJobIds, appliedIds: appliedJobIds, toggleSaved: handleSaveToggle, toggleApplied: handleAppliedToggle } = useSavedJobs();
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [checkoutBanner, setCheckoutBanner] = useState<CheckoutBannerState>(null);
  // Job the apply-gate modal is currently open for (null = closed). Shared
  // between the mobile JobCard list and the desktop detail panel so both
  // trigger the exact same modal instead of each owning a copy.
  const [applyGateJob, setApplyGateJob] = useState<Job | null>(null);
  // Set once the apply_job=<id> effect (below) resolves — renders a banner
  // with a real, user-clicked link to the job the visitor registered to
  // apply for, since auto-opening it isn't reliable (see that effect).
  const [applyContinueJob, setApplyContinueJob] = useState<Job | null>(null);
  // Filters live behind this "Filtros" sheet at every breakpoint now (see
  // the top bar below) — a persistent sidebar column would put filters,
  // list and detail side by side as three separate columns, which is what
  // we're moving away from.
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  // Desktop split-pane (list + sticky detail panel) vs. the mobile stacked
  // JobCard list are genuinely different DOM trees, not just different CSS
  // — rendering both simultaneously (one hidden via Tailwind's
  // `hidden`/`lg:hidden`) doubles the mounted components (and their hooks)
  // per job, which gets slower the further an infinite-scrolled list grows.
  // This mirrors the `lg` breakpoint (1024px) so only one tree ever mounts.
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 1024px)").matches
  );
  useEffect(() => {
    const mql = window.matchMedia("(min-width: 1024px)");
    const onChange = () => setIsDesktop(mql.matches);
    mql.addEventListener("change", onChange);
    return () => mql.removeEventListener("change", onChange);
  }, []);

  const sentinelRef = useRef<HTMLDivElement>(null);
  // Guards the fetch effect against a stale response landing after a newer
  // filter change already started a fresh request (fast typing/clicking).
  const requestIdRef = useRef(0);
  // Keep the 24 SSR jobs visible while an authenticated default view is
  // refreshed. Session restoration used to erase useful content and show a
  // spinner for the entire /api/jobs round trip.
  const hasHydratedInitialPageRef = useRef(false);
  // The filter key last reported to GA4, so a session refresh of the same
  // results doesn't count the search twice.
  const trackedSearchKeyRef = useRef<string | null>(null);

  useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(filters.search), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [filters.search]);

  // A settled-but-unsent search still counts when the person leaves the
  // dashboard (SPA navigation unmounts it) or closes the tab.
  useEffect(() => {
    const flush = () => flushPendingSearch();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const effectiveFilters = useMemo(
    () => ({ ...filters, search: debouncedSearch }),
    [filters, debouncedSearch]
  );
  const filterKey = JSON.stringify(effectiveFilters);

  const buildQuery = useCallback(
    (offset: number) => {
      const params = new URLSearchParams();
      if (effectiveFilters.search.trim()) params.set("search", effectiveFilters.search.trim());
      effectiveFilters.sources.forEach((s) => params.append("sources", s));
      effectiveFilters.cities.forEach((c) => params.append("cities", c));
      if (effectiveFilters.modality !== "all") params.set("modality", effectiveFilters.modality);
      if (effectiveFilters.freshness !== "all") params.set("freshness", effectiveFilters.freshness);
      if (effectiveFilters.experience !== "all") params.set("experience", effectiveFilters.experience);
      effectiveFilters.selectedRoles.forEach((r) => params.append("roles", r));
      if (effectiveFilters.company) params.set("company", effectiveFilters.company);
      params.set("country", country);
      params.set("limit", String(PAGE_SIZE));
      params.set("offset", String(offset));
      return params.toString();
    },
    [effectiveFilters, country]
  );

  // Personal filters (saved/applied) only ever apply to whatever's already
  // been loaded in this session — scrolling further wouldn't surface more
  // matches, so infinite scroll is paused while either is active instead of
  // pretending to paginate them. With an account, the full list lives in
  // /cuenta, so those two filters open it instead (handleFilterChange).
  const personalFilterActive = filters.savedOnly || filters.appliedOnly;

  // Turning on "★ Guardadas" / "✓ Postuladas" with an account opens the full
  // list in /cuenta: on this page it could only filter the jobs loaded so far.
  const handleFilterChange = useCallback(
    (next: typeof filters) => {
      const turnedOnPersonal = (next.savedOnly && !filters.savedOnly) || (next.appliedOnly && !filters.appliedOnly);
      if (turnedOnPersonal && savedMode === "account") {
        navigate(next.appliedOnly && !filters.appliedOnly ? "/cuenta#postuladas" : "/cuenta#guardadas");
        return;
      }
      setFilters(next);
    },
    [filters, savedMode, navigate]
  );

  // Reset + fetch the first page whenever a filter changes.
  useEffect(() => {
    const myRequestId = ++requestIdRef.current;

    // server.ts's /dashboard route embeds this exact response (same
    // getJobsCached()/maskLockedFields()/applyJobFilters() the fetch below
    // would hit) directly in the HTML, so a first anonymous visitor with
    // untouched filters doesn't need the round trip at all — it's the same
    // data. Deliberately gated to !accessToken: a plain page navigation
    // never carries the Authorization header verifySession() needs, so the
    // embedded payload is always the anonymous/free view regardless of who
    // is actually visiting. A signed-in user's accessToken resolving
    // shortly after (Supabase session restore) re-runs this effect and
    // takes the real fetch path below — exactly what already happened
    // before this shortcut existed, just without an extra empty round trip
    // first. Deleted immediately after one use so neither a later filter
    // change nor that same auth-resolution re-run can reuse stale data.
    // window.__SSR_JOBS__ only ever comes from server.ts's exact-match
    // "/dashboard" or "/ve/dashboard" route (2026-08-04: extended to cover
    // both, see that route's comment), stamped with the real country it was
    // filtered by. Checked against this mount's own `country` — NOT just
    // "is either CO or VE" — because the HTTP response that embedded this
    // script tag isn't guaranteed to match the pathname Dashboard actually
    // mounts at: a visitor whose stored country preference is VE can land
    // on this component via a full navigation to bare "/dashboard" (App.tsx's
    // redirect gate then bounces them to "/ve/dashboard" client-side,
    // without a second HTTP round trip), so a payload tagged country="CO"
    // must never be trusted for a country==="VE" mount, or vice versa.
    // Delete it either way so it can never be picked up by a later mount
    // (e.g. a filter change re-running this effect).
    const ssrJobs = (window as SsrJobsWindow).__SSR_JOBS__;
    delete (window as SsrJobsWindow).__SSR_JOBS__;
    const isDefaultFilterRequest = filterKey === JSON.stringify(EMPTY_FILTERS);
    const hasMatchingSsrPage = ssrJobs && ssrJobs.country === country && isDefaultFilterRequest;
    if (hasMatchingSsrPage) {
      setJobs(Array.isArray(ssrJobs.jobs) ? ssrJobs.jobs : []);
      setTotal(ssrJobs.total || 0);
      setHasMore(!!ssrJobs.hasMore);
      setLoadError(null);
      setIsLoading(false);
      hasHydratedInitialPageRef.current = true;
      // Anonymous SSR is already authoritative. Signed-in users refresh in
      // the background for tier masking and preferred-role ordering.
      if (!accessToken) return;
    }

    const preserveHydratedPage =
      !!accessToken && isDefaultFilterRequest && hasHydratedInitialPageRef.current;
    setIsLoading(!preserveHydratedPage);
    setLoadError(null);
    setLoadMoreError(false);
    if (!preserveHydratedPage) {
      hasHydratedInitialPageRef.current = false;
      setJobs([]);
    }
    setSuggestion(null);

    const headers: Record<string, string> = {};
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

    fetch(`/api/jobs?${buildQuery(0)}`, { headers })
      .then((res) => {
        if (!res.ok) throw new Error(`GET /api/jobs respondió ${res.status}`);
        return res.json();
      })
      .then((data) => {
        if (myRequestId !== requestIdRef.current) return;
        setJobs(Array.isArray(data.jobs) ? data.jobs : []);
        setTotal(data.total || 0);
        setHasMore(!!data.hasMore);
        setSuggestion(typeof data.suggestion === "string" && data.suggestion ? data.suggestion : null);
        hasHydratedInitialPageRef.current = true;
        if (isDefaultFilterRequest) {
          cancelPendingSearch();
          clearSearchContext();
          trackedSearchKeyRef.current = null;
        } else if (trackedSearchKeyRef.current !== filterKey) {
          trackedSearchKeyRef.current = filterKey;
          const searchId = startSearchContext();
          const searchTerm = sanitizeSearchTerm(effectiveFilters.search);
          const active = [
            effectiveFilters.search.trim() && "search",
            effectiveFilters.modality !== "all" && "modality",
            effectiveFilters.freshness !== "all" && "freshness",
            effectiveFilters.experience !== "all" && "experience",
            effectiveFilters.cities.length > 0 && "cities",
            effectiveFilters.sources.length > 0 && "sources",
            effectiveFilters.selectedRoles.length > 0 && "roles",
            effectiveFilters.company && "company"
          ].filter(Boolean);
          const resultsCount = Number(data.total) || 0;
          const hasSuggestion = typeof data.suggestion === "string" && !!data.suggestion;
          const modality = effectiveFilters.modality;
          // Sent once the query settles (or the person acts on it), so
          // half-typed prefixes never reach GA4 (src/lib/analytics.ts).
          scheduleSettledSearch(() => {
            if (searchTerm) trackEvent("search", { search_id: searchId, search_term: searchTerm });
            trackEvent("search_results", {
              search_id: searchId,
              search_term: searchTerm,
              results_count: resultsCount,
              filters_active: active.join(","),
              modality,
              has_suggestion: hasSuggestion
            });
          });
        }
      })
      .catch(() => {
        if (myRequestId !== requestIdRef.current) return;
        if (preserveHydratedPage) return;
        setJobs([]);
        setTotal(0);
        setHasMore(false);
        setLoadError("No pudimos cargar las vacantes. El servidor puede estar recuperándose.");
      })
      .finally(() => {
        if (myRequestId === requestIdRef.current) setIsLoading(false);
      });
    // Dependencies intentionally limited to the list below.
  }, [accessToken, filterKey, retryNonce]);

  // Each new offset is a cold query on the server (~1 s, more under load),
  // so the next page is requested as soon as the current one is on screen
  // and kept here until the visitor scrolls to it. Keyed by filters +
  // session + offset: a prefetch made for other filters is never used.
  const prefetchRef = useRef<{ key: string; promise: Promise<{ jobs?: Job[]; hasMore?: boolean }> } | null>(null);
  const pageKey = useCallback(
    (offset: number) => `${filterKey}|${accessToken || ""}|${offset}`,
    [filterKey, accessToken]
  );
  const fetchPage = useCallback(
    (offset: number) => {
      const headers: Record<string, string> = {};
      if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;
      return fetch(`/api/jobs?${buildQuery(offset)}`, { headers }).then((res) => {
        if (!res.ok) throw new Error(`GET /api/jobs respondió ${res.status}`);
        return res.json() as Promise<{ jobs?: Job[]; hasMore?: boolean }>;
      });
    },
    [accessToken, buildQuery]
  );

  useEffect(() => {
    if (isLoading || isLoadingMore || !hasMore || personalFilterActive || jobs.length === 0) return;
    const offset = jobs.length;
    const key = pageKey(offset);
    if (prefetchRef.current?.key === key) return;
    // Let the page that just arrived paint first.
    const timer = window.setTimeout(() => {
      const promise = fetchPage(offset);
      promise.catch(() => {
        // loadMore retries for real (and shows the error) if this failed.
        if (prefetchRef.current?.key === key) prefetchRef.current = null;
      });
      prefetchRef.current = { key, promise };
    }, 250);
    return () => window.clearTimeout(timer);
  }, [jobs.length, hasMore, isLoading, isLoadingMore, personalFilterActive, pageKey, fetchPage]);

  const loadMore = useCallback(() => {
    if (isLoadingMore || !hasMore || personalFilterActive) return;
    const myRequestId = requestIdRef.current;
    setIsLoadingMore(true);
    setLoadMoreError(false);

    const key = pageKey(jobs.length);
    const prefetched = prefetchRef.current?.key === key ? prefetchRef.current.promise : null;
    prefetchRef.current = null;

    (prefetched ?? fetchPage(jobs.length))
      .then((data) => {
        if (myRequestId !== requestIdRef.current) return;
        setJobs((prev) => [...prev, ...(Array.isArray(data.jobs) ? data.jobs : [])]);
        setHasMore(!!data.hasMore);
      })
      .catch(() => setLoadMoreError(true))
      .finally(() => setIsLoadingMore(false));
  }, [fetchPage, pageKey, jobs.length, hasMore, isLoadingMore, personalFilterActive]);

  // loadMore's identity changes on every jobs-length/hasMore update (it's a
  // useCallback closing over both). The observer effects below must NOT
  // depend on it directly — recreating an IntersectionObserver re-checks
  // the sentinel's current position immediately, and while a fresh batch
  // of cards is still settling into the DOM that recheck can read stale
  // (pre-layout) geometry and report "still intersecting" one more time —
  // cascading into a runaway loop of loads. A ref keeps the observer itself
  // stable across the whole mount while still always calling the latest
  // loadMore.
  const loadMoreRef = useRef(loadMore);
  useEffect(() => {
    loadMoreRef.current = loadMore;
  }, [loadMore]);

  // Infinite scroll, shared by both the mobile stacked list and the desktop
  // split-pane (both use normal page flow, no inner scroll container): fetch
  // the next page once the bottom-of-page sentinel enters the viewport. It
  // only exists in the DOM once the first page has loaded (inside the
  // `visibleJobs.length > 0` branch, which is cleared during every refetch)
  // — re-run on `isLoading` flipping false so the observer re-attaches to
  // the fresh DOM node each time, instead of depending on `loadMore` itself
  // (see loadMoreRef comment above).
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) loadMoreRef.current();
      },
      { rootMargin: `${LOAD_MORE_MARGIN_PX}px` }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [isLoading]);

  // The observer only fires when the sentinel crosses the margin. If an
  // appended page is too short to push it back out, nothing would fire
  // again, so check once after the new rows are laid out.
  useEffect(() => {
    if (isLoading || isLoadingMore || !hasMore) return;
    const frame = window.requestAnimationFrame(() => {
      const el = sentinelRef.current;
      if (el && el.getBoundingClientRect().top < window.innerHeight + LOAD_MORE_MARGIN_PX) {
        loadMoreRef.current();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [jobs.length, isLoading, isLoadingMore, hasMore]);

  // Wompi redirects back here with ?checkout=return after the sandbox
  // payment. The webhook that actually flips the tier to 'pro' can take a
  // moment to land, so we poll a few times instead of just trusting a
  // single stale read right after the redirect.
  useEffect(() => {
    if (searchParams.get("checkout") !== "return") return;

    setSearchParams(
      (prev) => {
        const next = new URLSearchParams(prev);
        next.delete("checkout");
        return next;
      },
      { replace: true }
    );

    if (tier === "pro" || tier === "pro_max") {
      setCheckoutBanner("success");
      return;
    }

    setCheckoutBanner("confirming");
    let attempts = 0;
    const interval = setInterval(async () => {
      attempts += 1;
      await refreshTier();
      if (attempts >= 5) {
        clearInterval(interval);
        setCheckoutBanner((prev) => (prev === "confirming" ? "pending" : prev));
      }
    }, 2000);

    return () => clearInterval(interval);
    // Dependencies intentionally limited to the list below.
  }, []);

  useEffect(() => {
    if (checkoutBanner === "confirming" && (tier === "pro" || tier === "pro_max")) {
      setCheckoutBanner("success");
    }
  }, [tier, checkoutBanner]);

  useEffect(() => {
    if (checkoutBanner === "success") {
      const timeout = setTimeout(() => setCheckoutBanner(null), 6000);
      return () => clearTimeout(timeout);
    }
  }, [checkoutBanner]);

  // A user who registered from the apply-gate modal comes back here with
  // ?apply_job=<id> — re-fetch that one job directly (not from the
  // paginated `jobs` list, which may not even include it once loaded).
  // Deliberately does NOT call window.open() here: this fires after an
  // OAuth redirect + an async fetch, both of which strip the browser's
  // "user activation" flag, so an auto-opened tab would be silently
  // popup-blocked in every major browser — worse than doing nothing, since
  // the user would have no idea it failed. A real button the user clicks
  // themselves always carries a fresh user gesture, so target="_blank"
  // works reliably there instead.
  const appliedAutoOpenRef = useRef(false);
  useEffect(() => {
    const applyJobId = searchParams.get("apply_job");
    if (!applyJobId || appliedAutoOpenRef.current) return;
    appliedAutoOpenRef.current = true;

    const headers: Record<string, string> = {};
    if (accessToken) headers["Authorization"] = `Bearer ${accessToken}`;

    fetch(`/api/jobs/${encodeURIComponent(applyJobId)}`, { headers })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data?.job?.url) setApplyContinueJob(data.job);
      })
      .catch(() => {})
      .finally(() => {
        setSearchParams(
          (prev) => {
            const next = new URLSearchParams(prev);
            next.delete("apply_job");
            return next;
          },
          { replace: true }
        );
      });
    // Dependencies intentionally limited to the list below.
  }, [accessToken]);

  const visibleJobs = useMemo(
    () =>
      jobs.filter((j) => {
        if (filters.savedOnly && !savedJobIds.has(j.jobId)) return false;
        if (filters.appliedOnly && !appliedJobIds.has(j.jobId)) return false;
        return true;
      }),
    [jobs, filters.savedOnly, filters.appliedOnly, savedJobIds, appliedJobIds]
  );

  // Desktop split-pane: which job the right-hand detail panel shows. Only
  // meaningful at lg+ (mobile keeps the old stacked JobCard list, no
  // detail pane) but tracked unconditionally since it's cheap either way.
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);
  const handleSelectJob = useCallback(
    (jobId: string) => {
      setSelectedJobId(jobId);
      const position = visibleJobs.findIndex((job) => job.jobId === jobId);
      if (position >= 0) trackEvent("select_job", { ...jobAnalyticsParams(visibleJobs[position], "dashboard_card"), position: position + 1 });
    },
    [visibleJobs]
  );
  useEffect(() => {
    if (visibleJobs.length === 0) {
      setSelectedJobId(null);
      return;
    }
    if (selectedJobId && visibleJobs.some((j) => j.jobId === selectedJobId)) return;
    const firstUnlocked = visibleJobs.find((j) => !j.isLocked) || visibleJobs[0];
    setSelectedJobId(firstUnlocked.jobId);
    // Dependencies intentionally limited to the list below.
  }, [visibleJobs]);
  const selectedJob = visibleJobs.find((j) => j.jobId === selectedJobId) || null;

  const activeFilterCount =
    filters.sources.length +
    filters.cities.length +
    filters.selectedRoles.length +
    (filters.modality !== "all" ? 1 : 0) +
    (filters.freshness !== "all" ? 1 : 0) +
    (filters.experience !== "all" ? 1 : 0) +
    (filters.savedOnly ? 1 : 0) +
    (filters.appliedOnly ? 1 : 0) +
    (filters.company ? 1 : 0);

  // Only the mobile full-screen sheet needs this (it opaquely covers
  // everything, so a locked background isn't noticeable). The desktop
  // dropdown is a small anchored popover with the list/detail still
  // visible and interactive behind it — locking body scroll there did
  // more than pause scrolling: setting a non-"visible" overflow on body
  // is the same class of bug as the App.tsx one fixed earlier (see
  // index.css's `html { overflow-x: hidden }` comment) and made every
  // sticky element (search bar, detail panel) jump out of view the
  // instant the dropdown opened while scrolled down.
  useEffect(() => {
    const shouldLock = mobileFiltersOpen && !isDesktop;
    document.body.style.overflow = shouldLock ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [mobileFiltersOpen, isDesktop]);

  return (
    <section className="relative w-full min-h-screen bg-white">
      {/* Same green-soft band as the rest of the site. The H1 text mirrors
          server.ts's /dashboard SSR snippet verbatim (see its 2026-08-04
          fix comment) so raw HTML and post-hydration DOM never disagree. */}
      <div className="bg-gradient-to-b from-green-soft to-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-6 md:pt-8 pb-1">
          {/* Two lines reserved on phones: "…en Colombia" fits on one line in
              the fallback font and wraps once the heading font loads, which
              pushed the whole job list down (CLS 0.29). */}
          <h1 className="font-heading font-bold tracking-[-0.035em] leading-tight text-[26px] md:text-[38px] min-h-[2.5em] md:min-h-0">
            Vacantes de Empleo en {countryConfig.name}
          </h1>
        </div>
      </div>
      <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-1 pb-20">
        {checkoutBanner && (
          <div
            className={`mb-4 p-3 rounded-xl text-xs font-mono flex items-center gap-2 ${
              checkoutBanner === "success"
                ? "bg-primary/10 border border-primary/30 text-primary"
                : "bg-accent/10 border border-accent/30 text-accent"
            }`}
          >
            {checkoutBanner === "confirming" && (
              <>
                <span className="w-3 h-3 rounded-full border-2 border-accent border-t-transparent animate-spin" />
                Confirmando tu pago con Wompi...
              </>
            )}
            {checkoutBanner === "success" && <>🎉 ¡Listo! Ya eres suscriptor Pro.</>}
            {checkoutBanner === "pending" && (
              <>
                ⏳ Tu pago sigue en proceso de confirmación — puede tardar unos minutos. Si no se
                actualiza, recarga la página más tarde o revisa el historial de pagos en{" "}
                <Link to="/cuenta" className="underline">
                  Mi cuenta
                </Link>
                .
              </>
            )}
          </div>
        )}

        {applyContinueJob && (
          // Phone: text on top (with the close button), full-width action
          // below; a long unbroken title (e.g. "PREVENCIÓN_24H") wraps
          // instead of pushing the page wider than the screen.
          <div className="relative flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-4 p-3 pr-9 sm:pr-3 rounded-xl bg-primary/10 border border-primary/30 text-xs font-mono">
            <span className="min-w-0 text-foreground [overflow-wrap:anywhere]">
              ¡Cuenta lista! Continúa a{" "}
              <strong className="text-primary">{applyContinueJob.title}</strong>.
            </span>
            <div className="flex items-center gap-2 sm:shrink-0">
              <Button asChild size="sm" className="w-full sm:w-auto">
                <a
                  href={applyContinueJob.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => {
                    trackEvent(
                      "outbound_apply",
                      jobAnalyticsParams(applyContinueJob, "post_signup")
                    );
                    setApplyContinueJob(null);
                  }}
                >
                  Continuar a la vacante <ArrowUpRight className="h-3.5 w-3.5" />
                </a>
              </Button>
              <button
                type="button"
                onClick={() => setApplyContinueJob(null)}
                aria-label="Cerrar"
                className="absolute top-2.5 right-2.5 sm:static text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {PAYWALL_ENABLED && (
          <div className="flex items-center justify-between gap-4 mb-6 p-3 rounded-xl bg-[#ffffff] border border-[#e6e8e4] text-xs font-mono">
            <div className="flex items-center gap-2">
              <span
                className={`w-2.5 h-2.5 rounded-full ${tier === "pro" ? "bg-primary animate-pulse" : "bg-accent"}`}
              />
              <span className="text-foreground">
                Estado de Cuenta:{" "}
                <strong
                  className={tier === "pro" ? "text-primary font-bold" : "text-accent font-bold"}
                >
                  {tier === "pro"
                    ? `🌟 Suscriptor Pro (${user?.email})`
                    : isAuthenticated
                      ? "FREE (Vacantes >48h Gratuitas / 0-48h Bloqueadas)"
                      : "Explorando sin cuenta (Vacantes >48h Gratuitas)"}
                </strong>
              </span>
            </div>

            {tier === "free" && (
              <Button variant="gold" size="sm" onClick={() => navigate("/pricing")}>
                <Unlock className="h-3.5 w-3.5" />
                Desbloquear Pro por {formatCOP(PRO_MONTHLY_PRICE_COP)} COP
              </Button>
            )}
          </div>
        )}

        {/* Top search bar + filters trigger — sticky so the user can always
            get to search/filters without scrolling back up, on mobile
            (where this doubles as the filters entry point) and desktop
            alike. Same rounded-full/gold-focus treatment as the landing
            hero's search input, for a consistent feel. Solid background so
            content scrolling underneath doesn't show through, and its own
            padding (not a negative-margin bleed trick) so nothing below it
            can end up visually clipped. */}
        <div className="sticky top-16 z-40 bg-white pt-3 pb-4">
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 h-4 w-4 text-ink-faint pointer-events-none" />
              <Input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                placeholder="Título, empresa o palabra clave..."
                className="h-12 pl-11 rounded-xl border-2 border-foreground bg-[#fbfaf6] text-base shadow-[3px_3px_0_hsl(var(--foreground))] focus-visible:border-foreground focus-visible:ring-4 focus-visible:ring-gold-1/60"
              />
            </div>

            {/* lg+: a few quick filters live inline right next to search —
                everything else (fuente/portal, rol buscado, mis vacantes)
                stays behind the "Filtros" sheet below, since a 200-role
                checkbox list has no reasonable inline form. */}
            <select
              value={filters.freshness}
              onChange={(e) => setFilters((f) => ({ ...f, freshness: e.target.value }))}
              className="hidden lg:block h-12 rounded-xl border-2 border-foreground bg-white px-4 text-sm font-semibold"
              aria-label="Fecha de publicación"
            >
              <option value="all">Cualquier fecha</option>
              <option value="24h">Últimas 24 horas</option>
              <option value="48h">Últimas 48 horas</option>
              <option value="7d">Última semana</option>
            </select>
            <select
              value={filters.experience}
              onChange={(e) => setFilters((f) => ({ ...f, experience: e.target.value }))}
              className="hidden xl:block h-12 rounded-xl border-2 border-foreground bg-white px-4 text-sm font-semibold"
              aria-label="Experiencia"
              title="Sin experiencia, junior, práctica o aprendiz, según el título o la descripción"
            >
              <option value="all">Cualquier experiencia</option>
              <option value="para-empezar">Para empezar</option>
            </select>
            <select
              value={filters.modality}
              onChange={(e) => setFilters((f) => ({ ...f, modality: e.target.value }))}
              className="hidden lg:block h-12 rounded-xl border-2 border-foreground bg-white px-4 text-sm font-semibold"
              aria-label="Modalidad"
            >
              <option value="all">Cualquier modalidad</option>
              <option value="remoto">100% remoto</option>
              <option value="hibrido">Híbrido</option>
              <option value="presencial">Presencial</option>
            </select>
            <select
              value={filters.cities[0] || "all"}
              onChange={(e) =>
                setFilters((f) => ({
                  ...f,
                  cities: e.target.value === "all" ? [] : [e.target.value]
                }))
              }
              className="hidden lg:block h-12 rounded-xl border-2 border-foreground bg-white px-4 text-sm font-semibold"
              aria-label="Ciudad"
            >
              <option value="all">Cualquier ciudad</option>
              {cityOptions.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>

            <div className="relative shrink-0">
              <Button
                type="button"
                variant="outline"
                onClick={() => setMobileFiltersOpen((v) => !v)}
                className="relative h-12 rounded-xl px-5 border-2 border-foreground bg-gold-2 text-foreground font-bold shadow-[3px_3px_0_hsl(var(--foreground))] hover:bg-gold-1"
              >
                <SlidersHorizontal className="h-4 w-4" />
                Filtros
                {activeFilterCount > 0 && (
                  <span className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-primary text-primary-foreground text-[10px] font-mono font-bold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </Button>

              {/* lg+: an anchored dropdown right under the button — keeps
                  the list/detail visible behind it instead of replacing the
                  whole screen. Below lg there's no room for a floating
                  panel that size, so mobile keeps the full-screen sheet
                  (rendered separately below). */}
              {mobileFiltersOpen && isDesktop && (
                <>
                  <div className="fixed inset-0 z-10" onClick={() => setMobileFiltersOpen(false)} />
                  {/* FilterBar already renders its own card (border, title,
                      "Limpiar todo") — this wrapper only positions/sizes/
                      scrolls it, no second header on top of that one. */}
                  <div className="absolute right-0 top-full mt-2 w-[26rem] max-h-[70vh] overflow-y-auto rounded-2xl shadow-[6px_6px_0_hsl(var(--foreground))] z-20">
                    <FilterBar
                      filters={filters}
                      onFilterChange={handleFilterChange}
                      cityOptions={cityOptions}
                    />
                  </div>
                </>
              )}
            </div>
          </div>

          {/* Company filter has no inline quick-select (5,525+ distinct
              values, unlike freshness/modality/city above) — it only lives
              inside the "Filtros" sheet's search box. This chip is the one
              always-visible, always-removable indicator that it's active,
              same requirement as every other filter but surfaced here
              instead of a dropdown since there's no small fixed option list
              to show one of inline. */}
          {filters.company && (
            <div className="flex items-center gap-2 mt-2">
              <span className="inline-flex items-center gap-1.5 pl-3 pr-1.5 py-1 rounded-full bg-primary/10 border border-primary/30 text-xs font-mono text-primary">
                Empresa: {filters.company}
                <button
                  type="button"
                  onClick={() => setFilters((f) => ({ ...f, company: "" }))}
                  aria-label="Quitar filtro de empresa"
                  className="w-4 h-4 rounded-full flex items-center justify-center hover:bg-primary/20"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
            </div>
          )}
        </div>

        {/* Below lg: full-screen filter sheet (there's no room for a
            floating popover at that width). */}
        {mobileFiltersOpen && !isDesktop && (
          <div className="fixed inset-0 z-[60] bg-[#fafafa] flex flex-col">
            {/* Just the close affordance — FilterBar's own card already has
                the "Filtros" heading and "Limpiar todo", right below. */}
            <div className="flex items-center justify-end px-4 py-3 border-b border-[#e6e8e4] bg-[#ffffff] shrink-0">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                aria-label="Cerrar filtros"
                className="w-9 h-9 rounded-lg border border-[#e6e8e4] flex items-center justify-center text-lg"
              >
                ×
              </button>
            </div>
            <div className="flex-1 overflow-y-auto p-4 max-w-xl w-full mx-auto">
              <FilterBar filters={filters} onFilterChange={handleFilterChange} cityOptions={cityOptions} />
            </div>
            <div className="shrink-0 p-4 border-t border-[#e6e8e4] bg-[#ffffff]">
              <button
                type="button"
                onClick={() => setMobileFiltersOpen(false)}
                className="w-full py-3 rounded-lg bg-primary text-primary-foreground font-semibold text-sm"
              >
                Ver {total} resultado{total === 1 ? "" : "s"}
              </button>
            </div>
          </div>
        )}

        <div>
          {!loadError && <StatsBar totalJobs={total} filteredJobs={visibleJobs.length} />}

          {isLoading ? (
            <div className="space-y-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={i}
                  className="rounded-2xl p-5 border-2 border-foreground/15 bg-white animate-pulse space-y-3"
                >
                  <div className="h-4 w-3/4 rounded bg-[#f1f2f0]" />
                  <div className="h-3 w-1/2 rounded bg-[#f1f2f0]" />
                  <div className="h-3 w-2/3 rounded bg-[#f1f2f0]" />
                </div>
              ))}
            </div>
          ) : loadError ? (
            <div
              role="alert"
              className="text-center py-16 px-4 rounded-2xl border-2 border-foreground bg-[#fde8dc] text-[#4a1c05] shadow-[4px_4px_0_hsl(var(--foreground))]"
            >
              <span className="text-3xl block mb-3">⚠️</span>
              <p className="font-mono text-sm">{loadError}</p>
              <Button className="mt-5" onClick={() => setRetryNonce((value) => value + 1)}>
                Reintentar
              </Button>
              <p className="mt-4 text-sm">
                ¿Sigue fallando?{" "}
                <Link
                  to="/opiniones"
                  state={{ feedback: { kind: "problem", category: "no-carga", pagePath: location.pathname, search: filters.search } } satisfies FeedbackLinkState}
                  className="font-bold underline underline-offset-2"
                >
                  Repórtalo aquí
                </Link>
              </p>
            </div>
          ) : visibleJobs.length > 0 ? (
            <>
              {isDesktop ? (
                /* Desktop split-pane: compact clickable list on the left,
                     sticky detail panel on the right — same master-detail
                     pattern JobLeads/LinkedIn Jobs use. Both columns follow
                     normal page flow (no inner overflow-y-auto column) so
                     there's a single native scrollbar for the whole page —
                     same as the plain stacked list always had. */
                <div className="grid grid-cols-[380px_1fr] gap-4 items-start">
                  <div className="space-y-3">
                    {visibleJobs.map((job) =>
                      job.isLocked ? (
                        <PaywallCard
                          key={job.jobId || job.url}
                          job={job}
                          onUnlockClick={() => navigate("/pricing")}
                        />
                      ) : (
                        <JobListItem
                          key={job.jobId || job.url}
                          job={job}
                          selected={job.jobId === selectedJobId}
                          onSelect={handleSelectJob}
                        />
                      )
                    )}
                  </div>

                  {/* top-40 (160px), not top-32 (128px): the sticky
                        search bar above sits at top-16 (64px) and is
                        76px tall, so its own bottom edge lands at 140px.
                        Anything less than that here and the search bar's
                        opaque z-40 background paints over the top of this
                        card while scrolled, wiping out its color strip —
                        this leaves a clean 20px gap below it instead.
                        max-h + overflow-y-auto (added once real
                        descriptions started arriving, 2026-08-12): a
                        `position: sticky` element taller than the
                        viewport scrolls its OWN top out from under the
                        page's scroll before the bottom is ever reachable
                        — there's no way to see the rest of it by
                        scrolling the page. Capping this wrapper to the
                        space actually available below top-40 and letting
                        it scroll internally keeps the header/CTA/buttons
                        in view while just the long content (Descripción)
                        scrolls — same fix does nothing for the old
                        short-content case (nothing to scroll, no visual
                        change). */}
                  <div className="sticky top-40 max-h-[calc(100vh-11rem)] overflow-y-auto pr-2 pb-2">
                    {selectedJob?.isLocked ? (
                      <div className="rounded-lg border border-border bg-card p-8 text-center">
                        <p className="text-sm text-muted-foreground mb-4">
                          Esta vacante es reciente y está reservada para suscriptores Pro.
                        </p>
                        <Button variant="gold" onClick={() => navigate("/pricing")}>
                          <Unlock className="h-3.5 w-3.5" />
                          Desbloquear Pro
                        </Button>
                      </div>
                    ) : (
                      <JobDetailPanel
                        job={
                          selectedJob
                            ? {
                                ...selectedJob,
                                isSaved: savedJobIds.has(selectedJob.jobId),
                                isApplied: appliedJobIds.has(selectedJob.jobId)
                              }
                            : null
                        }
                        onSaveToggle={handleSaveToggle}
                        onAppliedToggle={handleAppliedToggle}
                        onApplyClick={setApplyGateJob}
                        country={country}
                        variant="ink"
                      />
                    )}
                  </div>
                </div>
              ) : (
                /* Mobile / below-lg: stacked full-card list — there's no
                     room for a second pane, so each card carries its own
                     actions (as it always has). */
                <div className="space-y-3">
                  {visibleJobs.map((job) =>
                    job.isLocked ? (
                      <PaywallCard
                        key={job.jobId || job.url}
                        job={job}
                        onUnlockClick={() => navigate("/pricing")}
                      />
                    ) : (
                      <JobCard
                        key={job.jobId || job.url}
                        job={job}
                        isSaved={savedJobIds.has(job.jobId)}
                        isApplied={appliedJobIds.has(job.jobId)}
                        onSaveToggle={handleSaveToggle}
                        onAppliedToggle={handleAppliedToggle}
                        country={country}
                      />
                    )
                  )}
                </div>
              )}

              {!personalFilterActive && (
                <div ref={sentinelRef} className="h-10 flex items-center justify-center mt-4">
                  {isLoadingMore && (
                    <span className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
                  )}
                  {loadMoreError && !isLoadingMore && (
                    <Button variant="outline" size="sm" onClick={loadMore}>
                      No se pudo cargar más. Reintentar
                    </Button>
                  )}
                  {!hasMore && jobs.length > 0 && (
                    <span className="text-xs font-mono text-ink-faint">
                      Ya viste todas las vacantes que coinciden.
                    </span>
                  )}
                </div>
              )}
            </>
          ) : (
            <div className="text-center py-16 px-4 rounded-2xl border-2 border-foreground bg-[#fdf1d3] text-[#2a1d06] shadow-[4px_4px_0_hsl(var(--foreground))]">
              <span className="text-3xl block mb-2">🔍</span>
              No se encontraron vacantes con los filtros seleccionados.
              {suggestion && suggestion !== filters.search.trim() && (
                <p className="mt-3">
                  ¿Quisiste decir{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setFilters((f) => ({ ...f, search: suggestion }));
                      setDebouncedSearch(suggestion);
                    }}
                    className="font-bold underline underline-offset-2 hover:text-primary"
                  >
                    {suggestion}
                  </button>
                  ?
                </p>
              )}
              <p className="mt-4 text-sm">
                ¿Esperabas ver ofertas?{" "}
                <Link
                  to="/opiniones"
                  state={{ feedback: { kind: "problem", category: "busqueda", pagePath: location.pathname, search: filters.search } } satisfies FeedbackLinkState}
                  className="font-bold underline underline-offset-2"
                >
                  Cuéntanos qué buscabas
                </Link>
              </p>
            </div>
          )}
        </div>
      </div>

      {applyGateJob && <ApplyGateModal job={applyGateJob} onClose={() => setApplyGateJob(null)} />}
    </section>
  );
}
