# Plan de mejora SEO con claude-seo — BuscoTrabajo.co

Estado: **plan activo, fases 0-1 hechas**. Este documento es la
continuación operativa de `docs/SEO-PLAN.md` (que queda como el registro
histórico del diagnóstico y de lo ya arreglado — secciones §9 y §10) una
vez instalado el plugin [claude-seo](https://github.com/AgriciDaniel/claude-seo)
(25 skills, 18 agentes, `/seo <comando>`, scope `local`, no comprometido
al repo).

Indexación de vacantes en Google Empleos (cuota de la Indexing API, aptitud de
vacantes nuevas, diferenciación de la página): fases en
`docs/GOOGLE-JOBS-INDEXING-PLAN-2026-11.md`.

## 0. Cómo usar este documento (léelo primero, siempre)

**Regla no negociable:** antes de tocar cualquier cosa relacionada con
SEO en este proyecto (rutas de `server.ts`, `job-seo.ts`, sitemap,
schema, robots.txt, hreflang, contenido de vacantes, etc.), leer este
archivo completo. Después de terminar un cambio, actualizar la tabla de
fases (sección 3) con el resultado — mismo patrón que ya usa
`docs/SEO-PLAN.md`.

**Regla de seguridad, la razón de que "no dañar nada" sea posible de
verificar y no solo una intención:** correr `/seo drift compare` (sección 2) contra las URLs de baseline **antes y después** de cualquier cambio
que toque una página pública. Si `/seo drift compare` marca algo
`CRITICAL` que el cambio no explica intencionalmente, parar y revisar
antes de seguir — no asumir que "los tests pasan" es suficiente, `test:seo`
verifica forma/regresión funcional, no señales de SEO que Google
realmente lee (título, canonical, hreflang, schema, CWV).

**Los no-negociables de siempre siguen aplicando, sin excepción:**

1. **Nunca inventar datos** (AGENTS.md #5) — ni un salario, ni una
   descripción, ni un volumen de búsqueda de keywords. Si claude-seo o
   cualquier fuente externa no da un dato real y verificable, se omite o
   se pide al usuario — nunca se rellena con una estimación disfrazada de
   hecho.
2. **Solo lectura por defecto.** `test:seo` corre en una base
   PostgreSQL desechable y nunca toca la BD real. Los
   scripts del plugin (`content_quality.py`, `sitemap_discovery.py`, etc.)
   son de solo lectura salvo que se pida explícitamente lo contrario
   (`indexnow_submit.py`, `indexing_notify.py` escriben hacia afuera —
   confirmar antes de correrlos).
3. **Migraciones de esquema, siempre aditivas** (`ALTER TABLE ... ADD
COLUMN IF NOT EXISTS`, mismo estilo que
   `scripts/migrate-last-seen-at.ts`/`scripts/migrate-indexing-queue.ts`)
   y corridas explícitamente, nunca automáticas.
4. **Una fase por sesión**, verificable antes de seguir con la siguiente
   — no encadenar varias fases de la tabla de la sección 3 en una sola
   sesión solo porque el presupuesto de contexto alcance.
5. **Verificación propia antes de decir "listo"**: `npx tsc --noEmit`,
   `npm run build`, `npm run test:seo` (+ `test:dashboard-filters` /
   `test:companies-search` si se tocó `server.ts`), y `/seo drift
compare` contra el baseline — nunca delegar esa verificación al
   usuario como si fuera un gate pendiente.
6. **`/seo setup` para dependencias, nunca un `pip install` manual** — el
   plugin usa su propio venv aislado (`~/.claude/skills/seo/.venv/` o el
   equivalente de plugin data), igual que el resto de este proyecto nunca
   instala nada global sin necesidad.

## 1. Qué ya está hecho (no repetir)

Ver `docs/SEO-PLAN.md` §9 (diagnóstico completo, 2026-08-04) y §10 (fixes
aplicados, mismo día): bug de churn de URL (`last_seen_at`, migrado en
producción), hreflang + canonical real entre `/` y `/ve`, descripción del
JobPosting enriquecida y medida con `content_quality.py` (69→83
`overall_quality`). Los tres verificados con `tsc`, `build`, `test:seo`,
`test:dashboard-filters`, `test:companies-search` en verde.

**Bloqueante real que ningún paso de este plan reemplaza:** el desglose
de Search Console → Indexación → Páginas (motivos de exclusión + conteos
reales). Solo el usuario puede sacarlo (UI, sin equivalente en la API).
Decide si la Fase 3 (crawl budget / autoridad) o la Fase 4 (calidad de
contenido) importa más a partir de aquí — no bloquea empezar ninguna de
las dos, pero sí decide en cuál invertir más tiempo primero.

### 1.1 Batch ad hoc — H1 faltante + canonical/título de `/dashboard` (2026-08-04)

Encontrado revisando el código fuente a partir de lo que el baseline de la
Fase 2 mostró (`h1: null` en 4 de las 6 URLs de muestra, `/dashboard` con
el `title`/`canonical` de la home). Implementado, no una fase numerada de
la tabla — surgió directo de la evidencia del baseline, mismo criterio de
"nunca inventar, siempre evidenciar primero":

- **`/empleos/:id/:slug` (~22k páginas, el patrón de mayor volumen del
  sitio):** el HTML crudo nunca tuvo contenido visible en `<div id="app">`
  — solo `<head>` + JSON-LD. Un crawler que lee HTML sin ejecutar JS veía
  una página titulada pero vacía, sin `<h1>`. Se agregó un `<h1>{título}</h1>`
  - un `<p>` con el mismo `buildJobDescription()` que ya alimenta el
    JobPosting JSON-LD (nunca un texto distinto o inventado).
- **`/dashboard` y `/ve/dashboard`:** `/ve/dashboard` no tenía ninguna rama
  SSR (cae al fallback estático) — su `<title>`/canonical crudos eran los
  de Colombia. `/dashboard` sí tenía rama SSR pero solo para el listado, no
  para `<head>` — su `<title>`/canonical crudos eran los de la home ("/").
  Se agregó reescritura de `<head>` (title/description/canonical/og/twitter)
  con los mismos datos reales que `Dashboard.tsx`'s `usePageMeta()` ya
  calculaba client-side, más `<h1>Vacantes de Empleo en {país}</h1>`, más el
  trío hreflang recíproco (`es-CO`/`es-VE`/`x-default`) que ya llevan `/` y
  `/ve` — necesario porque, al darle a `/ve/dashboard` su propio canonical
  por primera vez (antes canonicalizaba a `/`, así que nunca competía),
  ahora sí es un near-duplicate real de `/dashboard` sin nada que los
  declare regionales entre sí (mismo riesgo que §5.7 riesgo 1).
  **Client-side:** `Dashboard.tsx` embebía `window.__SSR_JOBS__` con datos
  reales de Venezuela para `/ve/dashboard`, pero el gate que lo consume
  seguía hardcodeado a `country === "CO"` (así estaba desde que
  `/ve/dashboard` no tenía SSR) — el payload real se generaba y se
  descartaba sin usarse, el cliente seguía haciendo el fetch redundante.
  Primer intento (`country === "CO" || country === "VE"`) fue corregido de
  nuevo tras una segunda revisión: el pathname que sirvió el HTML no
  garantiza el `country` con el que `Dashboard` termina montado (un
  visitante con preferencia VE puede entrar por `/dashboard` puro — App.tsx
  lo rebota a `/ve/dashboard` client-side, sin segundo round-trip HTTP — y
  montar ahí con el payload de Colombia todavía en `window`), así que el
  payload ahora se auto-describe: `server.ts` estampa `country` junto a
  `jobs`/`total`/`hasMore`, y el gate compara `ssrJobs.country === country`
  en vez de asumir nada por ruta. De paso, `og:locale` en esta rama pasó de
  heredar siempre `es_CO` del shell estático a reflejar el país real (mismo
  patrón que `/` y `/ve` ya tenían). Contenido crudo verificado con datos
  reales de producción: `/ve/dashboard` trae 24 links reales a vacantes
  venezolanas (Apure, Zulia, Nueva Esparta, Caracas), `country: "VE"` y
  `total: 4280` en el payload, `/dashboard` con `country: "CO"` y `total:
21302` — capturado también en pantalla sin regresión visual.
- **`/` y `/ve`:** sin `<h1>` en el HTML crudo (límite ya documentado en
  `SEO-PLAN.md` §5.7 riesgo 2). No se intentó el SSR completo de la landing
  que ese riesgo señala como pendiente — solo se agregó el mismo `<h1>` real
  que `HeroDemo.tsx` ya renderiza client-side, verbatim.
- **Cliente:** `JobDetailPanel.tsx` renderizaba el título de la vacante como
  `<h2>` incluso en `/empleos/:id` (su único uso como página dedicada) — se
  agregó un prop `headingLevel` (`"h1"` solo desde `JobLanding.tsx`, sigue
  `"h2"` en el panel lateral del dashboard). `Dashboard.tsx` no tenía ningún
  `<h1>` en el DOM ni antes ni después de hidratar — se agregó uno
  `sr-only` con el mismo texto que la rama SSR.

### 1.2 Batch ad hoc — JobPosting inválido para vacantes 100% remotas (2026-08-04)

Encontrado durante Fase 6 (`seo-schema`) contra una vacante real
(`analista-de-observabilidad-y-operaciones-ti-remoto`): cuando
`job.location` es literalmente `"Remoto"` (sin ciudad), `buildJobPosting()`
emitía `jobLocation.address.addressLocality: "Remoto"` — no es una
localidad real, invalida el `PostalAddress` según la guía de Google para
JobPosting remoto. Arreglado en `job-seo.ts`: `isBareRemoteLocation()`
detecta el caso (`location` es exactamente "Remoto"/"Remote", no
"Remoto - Bogotá" ni similar, esos casos SÍ tienen ciudad real y no
cambian) y emite `jobLocationType: "TELECOMMUTE"` +
`applicantLocationRequirements` (país real vía `getCountryConfig`) en vez
de `jobLocation`. Verificado contra una vacante real de producción
(`5021d6f6-...`, servida localmente contra el mismo `DATABASE_URL`).
Confirmado por consulta directa a la tabla `jobs`: 2475 filas con
`location='remoto'` + 20 con `'remote'` (afectadas, corregidas), 0 filas
`'híbrido'`/`'hibrido'` bare (mismo bug potencial, no existe en los datos
reales — no requiere el mismo fix). Casos agregados a
`tests/validate-seo-job-pages.ts` (bare-remote → TELECOMMUTE,
`"Remoto - Bogotá"` → jobLocation normal sin cambios).

**Verificado (los tres batches, 1.1, 1.2 y 1.3):** `tsc --noEmit`, `build`,
`test:seo` (incluye los 2 casos nuevos de TELECOMMUTE + los 7 de
`/ve/dashboard`), `test:dashboard-filters`, `test:companies-search` en
verde + captura de pantalla de `/dashboard`, `/ve/dashboard`, `/empleos/:id`
y `/` sin regresión visual (el `sr-only` es invisible, el cambio `h2`→`h1`
no cambia estilos).

**No desplegado, ninguno de los tres batches:** producción corre en Render
desde este repo de GitHub — el cambio existe solo local hasta que el
usuario decida hacer commit/push. `/seo drift compare` contra el baseline
de la Fase 2 (que es contra `buscotrabajo.co`, producción) no aplica
todavía por la misma razón; se verificó equivalentemente contra un servidor
local en `:3000` con `curl` + capturas. **Una sesión futura no debe asumir
que esto ya está verificado en vivo** — re-confirmar `git log`/`git status`
antes de dar cualquiera de los tres batches por aplicado en producción.

### 1.3 Batch ad hoc — hreflang para páginas de rol CO↔VE (2026-08-04)

Encontrado en la misma revisión: `/empleos/<rol>` y `/ve/empleos/<rol>`
(32 roles × 2 = 64 URLs en `sitemap-categories.xml`) eran el mismo caso de
canonical-sin-pareja ya arreglado dos veces arriba, pero preexistente desde
Fase 6 (no introducido por este batch). Arreglado con el mismo trío
recíproco (`es-CO`/`es-VE`/`x-default`), **gateado a `category.kind ===
"rol"`** — las páginas de ciudad (`/empleos/bogota`, `/empleos/caracas`,
etc.) no tienen URL hermana (`buildCategoryPath`: una ciudad nunca lleva
prefijo `/ve`), así que emitirles hreflang habría sido un set unidireccional
— exactamente lo que `seo-hreflang` marca como Critical. Verificado con
`curl` local: `/empleos/project-manager` ↔ `/ve/empleos/project-manager`
recíproco correcto; `/empleos/bogota` sigue con cero tags `hreflang`.

Tests agregados a `tests/validate-seo-job-pages.ts` para `/ve/dashboard`
(7 casos: 200, links reales, canonical propio, título propio, hreflang
recíproco, `og:locale`, `window.__SSR_JOBS__.country === "VE"` — este
último específicamente para blindar contra que el payload de Colombia se
sirva por error en la ruta de Venezuela, el riesgo real que tuvo la
primera versión del fix de `/dashboard` antes de estamparle `country`).

**Diffs esperados en `/seo drift compare` una vez desplegado** (para no
confundirlos con una regresión real):

- `/` y `/ve`: `h1` aparece (antes null).
- `/dashboard`: `title` cambia de "BuscoTrabajo — Vacantes de Empleo en
  Colombia, Todas en un Solo Lugar" a "Vacantes de Empleo en Colombia |
  BuscoTrabajo"; `canonical` cambia de `https://buscotrabajo.co/` a
  `https://buscotrabajo.co/dashboard`; `h1` aparece; hreflang aparece.
- `/empleos/:id/:slug` (no hay baseline individual, pero aplica a las
  ~22k páginas del patrón): `h1` aparece; `html_hash` cambia (contenido
  real agregado a `<div id="app">`); JobPosting de vacantes 100% remotas
  gana `jobLocationType`/`applicantLocationRequirements` y pierde
  `jobLocation` — solo para las ~2500 vacantes con `location` bare-remote.
- No hay baseline capturado para `/ve/dashboard`, `/empleos/project-manager`
  ni `/ve/empleos/project-manager` (no estaban en la muestra de la Fase 2)
  — considerar agregarlos en una futura sesión de baseline si se quiere
  drift-tracking sobre ellos también.

### 1.4 Deploy confirmado + drift compare post-deploy (2026-08-04)

Commit `e487090` desplegado a Render (push a `main`), confirmado vivo con
`curl` contra producción (`/dashboard` y `/ve/dashboard` sirven su propio
title/canonical/h1). `/seo drift compare` corrido contra las 6 URLs de
baseline de la Fase 2: **cero hallazgos CRITICAL sin explicar** — el único
CRITICAL (`canonical_changed` en `/dashboard`) es exactamente el cambio
intencional documentado en §1.1. Los demás triggered findings son o bien
los cambios esperados (`content_hash_changed` INFO en las 4 páginas con H1
nuevo, `title_changed`/`meta_description_changed` WARNING en `/dashboard`)
o cambios reales de datos ajenos a esta sesión (`/ve/empleos/project-manager`
pasó de 189 a 190 vacantes — el corpus se sigue actualizando en vivo).

### 1.5 Investigación: "llevo 2 semanas sin indexar, favicon no aparece"

El usuario reportó (2026-08-04) que Search Console → Indexación → Páginas
lleva ~2 semanas atascado en "procesando datos" y que el favicon nunca
apareció en resultados de Google. Investigación de solo lectura, sin tocar
código:

**Hipótesis inicial descartada con evidencia real:** el bug de churn de
URL (§9.2 de `SEO-PLAN.md`, arreglado hoy en `7139378`) parecía el
candidato obvio, pero una consulta directa a la tabla `jobs` en producción
lo descarta como causa del síntoma actual: `created_at` más antiguo en la
base es `2026-07-25`, ningún job supera los 30 días, y la consulta
`created_at < 30 días AND last_seen_at >= 30 días` (los jobs que el bug
viejo habría borrado-y-recreado hoy) devuelve **0 filas**. El primer commit
de `server.ts` es del `2026-07-20`. El bug era real y el fix era necesario
— la primera purga bajo el ciclo de 30 días cae ~2026-08-24 — pero no
explica nada de lo que ya pasó, porque nunca llegó a dispararse.

**Lo que sí confirma el patrón real:**

- El sitio tiene entre 10 y 15 días de vida en producción real (no
  semanas/meses) — coincide casi exactamente con "llevo 2 semanas" del
  usuario: esas 2 semanas SON la vida entera del sitio, no un periodo de
  sitio roto.
- Search Console → Rendimiento (captura del usuario, últimos 3 meses):
  solo 4 páginas generaron alguna impresión — `/`, `/dashboard`,
  `/legal/cookies`, `/preguntas` — las 4 son páginas estáticas de
  `sitemap-pages.xml` (12 URLs). **Cero impresiones de las 21,969 URLs de
  vacantes/categorías** de `sitemap-jobs.xml`/`sitemap-categories.xml`.
- `site:buscotrabajo.co` (vía WebSearch) no devuelve ni una sola URL real
  del dominio — ni siquiera la home — consistente con indexación
  prácticamente nula todavía, no con un bug puntual.
- El favicon es técnicamente correcto: `/favicon.png` 64×64 PNG RGBA
  válido, declarado con `<link rel="icon">`, no bloqueado por
  `robots.txt`. `/favicon.ico` da 404, pero eso no es la causa — Google
  usa el `<link>` declarado cuando existe. No se tocó nada aquí porque no
  hay nada roto que arreglar: Google solo empieza a mostrar favicon
  personalizado cuando ya estableció indexación estable de un dominio, y
  eso todavía no pasó.
- El estado "procesando datos" del reporte de Páginas es consistente con
  una propiedad de ~10 días con ~8 días de datos reales (el gráfico de
  Rendimiento del usuario arranca el 26/7) — no hay suficiente volumen
  todavía para que el pipeline de clasificación de Google cierre el
  reporte, es el comportamiento esperado a esta antigüedad, no una señal
  de que algo esté roto.

**Confirmado con 3 capturas adicionales del usuario (mismo día):**

- **Acciones manuales: "No se ha detectado ningún problema"** — descarta
  la única alternativa que habría invalidado todo el diagnóstico de abajo.
- **Enlaces externos: Total 0** — cero backlinks reales todavía, confirma
  independientemente la parte de "dominio sin autoridad" de la teoría.
- **Ajustes → Acerca de: propiedad verificada el 27 de julio de 2026** —
  confirma, desde el propio registro de Search Console (no solo inferido
  de `created_at`/git), que el sitio tiene ~9 días en Search Console.
- **Estadísticas de rastreo: 5.77 mil solicitudes en 90 días** (en la
  práctica, en ~9 días reales — la propiedad no tiene más historia) — Google
  SÍ está rastreando activamente y fuerte (~640 rastreos/día), lo cual
  matiza la teoría: no es que Google esté ignorando el sitio por falta de
  presupuesto de rastreo, sino que rastrea mucho y aun así decide no
  indexar casi nada todavía — más consistente con cautela de dominio nuevo
  sin autoridad + el riesgo de contenido casi-duplicado a escala (§9.3) que
  con un problema de descubrimiento.

**Conclusión (con la máxima certeza posible sin el desglose exacto de
Indexación → Páginas, que sigue bloqueado por §9.4):** el patrón completo
es el de una ronda de indexación normal para un dominio nuevo con ~22k
páginas y cero backlinks — el peor caso posible de velocidad de indexación,
pero no un caso de "algo está roto", y ya se descartó explícitamente que
sea una penalización. Google rastrea activamente pero posterga la decisión
de indexar el set caro (22k páginas programáticas) hasta ganar más
confianza en el dominio; eso toma semanas a meses documentado por Google,
no días. No se implementó ningún fix en respuesta a esto — no hay nada
identificado que arreglar en código; lo que ayuda de verdad (backlinks
reales, tiempo, o menos páginas más diferenciadas si se confirma que el
contenido casi-duplicado es un factor) es una decisión de estrategia del
usuario, no una tarea de código para esta sesión.

### 1.6 Fase 4 — Auditoría de contenido programático a escala (2026-08-04)

Muestra real de 15 páginas de vacante (URLs aleatorias del sitemap en
producción, post-deploy de 1.1-1.3). Dos mediciones independientes:

**Unicidad por palabra** (definición de `seo-programmatic`: palabras no
compartidas con el "vocabulario boilerplate" — las palabras presentes en
las 15 descripciones a la vez): **61.3% promedio** (rango 52.0%-66.7%).
Pasa cómodo el umbral WARNING (<40%) y el HARD STOP (<30%) que el skill
define para riesgo de "scaled content abuse". El vocabulario boilerplate
real detectado: `Aplica`, `Modalidad:`, `Vacante`, `agregada`, `de`,
`directamente`, `en`, `la`, `página` — 9 palabras fijas de ~30-37 por
página.

**`content_quality.py` (QRG-aligned) sobre las mismas 15 páginas: 82/100
promedio** (rango 74-90), cero `filler_score`/`ai_pattern_score` en todas.
Consistente con — y mejor que — el 69→83 medido en una sola página tras el
enriquecimiento de Fase 9 de `SEO-PLAN.md` (esa muestra ahora también se
beneficia del `<h1>`+`<p>` agregado hoy en 1.1, que antes no existía en el
HTML crudo que este script lee).

**El hallazgo real no es unicidad, es longitud absoluta:** el contenido
visible total en `<div id="app">` (HTML crudo, antes de hidratar) es de
**37 palabras en promedio** (rango 29-45) — muy por debajo del umbral de
aviso del skill (`<300 palabras → flag for review`). No es un bug: es un
límite de datos real y ya documentado — `JobDetailPanel.tsx` deja explícito
que esta app nunca scrapea la descripción completa de la vacante (solo
título/empresa/ubicación/fuente/conteo), porque inventar una violaría la
regla #5 de AGENTS.md. No hay más texto real que agregar sin scrapear más
de cada fuente.

**Esto es exactamente la decisión que la Fase 4 del plan viejo (`SEO-PLAN.md`
§9.6) dejó pendiente, ahora con números reales para decidirla:** conseguir
descripciones completas reales requeriría trabajo de scraping nuevo por
fuente (Elempleo, LinkedIn, Computrabajo, etc. — cada uno con su propio
ToS/estructura, un proyecto de adaptador nuevo, no un fix de esta sesión) o
aceptar el modelo actual de agregador (título + hechos reales + JSON-LD,
sin prosa larga) como lo que es — un compromiso deliberado, no un defecto
accidental. No se implementó nada en código en respuesta a esto: es una
decisión de producto/roadmap del usuario, no una corrección técnica.

### 1.7 Fase 5 — Auditoría técnica completa, 9 categorías (2026-08-04)

Verificado en vivo contra producción, categoría por categoría del checklist
de `seo-technical`. **Cero hallazgos CRITICAL.**

- **Crawlability**: `robots.txt` válido (confirmado también por la propia
  Search Console del usuario: "Todos los archivos son válidos");
  `sitemap.xml` es un `sitemapindex` válido, 3 sub-sitemaps, los 3
  "Correcto" en Search Console. Profundidad de rastreo: home → dashboard →
  vacante = 2 clics, dentro del límite de 3.
- **Indexability**: canonical self-referencing confirmado en las 6 URLs de
  baseline + roles + `/dashboard`/`/ve/dashboard` (fixes de esta sesión);
  `<meta name="robots">` ausente (indexable) en `/`, `/dashboard`,
  `/empleos/bogota` y una vacante real — presente únicamente donde debe
  (categoría vacía, vacante bloqueada, 404, 410), verificado con
  `test:seo`.
- **Seguridad**: HTTPS forzado end-to-end — `http://` → `https://` en 1
  salto, `www.` → apex en 1 salto, cero contenido mixto en la home. **Ya
  anotado en sesión anterior y sigue sin implementarse a propósito**:
  headers de seguridad ausentes (HSTS, CSP, X-Frame-Options,
  X-Content-Type-Options, Referrer-Policy) — no es factor de ranking
  confirmado y una CSP mal puesta puede romper GTM/fuentes; queda como
  hallazgo para que el usuario decida, no una corrección de esta fase.
- **Estructura de URL**: limpias, con guiones, sin query params para
  contenido primario, muy por debajo de 100 caracteres, trailing slash
  consistente.
- **Mobile**: `<meta name="viewport">` presente; sin interstitials
  intrusivos observados.
- **Core Web Vitals**: **sigue bloqueado**, mismo motivo que la sesión
  anterior (cuota compartida de PSI agotada, Unlighthouse no puede lanzar
  Chrome en este entorno WSL) — no reintentado porque es un límite de
  infraestructura persistente, no algo puntual.
- **Datos estructurados**: JobPosting/Organization/WebSite válidos, cero
  tipos deprecados, fix de TELECOMMUTE de 1.2 confirmado en vivo. **Hallazgo
  nuevo, Low/Medium, no implementado:** las páginas de categoría
  (`/empleos/<ciudad>`, `/empleos/<rol>`) no llevan ningún schema propio de
  listado (`ItemList`/`CollectionPage`/`BreadcrumbList`) — solo heredan el
  `Organization`+`WebSite` genérico del shell estático. Oportunidad real,
  cruzada con Fase 6 si se profundiza en schema.
- **Renderizado JS**: los 6 tipos de página reales ahora tienen SSR
  consistente entre HTML crudo y DOM post-hidratación (fixes 1.1-1.3) — la
  guía de Google de diciembre 2025 sobre "canonical/título deben coincidir
  entre servidor y JS" ya no tiene ningún caso conocido de discrepancia en
  este sitio.
- **Paginación**: **hallazgo Low, deliberadamente no corregido.** Las
  páginas de categoría cortan en 60 vacantes (`PAGE_LIMIT` en
  `CategoryLanding.tsx`/`server.ts`) sin `rel="next"/"prev"` ni "cargar
  más" — Bogotá con 7,901 vacantes reales solo enlaza 60 desde su propia
  página de categoría. No se corrige ahora a propósito: las 22k páginas de
  vacante ya están 100% cubiertas por `sitemap-jobs.xml` (la categoría no
  es el mecanismo de descubrimiento), y agregar más URLs indexables
  (`?page=2`, etc.) iría en contra directa del riesgo de bloat/thin-content
  a escala que 1.6 ya identificó como el problema más urgente ahora mismo
  — mismo dominio nuevo, mismo presupuesto de confianza limitado.
- **IndexNow**: no implementado — sin `indexnow.txt`/key file. Oportunidad
  menor (Bing/Yandex, no afecta a Google), no implementada esta sesión.

### 1.8 Keyword research sin credenciales — alternativa gratuita (2026-08-04)

El usuario preguntó si el "keyword research" del sitio está bien montado. No
hay credenciales de Google Ads ni DataForSEO en el entorno — sin eso, ninguna
herramienta da volumen de búsqueda real, y `AGENTS.md` #5 prohíbe inventar
ese número. En vez de simular datos, se usaron dos fuentes verificables sin
credenciales:

- **Comparación de superficie con un competidor real** (Elempleo, robots.txt
  público): ~336 páginas de ciudad indexadas en su sitemap, contra las 27
  ciudades + 32 roles × 2 países de este sitio — confirma que el hueco no es
  de volumen de páginas, sino de qué roles/sectores cubre `DEFAULT_ROLES_200`
  (ver 1.9 abajo).
- **WebSearch contra fuentes de noticias/medios reales** sobre demanda laboral
  2026 en Colombia y Venezuela (nunca un número de volumen de búsqueda,
  solo qué sectores están contratando más): para Colombia, sectores con
  demanda real no cubierta por la lista actual — logística, salud,
  administración, derecho, ingeniería industrial, psicología; para
  Venezuela, un mercado genuinamente distinto al de Colombia — comercio,
  salud, hotelería/turismo, distribución, alimentos y bebidas, servicios
  financieros (la lista actual es la misma para ambos países). También se
  confirmó que la proporción real presencial/híbrido/remoto (~71.4%/21%/7.6%)
  no coincide con el peso que el sitio le da a "Remoto" (única modalidad con
  categoría propia, sin "Híbrido").
- **No se implementó nada en código en este punto** — esta investigación
  alimenta directamente la decisión de la Fase 9-bis (swap 1:1, ver 1.9/1.10)
  en vez de sustituirla.
- La Fase 9 de la tabla (§3) sigue formalmente bloqueada — esto no es
  volumen de búsqueda real, es señal cualitativa de sector, y se documenta
  como tal, no como "Fase 9 completada".

### 1.9 Bug de falsos positivos en `jobMatchesRole()` — fix de word-boundary (2026-08-04)

Antes de ejecutar el swap 1:1 de roles (autorizado por el usuario:
_"haz el swap 1:1 de menor riesgo primero, implementa todas las phases no
pares hasta completar todo"_), se necesitaban conteos reales confiables por
rol. Al calcularlos se encontró un bug real en `jobMatchesRole()`
(`src/lib/job-filters.ts`): usaba `.includes()` (substring crudo) para
matchear las palabras expandidas de un rol contra el título de cada
vacante. Algunos sinónimos de `TRANSLATION_MAP` (`ai-role-agent.ts`) son de
1-2 caracteres (`ti`/`it` desde `software`/`sistemas`; `ia`/`ai` desde el
par recíproco `ai↔ia`) — como substring crudo, esos tokens aparecen dentro
de miles de palabras españolas sin relación alguna (`"ia"` está presente en
el 37% de los 22,760 títulos reales del corpus — "gerencia", "experiencia",
"historia"...; `"ti"` en el 30%).

Confirmado empíricamente contra el corpus real: "AI Engineer" matcheaba
9,013 vacantes (mayoría "Ejecutivo comercial", "Historiador"...) y
"Arquitecto de Software" 8,876 (mismo patrón) — números inflados por el bug,
no demanda real.

**Fix**: `jobMatchesRole()` ahora exige coincidencia en frontera de palabra
(`\bpalabra\b` vía regex, con los tokens escapados para caracteres como el
punto de "node.js") en vez de substring crudo. Es un subconjunto estricto de
`.includes()` — cualquier título que matchea con frontera de palabra también
matchea con substring, nunca al revés — así que el fix solo puede _eliminar_
falsos positivos, nunca introducir uno nuevo.

Conteos reales después del fix (antes → después):

- AI Engineer: 9,013 → 584
- Arquitecto de Software: 8,876 → 1,211
- Canarios verificados sin regresión: Auxiliar de Enfermería (530→542, plano
  dentro del margen de crecimiento del corpus), Diseñador Gráfico (235→220,
  ídem), Desarrollador Node.js (34→35, confirma que el escape del punto
  literal sigue funcionando).

Este cambio afecta `jobMatchesRole()` compartido por `/api/jobs`
(`applyJobFilters`) y las páginas de categoría por rol — no es solo un fix
de SEO, también cambia qué vacantes ve un usuario real al filtrar por rol
en el dashboard. Es el comportamiento correcto (los falsos positivos ya
existían ahí también), pero es un cambio de comportamiento visible más allá
de SEO.

Regresión cubierta con una suite nueva y dedicada, `npm run
test:role-matching` (`tests/validate-role-matching.ts`, 12 casos: los 2
falsos positivos confirmados, matches reales que deben seguir funcionando,
y los 3 canarios de frontera de palabra). Verificado en verde: `tsc
--noEmit`, `npm run build`, `test:seo`, `test:dashboard-filters`,
`test:companies-search`, `test:role-matching`.

### 1.10 Swap 1:1 de menor riesgo en `DEFAULT_ROLES_200` (2026-08-04)

Con los conteos ya confiables (1.9), se ejecutó el swap autorizado por el
usuario: mismo tamaño de lista (32 roles, para no aumentar el número de
páginas de categoría por rol — `sitemap-categories.xml` sigue en 79 URLs,
verificado con `test:seo`), reemplazando los 3 roles tech más redundantes
y de menor demanda real por 3 roles de sectores reales identificados en
1.8 y que no tenían ninguna representación en la lista.

**Fuera** (redundantes dentro del clúster de 8+ roles "Desarrollador
X"/"Ingeniero X"/"AI Engineer"/"Arquitecto de Software" ya presentes, y con
la demanda real más baja de las 32):

- Data Engineer (0 matches reales)
- Data Analyst (1 match real)
- RPA Developer (24 matches reales, nicho de automatización ya cubierto
  conceptualmente por Ingeniero DevOps/los roles de desarrollador)

**Dentro** (sectores con demanda real confirmada en 1.8 y cero
representación previa):

- Ingeniero Industrial (sector manufactura/operaciones) — 125 matches reales
- Analista de Logística (sector logística) — 62 matches reales
- Analista Jurídico (sector derecho) — 61 matches reales

**Nota de proceso**: el primer intento usó "Coordinador de Logística", que
resultó en 1,257 matches — pero la mayoría eran falsos positivos nuevos
("Real Estate Lead Manager", "Lead Product Manager", "Technical Lead
(Python)"), causados por `coordinador: ["coordinator", "lead",
"supervisor"]` en `TRANSLATION_MAP` — "lead" es frecuencia 1 dentro de la
lista de 32 roles (por tanto "distintivo" según `ROLE_WORD_FREQUENCY`) pero
extremadamente genérico en el corpus real (aparece en título tras título de
seniority ajeno a logística). Se verificó con muestras de títulos reales
(no solo el conteo) antes de aceptar el swap, se detectó el problema, y se
cambió a "Analista de Logística" (62 matches, todos genuinamente de
logística). Mismo patrón de riesgo se descartó también para "Jefe de
Logística" (`jefe: [..., "lead", ...]`, mismo problema). Esto confirma que
el fix de 1.9 (frontera de palabra) resuelve la clase de bug de substring
crudo, pero **no** resuelve por sí solo el riesgo de una palabra distintiva
dentro de la lista de 32 roles que igual es genérica en el corpus real —
cualquier rol nuevo debe verificarse con muestras de títulos reales, no
solo con el conteo, antes de aceptarse.

Se corrió un barrido adicional sobre las 69 palabras "gatillo" (distintivas
u obligatorias) de los 32 roles finales contra el corpus completo — la más
frecuente es "comercial" (12.7%, esperado y correcto: es real la categoría
más común en Colombia/Venezuela, confirmado por muestra de títulos), nada
en el resto se acerca al patrón de "ti"/"ia"/"lead" ya corregido.

**Deliberadamente no implementado en este swap** (mayor alcance, mayor
riesgo, fuera de "swap 1:1 de menor riesgo"): Venezuela sigue usando la
misma lista de 32 roles que Colombia pese a tener un mercado real distinto
(comercio, salud, hotelería/turismo, distribución, alimentos y bebidas,
servicios financieros, según 1.8) — separar la lista por país es un cambio
de arquitectura (`DEFAULT_ROLES_200` pasaría de ser una constante global a
depender del país en `scheduler.ts`, con impacto en el scraper, no solo en
SEO) que merece su propia sesión y diagnóstico, no un swap de 3 roles.
Tampoco se agregó una categoría "Híbrido" pese a que 1.8 encontró que la
modalidad real (~21%) supera a "Remoto" (~7.6%) — mismo criterio, cambio
de mayor alcance que el swap.

Verificado en verde tras el swap: `tsc --noEmit`, `npm run build`,
`test:seo` (79 URLs de categoría sin cambios), `test:dashboard-filters`,
`test:companies-search`, `test:role-matching`.

**Corrección post-swap, misma sesión (2026-08-04): 404 real detectado en
lugar de 410.** Antes de dar el swap por terminado se confirmó que quitar 3
roles de `DEFAULT_ROLES_200` significaba que `resolveCategorySlug()` ya no
reconoce `data-analyst`/`data-engineer`/`rpa-developer` — las 6 URLs
(`/empleos/<slug>` + `/ve/empleos/<slug>`) que Search Console ya había
rastreado (los 3 sub-sitemaps reportan "Correcto") empezaron a caer en la
misma rama 404 genérica que un slug inventado. La aserción de `test:seo`
sobre las 79 URLs no lo detecta porque cuenta URLs, no identidad — un swap
3-por-3 deja el conteo invariante.

Se corrigió antes de considerar la fase cerrada: `RETIRED_ROLE_SLUGS`
(`job-seo.ts`) marca explícitamente los 3 slugs retirados, y la rama de
categoría en `server.ts` responde 410 (con `noindex`, sin JSON-LD) para
esos slugs específicos en vez de 404 — mismo tratamiento que
`wasJobPurged()` ya le da a una vacante retirada: una señal real de "ya no
está" en vez de "nunca existió". `sitemap-categories.xml` ya no las lista
(se genera a partir del `DEFAULT_ROLES_200` actual), así que Google las irá
soltando de su cola de rastreo con la señal correcta, sin haber pasado por
un 404 falso primero. Cobertura nueva en `test:seo` (3 checks: 410 en
`/empleos/<retirado>`, `noindex`+sin JSON-LD, y 410 también bajo `/ve`).
Re-verificado en verde: `tsc --noEmit`, `npm run build`, `test:seo`,
`test:dashboard-filters`, `test:companies-search`, `test:role-matching`.

**Nota para el drift compare post-deploy (tarea pendiente, ver checklist de
sesión)**: `/empleos/bogota` es una de las 6 URLs de baseline y Fase 6
(§1.11) le agregó BreadcrumbList+ItemList — el próximo `/seo drift compare`
va a marcar `schema_hash` como cambiado ahí. Es el cambio esperado de
§1.11, no una regresión.

**Aún pendiente, no bloqueante**: el checklist manual de
`docs/QA-CHECKLIST-SEO.md` (Rich Results Test) no se ha corrido contra los
tipos `BreadcrumbList`/`ItemList` nuevos de §1.11 — la validación de código
(JSON válido, campos reales, verificado con `curl` directo) está hecha; la
validación del lado de Google sigue pendiente de que el usuario la corra o
la autorice.

### 1.11 Fase 6 — Schema.org: BreadcrumbList + ItemList en páginas de categoría (2026-08-04)

`§1.7` (Fase 5) ya había confirmado JobPosting/Organization/WebSite válidos
contra Rich Results y cero tipos deprecados, y había dejado anotado (sin
implementar) que las páginas de categoría (`/empleos/<ciudad>`,
`/empleos/<rol>`) no llevaban ningún schema propio de listado. Esta sesión
cierra ese hallazgo:

- **`buildCategoryBreadcrumbList()`** (`src/lib/job-seo.ts`): `BreadcrumbList`
  de 2 niveles reales (Inicio → la categoría actual) — no se inventó un nivel
  intermedio "Empleos" porque no existe una página hub en `/empleos` a la que
  apuntar; un breadcrumb con un nodo que no resuelve sería peor que no tener
  breadcrumb.
- **`buildCategoryItemList()`** (`src/lib/job-seo.ts`): `ItemList` con un
  `ListItem` por cada vacante ya renderizada en el `<nav>` visible de la
  página (mismo array `page`, nunca una consulta aparte) — título y URL
  reales, nada agregado que no esté ya en el HTML visible. No duplica el
  `JobPosting` de cada vacante individual (eso vive en su propia página); es
  el patrón seguro documentado para páginas hub que enlazan a contenido con
  su propio markup completo.
- Inyectado en `server.ts` justo después del payload `window.__SSR_CATEGORY__`,
  mismo punto donde el resto de esta rama ya arma el `<head>`.
- Página de categoría vacía (`total === 0`, ya noindexada por diseño):
  `ItemList` queda con `itemListElement: []` — refleja la realidad (0
  vacantes), no se ocultó ni se inventó contenido, y de todos modos no se
  indexa.
- Verificado con `curl` directo contra el servidor local (no solo el test):
  el JSON-LD de `/empleos/bogota` en producción-local coincide 1:1 con los
  60 links que ya se ven en el `<nav>` de la página — mismos títulos, mismas
  URLs, mismo orden.
- Cobertura nueva en `test:seo`: valida que ambos bloques existen, son JSON
  válido, el `BreadcrumbList` tiene 2 niveles y el segundo apunta a la URL
  canónica real de la categoría, y el `ItemList` tiene al menos un item con
  una URL real `/empleos/...`.
- Verificado en verde: `tsc --noEmit`, `npm run build`, `test:seo`,
  `test:dashboard-filters`, `test:companies-search`.

### 1.12 Fase 8 — GEO / AI Overviews: citability sobre una vacante y una categoría (2026-08-04)

`seo-geo` corrido contra
`/empleos/928d3923-.../analista-senior-planeacion-financiera-cali` (vacante)
y `/empleos/bogota` (categoría). Google publicó en 2026 que "optimizar para
IA generativa sigue siendo SEO" — mismos fundamentos, no una disciplina
aparte — así que la mayoría de lo evaluado aquí ya estaba cubierto o
deliberadamente diferido en fases anteriores:

- **Acceso de crawlers de IA**: `robots.txt` es `User-agent: * / Allow: /`
  sin reglas específicas — GPTBot, ClaudeBot, PerplexityBot, OAI-SearchBot,
  Google-Extended entran todos sin bloqueo. Pass, sin acción.
- **Renderizado (SSR)**: el contenido real (título, descripción, JSON-LD)
  ya está en el HTML crudo, no depende de JS — confirmado con `curl`
  directo, mismo hallazgo ya validado en §1.7 ("Renderizado JS"). Pass.
- **Datos estructurados**: JobPosting ya validado (§1.7); BreadcrumbList +
  ItemList en categorías agregado esta misma sesión (§1.11).
- **Citabilidad/estructura (pasajes de 134-167 palabras, encabezados tipo
  pregunta, listas)**: la página de vacante tiene ~37 palabras de contenido
  visible — el mismo límite absoluto de contenido que §1.6 ya identificó y
  dejó como decisión pendiente del usuario (no se resuelve inventando
  prosa). La página de categoría es una lista de 60 links reales, no
  prosa — estructuralmente correcta para lo que es (un hub), no una pieza
  citable en sí misma.
- **`llms.txt`**: ausente (404). Google confirma explícitamente que no lo
  usa como señal de ranking/citación para Search — "no ayuda ni perjudica".
  Solo sería relevante para crawlers de IA no-Google, beneficio marginal y
  sin evidencia fuerte — queda anotado como oportunidad Low, no
  implementado, mismo criterio que IndexNow en §1.7.
- **Recencia/frescura (implementado)**: el único hallazgo con una mejora
  real y de bajo riesgo — `buildJobDescription()` (`src/lib/job-seo.ts`)
  ahora agrega "Publicado el `<fecha real>`" al texto visible de cada
  vacante, usando el mismo `job.publishedAt` que ya alimentaba
  `datePosted` en el JobPosting JSON-LD (dato real ya existente, nunca
  inventado). Recencia es una señal documentada tanto para GEO (contenido
  de <3 meses ~3x más citable en respuestas de IA) como para E-E-A-T
  tradicional. No toca `buildJobMeta()` (el `<meta name="description">`
  para el snippet de SERP sigue igual) — solo el texto visible + JSON-LD
  `description`.
- **Autoría/marca**: no aplica un byline de autor (una vacante agregada no
  es contenido editorial con autor) — se deja sin acción, forzar uno sería
  inventar una atribución falsa.

Verificado con `curl` directo contra el servidor local: la vacante real
ahora muestra "Publicado el 4 de agosto de 2026" en el HTML crudo, en el
punto correcto de la oración (después de modalidad, antes del conteo de
otras vacantes de la empresa). Verificado en verde: `tsc --noEmit`,
`npm run build`, `test:seo`, `test:dashboard-filters`, `test:companies-search`.

### 1.13 Drift compare post-deploy — confirmación de las 6 URLs de baseline (2026-08-04)

Con las 4 correcciones de esta sesión ya desplegadas en producción
(swap de roles, fix de 410, schema de categoría, fecha de publicación),
se corrió `/seo drift compare` contra las 6 URLs de baseline (sección 2).
**Cero hallazgos CRITICAL nuevos** en las 6:

- `/` y `/ve`: 1 INFO cada una (hash de contenido cambiado — vacantes
  nuevas del día), sin más.
- `/dashboard`: 1 CRITICAL (`canonical_changed`, `/` → `/dashboard`) — el
  mismo ya documentado y esperado desde §1.1/§1.4, de la sesión anterior,
  no algo nuevo de hoy.
- `/empleos/bogota`: 3 WARNING (conteo de vacantes 7901→8018,
  `schema_modified`) + 1 INFO — el `schema_modified` es exactamente lo
  anticipado en §1.10/§1.11 (BreadcrumbList+ItemList nuevos).
- `/ve/empleos/project-manager`: 3 WARNING (conteo 189→177, dentro del
  ruido normal de expiración/ingesta diaria — Project Manager no fue
  tocado por el swap; `ROLE_WORD_FREQUENCY` sí se recalculó globalmente
  al cambiar la lista, lo que puede desplazar levemente qué títulos
  cuentan como "distintivos") + `schema_modified` (mismo motivo que
  Bogotá) + 1 INFO.
- Página de vacante real (`desarrollador-php-bogota-bogota`): 1 WARNING
  (`schema_modified`, esperado por la fecha de publicación agregada en
  §1.12 al campo `description` del JobPosting) + 1 INFO.

Ningún hallazgo sin explicar, ningún CRITICAL nuevo. Los 4 cambios de esta
sesión (§1.9-§1.12) quedan confirmados en vivo contra producción, no solo
en local.

### 1.14 Fase 7 — Core Web Vitals con credenciales reales (2026-08-04)

El usuario proporcionó un API key real de PageSpeed Insights/CrUX (guardado
en `~/.config/claude-seo/google-api.json`, fuera del repo — nunca en
`.env` ni commiteado) y las credenciales de service account
(`GOOGLE_INDEXING_CLIENT_EMAIL`/`GOOGLE_INDEXING_PRIVATE_KEY`, ya usadas
por `google-indexing.ts` — el usuario las agrega directamente a `.env`,
nunca escritas por el agente en ese archivo, que está en el deny-list del
proyecto).

`claude-seo run pagespeed_check.py https://buscotrabajo.co/ --json`:

- **`field_metrics` viene vacío `{}`** tanto en mobile como desktop — CrUX
  confirma (no asume) que **todavía no hay datos de campo reales** para
  este dominio. Esperado: CrUX exige un umbral mínimo de tráfico real de
  Chrome durante 28 días antes de publicar datos por origen, y el dominio
  tiene ~9-15 días (§1.5). Exit criteria de la fase ("LCP/INP/CLS con CrUX
  real") técnicamente cumplido: se confirmó con la API real que el dato de
  campo no existe aún, no es una suposición ni un bloqueo de credenciales.
- `crux_history.py` (endpoint dedicado, distinto de PSI) devolvió 403 —
  la API "Chrome UX Report API" necesita habilitarse por separado en
  Google Cloud Console además de "PageSpeed Insights API" (mismo API key,
  toggle distinto). No bloqueante: el mismo dato (campo vacío) ya se
  confirmó vía PSI. Oportunidad menor para cuando el usuario quiera
  habilitarla.
- **Datos de laboratorio (Lighthouse, no CrUX) capturados como referencia,
  no corregidos en esta sesión** — nueva superficie descubierta, fuera del
  alcance original de Fase 7 (que era solo desbloquear credenciales):
  Performance mobile 54-80/100 (varía entre corridas, ruido normal de
  Lighthouse), desktop 97/100. LCP mobile 5.3s (score 0.22, malo), TBT
  mobile 1020ms (score 0.26, malo) — oportunidad principal reportada por
  la propia herramienta: "Reduce unused JavaScript" (~1050ms de ahorro
  potencial). Accessibility 96, Best Practices 100, SEO 100 en ambos.
  **No implementado** — optimizar el bundle/JS es un cambio de mayor
  alcance (code-splitting, lazy loading) que merece su propia sesión con
  su propia verificación, no un añadido apurado a esta.

Verificado: `claude-seo run google_auth.py --check` confirma Tier 0 (API
key) activo para PSI/CrUX/CrUX History antes y después.

### 1.15 Fase 3 — causa raíz confirmada con datos reales de Search Console API (2026-08-04)

El usuario proporcionó `GOOGLE_INDEXING_CLIENT_EMAIL`/`GOOGLE_INDEXING_PRIVATE_KEY`
en `.env` (nota de proceso: el primer pegado tenía comillas tipográficas —
`"..."` en vez de `"..."` rectas, probablemente de la app desde donde se
copió, lo que hacía que `dotenv` no cargara las variables; corregido
retecleándolas con comillas rectas). El agente nunca escribió en `.env`
directamente (deny-list del proyecto) — solo verificó el formato del
private key fuera del repo, sin guardarlo en disco, antes de indicarle al
usuario qué pegar.

**⚠️ Nota de seguridad para cualquier sesión futura**: el private key de
`indexing-bot@job-finder-503421` se pegó en texto plano en el chat de esta
sesión (2026-08-04) para poder diagnosticar el problema de comillas. El
usuario fue instruido a rotar esa clave (Google Cloud Console → IAM y
administración → Cuentas de servicio → `indexing-bot@job-finder-503421` →
Claves → agregar clave nueva → actualizar `.env` → **borrar la clave
vieja**). Si una sesión futura ve `GOOGLE_INDEXING_PRIVATE_KEY` funcionando
en `.env`, no asumir que es la misma que aparece en el historial de esta
conversación — debería haber sido rotada. Si algo con esa credencial falla
de forma extraña, esto es lo primero a verificar.

`scripts/check-search-console.ts` (solo lectura, ya existente):

- **`sitemaps.list`** (conteos agregados): `sitemap-pages.xml` 12
  enviadas/0 indexadas, `sitemap-categories.xml` 79/0, `sitemap.xml`
  (índice) 21969/0. El conteo agregado de "indexadas" en este endpoint
  parece rezagado/poco fiable comparado con la inspección por URL (ver
  abajo) — se reporta como dato crudo, no como conclusión.
- **`urlInspection.index.inspect`** (verdad por URL, más confiable) sobre
  9 URLs representativas — **esto SÍ confirma la causa raíz con evidencia
  directa de Google, cerrando la Fase 3**:
  - `/`, `/ve`, `/dashboard`, `/ve/dashboard`: **"Submitted and indexed"**
    (`verdict=PASS`) — las páginas top-of-funnel sí están indexadas.
  - `/empleos/caracas` (ciudad): **"Submitted and indexed"** — al menos
    una página de categoría de ciudad ya indexó.
  - `/empleos/bogota`, `/empleos/project-manager`,
    `/ve/empleos/project-manager` (rol): **"Discovered - currently not
    indexed"** (`verdict=NEUTRAL`) — Google las conoce, las tiene en cola,
    pero decide no indexarlas todavía. Esto confirma con evidencia directa
    (no inferencia) el patrón que §1.5 ya había planteado como hipótesis
    más probable: dominio nuevo, cero backlinks, presupuesto de confianza
    limitado — no un bloqueo técnico (si lo fuera, `robotsTxtState`
    reportaría `DISALLOWED` o `pageFetchState` un error; en cambio vienen
    `UNSPECIFIED` porque Google ni siquiera llegó a esa etapa del pipeline
    para una URL que decidió no indexar todavía).
  - `/empresas`: **"URL is unknown to Google"** — hallazgo nuevo, real,
    no relacionado con el patrón anterior: la página **nunca se envió**.
    Confirmado: `/empresas` es una ruta real y funcional (`CompaniesDirectory`
    en `App.tsx`, responde 200) pero nunca estuvo en `static/sitemap.xml`
    — a diferencia de `/dashboard`/`/como-funciona`/etc., que sí están.
    **Corregido**: se agregaron `/empresas` y `/ve/empresas` a
    `static/sitemap.xml` (`changefreq: daily`, `priority: 0.7`, entre el
    hub principal y las páginas de marketing estáticas).

**Hallazgo nuevo, NO corregido esta sesión (mayor alcance)**: al verificar
`/empresas` se confirmó que **ni `/empresas` ni `/empresas/:slug` tienen
ninguna rama SSR en `server.ts`** — a diferencia de home/dashboard/
categoría/vacante, sirven el shell estático genérico sin reescribir
título/meta/canonical/JSON-LD. El `<title>` crudo que ve un crawler en
`/empresas` es el mismo de la home, no algo específico de la página. Esto
no formaba parte de la muestra de "6 URLs de baseline" que las Fases 5/6/8
ya auditaron, así que no se había detectado antes. Con `/empresas/:slug`
ya existiendo con datos reales de reputación por empresa
(`docs/COMPANY-REPUTATION-PLAN.md`), esto es una oportunidad real de SEO
programático (título/meta real por empresa, posible schema
`Organization`) — pero es un alcance nuevo y considerable (nueva rama de
servidor, nuevos tests, su propia verificación), no algo para añadir de
apuro a esta sesión. Queda anotado para una fase futura dedicada.

Verificado: `npm run build`, `test:seo` en verde tras agregar las 2 URLs
al sitemap estático.

### 1.16 SSR real para `/empresas` y `/empresas/:slug` (2026-08-04)

Hallazgo de §1.15 llevado a implementación: `/empresas` (directorio) y
`/empresas/:slug` (empresa individual) nunca tuvieron rama SSR en
`server.ts` — decisión deliberada documentada en
`docs/COMPANY-REPUTATION-PLAN.md` §8 cuando la feature era solo
navegación de dashboard, nunca revisada después de que `/empresas`
empezara a importar para SEO. Cierra la misma clase de gap que §1.1 ya
cerró para `/dashboard`.

**`src/lib/job-seo.ts`**: `buildCompanyMeta()`, `buildCompanyOrganizationSchema()`
(schema `Organization` — deliberadamente SIN `aggregateRating`: Merco,
GPTW y Computrabajo puntúan en escalas distintas (`scoreScale`), promediar
inventaría un dato que no existe; `sameAs` solo cita URLs reales ya
obtenidas por fuente) y `buildCompaniesItemList()` (mismo patrón que
`buildCategoryItemList` de §1.11).

**`src/server.ts`**: nueva rama `/empresas`, `/ve/empresas` (directorio,
reusa `searchCompanies()` ya existente) y `/empresas/:slug`,
`/ve/empresas/:slug` (empresa individual, misma resolución de dos pasos
que ya usa `GET /api/companies/:slug` —
`resolveCompanyBySlug() || resolveCompanyNameFromJobs()` — y la misma
regla de país: una empresa curada sin vacantes en el país scoped
responde 404, nunca una página vacía). Vacantes en el snippet SSR
filtradas por `isPubliclyDescribable()`, mismo criterio que la categoría.
Hreflang recíproco `/empresas`↔`/ve/empresas` (mismo criterio que
`/dashboard`↔`/ve/dashboard`: son dos directorios genuinamente distintos,
no city pages sin par). Reputación como texto visible usa el mismo mapa
de labels (`Merco Talento`/`Great Place to Work`/`Computrabajo`) y la
misma regla "score null → Certificación" que `ReputationBadges.tsx` — no
se dejó el `source`/`scoreScale` crudo de la base de datos.

**Cliente** (`CompanyLanding.tsx`, `CompaniesDirectory.tsx`): consumen
`window.__SSR_COMPANY__`/`window.__SSR_COMPANIES__` con el mismo patrón
de `Dashboard.tsx` para `window.__SSR_JOBS__` — gateado por los campos
propios del payload (`slug`+`country`, no solo el pathname, mismo error
que ya se evitó una vez esta sesión) y solo cuando `!accessToken`, para
que un visitante autenticado siga yendo por el fetch real (necesario
para `userReviews.myReview`, que el SSR anónimo nunca puede traer).

**Verificado**: `tsc --noEmit`, `npm run build`, `test:seo` (7 checks
nuevos: empresa real 200 + link real + nombre real en HTML crudo +
Organization JSON-LD válido + sin aggregateRating fabricado, slug
inventado 404, directorio 200 + ItemList válido), `test:dashboard-filters`,
`test:companies-search`, `test:role-matching`, `test:reputation` (cubre
`resolveCompanyBySlug()`/el fallback del que depende esta rama). Además,
smoke test real con Playwright (`driver.mjs screenshot`) contra
`/empresas` y `/empresas/accenture-colombia` — cero errores de consola,
capturas confirman datos reales (reputación, vacantes, conteos) — no solo
el test automatizado.

**Decisión del usuario, no implementada**: NO se agregaron las ~7,255
páginas de `/empresas/:slug` a ningún sitemap todavía — mismo riesgo de
índice-bloat/thin-content en un dominio que ya tiene páginas de rol
atascadas en "Discovered - currently not indexed" (§1.15). Las páginas
siguen siendo válidas y alcanzables por link interno (el directorio
`/empresas` ya las enlaza), solo no se empujan activamente. Revisar en
unas semanas si el patrón de indexación mejora.

### 1.17 Bug reportado por el usuario: filtro de ciudad incompleto — 12 ciudades reales agregadas (2026-08-05)

El usuario reportó que vacantes de "Cúcuta y otras ciudades" no aparecen
al filtrar por ciudad. Confirmado con una consulta real contra el corpus:
`CITY_OPTIONS`/`COUNTRIES.CO.cities` (8 ciudades, sin cambios desde antes
de este plan) solo cubrían el 70% de las 22,199 vacantes de Colombia —
6,670 vacantes en ciudades reales sin ninguna opción de filtro
(Villavicencio 124, Ibagué 107, Cúcuta 105, Armenia 89, Neiva 70, Santa
Marta 67-72, Palmira 63-68, Pasto 62-64, Montería 61, Popayán 41-42,
Valledupar 40-42, Tunja 43-50 — conteos con rango porque `normalizeText()`
recoge algunas variantes de acento que el conteo simple no).

**Agregadas** (`src/lib/job-filters.ts`'s `CITY_OPTIONS` y
`src/countries/index.ts`'s `COUNTRIES.CO.cities`, mismas 12 en ambos
lugares): Villavicencio, Ibagué, Cúcuta, Armenia, Neiva, Santa Marta,
Pasto, Montería, Popayán, Valledupar, Tunja, Palmira. Cada una verificada
contra ubicaciones reales del corpus antes de aceptarla (sin colisión
falsa, p. ej. "Armenia" el país nunca apareció en las muestras).

**Deliberadamente NO agregadas**: los municipios satélite de Bogotá/
Medellín/Bucaramanga con volumen real pero indistinguibles de su área
metropolitana para un category page (Chía, Funza, Mosquera, Cota,
Rionegro, Envigado, Itagüí, Bello, Soacha, Floridablanca) — habrían sido
contenido casi duplicado junto a `/empleos/bogota`/`/empleos/medellin`
(mismo riesgo de `seo-programmatic` que ya se evitó en otras decisiones
de esta sesión), y la mayoría de quien busca empleo ya trata esas zonas
como parte de la metrópolis principal.

**Efecto secundario en SEO** (mismo dato, dos consumidores — el filtro
del dashboard y las category pages comparten `CITY_OPTIONS`): 12 páginas
`/empleos/<ciudad>` nuevas. Verificado que el total de páginas de
ubicación (CO+VE, incluyendo "Remoto") queda en 27 — sigue por debajo del
umbral WARNING de 30 de `seo-programmatic`. `sitemap-categories.xml` pasa
de 79 a 91 URLs (`test:seo` ya lo verifica dinámicamente contra
`CITY_OPTIONS.length`, no un número hardcodeado).

Verificado: `tsc --noEmit`, `npm run build`, `test:seo`,
`test:dashboard-filters`, `test:companies-search`, `test:role-matching`,
más una verificación en vivo contra `GET /api/jobs?cities=Cúcuta` y
`GET /api/jobs?cities=Santa%20Marta` (única ciudad de dos palabras de la
lista — confirmado que sobrevive el round-trip por URL) y Playwright
contra `/dashboard` (cero errores de consola).

**Cobertura restante, no resuelta aquí**: 2,694 vacantes reales traen
`location: "Colombia"` (sin ciudad) — el bucket sin cubrir más grande de
todos, más grande que las 12 ciudades agregadas juntas. Ningún filtro de
ciudad puede alcanzarlas porque no hay ciudad en el texto; agregar más
ciudades no lo resuelve. Cobertura total después de este fix: ~78% (antes
70%), el resto son estas 2,694 más ubicaciones genuinamente extranjeras
(Argentina, España, México — remoto internacional, correctamente fuera
del alcance de un filtro de ciudad colombiana). Si se quiere cerrar esto,
es una decisión de producto (¿una opción "Sin ciudad especificada"? ¿usar
`country` como fallback visible?), no un bug de lista incompleta — se
deja anotado para que una sesión futura no vuelva a correr la misma
consulta pensando que la lista de ciudades sigue siendo el problema.

### 1.18 Diagnóstico con desglose real de Search Console + fix del bug "Confidencial" (2026-08-09)

El usuario compartió capturas reales de Search Console → Indexación →
Páginas (el bloqueante de §1.15/§9.4, cerrado por fin con datos reales,
no solo `urlInspection` sobre una muestra de 9 URLs). Sesión hecha en su
propia rama (`seo-fixes`, creada desde `main`), **con el trabajo en curso
de generación de CV guardado aparte vía `git stash`** (no relacionado a
SEO, no listo para producción — ver `docs/CV-GENERATION-PLAN.md`) para
que esta rama sea una copia limpia de lo que corre hoy en producción y
ningún cambio de CV se filtre a un commit de SEO.

**Desglose real (2026-08-09):** 17 páginas indexadas de ~27,017 conocidas.
Sin indexar (27 mil, 5 motivos): "Descubierta, sin indexar" 26,000,
"Rastreada, sin indexar" 976, Soft 404 49, "Bloqueada por robots.txt" 1,
"Página con redirección" 1.

- **26,000 + 976 confirman exactamente la teoría ya documentada en §1.5**
  (dominio de ~13 días, cero backlinks, corpus programático grande) — no
  es un hallazgo nuevo, es la confirmación con el desglose que antes
  faltaba.
- **"Bloqueada por robots.txt" (la URL de ejemplo era
  `/login?return_to=/empleos/...`) y "Página con redirección" (`http://`
  sin `https://`) no son bugs** — ambas son el comportamiento esperado
  (`robots.txt` ya bloquea `/login` explícitamente; el redirect http→https
  nunca debe indexarse a sí mismo). Sin acción.
- **Soft 404 (49 páginas) — hallazgo nuevo, investigado contra el sitio
  en vivo, no solo contra el reporte:** de 4 URLs de ejemplo verificadas
  con `curl` en producción, 2 ya no existen (404 real — ver nota abajo) y
  **2 siguen siendo vacantes reales y vigentes que Google igual clasifica
  como Soft 404.** Una de ellas (`e64ca2fe-.../analista-senior-de-sistema-
gestion-de-inocuidad-buga-valle-del-cauca`) reveló la causa: su
  `company` es `"Confidencial"` (el placeholder que varias fuentes,
  Computrabajo entre ellas, usan para "empleador no revelado" —
  `COMPANY_SEARCH_EXCLUDED` en `server.ts:85` ya lo trata como tal para
  `/api/companies/search`, pero `companyActiveCount` en la ruta
  `/empleos/:id` nunca aplicaba la misma exclusión). El bug:

  ```ts
  // src/server.ts:938 (antes)
  const companyActiveCount = job.company
    ? jobs.filter((j) => j.company === job.company).length
    : undefined;
  ```

  Para `job.company === "Confidencial"` esto cuenta **todas** las
  vacantes de empleadores anónimos del corpus como si fueran una sola
  empresa — el texto visible y el `description` del JSON-LD afirmaban
  literalmente _"Confidencial tiene 2366 vacantes más activas en
  BuscoTrabajo"_, un dato fabricado (viola AGENTS.md #5: "Confidencial"
  no es una empresa, son miles de empleadores distintos que no revelaron
  su nombre). Esto también explica por qué páginas con contenido real y
  no genuinamente delgado (~40 palabras, título/empresa/ubicación reales)
  igual se leen como plantilla casi-duplicada a esta escala: potencialmente
  miles de páginas comparten el mismo `hiringOrganization`+conteo
  gigante e idéntico.

  **Fix**: excluir `COMPANY_SEARCH_EXCLUDED` (mismo set ya usado en
  `/api/companies/search`) del cálculo de `companyActiveCount`.
  `buildJobDescription()` (`job-seo.ts:166`) ya trataba
  `companyActiveCount === undefined` como "omitir la frase" (no como "0
  vacantes") desde que se escribió, así que no requirió cambios — solo
  `server.ts` se tocó.

  ```ts
  // src/server.ts:938 (después)
  const companyActiveCount =
    job.company && !COMPANY_SEARCH_EXCLUDED.has(job.company)
      ? jobs.filter((j) => j.company === job.company).length
      : undefined;
  ```

  Verificado: `tsc --noEmit`, `npm run build`, `test:seo` (contra la BD
  real de solo lectura), `test:dashboard-filters`, `test:companies-search`
  (escribe y limpia sus propias filas `zztest`, no afecta `jobs` reales)
  en verde. Confirmado además con `curl` contra un servidor local
  (`.claude/skills/run-job-radar-apify/driver.mjs serve`, detenido
  limpiamente después): la vacante de "Confidencial" ya no lleva la frase
  fabricada ni en el `<p>` visible ni en el JSON-LD `description`; una
  vacante de una empresa real (`Corporacion Fibex Telecom C.A.`, 29
  vacantes) sigue mostrando su conteo real sin cambios — el fix no toca
  el caso normal.

  **No desplegado** — existe solo en la rama `seo-fixes` hasta que el
  usuario decida hacer merge/push. `/seo drift compare` no aplica todavía
  por la misma razón que §1.4 ya documentó (corre contra producción).

- **Pendiente, no resuelto en esta sesión — necesita una consulta a la BD
  real que este checkout no tiene credenciales para correr:** las 2 URLs
  de Soft 404 que sí devolvieron 404 real hoy (no 410) implican que esos
  `jobId` fueron removidos de `jobs` **sin** pasar por `purgeOldJobs()`
  (que sí encola `URL_DELETED` en `indexing_queue`, lo que habría dado
  410 vía `wasJobPurged()` — confirmado leyendo `server.ts:911-930`, la
  rama ya existe y funciona, `test:seo` la cubre). O fueron purgados antes
  de que el fix de `last_seen_at` (§10.1 de `SEO-PLAN.md`) o el propio
  sistema de `indexing_queue` (Fase 3) existieran, o se removieron por
  otra vía (dedupe merge, `scripts/migrate-dedupe.ts`). No se puede
  confirmar cuál sin `SELECT` contra `jobs`/`indexing_queue` — se deja
  anotado para una sesión futura con acceso a la BD, no se especula más
  sin evidencia (AGENTS.md #5).

### 1.19 Bug real (pequeño) de `indexing_queue` + reconciliación recurrente (2026-08-10)

Continuación de §1.18: se investigó con acceso a la BD real por qué
`indexing_queue` tenía menos filas `URL_UPDATED` (34,577) que filas en
`jobs` (36,335). **Corrección importante sobre el tamaño real del
problema** — la primera lectura (comparar contra la tabla `jobs` cruda)
sobreestimó el bug:

- Un diagnóstico contra la tabla `jobs` **cruda** (sin `DISTINCT ON` ni
  `is_active = TRUE`) encontró 2,658 filas con datos completos
  (company/location/url) y cero historial en `indexing_queue` — 94% de
  una sola fuente (Elempleo), agrupadas en ráfagas del mismo timestamp de
  scrape (consistente con un fallo puntual de todo un batch, no con datos
  faltantes por diseño).
- **Pero `/empleos/:id` y el sitemap nunca leen la tabla cruda** — leen
  `getJobs()`/`getJobsCached()`, que aplica `WHERE is_active = TRUE` +
  `DISTINCT ON (title, company, location)` (`job-repository.ts:222-234`).
  Correr `scripts/backfill-indexing-queue.ts` (que sí usa `getJobs()`,
  la vista canónica) confirmó que de esas 2,658, solo **28** eran páginas
  reales, activas y actualmente resolubles vía `/empleos/:id` — las
  ~2,630 restantes son filas duplicadas/inactivas que `DISTINCT ON`
  o `is_active = FALSE` ya excluyen de toda superficie pública; nunca
  fueron páginas indexables en primer lugar, así que su ausencia en la
  cola siempre fue correcta, no un bug.

**El bug real, confirmado y corregido**: `saveJobs()`
(`job-repository.ts:163-173`) encola las notificaciones de un tick entero
en **una sola** llamada batched a `enqueueIndexingNotifications()`,
envuelta en `try/catch` a propósito ("nunca dejar que un fallo de cola
tumbe el guardado real" — las filas de `jobs` ya están confirmadas). Si
esa única llamada falla por cualquier razón transitoria (hipótesis
líder, no confirmada: contención del pool de conexiones — `client.ts`
cap a `POOL_MAX = 5`, compartido entre los crons de scraping CO y VE que
ya corren en paralelo), las URLs de **todo ese batch** se pierden en
silencio, sin ningún reintento — de ahí las 28 páginas reales
encontradas sin cola.

**Fix — reconciliación recurrente, no un intento de prevenir la causa
transitoria exacta** (no se pudo confirmar sin logs de GitHub Actions,
a los que este checkout no tiene acceso):

- `scripts/backfill-indexing-queue.ts` — mismo script que ya existía
  como backfill único (para jobs previos al sistema de `indexing_queue`,
  Fase 3), reutilizado sin cambios de lógica — ya era idempotente y
  seguro de re-correr (usa la vista canónica `getJobs()`, filtra por
  `isPubliclyDescribable()`, y salta cualquier URL ya presente en la
  cola). Solo se actualizó el comentario de cabecera para documentar su
  nuevo rol recurrente.
- `.github/workflows/indexing-tick.yml` — nuevo paso "Reconcile queue"
  antes del paso "Drain indexing queue" existente, corriendo en el mismo
  cron horario. Solo necesita `DATABASE_URL` (nunca las credenciales de
  Google — no llama a la API externa, solo encola filas `pending` que el
  paso de drenado ya existente recoge respetando la cuota diaria de 200,
  sin cambios ahí). Autosanador independientemente de la causa exacta del
  fallo transitorio: no importa por qué se perdió un batch, solo que la
  próxima corrida (máximo 1 hora después) lo detecta y lo encola.

**Corrido una vez en esta sesión** contra producción para cerrar el gap
actual: `28 URL(s)` encoladas (`Enqueued 28 URL(s)`). Verificado:
`tsc --noEmit` y `test:seo` (Parte 3b, funciones de `indexing_queue`) en
verde; `git status` confirma que ningún otro archivo cambió.

### 1.20 `getPendingIndexingBatch()` pasó de LIFO a FIFO real (2026-08-10)

Motivado por pedir "Solicitar indexación" para 3 URLs reales identificadas
en §1.18 (dos de ellas ya tenían una fila en `indexing_queue` desde antes,
2026-07-31 y 2026-08-02 respectivamente). Después de encolarlas, no
salieron en ninguna corrida del cron durante ~17 horas pese a que el drain
corría cada hora sin errores.

**Causa raíz confirmada contra producción**: `getPendingIndexingBatch()`
ordenaba `ORDER BY created_at DESC` (más nuevo primero). Con
`indexing_queue` sosteniendo 33,000+ filas `pending` y nuevas vacantes
encolándose cada ~15 minutos (cada tick de scraping), cualquier entrada
vieja puede quedar enterrada indefinidamente — el flujo constante de
llegadas nuevas nunca le da su turno a lo que ya esperaba. Confirmado
empíricamente: las 2 URLs con fila previa (31 jul / 2 ago) llevaban más
de una semana `pending` sin haberse enviado nunca, pese a que el drain
corre cada hora sin fallar.

**Fix**: cambiar el `ORDER BY` a `ASC` (FIFO real, más viejo primero) en
`src/db/indexing-repository.ts`. Verificado con una consulta directa
contra la BD real (`ORDER BY created_at ASC LIMIT 5`) antes de aplicar el
cambio: confirma que el siguiente batch a drenar serían filas de
2026-07-30 — más viejas todavía que las 2 URLs del hallazgo original,
mismo patrón de starvation a mayor escala. Efecto colateral deseable: la
cuota diaria ahora se gasta en los avisos que más tiempo llevan esperando,
no siempre en la vacante más reciente.

**No afecta el orden que ve un usuario real** — `getJobs()`
(`job-repository.ts`, usada por `/dashboard`, `/api/jobs`, el sitemap)
sigue ordenando `published_at DESC` sin cambios; `indexing_queue` es una
tabla interna de bookkeeping para la Indexing API, invisible para
cualquier visitante.

Verificado: `tsc --noEmit`, `npm run build` en verde (worktree aislado,
sin `.env` — verificación funcional del cambio de orden hecha con una
consulta de solo lectura contra la BD real desde otro checkout con
credenciales, sin tocar ningún archivo). No se corrió `test:seo` en este
worktree por falta de `DATABASE_URL` local; la suite existente no afirma
nada sobre el orden de `getPendingIndexingBatch()` de todas formas, así
que la consulta directa es la verificación más específica disponible para
este cambio puntual.

### 1.21 Incidente de egress en Supabase: 81.7GB/5GB con solo 32 MAU (2026-08-15)

Motivado por el dashboard de Supabase mostrando `Services restricted` —
egress al 1635% de la cuota Free (81,727MB/5GB) con Database Size en
0.125GB y Monthly Active Users en 32. Esa desproporción (egress ≫≫ tamaño
de datos y ≫≫ tráfico humano) descarta uso real de usuarios como causa.

**Causa raíz confirmada leyendo el código**: `getJobs()`
(`src/db/job-repository.ts`) hace `SELECT *` (vía `DISTINCT ON`) sobre
toda la tabla `jobs`, incluyendo `description`/`requirements`/
`technologies` (jsonb/texto largo, la mayor parte del peso de cada fila a
esta escala de corpus, ~10k vacantes activas). Ese resultado se cacheaba
(`getJobsCached`) con TTL de solo 120s, compartido por 9 rutas públicas
**sin autenticación** — incluyendo `/sitemap-jobs.xml`, páginas de
categoría, `/empresas` y `/dashboard` SSR — que un crawler/bot puede
golpear indefinidamente sin ningún usuario humano de por medio. A ese TTL,
`81,727MB ÷ ~30MB/refresh ≈ un refresh completo cada ~16 min`, 24/7 — medido
después contra la BD real: el cuerpo completo de `getJobs()` pesa ~26MB
(47,839 vacantes activas), así que ese estimado inicial era razonable, pero
también implica que subir el TTL de 120s→10min por sí solo no es la
mitigación dominante (16min ya era más lento que el TTL nuevo) — la
reducción real viene de sacar `description`/`requirements`/`technologies`
del `SELECT` (~26MB→~18MB, -31%, menos de lo esperado: esas tres columnas
no son tan pesadas como el resto de la fila a esta escala) y, sobre todo,
de dejar de traer el corpus completo solo para resolver un id (ver
`getJobById` abajo). Proyección peor-caso con el fix aplicado (los 3
endpoints que se quedaron en el caché completo — `/api/jobs`,
`/api/companies/:slug`, `/dashboard` SSR — refrescando cada 10min sin
parar): ~112GB/mes solo de esos tres + ~78GB/mes de los 5 endpoints
livianos ≈ 190GB/mes peor caso contra la cuota Pro de 250GB. Con margen,
pero no de sobra — si el egress vuelve a subir, el siguiente paso es
aligerar también `/dashboard` SSR y `/api/jobs` (ver pendiente al final).

**Fix** (`src/db/job-repository.ts`, `src/server.ts`):

- `getJobsLight()` / `getJobsLightCached()`: mismo dedupe `DISTINCT ON`,
  pero sin `description`/`requirements`/`technologies` en el `SELECT`.
  Usado donde esos campos nunca se leen: `/api/companies/search`, la
  página de categoría, `/empresas`, `/sitemap-jobs.xml`. Verificado campo
  por campo antes del cambio (`isPubliclyDescribable`, `buildJobsSitemapXml`,
  `searchCompanies`, `applyJobFilters` — ninguno toca esos tres campos).
- `getJobById(id)`: fetch de una sola fila (`WHERE id = $1`, ya indexado
  por ser `PRIMARY KEY`) para las rutas de detalle (`/empleos/:id`,
  `/api/jobs/:id`), que antes traían el corpus completo (50k filas) solo
  para encontrar una. El conteo de "otras vacantes de la misma empresa"
  (SEO Fase 9, §9.3) sigue usando el corpus liviano, no uno nuevo.
  **Corrección tras revisión** (el primer intento tenía un bug real): un
  `id` válido puede pertenecer a una fila que el `DISTINCT ON` de
  `getJobs()`/`getJobsLight()` ya no elige como canónica de su grupo
  `(title, company, location)` (la misma vacante re-scrapeada, una fila
  más vieja perdiendo contra una más nueva). `getJobById()` la trae igual
  por ser una consulta directa por PK — servirla 200 con un `JobPosting`
  completo en una URL que el sitemap/los links ya no generan es la misma
  clase de soft-404/duplicado que §1.18 arregló, solo que para esta ruta.
  Confirmado contra producción: **64 de 47,839 vacantes activas están
  colapsadas** (no son la elección canónica de su grupo). Fix: ambas
  rutas ahora exigen que el `id` también aparezca en el corpus liviano
  (la misma vista deduped que arma sitemap/links) antes de aceptar el
  cuerpo completo — si no aparece, sigue el mismo 404/410 de siempre. De
  paso, el `ORDER BY` interno del `DISTINCT ON` (en ambas funciones) gana
  un desempate final `id DESC` — sin él, dos cachés que refrescan en
  momentos distintos podían elegir canónicos distintos ante un empate de
  `published_at`, lo que habría reabierto el bug de churn de URL que
  `last_seen_at` (§9.2) ya cerró.
- `JOBS_CACHE_TTL_MS`: 120s → 10min.
- `scripts/migrate-jobs-dedupe-index.ts` (nuevo, no corrido aún en
  producción — requiere `DATABASE_URL` explícito, ver cabecera del
  script): índice funcional que respalda el `ORDER BY`/`DISTINCT ON` de
  `getJobs()`/`getJobsLight()`, hoy un full scan + sort de toda la tabla
  en cada cache-miss.

**Deliberadamente NO tocadas** (mismo cache completo, mismo TTL nuevo de
10min, sin cambio de forma): `/api/jobs` y `/api/companies/:slug` —
`JobDetailPanel.tsx` lee `.description` directo del job ya cargado
client-side en la lista (no vuelve a pedirlo), así que aligerar esas dos
rutas rompería el panel de detalle en el dashboard. `/dashboard` SSR
tampoco — `window.__SSR_JOBS__` alimenta el mismo estado `jobs` que
`JobDetailPanel` lee en el primer load anónimo (`Dashboard.tsx`), mismo
riesgo. La página de categoría (`window.__SSR_CATEGORY__`, `jobs: page`)
SÍ se aligeró pese a embeber un array de jobs — verificado que
`CategoryJobRow.tsx` es un `<Link>` de navegación real a `/empleos/:id`
(comentario propio del componente: "Unlike JobCard/JobListItem... this
row's whole point is a real internal Link"), nunca un panel client-side
que lea `.description` del mismo objeto, así que no aplica la misma
trampa.

Verificado: `tsc --noEmit` (sin errores nuevos vs. baseline — un único
`implicit any` nuevo en el mapper de `getJobsLight()`, corregido con
anotación explícita), `npm run build` en verde, `test:seo` en verde
(incluye título/canonical/JSON-LD/conteo de sitemap contra datos reales de
producción — el único fallo, la fila de `indexing_queue`, es preexistente
y reproducible también sin este cambio), `test:dashboard-filters` y
`test:companies-search` en verde. No se corrió `/seo drift compare`
todavía — es un cambio interno de datos servidos (mismos campos, mismos
valores, solo se dejan de sobre-pedir columnas no usadas), sin tocar
título/meta/canonical/schema, pero corresponde correrlo contra las 6 URLs
de baseline una vez desplegado, mismo patrón que el resto de este
documento.

**Diagnóstico adicional corrido contra producción** (solo lectura):
0 filas de contaminación de `test:companies-search` en Postgres
(`company ILIKE 'zztest%' OR url ILIKE '%example.com%'` → 0) — ese test
sí escribe en el `jobs-cache.json` local (revertido manualmente tras cada
corrida en esta sesión), pero limpia sus propias filas de Postgres.

**Pendiente, no parte de este fix**: correr
`scripts/migrate-jobs-dedupe-index.ts` contra producción (aditivo, seguro
de re-correr) y decidir si `/api/jobs`/`/api/companies/:slug`/`/dashboard`
SSR también deberían aligerarse — requeriría que `JobDetailPanel` pida el
detalle completo on-demand (`getJobById`) al abrir un job en vez de
leerlo del array ya cargado, cambio de flujo client-side fuera de alcance
aquí. Ver la proyección de 190GB/mes peor-caso arriba: no es urgente hoy,
pero es el siguiente paso si el egress vuelve a subir.

### 1.22 Hotfix de memoria del servidor web + estado de error real (2026-08-19)

Incidente confirmado en Render: reinicios con salida 134 y
`FATAL ERROR: JavaScript heap out of memory`; V8 llegaba a ~253 MB de un
heap efectivo de ~256 MB. Las rutas públicas materializaban 50.000 vacantes
completas y el caché/copiado mantenía varias versiones simultáneas.

Hotfix local, **no desplegado**:

- `getJobsPage()` filtra, cuenta, ordena y pagina en PostgreSQL; solo la
  página solicitada entra al heap de Node.
- Las páginas resultantes usan un caché LRU de 16 entradas y 15 segundos,
  con deduplicación de consultas simultáneas. Mantiene fluidez bajo ráfagas
  sin volver a retener el corpus completo.
- API, dashboard, categorías y empresas ya no cargan el corpus completo.
  El sitemap conserva únicamente el caché liviano sin cuerpos de vacante.
- `getJobById()` valida la fila canónica en SQL y el conteo por empresa
  usa una consulta escalar.
- Con el paywall apagado, `maskLockedFields()` reutiliza el arreglo.
- El dashboard muestra un error recuperable y `Reintentar` ante 5xx/red,
  en lugar de presentar falsamente “0 de 0 vacantes”.
- Node queda fijado a `24.18.0`; el rango abierto había permitido que
  Render arrancara con Node 26.7.0.

La prueba `test:job-pagination` es de solo lectura. Las pruebas SEO que
insertan filas temporales no se ejecutan contra la base compartida sin
autorización explícita.

### 1.23 Job SEO V2 — fases A a D (2026-09-17/18, rama local `feat/job-seo-v2`, sin desplegar)

Fuente de verdad: `docs/JOB-SEO-ARCHITECTURE-V2.md` (+ `JOB-DETAIL-ENRICHMENT.md`,
`JOBPOSTING-GOOGLE-CONTRACT.md`, `SEARCH-CONSOLE-BASELINE-2026-09.md`). Cambia el modelo de
publicación: una vacante visible ya no es automáticamente candidata para Google. Pendiente antes de
declararlo listo en producción: migración autorizada, clasificación, despliegue, limpieza de la cola,
`/seo drift compare` y Rich Results Test (§8 de la arquitectura).

### 1.24 Empresas y vacantes repetidas por variantes de nombre (2026-10-05, rama `fix/companies-dedupe`, sin desplegar)

Bug reportado por el usuario y medido en producción: el directorio agrupaba por
`company` literal, así que cada forma de escribir el mismo empleador era otra empresa
(`Accenture Colombia` 64 / `Accenture` 14 / `Accenture Ltda`; `ACTIVOS S.A.S` 100 /
`ACTIVOS S A S` 74; 75 grupos así en las primeras 1.440 empresas), y la deduplicación de
vacantes (`title`+`company`+`location` con `lower(trim())`) dejaba la misma oferta dos veces
cuando las fuentes escribían distinto la empresa o la ciudad (`Medellín` vs `Medellin,
Antioquia, Colombia`). Además, `Empresa Confidencial` (247) y otras 15 variantes de
"confidencial" salían como empresa porque la exclusión era exacta y sensible a mayúsculas.

Fix: claves de identidad guardadas (`jobs.title_key/company_key/location_key`, trigger +
`scripts/migrate-company-identity.ts`, ver `src/lib/company-identity.ts`), usadas por el
directorio, `/empresas/:slug`, el filtro por empresa y el dashboard. Solo pliegan formato
(mayúsculas, tildes, puntuación, sufijo societario, país final, cola región/país de la
ubicación); nunca fusionan palabras distintas ni la misma vacante en ciudades distintas.

Efecto SEO: `/empresas/:slug` de cualquier variante (`/empresas/accenture` y
`/empresas/accenture-colombia`) muestra el mismo contenido y su `canonical`/H1/JSON-LD apuntan
al nombre que muestra el directorio. Sitemap, `content_fingerprint`, `canonicalSql` y
`/empleos/:id` no cambian.

**Desplegado 2026-10-05** (`977d459`, migración aplicada antes: 43.349 filas, 61 s). Verificado
en prod: grupos de empresas casi-duplicadas en las primeras 1.440 del directorio 75 → 3
(Falabella/Grupo Falabella, Staffing de Colombia/Staffing, Coomeva/Grupo Coomeva, separados a
propósito); Accenture 4 entradas → 1 (80 vacantes, reputación Merco+GPTW conservada); 0 empresas
"confidencial". Directorio 0,22-0,34 s (antes 0,55-0,70 s).

**Drift post-deploy**: el runtime de `claude-seo` no instala en esta máquina (Smart App Control
de Windows bloquea la DLL de `charset_normalizer`) y los baselines 1-6 no existen aquí, así que
la comparación se hizo a mano sobre `/`, `/dashboard`, `/empleos/bogota`, `/ve`,
`/ve/empleos/project-manager`, una vacante del sitemap, `/empresas`, `/ve/empresas` y
`/empresas/{accenture,accenture-colombia,accenture-ltda,bancolombia}`: todas 200, un solo
`<title>`, canonical propio, hreflang recíproco intacto, JSON-LD válido (JobPosting en la vacante
del sitemap, ItemList en directorios). Único cambio: las variantes de Accenture ahora tienen
canonical `/empresas/accenture` (intencional). Sitemap de vacantes: 8.517 URLs. Instantánea
guardada como nuevo baseline manual.

**Seguimiento (rama `fix/country-only-dupes`)**: una vacante con ubicación solo-país
("Colombia") se descarta del listado cuando el mismo empleador publica el mismo título en una
ciudad del mismo país (Accenture "Order to Cash" @ Colombia en Glassdoor vs @ Medellín en
LinkedIn). Una solo-país sin ciudad hermana y las remotas se conservan. No toca el sitemap.

### 1.25 Contenido de las páginas de empresa y sitemap acotado (2026-12-23, PR #212, desplegado)

Cambio `openspec/changes/company-page-content`. Páginas de empresa con ciudades, cargos,
modalidad, fuentes y fecha calculados con sus propias vacantes; 404 útil para una empresa sin
vacantes; `sitemap-companies.xml` solo con empresas de 10 o más vacantes activas;
`/empleos/sin-experiencia` enlaza sus versiones de ciudad; la calculadora de liquidación aclara
que no es la del Ministerio. Título, descripción y canonical de empresa no cambian.

**Actualiza la decisión de §1.16**: el usuario aprobó el 2026-12-23 enviar las páginas de
empresa que pasan el umbral. El resto (miles, con pocas vacantes) sigue fuera del sitemap.

## 2. Primer paso al reiniciar sesión: baseline de `seo-drift`

Antes de cualquier fase nueva de la tabla de abajo, capturar un baseline
de las páginas que representan cada patrón real del sitio (no las 22,000
una por una — una muestra representativa, igual que hace
`scripts/check-search-console.ts` con `SAMPLE_URLS`):

```
/seo drift baseline https://buscotrabajo.co/
/seo drift baseline https://buscotrabajo.co/ve
/seo drift baseline https://buscotrabajo.co/dashboard
/seo drift baseline https://buscotrabajo.co/empleos/bogota
/seo drift baseline https://buscotrabajo.co/ve/empleos/project-manager
/seo drift baseline https://buscotrabajo.co/empleos/<un-id-real>/<slug>
```

Guardado en SQLite local (`~/.cache/claude-seo/drift/baselines.db`), no
en este repo. Después de esto, **cualquier sesión futura que toque una de
estas rutas (o su lógica compartida en `job-seo.ts`/`server.ts`) corre
`/seo drift compare` contra la(s) URL(es) afectada(s) antes de dar el
cambio por terminado.**

## 3. Fases propuestas (una por sesión)

| Fase | Qué hace                                                                                                                                                                                      | Skill/agente                                             | Exit criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 | Estado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0    | Diagnóstico de causa raíz (bug de churn, thin content, hreflang)                                                                                                                              | (manual, pre-plugin)                                     | Confirmado con evidencia en vivo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ✅ Hecho — `SEO-PLAN.md` §9                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| 1    | Fixes de mayor apalancamiento ya identificados                                                                                                                                                | (manual)                                                 | `test:seo` + `tsc` + `build` en verde                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | ✅ Hecho — `SEO-PLAN.md` §10                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 2    | Baseline de drift (sección 2 de este doc)                                                                                                                                                     | `seo-drift`                                              | Baseline guardado para las 6 URLs de muestra                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | ✅ Hecho — 2026-08-04, baseline IDs 1-6. `/seo drift compare` corrido post-deploy de 1.1-1.3 contra las 6: único CRITICAL es `canonical_changed` en `/dashboard` (esperado, ver §1.1); todo lo demás coincide con los diffs pre-etiquetados o es cambio real de datos (conteo de vacantes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 3    | Confirmar causa raíz con datos reales de Google                                                                                                                                               | `seo-google` (`gsc query`, `inspect`, `sitemaps`)        | Requiere que el usuario traiga el desglose de Search Console, o las credenciales `GOOGLE_INDEXING_CLIENT_EMAIL`/`GOOGLE_INDEXING_PRIVATE_KEY` en el entorno local                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | ✅ Hecho — 2026-08-04, ver §1.15. Confirmado con la API real: `/`, `/dashboard`, city pages sí indexan; role pages en "Discovered - currently not indexed" (coincide con §1.5); `/empresas` nunca se había enviado, corregido                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 4    | Auditoría de contenido programático a escala                                                                                                                                                  | `seo-programmatic`, `seo-content`                        | Score de unicidad real sobre una muestra de páginas de vacante; decidir si la Fase 4 del plan viejo (descripciones reales por fuente) se vuelve necesaria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | ✅ Hecho — 2026-08-04, ver §1.6. Unicidad OK (61.3%), pero contenido absoluto muy corto (~37 palabras/página) — decisión pendiente del usuario, no bloqueante                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 5    | Auditoría técnica completa                                                                                                                                                                    | `seo-technical`, `seo-sitemap`                           | 9 categorías revisadas contra el sitio real; confirmar que nada de lo nuevo (hreflang, `last_seen_at`) introdujo una regresión técnica                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | ✅ Hecho — 2026-08-04, ver §1.7. Cero CRITICAL; 3 oportunidades Low/Medium anotadas, ninguna implementada (justificación en §1.7)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 6    | Schema.org — validación y oportunidades                                                                                                                                                       | `seo-schema`                                             | JobPosting validado contra Rich Results; confirmar cero tipos deprecados                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | ✅ Hecho — 2026-08-04, ver §1.11. JobPosting/Organization/WebSite ya validados en §1.7; oportunidad de §1.7 (BreadcrumbList/ItemList en categorías) implementada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 7    | Core Web Vitals con datos de campo reales                                                                                                                                                     | `seo-google` (`pagespeed`, `crux`)                       | LCP/INP/CLS con CrUX real, no solo lab data                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   | ⬜ Bloqueado por falta de datos de campo (no por credenciales) — API key real conectada y funcionando (ver §1.14), pero CrUX confirma que el dato aún no existe (dominio con ~9-15 días, umbral real de 28). Reintentar en 2-3 semanas cuando CrUX empiece a publicar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 8    | GEO / AI Overviews — superficie sin tocar hoy                                                                                                                                                 | `seo-geo`                                                | Reporte de citability score sobre una página de vacante y una de categoría                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Hecho — 2026-08-04, ver §1.12. Fecha de publicación real agregada al texto visible; contenido corto sigue siendo el mismo límite ya documentado en §1.6                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 9    | Investigación de keywords (solo si hay fuente de datos real)                                                                                                                                  | `seo-google` (`keywords`, Tier 3) o extensión DataForSEO | **No arranca sin credenciales reales** — nunca un volumen inventado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ⬜ Bloqueado (volumen real) — parcialmente sustituido con alternativa gratuita, ver §1.8/§1.10. Sigue sin credenciales Ads/DataForSEO                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 10   | Hubs de ciudad: wording de consultas reales y red entre ciudades                                                                                                                              | (manual, datos GSC 90 días)                              | Title/H1 'Empleos en <ciudad>…', H2s y enlaces a otras ciudades del país en SSR e hidratado; `validate-seo-job-pages.ts` en CI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                | ✅ Desplegado 2026-10-25 (PR #17). Verificado en producción: title/H1/H2 y enlaces entre ciudades en SSR e hidratado, móvil sin overflow, consola sin errores, /dashboard MISS ≈0,25 s. Medición +14/+28 días pendiente. Afecta ~91 páginas de ciudad (sin grupo de control); medir posición/CTR de Caracas, Santa Marta, Neiva, Valledupar y Armenia a +14/+28 días contra su propio histórico. Tras desplegar: `/seo drift compare` y latencia MISS en frío                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| 11   | Empleadores placeholder sin página de empresa                                                                                                                                                 | `data-quality-reviewer` (agente)                         | `/empresas/<placeholder>` 410 noindex (CO/VE), API 404, tarjetas sin enlace, insights sin contarlos; tests unit + integración en CI                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Desplegado 2026-10-25 (PR #19). Verificado: /empresas/confidential-careers, /empresas/confidencial y /ve/empresas/confidencial 410 noindex; API 404; empresa real 200. Tras desplegar: 410 en frío con URL única para `/empresas/confidential-careers`. Seguimientos R2 (dedupe) y R3 (procedencia, ADR) aparte                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 12   | Head propio por página SPA + copy de homepage/empresas + marca                                                                                                                                | (manual, `seo-drift`)                                    | Title/meta/canonical/H1 propios en raw HTML para /como-funciona, /preguntas, /legal/*, /login, /reset-password, /auth/callback, /cuenta (antes: title/meta de la home y canonical="/"); H1 en /como-funciona y /preguntas; home/dashboard/empresas desde `src/lib/page-meta.ts` (sin copy de paywall); `Empleos en <empresa>`; YouTube en `sameAs` + `og:site_name`; `validate-page-meta.test.ts` en `test:unit`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ✅ Desplegado 2026-10-25 (PR #40, `9e80c3c`). Raw HTML verificado en producción: title, canonical y H1 propios en /, /ve, /dashboard, /como-funciona, /preguntas, /fuentes, /empresas, /legal/terminos; /login noindex; /pricing 301; robots/llms/OpenAPI sin cambios. Baseline `seo-drift` nuevo tomado antes del cambio (/, /ve, /dashboard, /empresas, /empresas/bancolombia, /como-funciona, /preguntas, /legal/terminos). En verde: `tsc`, `build`, `test:unit`, `test:seo`, `test:agent-readiness` (sus títulos fijados de / y /ve se actualizaron al copy de Fase B; el H1 ya lo estaba), `test:integration`. **/pricing oculto:** 301 a `/` mientras `PAYWALL_ENABLED` sea `false` (server.ts + `<Navigate>` en App.tsx, misma bandera para restaurarlo), fuera de `sitemap-pages.xml`; motivo: con el paywall apagado el plan Pro no desbloquea nada (job-repository.ts) y la página abría un checkout Wompi real; nunca tuvo impresiones (§1.5) y Wompi vuelve a `/dashboard`, no a `/pricing`. Los enlaces internos restantes (Header, pricing-plans.ts, Dashboard, Account, JobLanding) ya dependen de la misma bandera y no se renderizan. `test:seo` verifica el 301 y el sitemap. **Video de la home:** YouTube `R0qO40Sbtw0` con lite embed (miniatura autoalojada, iframe youtube-nocookie solo al clic); se quitaron el mp4, su póster y el streaming Range/206 de server.ts. Lighthouse local (vite preview, mediana de 5): móvil 91 / LCP 2,88 s vs 90 / 2,94 s con el mp4 y 73 / 5,24 s en origin/main; escritorio 95 / LCP 1,38 s vs 94 / 1,48 s y 98 / 0,98 s en origin/main (el LCP de escritorio sube desde la homepage nueva de Fase A, no por el video); 0 peticiones a YouTube al cargar. Tras desplegar: `/seo drift compare` de esas 8 URLs (cambios esperados: title/meta/H1/canonical). `/empleos/*` fuera de alcance a propósito (medición de la fase 10)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
| 13   | Diseño nuevo en páginas de contenido (fase C del rediseño)                                                                                                                                    | (manual, Playwright, Lighthouse)                         | Mismo H1/title/canonical que inyecta server.ts; un H1 visible al cargar; sin saltos de encabezado; sin scroll horizontal a 390 px                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | ✅ Desplegado 2026-10-25 (PR #40, `9e80c3c`). Raw HTML verificado en producción: title, canonical y H1 propios en /, /ve, /dashboard, /como-funciona, /preguntas, /fuentes, /empresas, /legal/terminos; /login noindex; /pricing 301; robots/llms/OpenAPI sin cambios. /como-funciona, /fuentes, /preguntas, /docs, /about, /contact, /privacy, /legal/* y /login con el estilo de la homepage (hero green-soft, tarjetas ink, CTA). Textos sin cambios (PUBLIC_PAGES, sources-page.ts, legales); se quitó la línea decorativa "resultados en menos de 2 min" (sin evidencia). /preguntas usa `<details>`: las 6 respuestas quedan en el HTML. /como-funciona incluye el video (lite embed). En verde: tsc, build, test:unit, test:seo, test:agent-readiness, test:integration; capturas a 1440 y 390 px de las 11 rutas (1 H1, opacidad 1, sin overflow, sin saltos h1→h3). Lighthouse local (mediana de 5, vs. antes de C): /como-funciona móvil 95→94, escritorio 100→99 (LCP 0,46→0,87 s: ahora es la miniatura del video); /fuentes móvil 97→95 (LCP 1,97→2,41 s: el H1 usa Space Grotesk y el LCP se registra al cambiar la fuente), escritorio 100; /preguntas móvil 96→97, escritorio 100. Todo frente a origin/main mejora (móvil 70-81 → 94-97). Tras desplegar: `/seo drift compare` de /como-funciona y /preguntas (cambian el HTML hidratado y los H2; title/canonical/H1 sin cambios)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 14   | Diseño nuevo en /empresas y /empresas/:slug (fase D del rediseño)                                                                                                                             | (manual, Playwright, Lighthouse)                         | H1 igual al del SSR (directorio: `companiesDirectoryMeta`; empresa: nombre), mismos datos y payloads SSR; `/empleos/*` sin tocar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | ✅ Desplegado 2026-10-25 (PR #40, `9e80c3c`). Raw HTML verificado en producción: title, canonical y H1 propios en /, /ve, /dashboard, /como-funciona, /preguntas, /fuentes, /empresas, /legal/terminos; /login noindex; /pricing 301; robots/llms/OpenAPI sin cambios. Directorio (CO/VE) con hero + buscador estilo homepage y tarjetas ink con conteo real; página de empresa con hero (logo, nombre, conteo, portal oficial), reputación en panel y vacantes en tarjetas que enlazan a `/empleos/:id` (CategoryJobRow, compartido con /empleos/*, no se tocó). En verde: tsc, build, test:unit, test:seo, test:agent-readiness, test:integration; capturas 1440/390 de /empresas, /ve/empresas, /empresas/bancolombia y empresa inexistente (1 H1 visible, sin overflow, sin saltos). Lighthouse local (mediana de 5, vs. antes de D): sin cambio material — /empresas móvil 83→81 (LCP 4,0→4,7 s, rangos de las dos versiones solapados 3,5-4,7 s), escritorio 99; /empresas/bancolombia móvil 75→74, escritorio 96. En la vista previa los datos llegan por proxy sin el payload SSR, así que el LCP absoluto no representa producción. Tras desplegar: `/seo drift compare` de /empresas y /empresas/bancolombia (title/canonical/H1/JSON-LD sin cambios esperados)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 15   | Dashboard con el diseño nuevo (fase E del rediseño)                                                                                                                                           | (manual, Playwright, Lighthouse, runbook del dashboard)  | Solo cliente: server.ts, SSR, caché de páginas y warmup sin tocar; H1 igual al del SSR; medición en frío antes y después según `DASHBOARD-PERFORMANCE-RUNBOOK.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             | ✅ Desplegado 2026-10-25 (PR #40, `9e80c3c`). Raw HTML verificado en producción: title, canonical y H1 propios en /, /ve, /dashboard, /como-funciona, /preguntas, /fuentes, /empresas, /legal/terminos; /login noindex; /pricing 301; robots/llms/OpenAPI sin cambios. H1 "Vacantes de Empleo en <país>" ahora visible (antes `sr-only`, mismo texto del SSR); buscador, selects y botón Filtros con borde ink; lista, tarjetas móviles, estados vacío/error y panel de detalle (variante `ink` opt-in; /empleos/:id conserva el estilo actual) al estilo de la homepage; títulos de vacante h3→h2 (sin saltos h1→h3). Antes (producción, URL única, Cloudflare MISS): /dashboard TTFB 252-444 ms, /ve/dashboard 248-303 ms; Lighthouse producción móvil 70-71 (LCP 5,4-5,7 s), escritorio 94. Local (mediana de 5, vs. antes de E): /dashboard móvil 74→74 (CLS 0,001→0,026 tras reservar dos líneas al H1; sin esa reserva el salto de fuente daba CLS 0,29), escritorio 95→99; /ve/dashboard móvil 73→79, escritorio 95→95. En verde: tsc, build, test:unit, test:seo, test:agent-readiness, test:integration. Después (pendiente, solo tras desplegar): mismas medidas MISS + `dashboard_cache_warmed` en logs de Render, registrar en el runbook                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 16   | `addressRegion` en JobPosting para ciudades de CO (aviso GSC 30-Oct)                                                                                                                          | (manual, ADR 0009)                                       | CO sin región en la fuente → departamento desde tabla DIVIPOLA cerrada (solo nombres únicos); región de la fuente gana; VE y ambiguos sin cambio; región visible en "Ubicación" (regla E)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 🟡 Implementado 2026-10-30 en `codex/jobposting-address-region`, sin desplegar. Aviso GSC: 3/8 elementos sin `addressRegion` (p. ej. "Medellín"). Tabla verificada contra DIVIPOLA (datos.gov.co gdxc-w37w); región también en el payload `__SSR_JOB__` para que la página hidratada la muestre. En verde: tsc, build, test:unit, test:job-seo (52/52), test:job-render, test:seo. Sin lint (el subproyecto no tiene script de lint). Tras desplegar: `/seo drift compare` de una `/empleos/*` de Medellín y Cúcuta, Rich Results Test, y en GSC "Validar corrección" del aviso `addressRegion`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 17   | Links de postulación de Computrabajo sin `google.com/url`                                                                                                                                     | (manual)                                                 | El scraper guarda la URL real; toda lectura pública (`getJobs`, `getJobsLight`, `queryJobsPage`, `getJobById`, sitemap) desenvuelve filas viejas con `resolveOutboundUrl`; `url_hash` igual (misma fila, misma página)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 🟡 Implementado 2026-10-30 en `codex/unwrap-google-apply-links`, sin desplegar. Antes: ≈8 % de vacantes del sitemap (4/50) enlazaban a `google.com/url?q=…`, que muestra «Aviso de redireccionamiento» antes de la oferta. En verde: tsc, build, test:unit, test:job-render, test:seo, test:integration (`validate-fetch-context` EXE-004 falló una vez por tiempos y pasó 5/5 al repetir, sin relación). Tras desplegar: el botón «Aplicar» de una vacante de Computrabajo abre computrabajo.com directo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| 18   | Diferenciación de `/empleos/:id` (F4 de `GOOGLE-JOBS-INDEXING-PLAN-2026-11.md`, diseño PR #90)                                                                                                | (manual, Playwright, `seo-drift`, runbook)               | JPD-001…010 de `openspec/changes/job-page-differentiation/specs/job-page/spec.md`: descripción y JobPosting byte a byte iguales; mismas consultas por respuesta; paridad SSR ↔ React; sin plantillas ni cifras sin fila; TTFB MISS ≤ +10 %                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | 🟡 Implementado 2026-11-02 en `codex/job-page-blocks-b1-b3`, sin desplegar. Bloques: B1 (otras vacantes de la empresa, caché propia con `peek`), B2 (reputación en el HTML crudo) y B3 (empleador oficial y portal curado). `<head>`, robots, canonical y sitemap sin cambios. Línea base: TTFB MISS en producción con mediana de 266 ms (5 vacantes × 3 URL únicas) y `seo-drift` con baselines 26 a 30. Tras desplegar: TTFB MISS de las mismas 5 vacantes, `/seo drift compare` de los baselines 26 a 30 (se esperan H2 y hash HTML nuevos) y Rich Results Test de una vacante apta                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 19   | `<title>` y meta description de `/empleos/:id` (F5 de `GOOGLE-JOBS-INDEXING-PLAN-2026-11.md`, contrato §5)                                                                                    | (manual, `seo-drift`, runbook)                           | JMT-001…010 (`tests/validate-job-meta.test.ts`): cuerpo visible, JobPosting, payload, canonical, veredicto de robots, sitemap y títulos de hubs/dashboard/empresas con el mismo hash que `origin/main`; sin «Vacante agregada»; título de la vacante nunca recortado; TTFB MISS ≤ +10 %                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 🟡 Implementado 2026-11-02 en `codex/job-meta-f5`, sin desplegar. Título `{título} en {ciudad} – {empresa}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | BuscoTrabajo` hasta 60 caracteres (se quita primero la marca, luego empresa y ciudad; nunca el título). Meta: título, empresa, ubicación visible, tipo de empleo y primera frase con contenido de la descripción de la fuente, hasta 160 caracteres. Empresa «Confidencial» y similares se omiten (`isPlaceholderEmployer`). `injectJobHeadMeta()`usa funciones de reemplazo (el texto de la fuente puede traer`$&`). Línea base: `seo-drift`baselines 31 a 35 (mismas 5 vacantes de F4). Tras desplegar:`/seo drift compare` de 31 a 35 (cambian title, meta description, og y twitter; canonical, robots, JSON-LD y H1 iguales) y TTFB MISS de las mismas 5 vacantes |
| 20   | `$` del texto de la fuente en el SSR: cuerpo, `__SSR_JOB__`, `__SSR_JOB_LINKS__`, BreadcrumbList y JobPosting de `/empleos/:id`, más hubs, empresas, dashboard, `/fuentes` y páginas públicas | (manual, runbook)                                        | SSR-001…003 (`tests/validate-ssr-dollar.test.ts`, sobre el `index.html` real) y el caso `$` de `test:seo`: `$&`, `` $` ``, `$'` y `$$` llegan intactos; un solo `<title>`, `</head>` y `<div id="app">`; bytes iguales cuando la fuente no trae `$`; TTFB MISS ≤ +10 %                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 🟡 Implementado 2026-11-02 en `codex/ssr-replace-dollar`, apilado sobre F5 (PR #102), sin desplegar. Todas las inserciones con plantilla de `server.ts` y de `injectPublicContent()` usan funciones de reemplazo; las de `/empleos/:id` pasan por `injectJobPageContent()`. Antes, una descripción con `$$1.300.000` se veía como `$1.300.000`, y `$&` o `` $` `` pegaban HTML de la página. Sin `$` en la fuente, 16/16 páginas SSR salen idénticas byte a byte a las de F5 (5 vacantes, hub, empresas, empresa, dashboard CO/VE, `/fuentes`, `/`, `/ve`, `/about`, `/docs`). En verde: tsc, build, test:unit, test:seo, test:job-render, test:companies-search, test:agent-readiness. Línea base: TTFB MISS en producción con mediana de 264 ms (las 5 vacantes de F4, 15/15 MISS). Tras desplegar: TTFB MISS de las mismas 5 vacantes y `/seo drift compare` de los baselines 31 a 35 (sin cambios esperados respecto de F5)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 21   | Modalidad de `/empleos/:id` y de los hubs desde un solo clasificador (`src/lib/job-modality.ts`, rama `codex/search-quality`)                                                                 | (manual, runbook)                                        | La línea «Modalidad» del cuerpo visible sale de `remote_type` declarado por la fuente, el título y la ubicación; sin evidencia se omite (antes decía «Presencial» por defecto); JobPosting, payload, sitemap y canonical byte a byte iguales (JMT-001 re-fijado solo por esa línea)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 🟡 Implementado 2026-11-02, sin desplegar. En los 10 fixtures de JMT-001 solo cambia el cuerpo: 8 pierden `<li>Modalidad: Presencial</li>`; JobPosting, payload y sitemap con el mismo hash que en `origin/main`. Los hubs cuentan «Freelance · proyecto remoto» aparte. Tras desplegar: `/seo drift compare` de los baselines 31 a 35 (cambio esperado: solo esa línea)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| 22   | `/opiniones` — «Opiniones y ayuda» (rama `codex/opiniones-feedback`)                                                                                                                          | (manual, Playwright)                                     | Página informativa nueva, sin prefijo `/ve` (404): `<title>`, description, H1 y canonical propios desde `ROUTE_META` (JMT-001 re-fijado: sin la clave nueva el hash sigue siendo `306fc945…6f03e`); en `static/sitemap.xml`; HTML del servidor con «Lo que mejoramos» (cambios reales con fecha de merge) y solo opiniones publicadas a mano, escapadas; sin `Review`/`AggregateRating` sobre BuscoTrabajo (reseñas autoatribuidas); reportes privados, nunca en HTML; header intacto; enlaces desde footer, `/preguntas` y los estados de error/0 resultados del dashboard (estado de router, sin query)                                                                                                                                                                                                                                                                                                                                                                                                                                     | 🟡 Implementado 2026-11-02, sin desplegar ni migrar. Tabla `site_feedback` pendiente de aprobación del SQL; hasta entonces la API responde 503 y el formulario ofrece el correo. Tras desplegar: `/seo drift compare` de las URLs de baseline, inspección de URL en GSC y Rich Results Test de `/opiniones`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 23   | Fase B del checkpoint 2026-11-06: indexar antes las vacantes aptas nuevas (rama `codex/seo-fase-b-indexing`, ADR 0011)                                                                        | (manual, `seo-drift`, runbook)                           | `/sitemap-jobs-recent.xml` (aptas de 72 h) en el índice y subconjunto estricto de `sitemap-jobs.xml` con el mismo `<lastmod>`; «Nuevas hoy» en hubs de ciudad/rol en el HTML del servidor y en `__SSR_CATEGORY__`; IndexNow con clave pública estática y dry-run por defecto; reparto 50/50 del ADR 0004 sin cambios; TTFB MISS ≤ +10 %                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 🟡 Implementado 2026-11-06, sin desplegar ni enviar a IndexNow. Una sola consulta de solo lectura (identidad `DISTINCT ON` del sitemap acotada a `published_at` de 72 h, después `seoReadySql`), en caché propia de 10 min, precargada tras el warmup del dashboard y antes de `listen` (5 s máx.); los hubs solo hacen `peek()`. «Nuevas hoy»: hasta 10 aptas del hub publicadas hoy según America/Bogota o America/Caracas; sin aptas de hoy se omite. `npm run indexnow:submit` (dry-run; `--execute` hace un solo POST, ≤10k URL, 3 intentos solo ante 429/5xx). En verde: tsc, build, test:unit (54 suites, nueva `validate-recent-jobs.test.ts`), test:seo (reciente ⊆ completo con el mismo `lastmod`, vacante de 1 min dentro y apta de >72 h fuera, bloque en HTML y payload). Drift: la herramienta bloquea loopback, así que se comparó en local (`origin/main` vs rama, misma BD desechable) con los mismos campos: solo cambia un H2 nuevo en el hub con vacantes de hoy; title, meta, canonical, robots, hreflang, JSON-LD y OG idénticos en hubs, vacantes y dashboard. Producción `/empleos/bogota` contra baseline 25: 0 CRITICAL (los WARNING son el conteo de vacantes). Baselines nuevos de producción antes del despliegue: 36 `/empleos/medellin`, 37 `/empleos/asesor-comercial`, 38 `/ve/empleos/project-manager`, 39 una vacante de Medellín. TTFB: producción antes (MISS, URL única) 0,26–0,30 s con la caché de la app caliente y 0,9–1,2 s con llaves frías; local en frío (3 procesos por lado, mediana) Bogotá 63→68 ms, VE project-manager 37→32 ms, Medellín 29→31 ms. Tras desplegar: `recent_ready_cache_warmed` en los logs de Render, TTFB MISS de los mismos hubs, `/seo drift compare` de 25 y 36 a 39, verificación en Bing Webmaster Tools (propietario) y primer `--execute` aprobado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 24   | Páginas de intención: remoto y sin experiencia (`openspec/changes/seo-intent-pages`, ADR 0012, rama `codex/seo-intent-pages`)                                                                 | (manual, `architect`, runbook)                           | `/ve/empleos/remoto` con vacantes de VE y canonical propio; `/empleos/sin-experiencia`, `/ve/empleos/sin-experiencia` y `/empleos/bogota/sin-experiencia` nuevas; guarda ≥ 10 aptas (robots, sitemap, enlaces); hreflang recíproco solo si las dos son indexables; `/empleos/remoto` conserva title/H1/meta/copia hasta el 2026-11-26; vacantes, hubs, dashboard y portada sin cambios; bandera `INTENT_PAGES_ENABLED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 🟡 Implementado 2026-11-07, sin desplegar. Conteo de producción (solo lectura): sin experiencia CO 196 (Bogotá 47), VE 11; remoto CO 640, VE 145 (141 sin país, compartidas con CO). Caché propia de 8 entradas fuera del LRU del dashboard; respaldo del cliente `/api/intent-page` con lista blanca; API pública sin cambios. En verde: tsc, build, test:unit, test:seo (paridad SQL = memoria, SIP-001…041, rollback), test:dashboard-filters, test:companies-search. Benchmark SIP-052: 1,26 ms por petición SSR, 6,7 ms el bloque con 3.000 filas, RSS +4,7 MB tras 1.000 peticiones. Drift local `origin/main` vs rama: portada, dashboard, hubs, rol VE y vacante idénticos. Pendiente: MISS en frío de intención 0,9–2 s en producción (EXPLAIN, 0 lecturas a disco) frente a 0,75 s del hub → columna derivada propuesta. Detalle en `openspec/changes/seo-intent-pages/validation.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 25   | Segunda ola de intención (`openspec/changes/seo-intent-wave2`, enmienda 1 al ADR 0012, rama `codex/seo-intent-wave2`)                                                                         | (manual, runbook)                                        | `/empleos/medellin/sin-experiencia` y `/empleos/cali/sin-experiencia`; `/empleos/fines-de-semana`, `/empleos/medio-tiempo` y `/empleos/temporada` (solo CO, clasificador por título); `/empleos/ciudad-guayana` nombra e incluye Puerto Ordaz (alias solo del hub); misma guarda ≥ 10 aptas; caché de intención de 14 entradas; sitemap con los conteos del keeper                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            | 🟡 Implementado 2026-11-07, sin desplegar. Conteo de producción (solo lectura): Medellín 34, Cali 15, fines de semana 30, medio tiempo 26 y temporada 245 por título (15/15 en cada muestra); por días 0; VE ≤ 3 en todas (sin ruta); `employment_type` «Medio tiempo» (2.094) y las descripciones descartadas como evidencia; Puerto Ordaz 8 y Ciudad Guayana 0. En verde: tsc, build, test:unit, test:seo, test:dashboard-filters, test:companies-search. Benchmark: 1,36 ms por petición SSR de jornada, RSS +5,6 MB. Drift frente a `origin/main`: solo cambian las URL nuevas, los enlaces «Búsquedas populares» de los hubs, el hub de Ciudad Guayana y las vacantes relacionadas de sus vacantes. TTFB aislado de hubs, dashboard y vacante: −4 % a −12 %. Detalle en `openspec/changes/seo-intent-wave2/validation.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 26   | `employmentType` fiable por fuente (`openspec/changes/employment-type-trust`, rama `codex/magneto-employment-type`)                                                                           | (manual, `seo-drift`, Rich Results Test)                 | ETT-001…007 (`tests/validate-employment-type-trust.test.ts`): una vacante de Magneto o Elempleo no emite `employmentType` ni muestra «Tipo de empleo» (ficha, meta, payload, API, panel); el resto del JobPosting idéntico y la vacante sigue apta; las demás fuentes sin cambios; `jobs.employment_type` crudo intacto, sin migración                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | 🟡 Propuesto e implementado 2026-11-07, sin desplegar. Diagnóstico: Magneto y Elempleo rellenan `employmentType` con el tipo de contrato. Magneto: obra o labor → `PART_TIME`, indefinido → `FULL_TIME`, temporal → `TEMPORARY` (9/9 fichas públicas, incluida «Vendedor 6 horas» → `FULL_TIME`). Elempleo: obra o labor → `PER_DIEM`, definido → `TEMPORARY`, indefinido → `FULL_TIME` (12/12, con «Jornada laboral: Tiempo completo» visible). Computrabajo correcto (10/10). Conteo por fuente (solo lectura, autorizado): «Medio tiempo» 2.049 de 2.096 de Magneto; «Por día» 346/346 y «Temporal» 237/282 de Elempleo. Antes de desplegar: `/seo drift compare` de los baselines con una vacante de Magneto y otra de Elempleo (solo cambian `employmentType` y la línea «Tipo de empleo») y Rich Results Test. Sin `URL_UPDATED` (design D3). Detalle en `openspec/changes/employment-type-trust/validation.md`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 27   | Fase A del checkpoint 2026-11-06: atribución de registros (rama `codex/signup-attribution`)                                                                                                   | (manual, runbook)                                        | `/tiktok` → 302 a `/?utm_source=tiktok&utm_medium=social&utm_campaign=bio`, `X-Robots-Tag: noindex`, fuera de todos los sitemaps (`test:seo`); primer contacto (ruta sin query, host del referrer, 3 `utm_*`) leído en `index.tsx` antes de montar React (hidratación y TTFB sin cambios) y enviado una vez a `POST /api/me/first-touch` solo para cuentas de < 24 h; 6 columnas `first_touch_*` aditivas en `users`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | Código listo y verificado (tsc, build, `test:unit`, `test:seo`, `test:companies-search`); migración `scripts/migrate-signup-attribution.ts` **sin aplicar en producción** (espera aprobación); informe `npm run report:signups` de solo lectura. Medir en el checkpoint del 12-nov                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 28   | PageSpeed 2026-11-08, parte A: fallos puntuables fuera del SSR (rama `codex/pagespeed-100`)                                                                                                   | (manual, Lighthouse, runbook)                            | robots.txt sin la línea `Agentmap:` (directiva desconocida; queda como comentario); manifiesto ARD también en `/.well-known/ard.json` con `Link: rel="ard"` (sin `Agentmap`, Lighthouse solo lo hallaba en la ruta legacy); llms.txt con H1 y enlaces Markdown; `/BT.png` con `width`/`height`; banda oscura sin desvanecer opacidad (contraste 2,49:1 a media animación); logos curados por `/logo/<dominio>.ico` (lista blanca, 204 si DuckDuckGo falla → sin errores de consola); variantes 480/840 px de las capturas de la portada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | 🟡 Implementado 2026-11-08, sin desplegar. En verde: tsc, build, test:unit, test:agent-readiness (con aserciones nuevas de robots y llms.txt), test:seo. Title, meta, canonical, hreflang, JSON-LD y H1 sin cambios. Tras desplegar: PageSpeed móvil y escritorio de `/` y comprobar `cf-cache-status` de `/logo/*.ico`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 29   | SSR real de la portada `/` y `/ve` con hidratación (rama `codex/home-ssr`)                                                                                                                    | (manual, Playwright, `seo-drift`)                        | El texto plano que el servidor inyectaba en `#app` (H1, intro, "Cómo funciona", links) se veía sin estilos hasta que React lo reemplazaba (~2,6 s en celular lento). Ahora `src/server/home-ssr.tsx` renderiza la portada real (`renderToString`, `StaticRouter`, carga perezosa con fallback al snippet ante cualquier error) con las cifras de `loadHomeStats` (espera máx. 1,2 s; HTML cacheado por país × celular/desktop según `Sec-CH-UA-Mobile`/User-Agent, `Vary` lo declara: un render en vuelo por clave, stale-while-revalidate a 60 s, 15 s si faltan cifras, así la portada no espera a la base una vez caliente), y `index.tsx` hace `hydrateRoot` con la semilla `window.__SSR_HOME__`. El texto descriptivo pasa, sin cambios, a una sección visible «Sobre BuscoTrabajo» al final de la portada, así Google lo ve también en el DOM renderizado. Mismo H1 en texto (ahora con clases y `<span>`; tests comparan el texto). Descartado ocultar el snippet con CSS: subía el LCP de laboratorio en celular de ~1,75 s a ~4,6 s | 🟡 Implementado 2026-11-03, sin desplegar. Laboratorio (Playwright, 4G lenta + CPU 4x, HTML/JS gzip, 3 corridas): sin cuadros de texto plano, 0 errores de hidratación, H1/LCP conservan el nodo del servidor; LCP celular 0,81 → 0,90–1,06 s (HTML 3,3 → 12,9 KB gz), desktop sin cambio (~0,25 s), CLS ≤ 0,004; `/` y `/ve` en ambos viewports sin advertencias de hidratación; un logo que falla antes de hidratar cae a la inicial (`useBrokenImage`). Servidor: primer `/` tras arrancar ~0,3–0,5 s (transpila el módulo y consulta la base), luego 1–3 ms desde caché; render ~25–35 ms. Memoria (proceso aislado con `tsx`): heap +6 MB tras importar el grafo de componentes (Header pasó a importar sus 2 iconos de lucide por archivo; la raíz cargaba el bundle CJS completo, +13 MB de heap), RSS +40–60 MB por código transpilado. `tsc`, build, `test:agent-readiness`, `test:seo`, `test:unit`, `test:dashboard-filters`, `test:companies-search`, `test:job-render` en verde. Tras desplegar: `/seo drift compare` de `/` y `/ve` (cambian H1 markup y `html_hash`, esperado), inspección de URL en GSC y PageSpeed de campo. Retomado 2026-11-08 sobre `main` (rama `codex/home-ssr-v2`, PR #112 tenía conflictos): hidratación tras el primer pintado, JS principal con `fetchpriority=low` solo en la portada con SSR, fuentes auto-hospedadas en `/fonts/` (sin `fonts.googleapis`/`gstatic` en la ruta crítica), aria-labels de «Califícanos» y del selector de país con el texto visible, y el baseline falla si hay `[home-ssr] hydration mismatch`. Formulario del hero con `action`/`name="search"` (una búsqueda antes de hidratar va al dashboard). El baseline usa un teléfono real en 390 px y comprueba layout móvil y cero desajustes. Medición con Lighthouse 13.6 (el de PageSpeed), mismo arnés y BD sintética, `origin/main` → rama: móvil 65–84 → 84–88 (LCP 3,4–4,9 s → 0,8 s), escritorio 88–97 → 98–99, accesibilidad 96–97 → 100, SEO 92 → 100, agentes 0,8 → 1. Con GTM y AdSense diferidos (aprobado por el usuario el 2026-11-08: primera interacción o 4 s tras `load`): móvil 99 (TBT 100–130 ms), escritorio 99–100, y accesibilidad, buenas prácticas, SEO y agentes en 100. Sin diferir, el TBT era 460–620 ms. Servidor: TTFB `/dashboard` sin cambio (frío 57 → 51 ms, caliente 19 → 16 ms); primer `/` en frío 396 ms (import perezoso + datos), luego 15 ms; RSS +33 MB tras 80 peticiones (producción 207 MB de 512). Drift local (19 rutas): title, canonical, hreflang y JSON-LD idénticos; solo cambia el marcado del H1 de `/` y `/ve`. `test:dashboard-filters` no se corrió (no está aislado, usa la BD de producción). |
| 30   | Cobertura base: página índice `/empleos` y `/ve/empleos`, y 12 hubs de ciudad con guarda (`openspec/changes/seo-empleos-coverage`, ADR 0014, rama `codex/seo-empleos-coverage`)               | (manual, Search Console, Ubersuggest)                    | `/empleos` deja de ser 404; hubs nuevos indexables solo con 10 o más vacantes; hubs existentes, vacantes y dashboard sin cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 🔄 Implementado en la rama, sin desplegar (2026-11-10). `tsc`, build y `test:unit` en verde (61 archivos). Pendiente: `test:seo` en CI (Docker local no disponible), `/seo drift compare`, EXPLAIN de producción y aprobación de merge                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| 31   | Modalidad remota solo con evidencia de la fuente (rama `codex/work-mode-accuracy`, reporte de usuario en `/opiniones` 2026-11-15)                                                             | (manual, Rich Results Test)                              | Una vacante con ciudad no se guarda como `fully_remote` por llevar `jobLocationType: TELECOMMUTE`; Magneto conserva su ciudad aunque marque `isRemote`; WeRemoto, GetOnBoard, Torre y portales oficiales sin cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          | 🟡 Implementado 2026-11-15, sin desplegar ni corregir producción. Causa: Elempleo pone `TELECOMMUTE` en todas sus fichas y LinkedIn también en las híbridas, siempre junto a una ciudad; el parser lo guardaba como 100% remoto (etiqueta «Remoto» y JobPosting `TELECOMMUTE` hacia Google). Magneto: la casilla «Remoto / híbrido en» se leía como remoto y reemplazaba la ciudad. Muestra de producción (API pública, solo lectura): de 2.741 «remoto» en CO, 508 de Elempleo y 295 de LinkedIn por `TELECOMMUTE`, 362 de Magneto por la casilla. En verde: tsc, build, test:unit, test:job-seo, test:seo, test:direct y la suite `modality` (incluye `validate-backfill-false-remote.ts`). El código de render no cambia. Tras desplegar: `npx tsx scripts/backfill-false-remote.ts` (dry-run) y, con aprobación, `--apply`; luego Rich Results Test de una vacante de Elempleo (debe salir con `jobLocation`, sin `TELECOMMUTE`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| 32   | AdSense «contenido de poco valor», F1a (`openspec/changes/adsense-readiness`, rama `codex/adsense-readiness`)                                                                                 | (manual, panel de AdSense, Search Console)               | AdSense solo en páginas con contenido propio (marcador `bt-ads` del servidor: portada, `/empleos`, hubs y empresas indexables con ≥ 10 vacantes, vacante de «Portal oficial» lista para Google); `/legal/*`, `/preguntas` y `/como-funciona` con su texto completo en el HTML inicial desde los mismos módulos que React; `/privacy` sin contradicción de pagos; Contacto en el pie. Title, meta, canonical, robots, JSON-LD, sitemap y hreflang sin cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | 🟡 Implementado 2026-11-14, sin desplegar. Ver `tasks.md` del cambio para pruebas y pendientes (F1b: responsable, metodología, reporte de vacantes)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 33   | AdSense F3: capa editorial `/guias` (`openspec/changes/adsense-readiness`, rama `codex/adsense-guides`)                                                                                       | (manual, `seo-content`)                                  | `/guias` y `/guias/:slug` en el servidor con texto completo, JSON-LD `Article` (autor, fechas, `citation`), Markdown por `Accept`, `/api/guias`; validador de contenido (fuente oficial por cifra o norma, dato propio del corpus con corte, ≥ 800 palabras, sin párrafos > 40 palabras repetidos, firma del propietario); `sitemap-guides.xml` solo con guías publicadas; «Guías» en menú y pie y «Guías relacionadas» en hubs y vacantes detrás de `GUIDES_ENABLED`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 🟡 Infraestructura 2026-11-14, **apagada** (`GUIDES_ENABLED = false`): `/guias*` es 404 real y no hay cambios visibles en hubs, vacantes, menú ni sitemap. 12 temas propuestos en `f3-temas-propuestos.md`, pendientes de aprobación; ninguna guía escrita ni firmada. Al encender: drift de un hub y una vacante (nuevo bloque «Guías relacionadas»), `llms.txt` y catálogo. 2026-11-18: las 12 guías escritas y firmadas (siguen sin publicar); `BreadcrumbList` en cada guía, `ItemList` + `BreadcrumbList` en `/guias`, `<title>` ≤ 60 caracteres con `titulo_seo` e IndexNow para guías nuevas o actualizadas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 34   | AdSense F2 — superficie copiada (`openspec/changes/adsense-readiness`, ADR 0016 en borrador, rama `claude/adsense-f2-5c9a7f`)                                                                 | (manual, `seo-drift`)                                    | Procedencia oficial/terceros (`jobProvenance`); composición de la vacante en `renderJobPageHtml()`; «Más empleos en <ciudad>» por cercanía de cargo con el mismo número de enlaces; listados sin filas ya vencidas por la regla de 30 días; D1(b) (extracto, `noindex`, sin JobPosting, fuera de sitemaps, `URL_UPDATED` e IndexNow) detrás de `THIRD_PARTY_JOB_EXCERPT_ENABLED`, apagada                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     | 🟡 Implementado 2026-11-14, sin desplegar. Con la bandera apagada, title, meta, canonical, robots, JSON-LD, payload y sitemap de las vacantes sin cambios (ADS-031, HTML byte a byte); cambia solo el orden del bloque «Más empleos». Drift local de la ruta real (`npm run drift:adsense-f2`, 449c981 vs rama, misma BD desechable): 2 vacantes oficiales, 2 de terceros, hub de Bogotá y los dos sitemaps idénticos salvo la lista de «Más empleos» (6 enlaces en ambas). Tras desplegar: `/seo drift compare` de 2 vacantes de cada procedencia                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 35   | AdSense F4 «Datos propios» (`openspec/changes/adsense-readiness`, rama `claude/adsense-f4-878771`)                                                                                            | (manual, `seo-drift`)                                    | Informe mensual `/informes/empleo-colombia-AAAA-MM` desde ediciones congeladas en `data/market-reports/` (solo agregados, ≥ 10 por grupo, sin consultas desde la página); párrafo comparativo propio en cada hub; hubs simples de ciudad o cargo con < 10 vacantes pasan a `noindex,follow` y salen de `sitemap-categories.xml` según la edición más reciente; portada con contexto y cifras en ciudades y cargos. Title, canonical, hreflang y JSON-LD de hubs y portada sin cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | 🟡 Implementado 2026-11-15, sin desplegar. tsc, build, test:unit, test:seo, test:job-render, test:agent-readiness, test:companies-search y test:baseline en verde; medición en frío sin regresión (ver `tasks.md`). Pendiente: primera edición generada por el propietario y `/seo drift compare` tras desplegar                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
| 36   | AdSense F5: calculadoras `/herramientas` (`openspec/changes/adsense-readiness`, rama `claude/adsense-f5-calculadoras-04ac33`, D6 aprobada 2026-11-18)                                         | (manual, Playwright, `seo-drift` pendiente)              | `/herramientas`, `/herramientas/calculadora-de-liquidacion` y `/herramientas/calculadora-salario-neto` en el servidor (`src/server/routes/tools.ts`) con la explicación completa en el HTML inicial (fórmulas, norma citada, ejemplo calculado, supuestos y límites), Markdown por `Accept`, 404 real; JSON-LD `WebApplication` (sin `aggregateRating`) + `BreadcrumbList`, `ItemList` en el índice; `<title>` ≤ 60; `static/sitemap.xml`, `llms.txt`, menú y pie; marcador de anuncios en las dos calculadoras y no en el índice (PP-3); enlaces desde las guías de liquidación y prestaciones (bloque de render, sin tocar la prosa firmada) y «Guías relacionadas» solo con guías publicadas. Cálculo en el navegador, sin envío ni almacenamiento. Valores 2026 en `src/lib/labor-values.ts` con fuente `.gov.co` verificada (`f5-fuentes-calculadoras.md`)                                                                                                                                                                               | 🟡 Implementado 2026-11-18 en PR, sin desplegar. Pruebas: `validate-labor-calculators.test.ts` (casos resueltos a mano) y `validate-tools-pages.test.ts` en `unit`; rutas nuevas en `test:baseline`. Falta tras el despliegue: `/seo drift compare` de una calculadora e IndexNow de las 3 URLs. Sin retención en la fuente (no verificada; la página lo dice)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 37   | AdSense F4b: edición mensual automática + JSON-LD del informe (rama `codex/market-report-monthly`)                                                                                            | (manual, `seo-schema`)                                   | Workflow `market-report-monthly.yml` (día 28 + `workflow_dispatch`) genera CO y VE en `READ ONLY` y abre PR con los JSON; edición con `Article` + `Dataset` + `BreadcrumbList`, `/informes` con `CollectionPage`/`ItemList` + `BreadcrumbList` solo si es indexable; `<title>` ≤ 65                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | 🟡 Implementado 2026-12-05. tsc, build, test:unit y suite aislada `market-report` en verde (ADS-061 + JSON-LD en el HTML servido). **Desplegado 2026-12-05** (PR #158, primera edición PR #160: CO 33.845, VE 7.325; `sitemap-categories.xml` 115 → 111, solo 4 hubs VE que ya eran `noindex`). Rich Results Test de `/informes/empleo-colombia-2026-12`: 4 elementos válidos (Article, Dataset, BreadcrumbList, Organization), sin errores; avisos opcionales: `license` (a propósito, no hay licencia declarada), `postalCode`/`streetAddress` en la Organization del sitio (no hay dirección real) e `image` en Article, que se resolvió con la `og:image` de la página. `/seo drift compare` contra el baseline del 2026-10-30: hub de Bogotá 0 críticos (meta con el conteo vivo, H2 3 → 6 con «Comparación con el país», ItemList rotado) y portada 0 críticos y 0 avisos (H2 3 → 11). Inspección de URL: indexación solicitada para `/informes` y la edición                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 38   | AdSense TX-1 + SP-6: páginas cortas y listas de enlaces (rama `codex/adsense-thin-pages`)                                                                                                     | (manual, auditor sintético)                              | `/legal/uso-aceptable`, `/legal/cookies`, `/como-funciona` y `/fuentes` superan 150 palabras en el HTML inicial con texto compartido servidor/React (solo hechos de `/metodologia` y del código); la columna «Recursos» del pie (12 enlaces) pasa a «Explorar» + «Sobre BuscoTrabajo»; la suite del auditor lee las ediciones confirmadas. Sintético 28/4/4/14 (TX-1 y SP-6 a CUMPLE).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        | Hecho                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 39   | AdSense AV-1: informes por ciudad (rama `codex/hub-city-analysis`)                                                                                                                            | (manual, auditor sintético)                              | `/informes/empleo-<ciudad>-AAAA-MM` desde `CO-AAAA-MM-ciudades.json` (archivo aparte, corte propio, misma consulta de solo lectura y misma agregación; la edición nacional congelada no se toca). Solo ciudades con ≥ 500 vacantes y ≥ 30 salarios publicados; sin «Remoto». Comparación con Colombia en el mismo corte (remoto, portal oficial, salario, cargos que pesan más). Article + Dataset + BreadcrumbList, sitemap, índice y enlace desde el hub de la ciudad. Workflow: paso propio para el archivo de ciudades. Datos de diciembre: `workflow_dispatch` + PR #167 (7 ciudades). Revisión SEO en vivo: canonical, H1, robots, OG, JSON-LD, 37 enlaces internos 200, sitemap; meta description acortada a ≤ 155 caracteres (nacional y ciudad, ADS-067). Sintético 28 páginas / 24.453 palabras.                                                                                                                                                                                                                                    | Hecho                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
| 40   | B2B M3: página `/para-empresas` (rama `codex/b2b-para-empresas`)                                                                                                                              | (manual, `seo-drift`)                                    | Title ≤60, description ≤155, H1, canonical y ≥150 palabras propias en el HTML crudo (`validate-employers-page.test.ts`); en `sitemap-pages.xml`; enlace «Para empresas» en el footer; sin precios ni productos que no existen; formulario de contactos detrás de `EMPLOYER_LEADS_ENABLED` (apagado)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Desplegado 2026-12-05 (PR #171, `0c535c5`). Producción: `/para-empresas` 200, title/H1/canonical propios en el HTML crudo, indexable, en `sitemap-pages.xml`; `GET /api/employer-leads` → `enabled:false`. `/seo drift compare` 49-54: 0 CRITICAL; `content_hash_changed` (INFO) en las 6 por los assets nuevos; en `/empleos/bogota` cambió el conteo de la meta description (churn de datos) y un H2 faltó en una lectura justo tras el reinicio (al repetir, los 7 H2 de la línea base están). Línea base nueva 55 para `/para-empresas`. TTFB en frío /dashboard 0,35 s, /ve/dashboard 0,34 s, / 0,29 s (antes 0,30-0,38 s). Formulario de contactos sigue apagado hasta aprobar el texto de privacidad                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
| 41   | B2B M4 dormido: insignia «Empresa verificada» y vacante «Destacada por la empresa» en `/empresas/:slug` (rama `codex/b2b-m4-programs`)                                                        | (manual, `seo-drift`)                                    | Con `EMPLOYER_PROGRAMS_ENABLED` apagado o sin registro aplicable, HTML de `/empresas/:slug` y `/api/companies/:slug` idénticos byte a byte (`validate-employer-programs-http.ts`); encendido no cambia title, canonical, description ni JSON-LD; dashboard, JobPosting y sitemaps no leen el módulo                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Desplegado apagado 2026-12-05 (PR #173, `6e9a440`). Producción: `/api/companies/bancolombia?country=CO` sin campo `program`; drift compare baselines 56 (`/empresas/bancolombia`) y 57 (`/ve/empresas/empresas-polar`): 0 CRITICAL, 0 WARNING, solo INFO `content_hash_changed` por el nuevo hash del bundle; TTFB `/dashboard` 0.39 s, `/ve/dashboard` 0.33 s, `/empresas/bancolombia` (URL única) 0.49 s. Encender requiere la lista de `docs/comercial/EMPLOYER-PROGRAMS.md`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| 42   | Search Console «Falta el campo license» (Datasets) en los 7 informes `/informes/empleo-*-2026-12` (rama `codex/report-dataset-license`)                                                       | (manual, `seo-drift`)                                    | `Dataset.license` = CC BY 4.0 (elegida por el dueño 2026-12-06) en informes nacional y de ciudad, y la misma licencia dicha en el texto visible de «Metodología» (`validate-market-report.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           | ✅ Desplegado 2026-12-06 (PR #178, `de5918b`). Producción: los 7 informes de 2026-12 llevan `"license":"https://creativecommons.org/licenses/by/4.0/"` y el texto visible «CC BY 4.0». `/seo drift compare` 60 y 61: 0 CRITICAL; WARNING `schema_modified` (el campo añadido, esperado) e INFO `content_hash_changed`. `/api/health` 200, `/dashboard` 0,37 s, `/ve/dashboard` 0,37 s. Pendiente del dueño: «Validar corrección» en Search Console                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
| 43   | Panel de administrador Fase A (`/admin`, `/api/panel/*`, rama `codex/admin-roles`)                                                                                                            | (manual, `seo-drift`)                                    | Sin `ADMIN_USER_ID` todo el panel es 404 real y las páginas públicas son idénticas byte a byte (`validate-admin-panel-http.ts`); noindex, no-store, sin GA, fuera de sitemap y superficies de agentes                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         | ✅ Desplegado apagado 2026-12-06 (PR #180, `c0abb47`). Producción: `/admin`, `/admin/empresas`, `/api/panel/me`, `/api/panel/overview` → 404 (también con token falso). `/seo drift compare` 62 (`/`), 63 (`/dashboard`), 64 (`/empresas/bancolombia`): 0 CRITICAL, 0 WARNING, solo INFO `content_hash_changed` (bundle nuevo). TTFB URL única: `/` 0,30-0,37 s, `/dashboard` 0,35-0,36 s, `/ve/dashboard` 0,33-0,38 s (antes 0,30-0,41 / 0,32-0,35 / 0,31-0,35 s). Encender: `ADMIN_USER_ID` en Render (`docs/ADMIN-PANEL.md`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 44   | Search Console 2026-12-21: motivos de no indexación del sitio (rama `codex/gsc-index-fixes`)                                                                                                  | (manual, Search Console)                                 | (A) El enlace «Iniciar sesión» del header ya no publica `/login?return_to=<página>` en cada página: href rastreable `/login`, el `return_to` se añade al hacer clic (misma query que lee `Login.tsx`); `Disallow: /login` se mantiene. (B) `sitemap-categories.xml` deja fuera un hub simple cuyo propio render marcó `< 10` (total vivo de `getCategoryHubPage`, sin consultas ni `peek` desde el sitemap), con prioridad sobre la edición del informe; VE no tiene edición y `/ve/empleos/cuidadora-de-adultos-mayores` salía en el sitemap con `noindex,follow`. Sin cambios en title, canonical, hreflang, JSON-LD ni robots de ninguna página                                                                                                                                                                                                                                                                                                                                                                                            | ✅ Desplegado 2026-12-21 (PR #204, `9cfb417`); hub VE fuera del sitemap (126 → 125) y enlace de login `/login` comprobados en producción. Diagnóstico GSC (todas las conocidas): 404 40.802 y Soft 404 228 = vacantes vencidas (hoy 410); `noindex` 3.450 = puerta Job SEO V2 (intencional); robots.txt 2.203 + 4 indexadas pese al bloqueo = `/login?return_to=` (A); 4xx 1 = `/api/v1/jobs/UUID` del texto de ejemplo de agentes (inofensivo, contrato protegido, sin cambio); redirección 44 = 301 de dedupe; descubiertas/rastreadas sin indexar = presupuesto de rastreo y autoridad, sin arreglo de código. Enviadas: 83 404 y 2 redirecciones transitorias (ya fuera del sitemap); 1 hub `noindex` (B). Barrido en vivo: 178/178 URLs de categories/pages/guides y 150 de jobs sin incidencias salvo (B). tsc, build y `test:unit` en verde; `test:seo`, `test:dashboard-filters` y `test:companies-search` en CI (Docker local apagado). Tras desplegar: `/seo drift compare` de un hub y una vacante (solo cambia el href de login), comprobar que el hub VE sale del sitemap tras abrirlo, y «Validar corrección» en GSC (decisión del dueño)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 45   | `/login` rastreable en robots.txt (rama `codex/gsc-login-robots`, aprobado por el dueño 2026-12-21)                                                                                           | (manual, Search Console)                                 | Se quita `Disallow: /login`: Google podía ver las ~2.200 URLs `/login?return_to=` viejas pero no su `noindex,follow` (canonical `/login`), y 4 quedaron indexadas. Sin enlaces nuevos (PR #204), el rastreo extra es de una sola vez. `/reset-password`, `/auth/callback`, `/cuenta` y `/api/` siguen bloqueadas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 🟡 Implementado 2026-12-21. Tras desplegar: «Validar corrección» de «Bloqueada por robots.txt» y «Se ha indexado aunque robots.txt la bloqueaba»; esperar que pasen a «Excluida por noindex»                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| 46   | `/partner/docs` indexable: «API de empleos de Colombia y Venezuela» (ADR 0017 enmienda 1, rama `codex/partner-docs-design`, pedido del dueño 2026-12-22)                                      | (manual, `seo-drift`, Search Console)                    | Title ≤60, description ≤155, canonical, un H1, `TechArticle` + `BreadcrumbList` igual al rastro visible, sin `X-Robots-Tag`; en `sitemap-pages.xml` solo con la API encendida; enlaces desde el footer y `/para-empresas`; `/partner/v1` y `/partner/openapi.json` siguen `noindex`; sin volumen de búsqueda inventado (autocompletado de Google 2026-12-22: solo hay sugerencias para «api empleos», «api vacantes» y «api computrabajo»)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    | ✅ Desplegado 2026-12-22 (PR #207, `a987b66`). Drift: `/`, `/para-empresas`, `/dashboard` y `/docs` sin críticos ni avisos; en `/partner/docs` solo el H1 y el title nuevos (intencional). IndexNow HTTP 200. Search Console: prueba en vivo «La URL está disponible para Google», 1 ruta de exploración válida e indexación solicitada. Revisar hacia 2026-12-29                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| 47   | Sección «API de empleos» en la portada, bajo «Ofertas de empleo por ciudad» (rama `codex/home-api-section`, pedido del dueño 2026-12-22)                                                      | (manual, `seo-drift`)                                    | Un H2 nuevo y un enlace `<a>` normal a `/partner/docs` en `/` y `/ve`, en el HTML del servidor; sin imágenes, peticiones ni JavaScript nuevos; ejemplo rotulado «Datos ficticios»; title, H1, canonical, hreflang y JSON-LD sin cambios                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       | ✅ Desplegado 2026-12-22 (PR #208, `7556a90`). `/seo drift compare` de `/` y `/ve`: 0 CRITICAL, 0 WARNING; solo un H2 más en cada una, esperado                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| 48   | `/herramientas/reforma-tributaria-2027`: compara el salario neto de 2026 y 2027 con la reforma tributaria (rama `codex/comparador-renta`, pedido del dueño 2026-12-22)                        | (manual, `seo-drift`, Search Console)                    | Title ≤60, description, canonical y un H1 propios; cálculo, tablas y preguntas en el HTML del servidor; `WebApplication` + `FAQPage` + `BreadcrumbList`; en `sitemap-pages.xml`; enlaces desde `/herramientas`, las otras herramientas, la calculadora de salario neto y las guías `descuentos-de-nomina` y `tipos-de-contrato-de-trabajo`; todo valor de 2027 rotulado como proyección (`validate-tax-reform-calculator.test.ts`). Fuentes en `docs/REFORMA-TRIBUTARIA-2027-FUENTES.md`. Autocompletado de Google CO 2026-12-22: hay sugerencias para «reforma tributaria 2027», «calculadora reforma tributaria 2027» y «calculadora salario neto 2027»; sin volúmenes inventados                                                                                                                                                                                                                                                                                                                                                           | ✅ Desplegado 2026-12-22 (PR #209). Decreto del mínimo incorporado en la fase 49; faltan la sanción y la UVT definitiva                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| 49   | Herramientas 2026/2027 y enlaces internos (rama `codex/tools-ranking`, pedido del dueño 2026-12-24; OpenSpec `tools-ranking-2027`)                                                            | (manual, `seo-drift`, Search Console)                    | Página nueva `/herramientas/salario-minimo-2027` con los decretos 1985 y 1986 de 2026; liquidación, salario neto y prima con los dos años y tablas por sueldo; títulos ≤60; bloque de enlaces en vacantes y listados de Colombia, índice de guías y once guías más, en HTML y React, sin consultas nuevas (`validate-tools-pages.test.ts`, `validate-labor-calculators.test.ts`)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | 🟡 Implementado 2026-12-24, pendiente del visto bueno del dueño. Tras desplegar: drift compare, IndexNow, solicitar indexación y leer Search Console a las cuatro semanas                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |

| 50 | AEO: bloques de respuesta directa y hubs de página 2–3 (rama `cursor/aeo-hub-enrichment-63a9`) | (manual, `validate-aeo-direct-answers`) | Pregunta H2 + párrafo de 40–60 palabras en intención, `/herramientas/*` y `/guias`; FAQPage alineado con el texto visible; copy único, consejos y 3–4 FAQs en los hubs delgados listados. Sin cifras inventadas. Title, H1, canonical, JobPosting, `/dashboard`, `index.html` y `sitemap-pages.xml` sin cambios | 🟡 Rebasado sobre `main` 2026-12-28, sin desplegar. |

Entrega acotada aprobada 2026-10-27: **home-city-discovery**, enlaces a
categorías piloto existentes desde el inicio CO/VE. Base `c724483`, diagnóstico
PR #64. Implementado en HTML inicial, Markdown y React; sin consultas nuevas,
metadatos o cambios del dashboard. Unitarias (39 suites), typecheck y baseline
aislado (13 rutas, móvil/escritorio) pasan. Medición de lint corregida:
se había usado configuración de otro checkout; el único error real en Job
se resuelve con metadata opcional explícita. Lint global pasa sin supresiones.
Integración completa pasa de nuevo tras ajuste de tipos (18 suites).
Desplegado y verificado: PR #66, `3c86082`; CI y gates completos pasan.
HTML/Markdown y navegación real CO/VE confirmados; sin drift de metadatos.
No se atribuye mejora de ranking. Fase cerrada y archivada.
Detalle: `../openspec/changes/archive/home-city-discovery/validation.md`.

28-Oct — mapa de ampliación posterior al piloto:
`../openspec/changes/archive/seo-market-coverage/report.md` (PR #69). Veinte oportunidades con
consultas/páginas de GSC y 21 observaciones públicas agregadas. Lote siguiente:
Armenia, Neiva, Ibagué, Popayán e ingeniero civil VE. La fase documental no
implementa páginas nuevas. Se documentan cargos sin categoría y el desajuste
de remoto VE/CO; no se corrigen silenciosamente junto al mapa.

28-Oct — fase 4, ampliación de navegación:
`../openspec/changes/archive/market-discovery-expansion/`. Cinco destinos existentes
añadidos al helper común HTML/Markdown/React, manteniendo Bogotá/Cúcuta/Caracas.
Contexto VE ampliado a ciudades y cargos. Lint y tipos pasan; baseline aislado
18 rutas pasa y capturas 390/1440 px revisadas. Integración aislada pasa.
Publicado y verificado: PR #71, dafec40. CI completo pasa; 17 rutas comprobadas,
ocho enlaces HTML/Markdown/DOM y 15 páginas sin drift de metadata principal.
Sin cambios al dashboard, consultas, canonicals o títulos/H1. Fase archivada.

No hay una fase "10" ya definida — cualquier trabajo más allá de esto
(backlinks, contenido adicional, un tercer país) es exploratorio y
necesita su propio diagnóstico antes de entrar a esta tabla, mismo
criterio que ya usa `docs/SEO-PLAN.md` §8.

### 3.1 Pendientes abiertos (resumen, actualizado 2026-08-04)

Todo lo demás de la tabla de arriba (Fases 0-6, 8) está hecho e
implementado en producción. Esto es lo que queda, para no tener que
releer las 16 subsecciones de §1:

**Bloqueado por datos, no por trabajo pendiente del agente:**

- **Fase 7** (Core Web Vitals reales): el dominio no tiene los 28 días de
  tráfico real que CrUX exige (tiene ~9-15). Reintentar en 2-3 semanas —
  las credenciales ya están conectadas, ver §1.14.
- **Fase 9** (volumen real de keywords): necesita credenciales
  Ads/DataForSEO que el usuario decida traer. La alternativa gratuita
  (§1.8) ya se corrió y alimentó el swap de roles de §1.10, pero no
  sustituye un volumen de búsqueda real.

**Implementado, esperando decisión de merge/deploy del usuario:**

- **Bug "Confidencial" en `companyActiveCount`** (§1.18, 2026-08-09): fix
  ya hecho y verificado en la rama `seo-fixes`, no mergeado a `main`
  todavía a propósito (esa rama también tiene trabajo de CV en curso sin
  terminar, ver `docs/CV-GENERATION-PLAN.md` — el fix de SEO vive aislado
  vía `git stash` del código de CV, listo para mergear solo.)
- **Gap de `indexing_queue`** (§1.19, 2026-08-10): 28 páginas reales sin
  cola ya encoladas en producción (escritura directa a `indexing_queue`,
  no requiere deploy). El código del self-heal (`indexing-tick.yml` +
  comentario actualizado en `backfill-indexing-queue.ts`) sí vive en
  `seo-fixes` sin mergear, igual que el fix de arriba.

**Necesita acceso a la BD real para confirmar antes de tocar código
(no especulado, ver §1.18):**

- 2 de 49 URLs de Soft 404 verificadas hoy ya no existen (404 real, no 410) — sugiere que salieron de `jobs` sin pasar por `purgeOldJobs()`/
  `indexing_queue`. Necesita un `SELECT` real para confirmar la causa
  antes de proponer un fix.

**Decisiones del usuario, ya tomadas (documentadas, no re-abrir sin razón nueva):**

- Sitemap de las ~7,255 páginas de `/empresas/:slug`: **no enviarlas todas**
  (§1.16); desde §1.25 solo las que tienen 10 o más vacantes activas — mismo riesgo de índice-bloat que ya se evitó en
  §1.10. Revisar en unas semanas si mejora el patrón de indexación.
- Lista de roles específica para Venezuela y categoría "Híbrido": reales,
  documentadas en §1.10, deliberadamente fuera de alcance de un swap de
  bajo riesgo — necesitan su propia sesión.

**Necesitan una acción manual del usuario, no código:**

- **Rotar la clave de servicio** `indexing-bot@job-finder-503421` — se
  pegó en texto plano en el chat de esta sesión (§1.15). Google Cloud
  Console → IAM y administración → Cuentas de servicio → esa cuenta →
  Claves → agregar nueva → actualizar `.env` → borrar la vieja.
- **Rich Results Test manual** sobre `BreadcrumbList`/`ItemList`
  (categorías, §1.11) y `Organization` (empresas, §1.16) — la validación
  de código ya está hecha; falta el pase por la herramienta real de
  Google. Está en `docs/QA-CHECKLIST-SEO.md`.

**Requiere una decisión de producto, no de SEO técnico:**

- Contenido corto en páginas de vacante (~37 palabras, §1.6/§1.12): la
  única forma honesta de mejorarlo es con descripciones reales por
  fuente (un tema de scraping/licencia de datos, no de generar prosa) —
  decisión pendiente del usuario, no bloqueante.

## 4. Qué NO hacer

- No correr `/seo audit` (el orquestador de 15 subagentes en paralelo)
  como primer paso — es caro en tiempo/contexto y la mayoría de sus
  hallazgos ya están cubiertos por el diagnóstico manual de `SEO-PLAN.md`
  §9. Usarlo más adelante, una vez agotadas las fases específicas de la
  tabla, como auditoría de cierre.
- No instalar extensiones pagas (DataForSEO, Ahrefs, SE Ranking,
  Profound) sin que el usuario decida explícitamente traer sus propias
  credenciales — ninguna es necesaria para las fases 2-8.
- No tocar `robots.txt`/`sitemap*.xml` fuera de lo que una fase concreta
  de la tabla justifique — ya están verificados sanos (`SEO-PLAN.md` §9.1).
