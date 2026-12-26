## ADDED Requirements

### Requirement: Keep evidence separate
The report SHALL preserve names, catalog entries, board identities and historical decisions independently.

#### Scenario: Company name matches a supported portal
- **WHEN** only a normalized name or a manual lead matches
- **THEN** report a review candidate without claiming ownership or opening the URL

#### Scenario: Alias has a confirmed owner
- **WHEN** a stored alias owns a board with live direct jobs but no current projection
- **THEN** report the projection gap and retain the board counters independently of its aliases

### Requirement: Isolate the census
The command SHALL operate outside public requests and avoid writes to the database.

#### Scenario: Snapshot mode
- **WHEN** given three public files and dry-run
- **THEN** read no database, write no report and leave unknown counts null

#### Scenario: Database mode
- **WHEN** reading discovery, inventory and active sources
- **THEN** use one read-only repeatable snapshot with time and row limits or fail without publishing partial counts

#### Scenario: Historical runs are supplied
- **WHEN** supplied runs include errors, 304 responses and suspect reads
- **THEN** preserve the last complete count, flag missing observations separately and never infer activation
- **AND** reject duplicate runs or boards and inconsistent totals
