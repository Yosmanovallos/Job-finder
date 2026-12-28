# Proposal — Phase F8: Permanent Official Employers Directory & Coverage Health Monitor

## Why
Before Phase F8, two structural gaps remained in BuscoTrabajo's official-employers system:
1. **Disappearing Employers on `/empresas-oficiales`**: When an employer's last direct vacancy expired past the 30-day window (or when an employer's portal is `link_only` / `unsupported`), the company disappeared completely from `/empresas-oficiales`, hiding 1,000+ verified corporate portals from job seekers. Meanwhile, `/empresas/:slug` intentionally returns `HTTP 404` (`noindex`) for 0-vacancy companies to protect SEO against thin pages (`CPC-05`).
2. **Silent Cadence & Provider Degradation**: GitHub Actions scheduled runs experienced multi-hour gaps (up to 4h28m) and provider-specific error bursts (Workday `HTTP 429`, Magneto `HTTP 504` / timeouts) while still exiting `0` in CI without a dedicated SLO health evaluator or documented `cron-job.org` hourly reinforcement for `direct-employers-tick.yml`.

## What Changes
- **Coverage & Cadence Health Monitor (`src/direct/health-monitor.ts` + `scripts/direct-health-monitor.ts`)**:
  - Pure deterministic SLO evaluator (`evaluateDirectCoverageHealth`) detecting schedule gaps (`> 2.5h` warn / `> 4.0h` critical), per-provider failure rates (`>= 30%` warn / `>= 50%` critical) and `429` bursts, stale enabled boards (`> 6h`), and un-inventoried supported catalog connectors.
  - Read-only CLI `npm run direct:health` (`--census-json` offline or `READ ONLY` DB snapshot, PII-safe numeric JSON mode).
  - Document optional `$0` `cron-job.org` hourly reinforcement for `direct-employers-tick.yml` (minute `17`) in `docs/EXTERNAL-CRON-DISPATCH.md`.
- **Permanent Verified Official Portals Directory (`src/data/verified-official-directory.ts` & `CompaniesDirectory.tsx`)**:
  - Expand `src/data/verified-official-careers-links.ts` to cover verified non-agency `link_only` AND `unsupported` portals (including McKinsey & Company, Stefanini, EPAM, Bain, etc.), while keeping `mode: "connector"` employers (`Bancolombia`) returning `null` in `getOfficialCareersUrl`.
  - Generate browser/SSR-safe `src/data/verified-official-directory.ts` (zero `node:*` or `src/direct/*` imports) with `VERIFIED_OFFICIAL_PORTALS_CO` (1,400+ verified portals) and `mergeOfficialCompaniesWithVerifiedCatalog`.
  - Support `includeVerifiedCatalog=true` on `GET /api/companies/search` (`country=CO&onlyOfficial=true`) and add a toggle on `/empresas-oficiales` (`Con vacantes hoy` [default SSR] vs `Catálogo verificado`), linking `count === 0` entries directly to their external `https://` official portal (`rel="nofollow noopener noreferrer"`) so zero links ever hit a 404 `/empresas/:slug`.

## Non-Goals & Guardrails
- Zero changes to default `/empresas-oficiales` SSR HTML, canonical tags, `ItemList` JSON-LD, `/dashboard` SWR cache, CO/VE warmup, or Render `< USD 10/month` budget.
- Strict server isolation preserved (`src/server.ts` never imports `src/direct/*` or `src/db/direct-*`).
