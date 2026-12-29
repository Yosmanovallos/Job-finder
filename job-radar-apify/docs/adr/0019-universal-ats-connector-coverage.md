# ADR 0019 — Cobertura universal de conectores ATS públicos (Ola Universal: 40 tecnologías)

**Fecha:** 2026-12-29
**Estado:** aceptado e implementado
**Actualiza:** alcance de conectores directos de `docs/adr/0006-direct-employers.md` (§5, §7, §13) y complementa `docs/adr/0018-official-vacancy-retention-and-partial-boards.md`.

## Contexto

Tras consolidar en producción 636 tableros oficiales habilitados y 5.669 vacantes oficiales vigentes con 23 conectores registrados (`PR #236`), el catálogo verificado `data/verified-official-portals-co.json` (1.436 portales corporativos) conservaba 469 portales fuera del modo `connector`:

1. ** Plataformas ATS con endpoints o feeds públicos legibles y permitidos por `robots.txt` (`RFC 9309`):**
   - **Oracle Recruiting Cloud (`oracle`, 32 portales en catálogo):** EPM, Grupo EPM Filiales, DIRECTV Colombia, Chubb Colombia, Aseguradora Solidaria de Colombia, Uber, Oracle, Hilton, Nokia, Fortinet, Cummins, Emerson, EXL, GM Financial, UNDP, Samsonite, Technip Energies, Weatherford, Wood, entre otros.
   - **JazzHR (`jazzhr`, 22 portales):** `https://{sub}.applytojob.com/apply` + detalle `#job-description` / JSON-LD.
   - **Zoho Recruit (`zohorecruit`, 19 portales):** API JSON pública `/recruit/v2/public/Job_Openings?pagename=Careers&source=CareerSite` (Cidenet, Softgic, AgileEngine, etc.).
   - **Comeet (`comeet`, 15 portales):** `COMPANY_POSITIONS_DATA` embebido en una sola lectura HTTP (365Scores, Rapyd, Guesty, TripleTen, etc.).
   - **Aira (`aira`, 11 portales):** feed JSON firmado expuesto por `:data-endpoint` en `jobs.airavirtual.com/{slug}` + `Schema.org/JobPosting` JSON-LD en `login.airavirtual.com/postula/{token}` (Ocensa, Cenit, Constructora Jaramillo Mora, Cámara de Comercio de Cartagena, COSMITET, IKEA Colombia, etc.).
   - **HiringRoom (`hiringroom`, 9 portales):** tarjetas `/{jobs|portal}/get_vacancy/{id}` (con soporte de redirección limpia `/jobs -> /portal` y exclusión de `/candidates/new`) + detalle `.job-description-content` (Alsea Colombia [Starbucks / Domino's / Burger King / Archie's / P.F. Chang's], GHL Hoteles, Grupo Petromil, Banco General, etc.).
   - **Jobvite (`jobvite`, 7 portales):** listado + enriquecimiento `Schema.org/JobPosting` JSON-LD (Lean Solutions Group, Mercycorps, Anthology, ARRISE, etc.).
   - **Trakstar Hire (`trakstar`, 5 portales):** feed RSS 2.0 público `/jobfeeds/{sub}` en una sola petición (Midea, InEvent, Lutheran World Federation, etc.).
   - **Personio (`personio`, 5 portales):** `/search.json` + detalle JSON-LD en dominios `.jobs.personio.com` y `.jobs.personio.de` (Fintiba, Expatrio, Widergy, Minut, Moabits).
   - **Gem (`gem`, 5 portales):** API pública `https://api.gem.com/job_board/v0/{slug}/job_posts/` (Félix Pago, Chiri, Cadre AI, etc.).
   - **Freshteam (`freshteam`, 4 portales):** listado + detalle JSON-LD (Aliaddo, Qentaz / Trazo, ATDEV, Kalam).
   - **ADP Workforce Now (`adp`, 4 portales):** API pública `/careercenter/public/events/staffing/v1/job-requisitions` (Phoenix Tower International, Moffatt & Nichol, AEG Fuels, SupportNinja).
   - **Paylocity (`paylocity`, 3 portales):** `window.pageData.Jobs` + detalle `.job-preview-details` (Global Partnerships, Peak Support, TPC Wire & Cable).
   - **UKG Pro / UltiPro (`ultipro`, 3 portales):** `POST .../JobBoardView/LoadSearchResults` + `CandidateOpportunityDetail` (Berlitz Colombia, Rainforest Alliance, Crane Worldwide Logistics).
   - **JOIN (`join`, 3 portales):** tarjetas `/companies/{slug}/{id}-{job}` + detalle JSON-LD (OCASA, Alcachofa, Be.change Consulting).
   - **Manatal (`manatal`, `*.careers-page.com`):** atributos estructurados `data-job-id`/`data-job-city`/`data-job-country` + detalle JSON-LD (Assist Card + descubrimiento automático).
   - **JobScore (`jobscore`, `careers.jobscore.com`):** feed Atom 1.0 `/jobs/{slug}/feed.atom` en una sola lectura (Blossom + descubrimiento automático).
2. **Portales en conectores existentes clasificados como `unsupported` por variantes de URL:**
   - **Workday `myworkdaysite.com` (6 portales):** `https://wd{N}.myworkdaysite.com/recruiting/{tenant}/{site}` mapea determinísticamente al endpoint CXS estándar `{tenant}/wd{N}/{site}` (Bavaria / AB InBev, Intcomex, Mondelēz International, Parexel, RedHat, World Food Programme).
   - **Eightfold PCSX (2 portales):** Haleon (`careers.haleon.com@haleon.com`) y Autodesk (`autodesk.eightfold.ai@autodesk.com`) operan sobre `/api/pcsx/search`, explícitamente permitido en sus `robots.txt` (`Allow: /api/pcsx`).

## Decisión

1. **Ampliación determinista de `DIRECT_ATS_TYPES` de 23 a 40 conectores registrados:**
   - Se incorporan los 17 conectores anteriores bajo `src/direct/ats/`, todos con validación estricta de `ats_ref` (sin IPs literales, puertos ni `..`), lectura obligatoria de `robots.txt` conforme a RFC 9309, presupuestos acotados (`MAX_PAGES` y `options.detailBudget`), cero inferencia por LLM y cero invención de fechas, ciudades o salarios.
   - En `oracle.ts`, cualquier respuesta `401`/`403`/`429`/`5xx` al consultar `/robots.txt` falla cerrado (`error`/`blocked`), respetando la restricción observada en `jpmc.fa.oraclecloud.com` (WAF4SaaS 403 en `robots.txt`). En tableros globales (`> 100` vacantes) se descubre primero el `locationId` del facet `Colombia`; en tableros locales (`<= 100` vacantes) se pagina directamente para no perder vacantes colombianas publicadas solo con nombre de municipio.
2. **Descubrimiento unificado (`ats-links.ts`, `cc-refs.ts`, `cc-index.ts`, `direct-inventory-repository.ts`):**
   - `workdayRefFromUrl` reconoce `wd{N}.myworkdaysite.com/recruiting/{tenant}/{site}`.
   - `atsLinkFromUrl`, `ATS_URL_PATTERN` y `CC_PATTERNS` reconocen los 17 nuevos dominios ATS para que `direct-ats-inventory` y `discover-direct-employers` incorporen automáticamente nuevos empleadores desde enlaces en bolsas, sitios corporativos y Common Crawl.
3. **Fronteras legales y técnicas intactas (`link_only`):**
   - **Buk (252 portales):** se mantiene estrictamente en `link_only` mientras `robots.txt` conserve `Disallow: /` para `User-agent: *`.
   - **Gupy (10 portales):** se mantiene en `link_only` por prohibición expresa en sus Términos de Uso.
   - **IBM Careers, Meta Careers y `careers.rappi.com/api/*`:** se mantienen excluidos de extracción automatizada directa por desafíos WAF, prohibiciones explícitas o endpoints autenticados (`HTTP 401`).
   - **Agencias de empleo / staffing:** se excluyen de `mode: "connector"` mediante `looksLikeAgency` y `direct-discovery-agencies.json`.
4. **Aislamiento del servidor web y presupuesto de infraestructura:**
   - `src/server.ts` sigue sin importar ningún módulo de `src/direct/*` ni `src/db/direct-*`. Todo el procesamiento corre en los workers programados de GitHub Actions con **USD 0** de infraestructura adicional y sin alterar la caché SWR de `/dashboard`.

## Rollback

Cualquier conector o tablero individual puede deshabilitarse de inmediato con `scripts/direct-ats-inventory-review.ts revert <ats:ref>` sin borrar datos históricos, o revertirse el registro en `src/direct/connectors.ts` y `data/verified-official-portals-co.json` regenerando `src/data/verified-official-directory.ts`.
