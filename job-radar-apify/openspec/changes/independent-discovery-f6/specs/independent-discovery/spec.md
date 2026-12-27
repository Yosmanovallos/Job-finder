# Specification — Phase F6 Independent Multinational & Off-Board Employer Discovery

## Requirements

### Requirement: Curated Independent Employer Seeds Registry
The repository SHALL maintain `data/independent-multinational-seeds.json` containing verified non-agency multinational and Colombian employers across strategic sectors (`tech_gaming`, `consulting_services`, `banking_fintech`, `pharma_healthcare`, `consumer_industrial`, `colombia_enterprises`) with unique `companyKey`s (`length >= 3`), valid public `websiteDomain`s, and optional `careerPortalUrl` / `knownBoard` references.

#### Scenario: Zero agencies, zero key collisions, valid domains and ATS refs
- **WHEN** `parseIndependentSeeds` loads `data/independent-multinational-seeds.json`
- **THEN** every entry validates without agency matches, placeholder/weak keys, duplicate `companyKey`s, private hosts, or malformed `knownBoard` references, and includes Electronic Arts, McKinsey & Company, and Stefanini.

### Requirement: Off-Board Candidate & Domain Injection
`augmentCuratedDomainsWithSeeds` and `mergeOffBoardDiscoveryCandidates` SHALL supply verified corporate domains and off-board `DiscoveryCandidate` entries (`directoryCount: 0`) for seed employers absent from job-board listings without overriding existing `curated_json` domains or duplicating in-board employers.

#### Scenario: Employer absent from job boards enters discovery
- **WHEN** Electronic Arts or McKinsey & Company has zero rows in `jobs` (`directoryEntries = []`)
- **THEN** `mergeOffBoardDiscoveryCandidates` emits them with their verified `websiteDomain` (`ea.com`, `mckinsey.com`) and `directoryCount: 0`.

### Requirement: Dry-Run-First Independent Inventory Planner
`planIndependentDiscovery` and `scripts/direct-independent-discovery.ts` SHALL default to `--dry-run`, classifying boards into `alreadyOwned`, `alreadyInventoried`, `newSupportedPending`, and `newUnsupportedTracked` without touching the database unless `--execute` is explicitly provided against an allowed database.
