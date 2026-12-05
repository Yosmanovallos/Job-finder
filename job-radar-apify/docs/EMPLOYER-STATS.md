# Contadores propios por empresa (B2B M2)

Contexto: `docs/comercial/DIAGNOSTICO-B2B-2026-12.md` §4–6. GA4 oculta cifras
pequeñas (umbrales) y pierde visitas por bloqueadores, así que no sirve para
una cifra que se le muestra a un empleador. Estos contadores sí.

## Qué se cuenta

| Métrica | Cuándo la envía el navegador |
|---|---|
| `job_view` | `view_job` (página de la vacante) o `select_job` (tarjeta del dashboard abierta a mano; la autoselección del primer resultado no cuenta) |
| `outbound_apply` | clic hacia la fuente para postularse (no es una postulación confirmada) |
| `company_page_view` | página `/empresas/<slug>` o `/ve/empresas/<slug>` encontrada |

Una vez por vacante (o empresa) y métrica por pestaña. El servidor guarda
**solo agregados**: día (Bogotá) × país × dimensión (`total`, `company`,
`city`, `category`) × métrica, con su contador. Nada de la persona: ni IP,
ni usuario, ni user agent. Empresa = mismo slug que `/empresas/<slug>`
(se omiten «Confidencial» y similares); ciudad = hub de ciudad o
`sin-ciudad`; categoría = rol de `/empleos/<rol>` más específico u `otros`.
Vacantes remotas (`country` NULL) cuentan en CO.

## Cómo funciona

- `src/lib/analytics.ts`: `navigator.sendBeacon('/api/metrics', string)`.
- `src/server.ts`: `/api/metrics` responde siempre 204, **antes** del límite
  general de `/api` (no consume presupuesto del visitante), con su propio
  límite (120 por IP cada 10 min) que deja de contar pero nunca bloquea.
  Ignora bots, `Sec-Fetch-Site` distinto de `same-origin`, tipos que no
  sean `text/plain`/`application/json` y cuerpos > 512 bytes.
- `src/lib/employer-stats.ts`: mapa en memoria acotado (5.000 claves) y un
  único upsert en lote cada 5 min (`src/db/employer-stats-repository.ts`).
  Un volcado fallido conserva los conteos; tras 3 fallos seguidos se
  descartan (nunca se atasca). Sin tabla, el contador se apaga solo.
- Se pierden como máximo 5 min de conteos en cada reinicio/despliegue
  (aceptado: ningún despliegue espera a la base de datos).

## Encender (en este orden)

1. Desplegar el código (flag apagado: los beacons reciben 204 y no se cuenta nada).
2. Workflow `direct-employers-tick`, modo `employer-stats-migrate-dry-run`, luego
   `employer-stats-migrate` (una tabla nueva con RLS + REVOKE; nada existente cambia).
3. Render → Environment: `EMPLOYER_STATS_ENABLED=true` (redepliega). Revisar TTFB en frío
   y el warmup CO/VE según `docs/DASHBOARD-PERFORMANCE-RUNBOOK.md`.
4. A los 10–15 min, modo `employer-stats-report`: debe mostrar filas. Si no, apagar el flag.

## Reversa

Quitar `EMPLOYER_STATS_ENABLED` (o ponerlo en `false`) en Render. La tabla
queda quieta; no hace falta borrarla. Carga en Supabase: una consulta por
clave primaria de `jobs` y un upsert por lote cada 5 min, como máximo.

## Pruebas

`tests/validate-employer-stats.test.ts` (unit) y
`tests/validate-employer-stats-http.ts` (integration, servidor real + Postgres
desechable: flag apagado, sin tabla, con tabla, límites, RLS).
`npx tsx scripts/run-isolated-tests.ts employer-stats` corre solo estas dos.
