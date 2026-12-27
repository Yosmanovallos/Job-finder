# Tasks — Phase F6 Independent Multinational & Off-Board Discovery

- [x] Create OpenSpec change `independent-discovery-f6`.
- [x] Author `data/independent-multinational-seeds.json` covering 72+ international & Colombian employers across 6 sectors.
- [x] Implement `src/direct/discovery/independent-discovery.ts` (validation, domain augmentation, off-board candidate merging, dry-run/execute planner).
- [x] Implement `scripts/direct-independent-discovery.ts` (`--dry-run` default, `--execute` insert-only) and wire `discover-direct-employers.ts`.
- [x] Add `tests/validate-independent-discovery.test.ts` and pass `tsc`, `eslint`, `direct:independent-discovery --dry-run`, and `npm run test:unit`.
