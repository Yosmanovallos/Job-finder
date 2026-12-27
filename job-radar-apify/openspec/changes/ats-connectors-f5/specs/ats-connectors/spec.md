# Specification — Phase F5 Official ATS Connectors

## Requirements

### Requirement: Avature Official Career Portals Connector (`avature`)
The `avature` connector SHALL validate `atsRef` as `{host}/{locale}/{portal}[/{subportal}]` on a public hostname (rejecting IP literals and ports), check `robots.txt` via RFC 9309 before every request, strip any `qtvc` query parameter from all URLs, query keyword RSS feeds (`Colombia`, `Bogota`) with HTML `<article>` fallback when RSS is disabled, deduplicate by posting ID, preserve previously verified `knownIds` as `partial: true`, and enrich unseen postings within `detailBudget` from `JobDetail` HTML so keyword matches outside Colombia (e.g., Mexico City titles mentioning Colombia) are rejected by `Location(s)`.

#### Scenario: Electronic Arts and Siemens Avature portals
- **WHEN** `listBoard({ atsType: "avature", atsRef: "jobs.ea.com/en_US/careers" }, http, { detailBudget: 5 })` runs against a mocked EA Bogotá RSS feed and `JobDetail` page
- **THEN** it strips any `qtvc=` parameter, extracts Bogotá locations, workplace, published date, and sanitized description text, and rejects postings whose detail `Location(s)` is outside Colombia.

### Requirement: Public JSON ATS Connectors (`recruitee`, `pinpoint`, `breezy`, `bamboohr`, `rippling`)
Each JSON ATS connector SHALL validate its `atsRef` strictly before constructing URLs, support conditional `ETag`/`Last-Modified` (`304 Not Modified`), respect `robots.txt` on career-site hosts, map only explicitly stated ATS fields (never inventing dates, cities, or workplaces), and Bound detail calls by `detailBudget` for unseen Colombian postings (`bamboohr`, `rippling`, `breezy`).

#### Scenario: Conditional 304 and Colombia filtering across all 5 JSON connectors
- **WHEN** each connector receives `HTTP 304` or a `200` payload mixing Colombian and non-Colombian postings
- **THEN** `304` returns `{ kind: "not_modified" }`, `200` returns `{ kind: "complete" }` with structured `countryCodes` / `locationTexts`, and `selectColombianPostings` keeps only live Colombian postings.

### Requirement: Discovery URL Detection & Curated Catalog Promotion
`atsLinkFromUrl`, `CC_PATTERNS`, and `ATS_URL_PATTERN` SHALL recognize URLs for `avature`, `recruitee`, `pinpoint`, `breezy`, `bamboohr`, and `rippling`. `data/verified-official-portals-co.json` SHALL promote verified non-agency portals on these platforms to `mode: "connector"`, include Electronic Arts, keep `Buk` and `Gupy` as `link_only`, and maintain `total === portals.length`.
