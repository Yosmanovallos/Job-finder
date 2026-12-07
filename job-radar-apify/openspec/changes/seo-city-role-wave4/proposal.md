# OpenSpec Proposal: `seo-city-role-wave4` (Hubs `ciudad × rol` de mayor volumen)

- **Estado:** `DRAFT / BLOCKED BY GATE` — **NO implementar hasta cumplir los criterios de entrada abajo.**
- **Referencia:** `docs/SEO-AEO-GEO-GROWTH-PLAYBOOK-2026-12.md` §4 y `AGENTS.md` #1 (una fase por sesión).

## 1. Puerta de Entrada Obligatoria (Gates)

No iniciar esta implementación hasta verificar simultáneamente:
1. **`codex/seo-aeo-geo-1m-wave3` desplegado y estable en producción >= 28 días.**
2. **Autoridad de dominio `DA >= 12`** (hoy `DA 5–6`; publicar 25 rutas programáticas adicionales antes de romper el techo de autoridad aumenta riesgo de `Descubierta: actualmente sin indexar`).
3. **Al menos `70%` de los `22` hubs `ciudad × intención` de Wave 3 indexados en GSC.**
4. **Cobertura confirmada `>= 10` vacantes Google-ready por celda** antes de incluir cada combinación en `sitemap-categories.xml`.

## 2. Alcance Propuesto (25 combinaciones iniciales)

Matriz controlada `5 cargos × 5 ciudades` basada en demanda real de Colombia (`data/market-reports/CO-2026-12.json` + Ubersuggest):

- **Ciudades (`5`):** `bogota` (`12.469`), `medellin` (`3.740`), `cali` (`2.214`), `barranquilla` (`1.248`), `bucaramanga` (`762`).
- **Cargos (`5`):** `auxiliar-administrativo` (`1.455`), `asesor-comercial` (`5.127`), `conductor`, `operario`, `desarrollador` (o variantes exactas del catálogo `DEFAULT_ROLES_200` sin duplicar slugs existentes).

## 3. Arquitectura y Restricciones

1. **Rutas y resolución:** `/empleos/:city/:role` resuelto en `resolveCategoryPath` únicamente para la lista blanca `CITY_ROLES`, sin colisionar con `CITY_INTENTS` (`remoto`, `sin-experiencia`, `fines-de-semana`, `medio-tiempo`, `temporada`).
2. **Guarda de inventario y noindex:** reutilizar `INTENT_MIN_JOBS` (`>= 10` vacantes Google-ready) para `noindex,follow` y exclusión automática de `sitemap-categories.xml` e `intentLinks`.
3. **Aislamiento de caché y RAM (`d67fc32` / Render Starter `< USD 10/mes`):**
   - Nunca compartir `jobsPageCache` (`64` LRU del `/dashboard`).
   - Medir RSS en producción/staging para mantener `< 320 MB` RSS dentro de Render Starter (`512 MB`).
4. **BreadcrumbList de 4 niveles:** `Inicio → Empleos en Colombia → Empleos en <Ciudad> → <Cargo> en <Ciudad>`.
5. **Flag de rollback:** `CITY_ROLE_PAGES_ENABLED=false` (retorna `410` limpio para cualquier URL retirada).

## 4. Criterios de Éxito

- `npm run build`, `npm run test:unit`, `npm run test:seo` y `npm run test:agent-readiness` en verde.
- Cero cambios en títulos/canonicals/H1 de hubs existentes ni en latencia fría de `/dashboard`.
