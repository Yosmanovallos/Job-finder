# Tasks — Phase F7 Generic Corporate JSON-LD & Sitemap Connector

- [x] Create OpenSpec change `jsonld-portals-f7`.
- [x] Implement `src/direct/ats/jsonld-site.ts` (`JSONLD_SITE_REF`, `robots.txt` + `Sitemap:` discovery, inline `JobPosting` + sitemap/detail extraction under `detailBudget`, strict `TELECOMMUTE` & Colombia rules).
- [x] Wire `jsonld_site` into `types.ts`, `connectors.ts`, `ats-links.ts`, and `inventory-probe.ts`.
- [x] Promote verified `Portal propio (JSON-LD)` portals in `data/verified-official-portals-co.json`.
- [x] Add `tests/validate-direct-jsonld-site.test.ts` and pass `tsc`, `eslint`, `import-verified-portals-inventory --dry-run`, and `npm run test:unit`.
