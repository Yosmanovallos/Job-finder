import { useState, useEffect } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { ReputationBadges, ReputationEntryProps } from "../components/ReputationBadges.js";
import { CompanyAvatar } from "../components/CompanyAvatar.js";
import { ContentCta } from "../components/ContentPage.js";
import { HubEnrichmentBlock } from "../components/HubEnrichmentBlock.js";
import { buildLiveFactRows, latestPublishedLabel, salaryRangeFromJobs } from "../lib/aeo-direct-answer.js";
import { hubEnrichmentFor } from "../lib/hub-enrichment.js";
import { CategoryJobRow } from "../components/CategoryJobRow.js";
import { useAuth } from "../auth/auth-provider.js";
import { usePageMeta } from "../lib/use-page-meta.js";
import { buildCompanyMeta, buildCompanyPath } from "../lib/job-seo.js";
import { COMPANY_NOT_FOUND_TITLE, buildCompanyInsights, companyNotFoundCopy } from "../lib/company-insights.js";
import { fetchCompanyPage, type CompanyPagePayload, type CompanyPreview } from "../lib/company-page-client.js";
import { Button } from "../components/ui/button.js";
import { trackCompanyPageView } from "../lib/analytics.js";
import { Job } from "../sources/types.js";
import { FEATURED_LABEL, VERIFIED_LABEL, type CompanyProgramView } from "../lib/employer-programs-view.js";
import { ArrowLeft, BadgeCheck, ExternalLink } from "lucide-react";

type LoadState = "loading" | "found" | "not-found";

// Shape of the company payload the server inlines for anonymous SSR.
type SsrCompanyWindow = Window & {
  __SSR_COMPANY__?: {
    slug?: string;
    country?: string;
    companyName: string | null;
    /** Set on the server's 404 page: no vacancy for this slug in this country. */
    notFound?: boolean;
    logoUrl?: string | null;
    reputation?: ReputationEntryProps[];
    officialCareersUrl?: string | null;
    jobs?: Job[];
    total?: number;
    program?: CompanyProgramView;
  };
};

