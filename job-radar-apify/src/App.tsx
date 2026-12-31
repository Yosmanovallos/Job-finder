import { Suspense, lazy, useEffect, useRef, type ReactNode } from "react";
import { BrowserRouter, Routes, Route, useLocation, Navigate } from "react-router-dom";
import Header from "./sections/Header.js";
import HomeLanding from "./sections/HomeLanding.js";
import SourcesAndProblem from "./sections/SourcesAndProblem.js";
import ComparisonAndProcess from "./sections/ComparisonAndProcess.js";
import Faq from "./sections/Faq.js";
import Footer from "./sections/Footer.js";
import ScrollToTop from "./components/ScrollToTop.js";
import BottomNav from "./components/BottomNav.js";
import FeedbackButton from "./components/FeedbackButton.js";
import { usePageMeta, PageMeta } from "./lib/use-page-meta.js";
import { ROUTE_META } from "./lib/page-meta.js";
import { getHomeContent } from "./lib/agent-readiness.js";
import {
  getEffectiveCountry,
  getStoredCountry,
  setStoredCountry,
  isCountryScopedUnprefixed,
  isVePrefixed
} from "./lib/country-context.js";
import { GUIDES_ENABLED, PAYWALL_ENABLED } from "./config.js";
import { AuthProvider } from "./auth/auth-provider.js";
import { SavedJobsProvider } from "./lib/saved-jobs.js";
import RequireAuth from "./auth/require-auth.js";
import { registerBuscoTrabajoWebMcp } from "./lib/webmcp.js";
import { captureAcquisition, trackPageView } from "./lib/analytics.js";
import { SOURCES_PAGE_DESCRIPTION, SOURCES_PAGE_TITLE } from "./lib/sources-page.js";

// Code-split everything past the landing page — visitors hitting "/" (the
// most common entrypoint) don't pay for Dashboard/Login/Pricing/Legal JS.
const Dashboard = lazy(() => import("./sections/Dashboard.js"));
// Dispatches to JobLanding (jobId, a UUID) or CategoryLanding (city/role
// slug) — see EmpleosRoute.tsx / job-seo.ts's isUuid for why one route
// pattern still covers both without colliding with server.ts's split.
const EmpleosRoute = lazy(() => import("./sections/EmpleosRoute.js"));
// /empleos and /ve/empleos: the national index page (ADR 0014).
const EmpleosIndex = lazy(() => import("./sections/EmpleosIndex.js"));
const CompanyLanding = lazy(() => import("./sections/CompanyLanding.js"));
const CompaniesDirectory = lazy(() => import("./sections/CompaniesDirectory.js"));
const Login = lazy(() => import("./sections/Login.js"));
const ResetPassword = lazy(() => import("./sections/ResetPassword.js"));
const AuthCallback = lazy(() => import("./sections/AuthCallback.js"));
const Pricing = lazy(() => import("./sections/Pricing.js"));
const Legal = lazy(() => import("./sections/Legal.js"));
const Account = lazy(() => import("./sections/Account.js"));
const PublicInfoPage = lazy(() => import("./sections/PublicInfoPage.js"));
const MarketReportPage = lazy(() => import("./sections/MarketReportPage.js"));
const Opiniones = lazy(() => import("./sections/Opiniones.js"));
const ParaEmpresas = lazy(() => import("./sections/ParaEmpresas.js"));
// Owner-only panel (server answers 404 unless ADMIN_USER_ID is set).
const AdminPanel = lazy(() => import("./sections/AdminPanel.js"));
// /adaptar-cv: the server answers 404 unless CV_STUDIO_ENABLED is set.
const CvStudio = lazy(() => import("./sections/CvStudio.js"));
// /guias (adsense-readiness F3): only routed while GUIDES_ENABLED is on.
const GuidesIndex = lazy(() => import("./sections/Guides.js").then((module) => ({ default: module.GuidesIndex })));
const GuidePage = lazy(() => import("./sections/Guides.js").then((module) => ({ default: module.GuidePage })));
// /herramientas calculators (adsense-readiness F5).
const ToolsIndex = lazy(() => import("./sections/Tools.js").then((module) => ({ default: module.ToolsIndex })));
const MinimumWageToolPage = lazy(() => import("./sections/MinimumWageTool.js"));
const TaxReformToolPage = lazy(() => import("./sections/TaxReformTool.js"));
const LiquidationToolPage = lazy(() => import("./sections/Tools.js").then((module) => ({ default: module.LiquidationToolPage })));
const NetSalaryToolPage = lazy(() => import("./sections/Tools.js").then((module) => ({ default: module.NetSalaryToolPage })));
const PrimaToolPage = lazy(() => import("./sections/Tools.js").then((module) => ({ default: module.PrimaToolPage })));
const Festivos2027ToolPage = lazy(() => import("./sections/Tools.js").then((module) => ({ default: module.Festivos2027ToolPage })));

