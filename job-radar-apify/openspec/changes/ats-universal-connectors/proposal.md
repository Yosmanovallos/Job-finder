# Proposal: `ats-universal-connectors` (ADR 0019)

## Motivation
Expand BuscoTrabajo's official direct-employer engine from 23 to 40 deterministic ATS connectors, unlocking ~160+ previously `unsupported` / `link_only` verified corporate portals in `data/verified-official-portals-co.json` (Oracle Recruiting Cloud, JazzHR, Zoho Recruit, Comeet, Aira, HiringRoom, Jobvite, Trakstar Hire, Personio, Gem, Freshteam, ADP Workforce Now, Paylocity, UKG Pro/UltiPro, JOIN, Manatal, JobScore, plus Workday `myworkdaysite.com` and Eightfold PCSX portals) while strictly respecting RFC 9309 `robots.txt`, WAF/auth boundaries, staffing-agency exclusions, and all server/SEO/performance invariants.

## Scope
1. **17 New Official ATS Connectors (`src/direct/ats/*.ts`):**
   `oracle`, `jazzhr`, `zohorecruit`, `comeet`, `aira`, `hiringroom`, `jobvite`, `trakstar`, `personio`, `gem`, `freshteam`, `adp`, `paylocity`, `ultipro`, `join`, `manatal`, `jobscore`.
2. **Existing Connector URL & Catalog Upgrades:**
   - `workdayRefFromUrl` support for `wd{N}.myworkdaysite.com/recruiting/{tenant}/{site}` (Bavaria / AB InBev, Intcomex, Mondelēz, Parexel, RedHat, WFP).
   - Eightfold PCSX mapping for Haleon (`careers.haleon.com@haleon.com`) and Autodesk (`autodesk.eightfold.ai@autodesk.com`).
   - Full discovery integration across `ats-links.ts`, `cc-index.ts`, `inventory-probe.ts`, and `direct-inventory-repository.ts`.
   - Curated approval queue ordering (`pending` first + recording `no_colombia` / `blocked` / `error` transitions on `pending` rows) so large curated batches converge in bounded runs.
3. **Catalog, Directory & Alias Synchronization:**
   - Upgrade eligible entries in `data/verified-official-portals-co.json` and `data/independent-multinational-seeds.json`.
   - Regenerate browser/SSR-safe `src/data/verified-official-careers-links.ts` and `src/data/verified-official-directory.ts`.
   - Add brand aliases in `data/curated-employer-aliases.json` (Bavaria, EPM, Alsea/Starbucks/Domino's/Burger King, Ocensa, Cenit, Jaramillo Mora, DIRECTV, Chubb, Aseguradora Solidaria, Berlitz, Haleon).

## Non-Goals & Guardrails
- No scraping of `robots.txt`-disallowed (`Buk`), ToS-prohibited (`Gupy`, `Meta`), WAF-challenged (`IBM`), or auth-gated (`careers.rappi.com/api`) surfaces.
- Zero imports from `src/direct/*` or `src/db/direct-*` in `src/server.ts`.
- Zero changes to `/dashboard` SWR cache, Render Starter budget, or third-party 30-day job-board freshness.

## Verification Gates
- `npx tsc --noEmit -p .`
- ESLint (`0` errors on all modified/created files)
- Offline unit suite (`tests/validate-direct-universal-connectors.test.ts` + full `npm run test:unit`)
- Live read-only canaries across all new ATS connectors
- GitHub Actions `PR gate` (`Types and build`, `Unit tests`, `Integration tests`) green before merge
