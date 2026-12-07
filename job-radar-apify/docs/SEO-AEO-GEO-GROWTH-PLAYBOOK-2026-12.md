# Playbook SEO, AEO y GEO hacia 1.000.000+ Impresiones Mensuales (2026-12-07)

Fecha de corte: `2026-12-07` (Bogotá, COT). Base técnica: `origin/main` (`5616518`, PR `#188`).

## 1. Línea base medida (Ubersuggest 2026-12-07 + GSC/GA4 2026-12-06)

- **GSC (`sc-domain:buscotrabajo.co`):** `24` imp (jul) → `1.389` (ago) → `1.423` (sep) → `5.629` (oct) → `93.002` imp / `3.518` clics (nov) → `16.274` imp / `523` clics del `1–4 dic` (**ritmo `~126.100 imp/mes`**, `+35,6%` vs nov).
- **GA4 (`547156816`):** `7.096` sesiones y `3.888` `outbound_apply` en nov; `1.192` sesiones y `404` `outbound_apply` del `1–5 dic`. `google_jobs_apply / organic` convierte a `sign_up` en **`25,9%–27,1%`** (`2,5x–3,4x` vs `google / organic`) y `chatgpt.com / ai-assistant` ya aporta **`12,7%–18,6%`** de sesiones con **`20,4%`** de conversión.
- **Ubersuggest (`Plan Individual`, crawl `6 dic`, Rank Tracking `nov 07 – dic 07`):**
  - `400` keywords orgánicas (`+447,9%`), `925` visitas orgánicas web est. (`CO: 811`, `VE: 114`), posición media `50,11 → 28,05` (`+22,06`), Site Audit `80/100` (`480` incidencias: `147` poco texto, `115` `<title>` largos, `111` URL mal formateadas, `103` URLs largas, `4` `<title>` cortos), Desktop CWV en verde (`LCP 1,89 s`, `INP 90 ms`, `CLS 0,03`).
  - **Autoridad y GEO:** `DA 5–6`, `48` backlinks (`10` DoFollow / `38` NoFollow) en `39` dominios casi 100% scrapers WHOIS/spam (`0` enlaces editoriales reales). Visibilidad de marca en ChatGPT **`0%`** (`11,1%` citas en 1 solo tema, `0` terceros citándonos) frente a `67%` de Computrabajo (`2M` tráfico, `24.567` gap), `44%` de Magneto (`739k`, `15.857` gap) y `11%–44%` de El Empleo (`479k`, `17.626` gap).

## 2. Regla de oro (Cero regresiones)

Nunca alterar `<title>`, `<h1>`, canonicals, slugs ni `JobPosting` de los hubs y fichas que ya posicionan (`bucaramanga`, `valledupar`, `cucuta`, `manizales`, `maracay`, `remoto`), ni el caché del `/dashboard` (`d67fc32`), ni el presupuesto Render (`< USD 10/mes`).

## 3. Cambios aditivos Wave 3 (`codex/seo-aeo-geo-1m-wave3`)

1. **Cobertura programática segura (`src/lib/job-seo.ts`):**
   - `+9` municipios metro/industriales en `GUARDED_CITY_HUBS` bajo guarda estricta `>= 10` vacantes activas (`Itagüí`, `Envigado`, `Bello`, `Sabaneta`, `Cajicá`, `Floridablanca`, `Mosquera`, `Funza`, `Dosquebradas`).
   - `+19` páginas `ciudad × intención` en `CITY_INTENTS` (total `22`) cubriendo `sin-experiencia`, `remoto`, `medio-tiempo`, `fines-de-semana` y `temporada` en las principales ciudades CO/VE.
2. **Jerarquía Hub-and-Spoke en `BreadcrumbList` (`src/lib/job-seo.ts` + `src/server.ts`):**
   - Los hubs pasan de 2 a 3–4 niveles (`Inicio → Empleos en Colombia/Venezuela → [Ciudad] → Página actual`), transfiriendo autoridad hacia `/empleos` y `/ve/empleos` y reduciendo canibalización en consultas genéricas (`empleos`, `trabajo`, `busco trabajo`).
3. **Capa AEO / GEO con `FAQPage` JSON-LD:**
   - Emitido en `/preguntas` (`src/lib/faq-content.ts`, `src/lib/agent-readiness.ts`, `src/server.ts`) y en todas las páginas `/herramientas/:slug` (`src/lib/tools-content.ts`, `src/server/routes/tools.ts`, `src/sections/Tools.tsx`) coincidiendo 100% con el HTML visible.
4. **Activos TOFU de alto volumen en `/herramientas`:**
   - `/herramientas/calculadora-prima-de-servicios` (CST art. 306 + valores 2026).
   - `/herramientas/festivos-colombia-2027` (19 festivos oficiales: Ley 51 de 1983 + Ley 2578 del 1 de junio de 2026 del 9 de julio, trasladado al lunes 12 de julio de 2027, más recargos bajo CST art. 179 y Ley 2466 de 2025).
   - Sitemap estático (`static/sitemap.xml`) y `/llms.txt` (`src/lib/agent-readiness.ts`) actualizados.

## 4. Acciones operativas del propietario para romper el techo de `DA 5` y escalar a `1.000.000+ imp/mes`

1. Solicitar ampliación de cuota gratuita en **Google Indexing API (`200 → 1.500+/día`)** (`docs/INDEXING-API-QUOTA-REQUEST.md`) y seguir elevando `seo_ready` (`31,4% → 50%+`).
2. Conectar **GSC y GA4 dentro de Ubersuggest** y activar seguimiento **Móvil** en Rank Tracking.
3. Ejecutar **Digital PR y directorios sin costo** (`Product Hunt`, `Crunchbase`, `AlternativeTo`, `GitHub Open Data` apuntando a `/informes` CC BY 4.0, notas de prensa regionales/económicas con `/informes` y `festivos-colombia-2027`, y centros de egresados `.edu.co` con `/herramientas` y `/empleos/sin-experiencia`). Nunca comprar enlaces spam.
4. **Wave 4 (cuando `DA >= 12`):** abrir `ciudad × rol` de mayor demanda bajo guarda `>= 10` vacantes activas.
