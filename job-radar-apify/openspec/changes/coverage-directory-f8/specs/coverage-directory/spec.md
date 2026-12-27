# Specification — Phase F8 Permanent Official Employers Directory & Coverage Health Monitor

## Requirements

### Requirement: Permanent Verified Official Portals Catalog View
`GET /api/companies/search?country=CO&onlyOfficial=true&includeVerifiedCatalog=true` SHALL merge live official companies (`count > 0`) with the permanent verified corporate portals catalog (`VERIFIED_OFFICIAL_PORTALS_CO`), ordering active hiring companies first and 0-vacancy verified portals alphabetically with their external `https://` `portalUrl`, while leaving default `onlyOfficial=true` and SSR `/empresas-oficiales` completely unchanged.

#### Scenario: Active official companies and 0-vacancy verified portals coexist without 404 internal links
- **WHEN** `mergeOfficialCompaniesWithVerifiedCatalog` merges active official companies with `VERIFIED_OFFICIAL_PORTALS_CO`
- **THEN** active companies retain `count > 0` for internal `/empresas/:slug?origen=oficial` navigation, 0-vacancy verified portals expose `count === 0` and `portalUrl` (`https://...`) for direct external navigation, and `src/server.ts` imports zero modules from `src/direct/*`.

### Requirement: Official Careers Fallback Links for Non-Connector Employers
`getOfficialCareersUrl` SHALL return verified `https://` official career portal URLs for `link_only` and `unsupported` employers (including McKinsey & Company and Stefanini) while returning `null` for `connector` employers read directly from their own ATS board (such as Bancolombia).

### Requirement: Deterministic Direct Coverage & Cadence SLO Health Monitor
`evaluateDirectCoverageHealth` SHALL classify tick cadence gaps, per-ATS failure/429 rates, stale enabled boards, and untracked catalog connectors into `"healthy" | "degraded" | "critical"` with structured alerts and PII-free numeric metrics.
