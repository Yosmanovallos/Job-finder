# F3 · Descubrimiento automático multi-bolsa con rotación determinista y reserva de cola larga

## Por qué
El flujo programado `Direct Employers Discovery` estaba fijado a `computrabajo`, dejando fuera del barrido automático a empleadores que publican únicamente en **LinkedIn, Torre, Glassdoor, Indeed, Elempleo, Magneto o Jooble** (p. ej. Electronic Arts con 3 vacantes en LinkedIn o McKinsey con 1 vacante en Glassdoor). Además, el orden estricto por volumen (`directory_count DESC`) postergaba indefinidamente a empresas de 1–4 vacantes cuando el plazo de 9 minutos cortaba la corrida.

## Alcance
- Presets completos en `source-focus.ts` (`computrabajo`, `professional-boards` [LinkedIn, Torre], `browser-boards` [Indeed, Glassdoor], `regional-boards` [Elempleo, Magneto, Jooble]) y rotación determinista por ventana de 8 h UTC (`rotate`), con reversión instantánea sin despliegue mediante `DISCOVERY_SCHEDULE_FOCUS=computrabajo`.
- Reserva intercalada de capacidad (`allocateDiscoveryQueue`, 20 % por defecto para empresas de `1–4` vacantes) en `discover-direct-employers.ts` para que cada corrida avance simultáneamente en grandes empleadores y en multinacionales/empresas especializadas de bajo conteo.
- Mismos presupuestos (`--limit`, `--max-enables`, `--deadline-min`, `CONCURRENCY = 3`) y cero cambios en los scrapers de las bolsas ni en `src/server.ts`.
