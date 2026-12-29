# Proposal: Official Vacancy Retention, Partial Magneto Boards, and Workday Multi-Location

## Why
Live production verification after F1–F8 showed that official corporate portals with open requisitions older than 30 days (Bancolombia with 28/31 open postings >30d and future 2027 `validThrough`; Electronic Arts with 4 open Bogotá postings from Nov 2026), large Magneto official portals whose `/v1/vacancies/{slug}` count differs from SSR `totalRows` (Seguros SURA / Sura Colombia with 61 vs 52, KPMG Colombia with 57 vs 58), and Workday multi-location or 31–90d roles (Rappi `COL-Bogotá`) were being dropped despite active verification on the employer's own portal.

## What Changes
1. **ADR 0018 Official Vacancy Freshness:** Keep `MAX_JOB_AGE_DAYS = 30` untouched for third-party job boards (`direct_job_id IS NULL`), while allowing verified open official ATS vacancies (`direct_jobs.closed_at IS NULL`, `jobs.direct_job_id IS NOT NULL`) up to `MAX_DIRECT_JOB_AGE_DAYS = 90` days (or `180` days when the ATS states an explicit future `valid_through` within `365` days), preserving original `published_at` dates in `JobPosting` JSON-LD.
2. **Safe Partial-Board Mode for Magneto (`>20` rows):** Add `partialBoard?: boolean` to `BoardListing` so `runSource` stores/updates verified rows with `applyClosures = false` when Magneto's API count differs from SSR `totalRows` or is absent, unlocking Seguros SURA, KPMG Colombia, and >20 Magneto portals without false closures.
3. **Workday `additionalLocations` & `30+` Detail Priority + Curated Sura/KPMG/Protección Aliases:** Parse `jobPostingInfo.additionalLocations` without primary-country veto on secondary Colombian offices, prioritize `<30d` rows before inspecting `30+` rows within `detailBudget`, and register verified aliases/catalog entries for Seguros SURA (`Sura Colombia`, `EPS SURA`, `Suramericana`), KPMG Colombia, and Protección.

## Impact
- Zero schema migrations; zero impact on `server.ts` direct-module isolation, `/dashboard` SWR cache, or Render Starter budget.
- Strictly preserves 30-day freshness on all scraped third-party job boards and truthful `datePosted` in SEO structured data.
