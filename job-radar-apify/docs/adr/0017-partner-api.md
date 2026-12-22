# ADR 0017: authenticated partner API

- Status: accepted for implementation, shipped off by default
- Date: 2026-12-21
- Related: ADR 0013 (free public sample, unchanged), 0005 (freshness), 0006 (official vacancies)

## Context

The free API of ADR 0013 is a small anonymous sample. Companies that want the
whole catalogue need an authenticated product with durable quotas, a change
feed and bulk delivery. ADR 0013 left that for a separate change. The site runs
in one small process with a five-connection database pool, and the canonical
vacancy query is expensive, so partner traffic must not use either.

## Decision

1. **Separate surface.** `/partner/v1/*`, `/partner/docs` and
   `/partner/openapi.json`, handled before any site middleware. With
   `PARTNER_API_ENABLED` unset they do not exist (ordinary 404). `/api/v1`,
   MCP, A2A, WebMCP, `/openapi.json`, llms.txt, robots and sitemaps are
   unchanged and do not mention it.
2. **Prepared copy.** `scripts/partner-api-refresh.ts` runs in GitHub Actions,
   never in the web process. In one REPEATABLE READ transaction it computes the
   canonical ids with the site's own SQL builders, transforms only the rows
   whose content hash changed, and marks missing ones closed. If the copy does
   not equal the catalogue, it rolls back and the last good copy stays live.
   `last_seen_at` is joined at read time: hashing it would rewrite every row.
3. **Change feed.** Each write gets an increasing `change_seq`. Clients poll
   `/changes` with a cursor. Closed rows are kept 60 days; an older cursor
   answers 410 so a client never misses closures silently. A row whose
   delivered record is unchanged is not announced.
4. **Bulk file.** The daily refresh stores gzip members of 1,000 JSON lines.
   Concatenated members are a valid gzip file, so the web process only copies
   bytes. The file is plan-gated and capped per day; it does not use the
   vacancy quota, because it always contains the whole catalogue.
5. **Quota.** A vacancy counts once per client and calendar month (Bogotá), or
   once in the whole trial. Deliveries are rows with a primary key, charged in
   a transaction before the response, so the count is exact across restarts
   and parallel requests. Request counters are buffered and flushed as deltas.
6. **Isolation.** Own pool of two connections with a statement timeout, a
   global concurrency cap whose slots rest three times what they worked, a
   bounded queue (503 when full), and per-client
   rate, concurrency and daily limits.
7. **Keys.** 256-bit random, stored as SHA-256 plus a short hint, shown once,
   accepted only in the Authorization header. Issued from `/admin`, a local
   script or, for a user's own access, `/cuenta#api`; never from a workflow: this repository's logs are public.
8. **One registry.** `src/partner-api/endpoints.ts` declares every route and
   parameter. The router, the OpenAPI document and the docs page are generated
   from it. Limits live in `plans.ts`.

9. **Self-service.** A signed-in user starts one trial by creating a token in
   `/cuenta#api` and manages only their own tokens (`partner_clients.user_id`,
   unique, deleted with the account). Trials per day are capped for everybody
   together. A bigger plan starts with a message and only the owner sets it. No
   prices are shown and no public page announces the section.

10. **Mass requests.** Requests without a possible key have a small allowance
    per IP. Invented keys are rejected against an in-memory list of hashes, so
    they never reach the database. Trials wait in their own line. A request
    keeps its client's slot until the answer has left, with a deadline.

## Amendment 1 (2026-12-22, requested by the owner): indexable documentation

`/partner/docs` is a public landing page: indexable, with its own title,
canonical and JSON-LD (`docs-seo.ts`), listed in `sitemap-pages.xml` only
while the API is on, and linked from the footer, `/para-empresas` and the
homepage (section under the cities). This
replaces "sitemaps are unchanged" and "no public page announces the section".
Everything else under `/partner` stays `noindex`. No prices are shown, and
the public agent surfaces (`/docs`, llms.txt, `/openapi.json`, MCP, A2A,
WebMCP) still do not mention it. Turning the API off for good also means
removing those two links.

## Data rules

Every canonical vacancy is delivered. Absent facts are null and listed in
`missing_fields`. Each record names its source and original link. E-mail
addresses and phone numbers are removed from free text. No candidate, user,
lead, feedback or operational data is reachable: the partner code only reads
`partner_*` tables and `jobs.last_seen_at`.
Any source can be switched off immediately (`partner_disabled_sources`).

## Consequences

About 75 MB of extra tables for 40,000 vacancies, and a write volume proportional to real changes.
A revoked key can work for up to 60 seconds in another process. In-memory rate
limits are per process, so running two replicas doubles them; the vacancy quota
stays exact.

## Rollback

Unset `PARTNER_API_ENABLED` and the workflow variable. The tables are additive
and nothing else reads them.