// Reached from JobDetailPanel/JobCard's company-name link
// (buildCompanyPath(job.company)) — and, since SEO-IMPROVEMENT-PLAN.md
// §1.16, also a real SSR-backed landing page in its own right
// (server.ts's /empresas/:slug branch), same pattern as
// JobLanding/CategoryLanding/Dashboard.
export default function CompanyLanding() {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const location = useLocation();
  // /empresas/:slug (Colombia, default) vs /ve/empresas/:slug (Venezuela) —
  // same path-prefix pattern as Dashboard.tsx. Sent to the API so a slug
  // that only resolves via the other country's jobs correctly 404s here
  // instead of showing a cross-country company page (see server.ts's
  // /api/companies/:slug country scoping).
  const country = location.pathname.startsWith("/ve") ? "VE" : "CO";
  const { accessToken, loading: authLoading } = useAuth();

  // server.ts's /empresas/:slug (and /ve/empresas/:slug) route embeds this
  // exact response in the HTML. It's painted on the first render, before
  // the auth session resolves: waiting for the session left a short
  // skeleton on screen, the footer rose into view and then jumped (CLS
  // 1.1 in 1 of 4 Lighthouse runs, 2026-10-27). Only trusted when BOTH
  // slug and country match this mount (same reasoning as Dashboard's
  // ssrJobs.country check), and read once so a later slug can never reuse
  // it. SSR is the anonymous view; a signed-in visitor refetches below
  // without dropping back to the skeleton.
  const [page, setPage] = useState<{ slug?: string; data: CompanyPagePayload | null; state: LoadState; fromSsr?: boolean }>(() => {
    const ssrCompany = (window as SsrCompanyWindow).__SSR_COMPANY__;
    delete (window as SsrCompanyWindow).__SSR_COMPANY__;
    if (ssrCompany && ssrCompany.companyName && ssrCompany.slug === slug && ssrCompany.country === country) {
      const data: CompanyPagePayload = {
        companyName: ssrCompany.companyName,
        logoUrl: ssrCompany.logoUrl || null,
        reputation: ssrCompany.reputation || [],
        officialCareersUrl: ssrCompany.officialCareersUrl || null,
        jobs: ssrCompany.jobs || [],
        total: ssrCompany.total || 0,
        ...(ssrCompany.program ? { program: ssrCompany.program } : {})
      };
      return { slug, data, state: "found", fromSsr: true };
    }
    if (ssrCompany?.notFound && ssrCompany.slug === slug && ssrCompany.country === country) {
      return { slug, data: null, state: "not-found", fromSsr: true };
    }
    return { slug, data: null, state: "loading" };
  });
  const current = page.slug === slug ? page : { slug, data: null, state: "loading" as LoadState };
  const state = current.state;
  const companyName = current.data?.companyName ?? null;
  const logoUrl = current.data?.logoUrl ?? null;
  const reputation = current.data?.reputation ?? [];
  const officialCareersUrl = current.data?.officialCareersUrl ?? null;
  const jobs = current.data?.jobs ?? [];
  const total = current.data?.total ?? 0;
  const program = current.data?.program ?? null;
  const showingSsr = page.slug === slug && page.fromSsr === true;

  useEffect(() => {
    if (!slug) {
      setPage({ slug, data: null, state: "not-found" });
      return;
    }
    // Waits for auth-provider's initial session resolution: with no session
    // the SSR view above is already the right one; with one, the refetch
    // gets the visitor's own tier.
    if (authLoading) return;
    if (showingSsr && !accessToken) return;

    let cancelled = false;
    setPage((prev) => (prev.slug === slug && prev.data ? prev : { slug, data: null, state: "loading" }));
    // Usually already in flight: the link that brought the visitor here
    // prefetched it on hover/press (company-page-client.ts).
    fetchCompanyPage(slug, country, accessToken)
      .then((data) => {
        if (cancelled) return;
        setPage(data ? { slug, data, state: "found" } : { slug, data: null, state: "not-found" });
      })
      .catch(() => {
        if (cancelled) return;
        // A failed refresh keeps whatever is already on screen.
        setPage((prev) => (prev.slug === slug && prev.data ? prev : { slug, data: null, state: "not-found" }));
      });
    return () => {
      cancelled = true;
    };
    // Dependencies intentionally exclude showingSsr: it only matters for the
    // first run after mount.
  }, [slug, accessToken, authLoading, country]);

  // B2B M2: one first-party count per company page opened (found only).
  const companyFound = current.state === "found";
  useEffect(() => {
    if (slug && companyFound) trackCompanyPageView(slug, country);
  }, [slug, country, companyFound]);

  // A company link passes what it already shows (name, logo, count), so
  // the header paints at once while the jobs load. Only trusted for the
  // slug it was built for.
  const linkPreview = (location.state as { companyPreview?: CompanyPreview } | null)?.companyPreview;
  const preview = linkPreview && slug && buildCompanyPath(linkPreview.companyName, country).endsWith(`/${slug}`) ? linkPreview : null;
  const headerName = state === "found" ? companyName : state === "loading" ? preview?.companyName ?? null : null;
  const headerLogo = state === "found" ? logoUrl : preview?.logoUrl ?? null;
  const headerTotal = state === "found" ? total : preview?.count ?? 0;

  // Same builder as server.ts's SSR head, so title/description don't change
  // when React mounts.
  const companyMeta = companyName ? buildCompanyMeta(companyName, total, country) : null;
  const notFoundCopy = companyNotFoundCopy(country);
  usePageMeta({
    title: companyMeta ? companyMeta.title : state === "not-found" ? COMPANY_NOT_FOUND_TITLE : "Cargando empresa... | BuscoTrabajo",
    description: companyMeta ? companyMeta.description : state === "not-found" ? notFoundCopy.text : "Cargando información de la empresa."
  });
  // Same builder and rows as the server HTML (company-insights.ts).
  const insights = companyName ? buildCompanyInsights(companyName, total, jobs, country) : null;

  const directoryPath = country === "VE" ? "/ve/empresas" : "/empresas";
  const dashboardPath = country === "VE" ? "/ve/dashboard" : "/dashboard";
  const onlyOfficialView = new URLSearchParams(location.search).get("origen") === "oficial";
  const officialJobs = jobs.filter((job) => job.source === "Portal oficial");
  const visibleJobs = onlyOfficialView ? officialJobs : jobs;

  const switchOrigin = (official: boolean) => {
    const nextParams = new URLSearchParams(location.search);
    if (official) nextParams.set("origen", "oficial");
    else nextParams.delete("origen");
    const qs = nextParams.toString();
    navigate(qs ? `${location.pathname}?${qs}` : location.pathname, { replace: true });
  };

  return (
    // While loading, the page keeps a screen's height so the footer never
    // rises into view and jumps when the content arrives.
    <div className={`bg-white ${state === "loading" ? "min-h-screen" : ""}`}>
      <section className="bg-gradient-to-b from-green-soft to-white">
        <div className="max-w-[1240px] mx-auto px-4 md:px-6 pt-6 pb-8 md:pt-12 md:pb-14">
          <nav aria-label="Ruta" className="mb-5 md:mb-7 flex flex-wrap items-center gap-2 text-sm font-semibold">
            <Link to={directoryPath} className="ink-card-sm ink-lift inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-foreground no-underline">
              <ArrowLeft className="h-4 w-4" aria-hidden="true" />
              Empresas
            </Link>
            <Link to={dashboardPath} className="rounded-full px-3 py-1.5 text-[#3d413e] hover:text-foreground">
              Ver todas las vacantes
            </Link>
          </nav>

          {state === "loading" && !headerName && (
            <div className="flex items-center gap-4 md:gap-6 animate-pulse">
              <div className="w-16 h-16 md:w-24 md:h-24 rounded-2xl bg-white border-2 border-foreground/20" />
              <div className="flex-1 space-y-3">
                <div className="h-8 w-2/3 rounded-lg bg-foreground/10" />
                <div className="h-5 w-40 rounded-full bg-foreground/10" />
              </div>
            </div>
          )}

          {state === "not-found" && (
            <div className="ink-card rounded-3xl bg-white p-8 md:p-12 text-center">
              <h1 className="font-heading font-bold text-2xl md:text-3xl">{notFoundCopy.heading}</h1>
              <p className="mt-2 text-[#3d413e]">{notFoundCopy.text}</p>
              <div className="mt-6 flex flex-wrap justify-center gap-2.5">
                {notFoundCopy.links.map((link, index) => (
                  <Button key={link.href} variant={index === 0 ? undefined : "outline"} onClick={() => navigate(link.href)}>
                    {link.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {headerName && (
            <div className="flex flex-wrap items-center gap-5 md:gap-8">
              <CompanyAvatar
                name={headerName}
                logoUrl={headerLogo}
                className="ink-card-sm md:ink-card w-16 h-16 md:w-24 md:h-24 text-2xl md:text-4xl rounded-2xl bg-white"
              />
              <div className="min-w-0 flex-[1_1_320px]">
                <h1 className="font-heading font-bold tracking-[-0.04em] leading-[1.05] text-[30px] md:text-[clamp(38px,4.5vw,58px)] break-words">
                  {headerName}
                </h1>
                <div className="mt-3 md:mt-4 flex flex-wrap items-center gap-2.5">
                  <span className="ink-card-sm inline-flex items-center gap-2 rounded-full bg-[#fdf1d3] px-3 py-1 text-sm font-semibold shadow-none">
                    <span aria-hidden="true" className="w-2.5 h-2.5 rounded-full bg-primary" />
                    {headerTotal.toLocaleString("es-CO")} vacante{headerTotal === 1 ? "" : "s"} activa{headerTotal === 1 ? "" : "s"}
                  </span>
                  {state === "found" && program?.verified && (
                    <span className="ink-card-sm inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-sm font-semibold shadow-none">
                      <BadgeCheck className="h-4 w-4 text-primary" aria-hidden="true" />
                      {VERIFIED_LABEL}
                    </span>
                  )}
                  {/* Employers whose own vacancies can't be read: a link to
                      their careers site, nothing copied
                      (src/data/official-careers-links.ts). */}
                  {state === "found" && officialCareersUrl && (
                    <a
                      href={officialCareersUrl}
                      target="_blank"
                      rel="nofollow noopener noreferrer"
                      className="ink-card-sm ink-lift inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1 text-sm font-semibold text-foreground no-underline"
                    >
                      Ver todas sus vacantes en su portal oficial
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {state === "loading" && headerName && (
        <section aria-busy="true" className="max-w-[1240px] w-full mx-auto px-4 md:px-6 py-8 md:py-12">
          <div className="h-7 md:h-9 w-2/3 max-w-md rounded-lg bg-foreground/10 animate-pulse mb-4 md:mb-6" />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
            {Array.from({ length: Math.min(Math.max(headerTotal, 2), 6) }).map((_, i) => (
              <div key={i} className="h-[120px] rounded-2xl border-2 border-foreground/15 bg-white animate-pulse" />
            ))}
          </div>
        </section>
      )}

      {state === "found" && companyName && (
        <>
          {hubEnrichmentFor(location.pathname) && (
            <div className="max-w-[1240px] w-full mx-auto px-4 md:px-6 pb-2 text-sm leading-relaxed text-[#3d413e] [&_h2]:font-heading [&_h2]:font-bold [&_h2]:text-xl [&_h2]:mb-3 [&_h2]:text-foreground [&_p]:max-w-[900px] [&_li]:mb-2 [&_dt]:font-bold [&_dd]:mb-3 [&_table]:mt-3 [&_table]:w-full [&_th]:pr-3 [&_th]:text-left [&_td]:py-1">
              <HubEnrichmentBlock
                hub={hubEnrichmentFor(location.pathname)!}
                facts={buildLiveFactRows({ total, salaryRange: salaryRangeFromJobs(jobs), updatedLabel: latestPublishedLabel(jobs) })}
              />
            </div>
          )}
          {reputation.length > 0 && (
            <section className="sr-host max-w-[1240px] w-full mx-auto px-4 md:px-6 pt-2 md:pt-4">
              <div className="sr ink-card-sm md:ink-card rounded-2xl md:rounded-3xl bg-[#e8f1fb] p-5 md:p-7">
                <h2 className="font-heading font-bold text-xl md:text-2xl tracking-[-0.02em] text-[#082f5c] mb-3">Reputación de {companyName}</h2>
                <ReputationBadges entries={reputation} />
              </div>
            </section>
          )}

          <section className="sr-host max-w-[1240px] w-full mx-auto px-4 md:px-6 py-8 md:py-12">
            <div className="mb-4 md:mb-6 flex flex-wrap items-center justify-between gap-3">
              <h2 className="sr font-heading font-bold text-[24px] md:text-[36px] leading-tight tracking-[-0.03em]">
                Vacantes activas de {companyName}
              </h2>
              {(officialJobs.length > 0 || onlyOfficialView) && (
                <div className="inline-flex flex-wrap items-center gap-1.5 ink-card-sm rounded-2xl bg-[#fbfaf6] p-1 shadow-none">
                  <button
                    type="button"
                    onClick={() => switchOrigin(true)}
                    aria-pressed={onlyOfficialView}
                    className={`rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold transition-colors ${
                      onlyOfficialView ? "bg-foreground text-white" : "text-foreground hover:bg-white"
                    }`}
                  >
                    Solo portal oficial ({officialJobs.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => switchOrigin(false)}
                    aria-pressed={!onlyOfficialView}
                    className={`rounded-xl px-3 py-1.5 text-xs md:text-sm font-semibold transition-colors ${
                      !onlyOfficialView ? "bg-foreground text-white" : "text-foreground hover:bg-white"
                    }`}
                  >
                    Todas las vacantes ({jobs.length})
                  </button>
                </div>
              )}
            </div>
            {visibleJobs.length === 0 ? (
              <div className="sr ink-card-sm rounded-2xl bg-[#fdf1d3] p-5 text-[#3d413e]">
                <p>
                  {onlyOfficialView
                    ? "Esta empresa no tiene vacantes proyectadas del portal oficial en este filtro."
                    : "Sin vacantes activas de esta empresa por ahora."}
                </p>
                {onlyOfficialView && jobs.length > 0 && (
                  <button
                    type="button"
                    onClick={() => switchOrigin(false)}
                    className="mt-3 rounded-xl border-2 border-foreground bg-white px-3.5 py-1.5 text-sm font-semibold text-foreground"
                  >
                    Ver todas las vacantes ({jobs.length})
                  </button>
                )}
              </div>
            ) : (
              <ul className="sr-stagger grid grid-cols-1 md:grid-cols-2 gap-3 md:gap-4">
                {visibleJobs.map((job) => (
                  <li key={job.jobId} className="sr">
                    {program?.featuredJobId === job.jobId && (
                      <p className="mb-1.5 text-xs font-bold uppercase tracking-wide text-primary">{FEATURED_LABEL}</p>
                    )}
                    <CategoryJobRow job={job} showCompany={false} origin={{ label: companyName, path: location.pathname }} />
                  </li>
                ))}
              </ul>
            )}
          </section>
          {insights && (
            <section data-company-facts className="sr-host max-w-[1240px] w-full mx-auto px-4 md:px-6 pb-8 md:pb-12">
              <h2 className="sr font-heading font-bold text-[24px] md:text-[36px] leading-tight tracking-[-0.03em]">{insights.heading}</h2>
              <p className="sr mt-2 md:mt-3 text-sm md:text-base leading-relaxed text-[#3d413e] max-w-[900px]">{insights.summary}</p>
              {insights.facts.length > 0 && (
                <div className="sr mt-4 md:mt-6 grid grid-cols-1 md:grid-cols-3 gap-3 md:gap-4">
                  {insights.facts.map((fact) => (
                    <div key={fact.label} className="ink-card-sm rounded-2xl bg-white p-4 md:p-5">
                      <h3 className="font-heading font-bold text-lg">{fact.label}</h3>
                      <ul className="mt-2 space-y-1.5 text-sm md:text-base text-[#3d413e]">
                        {fact.items.map((item) => (
                          <li key={item.label}>
                            {item.href ? (
                              <Link to={item.href} className="font-semibold text-foreground underline underline-offset-2">
                                {item.label}
                              </Link>
                            ) : (
                              item.label
                            )}{" "}
                            ({item.count})
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
              <div className="sr mt-4 space-y-1 text-sm leading-relaxed text-[#3d413e]">
                {[insights.latest, insights.basis].map((line) => line && <p key={line}>{line}</p>)}
              </div>
            </section>
          )}
          <ContentCta to={dashboardPath} />
        </>
      )}
    </div>
  );
}
