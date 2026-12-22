# Partner API

## ADDED Requirements

### Requirement: Complete catalogue
The active partner copy SHALL equal the canonical live catalogue of the enabled sources.
#### Scenario: Totals differ
- WHEN the copy and the catalogue do not match during a refresh
- THEN the refresh rolls back and the previous copy stays available

### Requirement: Exact vacancy quota
A vacancy SHALL count at most once per client and period.
#### Scenario: Parallel requests near the limit
- WHEN several requests run at once with little quota left
- THEN the total charged never exceeds the plan limit
#### Scenario: Quota used up
- WHEN no quota is left and the next vacancy was not delivered in the period
- THEN the API answers 429 `vacancy_quota_exceeded` and charges nothing

### Requirement: Isolation from the site
Partner requests SHALL use their own connections and bounded concurrency, and
SHALL NOT be cached by shared caches or feed the site's IP blocker.

### Requirement: Off by default
Without `PARTNER_API_ENABLED=true` every `/partner` path SHALL be an ordinary 404.

### Requirement: Documentation matches behaviour
Every route and parameter SHALL be generated from the endpoint registry, and
responses SHALL match the published schemas.
