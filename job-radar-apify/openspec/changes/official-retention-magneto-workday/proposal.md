# Proposal: Partial Magneto Boards and Workday Multi-Location (30-Day Uniform Freshness Restored)

## Why
Large Magneto official portals whose `/v1/vacancies/{slug}` count differs from SSR `totalRows` (Seguros SURA / Sura Colombia with 61 vs 52, KPMG Colombia with 57 vs 58) and Workday multi-location roles (`additionalLocations` with `COL-` offices) were being dropped despite active verification on the employer's own portal. Note (2026-12-30): the 90/180-day official retention override originally included in §1 was rolled back per owner directive so ALL vacancies across boards and official portals strictly obey `MAX_JOB_AGE_DAYS = 30` days (`ADR 0005`, `PRODUCT.md` Principle 5, `/metodologia`).

## What Changes
1. **Strict 30-Day Uniform Freshness (`ADR 0005`):** Enforce `MAX_JOB_AGE_DAYS = 30` and `valid_through > NOW()` uniformly across third-party boards and official ATS portals (`direct_jobs` and `jobs`), preserving original `published_at` dates in `JobPosting` JSON-LD.
2. **Safe Partial-Board Mode for Magneto (`>20` rows):** Add `partialBoard?: boolean` to `BoardListing` so `runSource` stores/updates verified rows with `applyClosures = false` when Magneto's API count differs from SSR `totalRows` or is absent, unlocking Seguros SURA, KPMG Colombia, and >20 Magneto portals without false closures.
3. **Workday `additionalLocations` + Curated Sura/KPMG/Protección Aliases:** Parse `jobPostingInfo.additionalLocations` without primary-country veto on secondary Colombian offices while skipping `Posted 30+ Days Ago` rows upfront, and register verified aliases/catalog entries for Seguros SURA (`Sura Colombia`, `EPS SURA`, `Suramericana`), KPMG Colombia, and Protección.

## Impact
- Zero schema migrations; zero impact on `server.ts` direct-module isolation, `/dashboard` SWR cache, or Render Starter budget.
- Strictly enforces 30-day freshness across the entire platform and truthful `datePosted` in SEO structured data.
