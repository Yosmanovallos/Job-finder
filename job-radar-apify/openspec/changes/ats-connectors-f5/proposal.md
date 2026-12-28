# Proposal — Phase F5: Official ATS Connectors Expansion (Avature, Electronic Arts, Recruitee, Pinpoint, BreezyHR, BambooHR, Rippling)

## Why
Phase F1–F4 audited the 1,434 verified Colombian corporate career portals, unified multi-brand identities, rotated discovery across all job boards, and hardened Workday/Magneto reliability. However, 275 verified corporate portals — plus flagship multinational employers such as **Electronic Arts** (`jobs.ea.com/en_US/careers` on Avature) — remain without direct extraction (`unsupported`). Six public, `robots.txt`-compliant ATS platforms account for over 100 verified corporate portals in Colombia:
1. **Avature** (Electronic Arts, Siemens, Lenovo, Slalom Consulting, Baker McKenzie, MetLife Colombia, Enel Colombia)
2. **BreezyHR** (`{slug}.breezy.hr/json`)
3. **BambooHR** (`{slug}.bamboohr.com/careers/list` + `/careers/{id}/detail`)
4. **Rippling** (`api.rippling.com/platform/api/ats/v1/board/{slug}/jobs`)
5. **Recruitee** (`{slug}.recruitee.com/api/offers/`)
6. **Pinpoint** (`{slug}.pinpointhq.com/postings.json`)

Meanwhile, platforms restricted by `robots.txt` (`Buk`: `Disallow: /`) or explicit ToS clauses (`Gupy` ToS §1.2) remain strictly `link_only`.

## What Changes
- Implement 6 deterministic connectors under `src/direct/ats/`: `avature.ts`, `recruitee.ts`, `pinpoint.ts`, `breezy.ts`, `bamboohr.ts`, and `rippling.ts`.
- Wire all 6 connectors into `DIRECT_ATS_TYPES`, `CONNECTORS`, `FAST_LANE_ATS`, `DETECTABLE_ATS_TYPES`, `atsLinkFromUrl`, `CC_PATTERNS`, `ATS_URL_PATTERN`, and `inventory-probe.ts`.
- Upgrade eligible verified non-agency portals in `data/verified-official-portals-co.json` to `mode: "connector"`, and add **Electronic Arts** (`avature:jobs.ea.com/en_US/careers`).
- Add offline contract and adversarial tests in `tests/validate-direct-f5-connectors.test.ts`.

## Non-Goals & Guardrails
- No writes against production; no changes to `src/server.ts`, `/dashboard` SWR cache, Render budget, or SEO/agent contracts.
- Never scrape `Buk` or `Gupy` without explicit authorization; never pass `qtvc=` session tokens on Avature URLs.
