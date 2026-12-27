# Specification — Phase F7 Generic Corporate `Sitemap + JSON-LD JobPosting` Connector (`jsonld_site`)

## Requirements

### Requirement: Strict Reference, `robots.txt` & Same-Origin Enforcement
`jsonld_site` SHALL accept only public hostnames with 0–2 clean path segments (`JSONLD_SITE_REF`), check `robots.txt` (RFC 9309) before every HTTP request, ignore cross-origin URLs in sitemaps or links, and cap sitemap XML reads (at most 3 XML documents and 200 candidate job URLs).

#### Scenario: Disallowed path or cross-origin sitemap URL
- **WHEN** `robots.txt` disallows `/trabaja-con-nosotros` or a sitemap lists an external domain URL
- **THEN** disallowed paths fail closed (`bloqueado por robots.txt`) and cross-origin URLs are ignored without HTTP requests.

### Requirement: Inline & Sitemap-Driven `Schema.org/JobPosting` Extraction
`jsonld_site` SHALL parse `JobPosting` nodes from single objects, JSON arrays, `@graph`, and `ItemList`, decode HTML entities and sanitize HTML via `htmlToText`, preserve `knownIds` as `partial: true` without re-fetching detail pages, pre-filter sitemap `<lastmod>` older than 45 days, and honor `detailBudget` (`deferred` for remaining unseen URLs).

#### Scenario: Inline `ItemList` and sitemap-backed detail pages
- **WHEN** a corporate portal publishes either inline `JobPosting` JSON-LD on its careers hub or individual job URLs in `/sitemap.xml`
- **THEN** `listBoard` returns `{ kind: "complete" }` with structured Colombian locations, dates, descriptions, and employer names, and rejects false `TELECOMMUTE` flags on physical non-Colombian offices.
