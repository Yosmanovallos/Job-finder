---
name: verify
description: Comprueba un cambio de BuscoTrabajo (job-radar-apify) sin tocar producción. Úsala después de cambiar código o contenido, antes de decir que algo está listo o de abrir un PR, y cuando pidan probar, ver o capturar una página en escritorio y celular.
---

# Comprobar un cambio

Todo corre en este computador, con datos inventados y una base de datos que se
borra al terminar. Nada de esta guía necesita `.env` ni toca producción.

Los comandos se ejecutan desde `job-radar-apify/`.

## 1. Preparar (una vez por copia de trabajo)

```bash
npm ci
npx playwright install chromium
docker info
```

- Node debe ser la versión de `engines` en `package.json`.
- Si `docker info` falla, abre Docker Desktop y espera a que inicie.
- En Linux, si Chromium no abre: `npx playwright install --with-deps chromium`.

## 2. Elegir qué correr

Los tipos se comprueban siempre. Lo demás depende de lo que cambió:

| Cambió | Corre |
|---|---|
| Algo que se ve en pantalla | `test:unit`, la revisión visual (paso 4) y `test:baseline` |
| Servidor, consultas, API o base de datos | `test:unit` y `test:integration` |
| SEO: títulos, sitemap, JSON-LD, páginas públicas | `test:unit`, `test:baseline` y luego `test:seo`; lee también `job-radar-apify/CLAUDE.md` |
| Solo textos o guías | `test:unit` y la revisión visual de esa página |
| Solo documentos `.md` internos | Nada más; revisa los enlaces |

Hay suites más cortas para un área concreta (`test:partner-api`,
`test:saved-jobs`, `test:companies-search`…). Son seguras las que en
`package.json` pasan por `scripts/run-isolated-tests.ts`. Agrega `-- --dry-run`
para ver qué incluye una suite sin ejecutarla.

## 3. Pruebas

Una después de otra, en este orden:

```bash
npx tsc --noEmit -p .
npm run test:unit
npm run test:baseline
npm run test:integration
```

- `test:unit`: sin red ni base de datos.
- `test:baseline`: necesita Docker y Chromium. Compila el sitio y recorre las
  páginas públicas en escritorio y celular.
- `test:integration`: necesita Docker y un sitio ya compilado en `public/`
  (lo deja `test:baseline` o la vista previa). `test:seo` y las demás suites
  que abren el servidor necesitan lo mismo.

**No las corras a la vez.** `test:baseline`, la vista previa y `npm run build`
escriben en la misma carpeta `public/`, que `test:integration` lee. Además,
`validate-fetch-context.test.ts` depende del reloj y puede fallar con el
computador cargado: si falla solo esa, repítela sin nada más corriendo.

Cada ejecución imprime `Evidencia local:` con la ruta de su `results.json`. En
esa misma carpeta quedan los registros y las capturas.

## 4. Revisión visual

Usa este programa y no el panel de navegador: bloquea todo lo externo. Una
página local abierta en un navegador normal envía visitas falsas a Analytics.

```bash
node .claude/skills/run-job-radar-apify/driver.mjs start
node .claude/skills/run-job-radar-apify/driver.mjs shot portada dashboard empleos/bogota
node .claude/skills/run-job-radar-apify/driver.mjs stop
```

1. Cambia las rutas por las páginas que tocaste. Van sin la barra inicial; la
   portada se escribe `portada`.
2. Para páginas con sesión, agrega `--login` (cuenta inventada):
   `shot cuenta --login`.
3. La captura muestra solo la primera pantalla. Si tu cambio está más abajo,
   pasa su selector: `shot portada --ver footer`. Con `--completa` sale toda la
   página, aunque las secciones animadas pueden quedar vacías.
4. **Abre las imágenes y míralas**, escritorio y celular. `OK` solo dice que la
   página cargó, sin errores de consola ni scroll horizontal; no dice que se
   vea bien.
5. Si corriges algo, haz `stop` y `start`: la vista previa no se actualiza sola.
6. Termina siempre con `stop`, también si algo falló.

Qué mirar: textos cortados o encimados, botones al alcance en el celular,
estados vacíos y de error, y que coincida con `DESIGN.md`.

Para clics o formularios, escribe un script temporal de Playwright contra la
URL que imprime `start`, fuera del repo, y bloquea igual lo que no sea
`127.0.0.1`. Detalles en
`job-radar-apify/.claude/skills/run-job-radar-apify/SKILL.md`.

## 5. Lo que NO se corre

- `npm run server`, `npm start` o `npx tsx src/server.ts` para «probar»: usan la
  base del `.env`, que es la de producción.
- Estas pruebas antiguas, que usan el entorno normal y varias escriben o
  borran: `test:dedupe`, `test:paywall`, `test:payment-flow`,
  `test:password-reset`, `test:social-publisher`, `test:reputation`,
  `test:rate-limiting`.
- `test:adapters` y `test:canary:adapters`: consultan portales reales y
  requieren permiso del dueño.
- Scripts `db:*`, `seo:*`, `indexing:*`, `indexnow:*` y `*:tick`.

Si una comprobación parece necesitar producción, detente y pregunta.

## 6. Informar

Di qué corriste, el resultado real de cada comando y qué no comprobaste.
Adjunta las capturas cuando el cambio se vea en pantalla. Un fallo se informa
con su mensaje; no se omite ni se rebaja la prueba para que pase.

Para la revisión del código, usa `REVIEW.md`. El control `PR gate` de GitHub
repite tipos, compilación, unitarias e integración, pero no `test:baseline`
ni la revisión visual: esas dos dependen de ti.
