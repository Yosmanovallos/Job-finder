# Proposal — Phase F7: Generic Official Corporate Portals Connector (`jsonld_site` via Sitemap & Schema.org `JobPosting`)

## Why
Beyond commercial ATS platforms (Greenhouse, Workday, Avature, Workable, etc.), many Colombian and international companies host their own custom career portals that publish structured `Schema.org/JobPosting` JSON-LD and/or XML sitemaps for Google for Jobs (`Portal propio (JSON-LD)` in the 1,435-portal study, such as CFA Cooperativa Financiera and UNAD). Building bespoke HTML/CSS scrapers per corporate site is brittle; reading standard `Sitemap` + `application/ld+json` `JobPosting` blocks follows `AGENTS.md` Source Priority (`feed estructurado (sitemap) → HTML + JSON-LD`) with zero headless browser overhead.

## What Changes
- Implement `src/direct/ats/jsonld-site.ts` (`atsType: "jsonld_site"`):
  - Validates `JSONLD_SITE_REF` (`{host}[/{seg1}[/{seg2}]]`, rejecting IP literals, ports, and path traversal).
  - Enforces RFC 9309 `robots.txt` compliance before every page or sitemap fetch, and harvests same-origin `Sitemap:` directives.
  - Supports `ETag` / `Last-Modified` (`304 Not Modified`) when the entry career page embeds inline `JobPosting` JSON-LD (`JobPosting`, array, `@graph`, or `ItemList`).
  - Falls back to same-origin job links + XML sitemaps (`<urlset>` and 1-level `<sitemapindex>`, filtering `<lastmod>` older than 45 days and capping candidate URLs), fetching unseen detail pages within `detailBudget`.
  - Applies BuscoTrabajo's strict `TELECOMMUTE` rule (`jobLocationType: TELECOMMUTE` counts as remote only without a physical `jobLocation`, and requires explicit Colombia `applicantLocationRequirements` or Colombian `jobLocation`).
- Wire `jsonld_site` into `types.ts`, `connectors.ts`, `ats-links.ts`, and `inventory-probe.ts`.
- Promote verified `Portal propio (JSON-LD)` entries in `data/verified-official-portals-co.json` to `mode: "connector"`.
- Add offline contract & adversarial tests in `tests/validate-direct-jsonld-site.test.ts`.

## Non-Goals & Guardrails
- No Playwright/headless browser execution; custom SPA sites without JSON-LD stay `unsupported`.
- No changes to `src/server.ts`, `/dashboard` SWR cache, Render budget, or production database.
