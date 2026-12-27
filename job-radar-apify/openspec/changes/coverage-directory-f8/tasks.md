# Tasks — Phase F8 Permanent Official Employers Directory & Coverage Health Monitor

- [x] Create OpenSpec change `coverage-directory-f8`.
- [x] Implement `src/direct/health-monitor.ts` and `scripts/direct-health-monitor.ts` (`npm run direct:health`) + update `docs/EXTERNAL-CRON-DISPATCH.md`.
- [x] Generate browser/SSR-safe `src/data/verified-official-careers-links.ts` and `src/data/verified-official-directory.ts` (zero `node:*` / `src/direct/*` imports).
- [x] Wire `includeVerifiedCatalog=true` in `src/server.ts` (`/api/companies/search`) and add the catalog mode toggle in `src/sections/CompaniesDirectory.tsx` without altering default SSR `/empresas-oficiales`.
- [x] Add `tests/validate-coverage-directory-f8.test.ts` and pass `tsc`, `eslint`, `npm run build`, and all 91 unit test suites (`npm run test:unit`).