function Landing() {
  // "/" (Colombia, default) vs "/ve" (Venezuela) — same pattern as
  // Dashboard.tsx: path-prefix detection, no route param, so this stays a
  // plain literal route in App.tsx instead of an optional-segment route.
  // By the time this mounts, AppRoutes below has already redirected away
  // from "/" if the visitor's stored preference was Venezuela, so a plain
  // prefix check here is safe.
  const location = useLocation();
  const country = getEffectiveCountry(location.pathname);
  const homeContent = getHomeContent(country === "VE" ? "VE" : "CO");

  usePageMeta({
    title: homeContent.title,
    description: homeContent.description
  });

  return <HomeLanding country={country} />;
}

// Wraps <Routes> instead of sitting beside it as a plain redirect
// component: rendering <Navigate> HERE, in place of <Routes>, means the
// wrong-country page (e.g. Dashboard for Colombia) never mounts for even
// one tick when the visitor's stored preference is Venezuela — no flash of
// the wrong content before the redirect fires. This is what makes "click
// the logo, land on / with a VE preference stored, end up on /ve" and
// "click a hardcoded /dashboard link from Footer/Pricing/etc." both work
// without having to hunt down and edit every such link across the app.
function AppRoutes() {
  const location = useLocation();
  const path = location.pathname;
  const isVePath = isVePrefixed(path);
  const scoped = isCountryScopedUnprefixed(path);
  const lastPageViewPath = useRef(path);

  useEffect(() => {
    captureAcquisition(location.search);
  }, [location.search]);

  useEffect(() => {
    // The inline GA config in index.html owns the first pageview. Every
    // later BrowserRouter path transition needs an explicit SPA pageview.
    // Comparing the path also avoids React StrictMode's development-only
    // effect replay from creating a duplicate initial view.
    if (lastPageViewPath.current === path) return;
    lastPageViewPath.current = path;
    // The owner's panel is not site traffic: never sent to GA4.
    if (path === "/admin" || path.startsWith("/admin/")) return;
    const timer = window.setTimeout(() => trackPageView(path), 0);
    return () => window.clearTimeout(timer);
  }, [path]);

  useEffect(() => {
    if (isVePath) setStoredCountry("VE");
    else if (scoped) setStoredCountry("CO");
  }, [path, isVePath, scoped]);

  if (!isVePath && scoped && getStoredCountry() === "VE") {
    return <Navigate to={path === "/" ? "/ve" : `/ve${path}`} replace />;
  }

  return (
    <Routes>
      <Route path="/" element={<Landing />} />
      <Route path="/dashboard" element={<Dashboard />} />
      {/* Venezuela mirror — same components throughout, each one
          reads the country off the "/ve" prefix itself (see
          Dashboard.tsx's comment for the pattern every one of
          these follows). Job detail pages are the one exception:
          country-agnostic by design (see job-seo.ts's
          buildJobPath) and stay at the single /empleos/:id route
          for every country — no /ve equivalent, so the sitemap/
          Indexing API pipeline (which only ever knows about
          /empleos/) never emits a URL this router wouldn't also
          serve. Category pages are the one exception that DOES get
          a /ve-prefixed route — but only for roles (city pages
          never do, a city name alone is already unambiguous — see
          job-seo.ts's ResolvedCategory comment). */}
      <Route path="/ve" element={<Landing />} />
      <Route path="/ve/dashboard" element={<Dashboard />} />
      <Route path="/empleos" element={<EmpleosIndex />} />
      <Route path="/ve/empleos" element={<EmpleosIndex />} />
      <Route path="/empleos/:id/:slug?" element={<EmpleosRoute />} />
      <Route path="/ve/empleos/:id" element={<EmpleosRoute />} />
      <Route path="/empresas" element={<CompaniesDirectory />} />
      <Route path="/empresas-oficiales" element={<CompaniesDirectory onlyOfficial />} />
      <Route path="/empresas/:slug" element={<CompanyLanding />} />
      <Route path="/ve/empresas" element={<CompaniesDirectory />} />
      <Route path="/ve/empresas/:slug" element={<CompanyLanding />} />
      <Route path="/login" element={<><PageMeta {...ROUTE_META["/login"]!} /><Login /></>} />
      <Route path="/reset-password" element={<><PageMeta {...ROUTE_META["/reset-password"]!} /><ResetPassword /></>} />
      <Route path="/auth/callback" element={<><PageMeta {...ROUTE_META["/auth/callback"]!} /><AuthCallback /></>} />
      {/* Pro plans unlock nothing while the paywall is off — server.ts 301s
          this path to "/" under the same flag. */}
      <Route path="/pricing" element={PAYWALL_ENABLED ? <Pricing /> : <Navigate to="/" replace />} />
      <Route path="/legal/terminos" element={<Legal type="terminos" />} />
      <Route path="/legal/privacidad" element={<Legal type="privacidad" />} />
      <Route path="/legal/uso-aceptable" element={<Legal type="uso-aceptable" />} />
      <Route path="/legal/cookies" element={<Legal type="cookies" />} />
      <Route path="/docs" element={<PublicInfoPage />} />
      <Route path="/about" element={<PublicInfoPage />} />
      <Route path="/metodologia" element={<PublicInfoPage />} />
      <Route path="/informes" element={<MarketReportPage />} />
      <Route path="/informes/:slug" element={<MarketReportPage />} />
      <Route path="/contact" element={<PublicInfoPage />} />
      <Route path="/privacy" element={<PublicInfoPage />} />
      {GUIDES_ENABLED ? <Route path="/guias" element={<GuidesIndex />} /> : null}
      {GUIDES_ENABLED ? <Route path="/guias/:slug" element={<GuidePage />} /> : null}
      <Route path="/adaptar-cv" element={<><PageMeta {...ROUTE_META["/adaptar-cv"]!} /><CvStudio /></>} />
      <Route path="/admin/*" element={<AdminPanel />} />
      <Route path="/herramientas" element={<ToolsIndex />} />
      <Route path="/herramientas/salario-minimo-2027" element={<MinimumWageToolPage />} />
      <Route path="/herramientas/reforma-tributaria-2027" element={<TaxReformToolPage />} />
      <Route path="/herramientas/calculadora-de-liquidacion" element={<LiquidationToolPage />} />
      <Route path="/herramientas/calculadora-salario-neto" element={<NetSalaryToolPage />} />
      <Route path="/herramientas/calculadora-prima-de-servicios" element={<PrimaToolPage />} />
      <Route path="/herramientas/festivos-colombia-2027" element={<Festivos2027ToolPage />} />
      <Route
        path="/cuenta"
        element={
          <RequireAuth>
            <>
              <PageMeta {...ROUTE_META["/cuenta"]!} />
              <Account />
            </>
          </RequireAuth>
        }
      />
      <Route
        path="/como-funciona"
        element={
          <>
            <PageMeta {...ROUTE_META["/como-funciona"]!} />
            <ComparisonAndProcess />
          </>
        }
      />
      <Route
        path="/fuentes"
        element={
          <>
            <PageMeta title={SOURCES_PAGE_TITLE} description={SOURCES_PAGE_DESCRIPTION} />
            <SourcesAndProblem standalone />
          </>
        }
      />
      <Route
        path="/preguntas"
        element={
          <>
            <PageMeta {...ROUTE_META["/preguntas"]!} />
            <Faq />
          </>
        }
      />
      <Route
        path="/opiniones"
        element={
          <>
            <PageMeta {...ROUTE_META["/opiniones"]!} />
            <Opiniones />
          </>
        }
      />
      <Route
        path="/para-empresas"
        element={
          <>
            <PageMeta {...ROUTE_META["/para-empresas"]!} />
            <ParaEmpresas />
          </>
        }
      />
    </Routes>
  );
}

