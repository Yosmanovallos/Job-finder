# Authenticated partner API

## Why
Companies ask for the complete vacancy catalogue with company and market data.
The public sample (ADR 0013) is deliberately too small for that.

## What changes
- New, off-by-default `/partner/v1` surface with API keys, plans and durable quotas.
- Prepared `partner_*` tables, refreshed outside the web process.
- Change feed, daily file, company, market, catalogue, usage and status endpoints.
- Sandbox key with fictitious data; generated OpenAPI and documentation.
- Client and key management in `/admin` and a local script.

## What does not change
Scrapers, dashboard queries and caches, the public sample API, MCP, A2A, WebMCP,
discovery documents, sitemaps, and hosting plans.

## Gates
Typecheck, lint, unit and integration suites; load check with a synthetic
catalogue while the dashboard is measured. Production migration, flags and the
first refresh are separate owner-approved steps (docs/PARTNER-API.md).

## Rollback
Turn the flag off. See ADR 0017.
