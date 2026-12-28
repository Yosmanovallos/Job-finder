# Conectores F5 (Avature, Recruitee, Pinpoint, BreezyHR, BambooHR, Rippling) — 2026-12-27

Resumen técnico de los seis conectores oficiales incorporados en Fase 5 para ampliar la cobertura directa sin violar `robots.txt` (RFC 9309) ni términos de servicio (`Buk` y `Gupy` permanecen como `link_only`).

| ATS (`atsType`) | Formato `atsRef` | Endpoint público leído | `robots.txt` / Reglas | Detalle bajo `detailBudget` |
|---|---|---|---|---|
| `avature` | `{host}/{locale}/{portal}[/{subportal}]` | `GET https://{ref}/SearchJobs/{Colombia\|Bogota}/feed/?folderRecordsPerPage=50` (fallback HTML `SearchJobs/{kw}?jobRecordsPerPage=50`) | `readRobots(origin)` obligatorio; prohibido enviar `*qtvc=` | `GET JobDetail` solo para IDs nuevos (`Location(s)`, `Work mode`, `Posted since`, `Company`) |
| `recruitee` | `{slug}` (`[a-z0-9-]`) | `GET https://{slug}.recruitee.com/api/offers/` | `readRobots(origin)` + `ETag`/`304` | No requerido (el JSON incluye descripción HTML completa y `company_name`) |
| `pinpoint` | `{slug}` (`[a-z0-9-]`) | `GET https://{slug}.pinpointhq.com/postings.json` | `readRobots(origin)` + `ETag`/`304` | No requerido (el JSON incluye descripción, ubicación y modalidad) |
| `breezy` | `{slug}` (`[a-z0-9-]`) | `GET https://{slug}.breezy.hr/json` | `readRobots(origin)` + `ETag`/`304` | Opcional sobre `job.url` si el JSON no incluye `description` |
| `bamboohr` | `{slug}` (`[a-z0-9-]`) | `GET https://{slug}.bamboohr.com/careers/list` | `readRobots(origin)` + `ETag`/`304` | `GET /careers/{id}/detail` para IDs nuevos en Colombia |
| `rippling` | `{slug}` (`[A-Za-z0-9_-]`) | `GET https://api.rippling.com/platform/api/ats/v1/board/{slug}/jobs` | API pública de tableros + `ETag`/`304` | `GET /board/{slug}/jobs/{id}` para IDs nuevos en Colombia sin descripción |

## Notas operativas
- **Electronic Arts (`jobs.ea.com/en_US/careers`)**: verificado con vacantes activas en Bogotá (`SearchJobs/Bogota` y `SearchJobs/Colombia`).
- **Filtro anti-falsos positivos en Avature**: `SearchJobs/Colombia` actúa como búsqueda por texto libre en Avature; el conector exige ubicación explícita de Colombia en `Location(s)` del detalle (o ubicación explícita distinta al título) antes de aceptar una vacante nueva.
- **Seguridad**: todo HTML/XML externo se procesa como dato no confiable mediante `htmlToText` y `decodeEntities`; nunca se inventan fechas, ciudades ni modalidades ausentes.
