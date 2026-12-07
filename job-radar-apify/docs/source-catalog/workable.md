# Workable (`apply.workable.com`) — documentación de fuente

Conector directo implementado en `src/direct/ats/workable.ts`.

## 1. Endpoints públicos y política

- Listado sin paginación por empresa: `GET https://apply.workable.com/api/v1/widget/accounts/{slug}`.
  - Devuelve `name` (nombre de la cuenta/empresa) y `jobs[]` con `title`, `shortcode`, `url`, `city`, `state`, `country`, `country_code`, `telecommuting`, `department`, `employment_type`, `created_at` en una sola llamada JSON (< 5 KB típico).
- Detalle por vacante (solo delta para nuevas o sin descripción dentro de `detailBudget`): `GET https://apply.workable.com/api/v2/accounts/{slug}/jobs/{shortcode}` -> campos `description`, `requirements`, `benefits` y `workplace`.
- Filtro Colombia: determinista por `country_code === 'CO'` y `matchColombia()` en `src/direct/ingest.ts`. Nunca se asume modalidad presencial salvo que `telecommuting === true` (`remote`) o el título/texto lo declare.
- Uso de UA identificable (`BuscoTrabajoBot/1.0`) y respeto estricto de `HTTP 403/429`.

## 2. Cobertura esperada

En la investigación de portales corporativos que contratan en Colombia (`2026-12`), **206 empresas verificadas** publican en Workable, convirtiéndolo en el conector #1 por retorno neto después de los conectores base.
