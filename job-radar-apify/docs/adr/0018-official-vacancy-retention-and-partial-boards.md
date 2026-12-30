# ADR 0018 — Vigencia basada en evidencia para vacantes oficiales y lectura parcial segura en tableros Magneto >20

**Fecha:** 2026-12-28 (actualizado 2026-12-30: §1 revertido al máximo estricto de 30 días de ADR 0005; §2 y §3 vigentes)
**Estado:** §1 revertido por instrucción del propietario (2026-12-30) · §2 y §3 aceptados e implementados
**Actualiza:** mantiene intacto `docs/adr/0005-job-freshness.md` (30 días estrictos en toda la plataforma, bolsas y portales oficiales) y actualiza `docs/adr/0006-direct-employers.md` §3 (`partialBoard` en Magneto >20 y `additionalLocations` en Workday).

## Contexto y problema observado en producción

Tras activar las fases F1–F8 con 571 tableros oficiales habilitados y el refuerzo horario externo (`tick-sharded` cada hora al minuto `:17`), la auditoría forense en producción identificó tres pérdidas reales de cobertura oficial frente a los portales corporativos vivos:

1. **Corte plano de 30 días aplicado a requisiciones corporativas abiertas (`direct_jobs`):**
   - En `empleo.grupobancolombia.com/bancolombia` (SAP SuccessFactors) hay **31 vacantes abiertas en Colombia**, muchas con `validThrough` explícito futuro declarado por el ATS (`2027-01-23`, `2027-02-01`, `2027-07-31`), pero solo **3** se proyectaban en `buscotrabajo.co` porque las otras 28 superaban los 30 días desde su primera observación (`first_seen_at` / `published_at`).
   - En `jobs.ea.com/en_US/careers` (Avature) Electronic Arts mantiene **4 vacantes de ingeniería y QA abiertas en Bogotá** publicadas entre el 17 y el 27 de noviembre de 2026 (31–41 días), descartadas por el mismo umbral de 30 días pensado para bolsas sin señal fiable de cierre.
2. **Bloqueo total en portales corporativos Magneto con más de 20 vacantes (`seguros-sura`, `kpmg`, o tableros sin endpoint completo):**
   - `magneto365.com/co/empresas/{slug}/empleos` entrega 20 filas en SSR; cuando `api.magneto365.com/jobs/v1/vacancies/{slug}` devolvía un conteo distinto a `totalRows` (p. ej. **Seguros SURA / Sura Colombia** con 61 filas en API frente a 52 en SSR `/co/`, o **KPMG Colombia** con 57 frente a 58) o `404`, el conector devolvía `error` y almacenaba **0 vacantes**.
3. **Ubicaciones secundarias (`additionalLocations`) y cubeta `Posted 30+ Days Ago` en Workday (`rappi/wd12/Rappi_jobs` y multinacionales):**
   - `listWorkday` descartaba toda fila con `Posted 30+ Days Ago` antes de leer `startDate` del detalle (perdiendo vacantes de 31–90 días como `COL-Bogotá` en Rappi) e ignoraba `jobPostingInfo.additionalLocations`, dejando que el país primario de una vacante regional (`MX`/`BR`/`US`) vetara sedes secundarias en Colombia.

## Decisión

### 1. Vigencia uniforme de 30 días restaurada (2026-12-30)

- **Reversión de §1 (2026-12-30):** La ventana extendida de 90/180 días para portales oficiales introdujo en producción vacantes permanentes/bancos de talento de hasta 176 días, contradiciendo el principio 5 de `PRODUCT.md`, `ADR 0005` y `/metodologia`. Por decisión del propietario, **ninguna vacante en BuscoTrabajo —sea de bolsa o de `Portal oficial`— supera `MAX_JOB_AGE_DAYS = 30` días** desde su `published_at` (o `first_seen_at` cuando el ATS no declara fecha) ni permanece activa tras `valid_through <= NOW()`.
- **Integridad SEO / Google for Jobs:** `published_at` jamás se falsifica ni se refresca al re-leer la vacante; al cumplir 30 días o cerrarse en el ATS, `liveJobSql()` la oculta de inmediato, su URL responde HTTP `410` y `syncProjections()` / `purgeOldJobs()` la archiva en `archived_jobs` (180 días privados, ADR 0008).

### 2. Modo `partialBoard` sin cierres falsos para portales oficiales Magneto >20

- `BoardListing` (`kind: "complete"`) incorpora la marca opcional `partialBoard?: boolean`.
- Cuando `partialBoard === true`, `runSource()` persiste y actualiza las vacantes colombianas observadas con `applyClosures = false` y sin activar la guardia `suspect` de caída masiva: nunca incrementa `missing_count` ni cierra filas no vistas fuera de la ventana entregada.
- En `listMagneto()`:
  - Si `rows.length === totalRows` (o `/jobs/v1/vacancies/{slug}` coincide exactamente con `totalRows` e incluye las 20 filas SSR, como Grupo Éxito o Protección), el listado es completo (`partialBoard` ausente/falso) y aplica cierres normales.
  - Si el SSR es íntegro (`filtersApplied`, faceta `company_show_slug === totalHits` e `ItemList === rows.length`) pero `totalRows > 20` y el endpoint `/jobs/v1/vacancies/{slug}` devuelve un superconjunto/subconjunto válido que contiene los 20 IDs SSR (caso Seguros SURA y KPMG) o no está disponible, se ingieren todas las filas verificadas con `partialBoard: true`. Las vacantes de ese tablero expiran de forma determinista por su `expirationDate` (`valid_through`) o al superar la ventana oficial.

### 3. Workday multi-ubicación (`additionalLocations` y `COL-`)

- `listWorkday()` lee `jobPostingInfo.additionalLocations`, normaliza el prefijo `COL-` a `Colombia - ` para ciudades colombianas ambiguas y solo aplica el código de país primario como veto cuando no existen ubicaciones adicionales (misma regla que Lever).
- Las filas con `Posted 30+ Days Ago` se descartan sin consumir `detailBudget`, respetando el tope uniforme de 30 días.

## Rollback

Revertir las constantes y predicados en `src/lib/job-freshness.ts` y `src/direct/ingest.ts` devuelve de inmediato la lectura pública, el sitemap, `isGoogleReadyNow` y la proyección al corte uniforme de 30 días sin migraciones destructivas ni pérdida de identidades en `direct_jobs`.
