# Qué mirar en una revisión

Para `/code-review` y para cualquier persona o agente que revise un PR. Primero
los fallos reales, con archivo, línea y un caso concreto. El gusto personal va
al final o se omite.

Nivel: `low` para textos, `medium` normal y `high` si toca pagos, cuentas, API,
base de datos o caché.

## Detiene el PR

### 1. Rendimiento del dashboard
Lee el [runbook](job-radar-apify/docs/DASHBOARD-PERFORMANCE-RUNBOOK.md).

- ¿Se quita, acorta o esquiva la caché de vacantes o el precalentamiento de
  Colombia y Venezuela?
- ¿Hay una consulta nueva por visita, sin límite o que recorra toda la tabla?
- ¿Entra peso nuevo en la carga inicial de la página?
- ¿Se midió en frío, con una URL única, y no solo con todo en caché?
- ¿Sube el gasto o el plan de Render o Supabase?

### 2. SEO
Lee [CLAUDE.md del sitio](job-radar-apify/CLAUDE.md).

- ¿Cambian URL, canonical, `robots`, `noindex`, hreflang o sitemap sin querer?
- ¿El HTML del servidor conserva título, H1 y contenido principal?
- ¿Las páginas inexistentes siguen dando 404 real, y las retiradas 410?
- ¿El JSON-LD dice exactamente lo que se ve en la página?

### 3. Datos personales y secretos
Lee [SECURITY.md](SECURITY.md).

- ¿Aparecen correos, tokens o nombres en registros, URL, analítica o caché
  pública?
- ¿El permiso se comprueba en el servidor?
- ¿Una tabla nueva queda accesible sin querer?
- ¿Hay claves, precios, clientes o debilidades abiertas en el diff? El
  repositorio es público.

### 4. Datos inventados
- ¿Se muestra un salario, fecha, requisito, cifra o empresa sin fuente?
- ¿Un dato ausente se rellena en vez de quedar como desconocido?
- ¿Las guías y calculadoras citan una fuente oficial y su fecha?
- ¿Los datos de prueba pueden llegar al sitio real?

### 5. Scrapers intactos
Por decisión del dueño, los scrapers no se cambian ni se quitan.

- ¿El diff toca `src/sources/`, `src/scrapers/`, `src/engine/`, `src/queue/`,
  `src/direct/` o los flujos `scrape-*` y `direct-*`? Si nadie lo pidió
  expresamente, el PR se detiene.
- ¿Un cambio de base de datos o de filtros altera lo que ellos guardan?

## También

- **Interfaces públicas:** OpenAPI, documentación y `llms.txt` coinciden con las
  rutas reales, y las de agentes siguen siendo de solo lectura.
- **Base de datos:** la migración es aditiva y se corre antes que el código que
  la usa. `main` se publica sola.
- **Alcance:** una sola cosa por PR, sin cambios de formato ajenos.
- **Pruebas:** ninguna se debilita, salta o borra para que pase.
- **Evidencia:** el PR dice qué se corrió con la guía
  [`verify`](.claude/skills/verify/SKILL.md), con capturas si se ve en pantalla.