// Scroll-driven section reveal (index.css `.scroll-reveal`) for every page
// except the CV studio (its own motion) and the dashboard, whose first-entry latency and sticky split pane are
// protected (docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).
function RevealMain({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const still = /^\/((ve\/)?dashboard|adaptar-cv)/.test(pathname);
  return <main className={still ? undefined : "scroll-reveal"}>{children}</main>;
}

function RouteFallback() {
  return (
    <div
      className="min-h-screen flex items-center justify-center"
      style={{ backgroundColor: "#fafafa" }}
    >
      <div className="w-6 h-6 rounded-full border-2 border-primary border-t-transparent animate-spin" />
    </div>
  );
}

export default function App() {
  useEffect(() => {
    const controller = registerBuscoTrabajoWebMcp();
    return () => controller?.abort();
  }, []);

  return (
    <AuthProvider>
      <BrowserRouter>
        <AppBody />
      </BrowserRouter>
    </AuthProvider>
  );
}

// Everything inside the router, shared by the browser (BrowserRouter above)
// and the server's home render (src/server/home-ssr.tsx, StaticRouter) so
// both produce the same tree for hydrateRoot.
export function AppBody() {
  // The owner's panel and the CV studio have their own header: no site chrome around them.
  const { pathname } = useLocation();
  const panel = pathname === "/admin" || pathname.startsWith("/admin/") || pathname === "/adaptar-cv";
  return (
        <SavedJobsProvider>
        <ScrollToTop />
        {/* No overflow-x-hidden here: setting overflow-x alone forces the
            browser to silently promote overflow-y from its default
            `visible` to `auto` too (a CSS quirk — the two axes can't be
            visible/non-visible at the same time), which turns this div into
            the page's real scroll container instead of the window. That
            breaks every `position: sticky` element anywhere below it (the
            dashboard's search bar and its split-pane detail panel included)
            — sticky positioning is computed against the nearest ancestor
            with non-visible overflow, and this one never actually needs to
            scroll internally (it has no height cap), so it just silently
            eats the stickiness. Sections that render wide decorative
            elements (HeroDemo, ComparisonAndProcess,
            ProductFeaturesPricingFaq) already scope their own
            overflow-x-hidden locally instead. */}
        <div className="min-h-screen bg-background text-foreground font-sans">
          {!panel && <Header />}
          <RevealMain>
            <Suspense fallback={<RouteFallback />}>
              <AppRoutes />
            </Suspense>
          </RevealMain>
          {!panel && <Footer />}
          {!panel && <BottomNav />}
          {!panel && <FeedbackButton />}
        </div>
        </SavedJobsProvider>
  );
}
