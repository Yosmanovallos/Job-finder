# Tasks — Phase F5 Official ATS Connectors

- [x] Create OpenSpec change `ats-connectors-f5` and catalog note `docs/source-catalog/f5-connectors-2026-12.md`.
- [x] Implement `src/direct/ats/avature.ts` (RSS + HTML fallback + `JobDetail` enrichment + `qtvc` stripping + `robots.txt` compliance).
- [x] Implement `src/direct/ats/recruitee.ts`, `pinpoint.ts`, `breezy.ts`, `bamboohr.ts`, and `rippling.ts`.
- [x] Wire all 6 ATS types into `types.ts`, `connectors.ts`, `tick.ts`, `ats-links.ts`, `cc-index.ts`, `direct-inventory-repository.ts`, and `inventory-probe.ts`.
- [x] Promote verified non-agency portals in `data/verified-official-portals-co.json` and add Electronic Arts (`avature:jobs.ea.com/en_US/careers`).
- [x] Add contract & security unit tests in `tests/validate-direct-f5-connectors.test.ts` and pass `tsc`, `eslint`, `import-verified-portals-inventory --dry-run`, and `npm run test:unit`.
