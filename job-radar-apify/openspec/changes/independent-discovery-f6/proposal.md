# Proposal — Phase F6: Independent Discovery of Multinationals & Off-Board Employers

## Why
Before Phase F6, `discover-direct-employers.ts` built its candidate pool exclusively from `loadDirectoryCandidates` (`SELECT ... FROM jobs WHERE direct_job_id IS NULL`). Any multinational or Colombian enterprise with zero active rows on LinkedIn, Computrabajo, Indeed, or Glassdoor — or if external job boards restrict access — could never enter discovery by corporate domain or ATS board.

The user specifically called out flagship international employers operating in Colombia (such as **Electronic Arts**, **McKinsey & Company**, **Stefanini**, consulting firms, tech/gaming studios, pharma, banking, and consumer multinationals) that must remain permanently tracked regardless of third-party job board presence.

## What Changes
- Add `data/independent-multinational-seeds.json`: curated sector registry of 72+ international and Colombian employers with verified corporate domains (`websiteDomain`), official career portal URLs (`careerPortalUrl`), and known ATS board references (`knownBoard`).
- Implement `src/direct/discovery/independent-discovery.ts`: pure validator, domain augmenter, off-board `DiscoveryCandidate` builder, and deterministic inventory planner (`provenance = 'independent_seed'`).
- Add CLI `scripts/direct-independent-discovery.ts` (`npm run direct:independent-discovery`), `--dry-run` by default, with insert-only `--execute` support into `ats_board_inventory` and `employer_discovery`.
- Wire `discover-direct-employers.ts` (`--include-independent`, enabled automatically on unfocused runs when `--min-count` allows or flag is passed) and domain augmentation so all 72+ verified corporate domains feed `probeSite`.
- Add offline unit tests in `tests/validate-independent-discovery.test.ts`.

## Non-Goals & Guardrails
- No writes to production; no changes to `src/server.ts`, `/dashboard` SWR cache, Render budget, or SEO/agent surfaces.
- Insert-only persistence: never overwrites sticky decisions (`verified`, `known`, `rejected`) or existing `employer_sources`.
