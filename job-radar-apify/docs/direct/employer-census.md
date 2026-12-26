# Censo de portales oficiales · F1

Desde job-radar-apify, ejecutar con Node 24.18.0 y npm ci.

```sh
npm run direct:census -- --snapshot /ruta/corte --dry-run
npm run direct:census -- --snapshot /ruta/corte --out /ruta/externa/censo.json
npm run direct:census -- --database --dry-run
```

La carpeta contiene global.json, co.json y oficial.json, listas completas de
objetos con company y count del directorio general, el filtro CO y el filtro
CO con onlyOfficial, respectivamente. Usar un único corte. No sumar los tres
conteos. El script rechaza un nombre repetido dentro de una misma lista
ignorando mayúsculas y espacios. La integridad de la paginación se comprueba
durante la exportación comparando con total. Máximo 32 MiB y 100.000 filas
por archivo. El corte público conserva las grafías distintas y usa null para
valores no observados. El indicador official aquí refleja el directorio oficial.

En modo database, proporcionar DATABASE_URL por el entorno. Usar un rol lector.
Una base remota requiere además --allow-remote-db. El comando usa una conexión,
dos consultas agrupadas en REPEATABLE READ READ ONLY, 45 segundos por consulta,
2 segundos de espera de bloqueo y 15 segundos de inactividad en transacción.
Aborta al superar 100.000 filas por conjunto. No programar por visita ni por tick.
El modo --dry-run lee el insumo seleccionado y solo emite totales. Sin --out
tampoco se escribe. Usar un nombre JSON nuevo fuera del repositorio. Conservar
el informe en almacenamiento restringido, nunca en logs de Actions ni en Git.

## Interpretación

- directory contiene claves de descubrimiento históricas, alias y empresas de
  bolsas con ofertas activas CO o sin país. co cuenta filas de bolsas antes
  de la agrupación pública. discovery.sources recoge fuentes primarias.
  outsideComputrabajo cuenta claves activas sin esa fuente primaria o
  secundaria. No equivale a la cantidad elegible para un próximo sondeo.
- ownedBoards solo se asigna por employer_aliases. Los índices empiezan en cero.
  Varias claves pueden apuntar a un mismo empleador. Contar una sola vez cada
  tablero de boards. No sumar vacantes por alias. En base, official indica una
  proyección vigente de fuente habilitada, antes de la agrupación pública.
- catalogHints y leadIds apuntan a catalog y leads. Son hipótesis para revisión.
  No consumir sus URLs automáticamente. Validar dominio, titular, términos,
  identidad y ubicación antes de incorporar. Una pista manual persiste aunque
  desaparezca del directorio. Las entradas en data/employer-census-leads.json
  documentan observaciones a una fecha, sin vigencia garantizada.
- catalog[].boardIds relaciona proveedor y referencia sin distinguir mayúsculas.
  Un índice puede corresponder solo a inventario (enabled nulo). Un listado
  vacío significa que faltó esa referencia en ambos conjuntos. Conservar las
  colisiones para revisión. Los estados no_colombia, blocked y error son
  observaciones del inventario. No reabrir decisiones automáticamente.
- Revisar owner_conflict y review_identity antes de asociar nombres. Revisar
  check_projection contra archivo y reglas de publicación. Un resultado
  check_failures requiere leer historial. enabled_no_live incluye fuentes aún
  sin lectura. Un fallo aislado no debe retirar una vacante vigente.
- Antes de un uso remoto medir el coste en copia representativa y cancelar si
  degrada la latencia de entrada al tablero. Reversión de F1 mediante dejar de
  ejecutar el comando. No hay migraciones, activación de fuentes ni cron.

## Secuencia posterior y presupuesto

Una fase por contexto. Registrar cobertura por proveedor, antigüedad de la
última lectura correcta, errores, vacantes oficiales vigentes y proporción
de ofertas complementarias antes y después de cada cambio.

1. Verificar identidades por lotes, empezando por casos señalados y alto volumen.
   Mantener fuentes alternativas hasta disponer de una oferta directa equivalente.
2. Probar rotación de focos de descubrimiento dentro del presupuesto actual,
   incluyendo todas las bolsas y reservando capacidad a empresas pequeñas.
   Comparar candidatos únicos por día y antigüedad de la cola frente al foco
   de Computrabajo. Revertir al foco anterior si crece el atraso.
3. Recuperar fuentes compatibles según evidencia, con límites por dominio y
   reintentos acotados. No relajar filtros geográficos ni de vigencia.
4. Evaluar conectores por separado. Comprobar EA y Avature, Buk y Oracle.
   Verificar el portal de McKinsey y resolver derechos de Gupy antes de leerlo.
5. Descubrir empleadores fuera de bolsas mediante directorios permitidos,
   feeds y sitemaps. Validar procedencia y evitar búsquedas web por visita.
6. Mantener GitHub Actions mientras la medición de retrasos, costo y límites
   no justifique otro ejecutor. Comparar un disparador externo gratuito con
   el cron actual por ejecuciones útiles y duplicadas. Usar exclusión mutua,
   límites previos y reversión apagando el disparador. Nunca trasladar scraping
   a Render ni abrir servicios pagos sin autorización.

Por entrega, validar tipos, lint, unitarias e integración, SEO, sitemap, JSON-LD
y contratos de agentes. Si cambia la web, medir además arranque frío y MISS único
según el runbook. Para integrar en main esperar PR gate.

## Historial local de lecturas

Agregar `--history /ruta/lecturas.json` a cualquiera de los dos modos.
Es un archivo JSON de hasta 32 MiB con 1 a 100 ejecuciones exitosas de
Direct Employers Tick. Seleccionar una ventana fija, anotar sus extremos
y no mezclar ejecuciones manuales con las programadas. Guardar solo estos
campos del listado de ejecuciones y del informe de scripts/run-direct-tick.ts.

```json
[{
  "databaseId": 1,
  "createdAt": "2026-01-01T00:00:00Z",
  "conclusion": "success",
  "expected": 1,
  "rows": [{"ats": "lever", "ref": "example", "status": "ok", "co": 4}]
}]
```

El ejemplo es sintético. expected suma los totales de tableros que declaran
los dos grupos. Cada fila corresponde a un tablero del informe de esa corrida.
co toma el numerador de CO para ok y suspect y vale null para error, not_found
o not_modified. Nunca guardar el cuerpo del log o respuestas externas. Comprobar
que estén ambos resúmenes antes de exportar. Se rechazan conteos incompletos,
corridas repetidas o una misma referencia repetida dentro de una corrida.
Límite de 5.000 lecturas por corrida. El comando no consulta GitHub.

history.boards agrega por tecnología y referencia. lastHealthyRun acepta
ok y not_modified. lastCountCO conserva solo el último conteo de una lectura
ok, incluso si fue cero. Consultar lastCountRun antes de usar ese dato.
history.connectors enlaza por catalogId, índice desde cero. No observar un
tablero en la ventana no demuestra que esté deshabilitado. Ninguna lectura
histórica acredita identidad ni activa una fuente.

### Corte semanal de referencia del 26 de diciembre de 2026

Entre [la primera ejecución incluida](https://github.com/Yosmanovallos/Job-finder/actions/runs/50546667786)
y [la última](https://github.com/Yosmanovallos/Job-finder/actions/runs/52007553082)
se contabilizaron 28 ejecuciones programadas, 11.596 lecturas, 497 referencias,
357 errores o no encontrados y 18 lecturas sospechosas. De las 863 referencias
compatibles del catálogo, se observaron 453. Otras 44 observadas estaban fuera
de ese conjunto. De los 34 tableros sin ok ni 304, 28 correspondían a Workday
con HTTP 429 en el último intento. Investigar límites por proveedor antes de
aumentar la frecuencia. Esta medición no es un recuento de vacantes publicadas.

## Diagnóstico manual

Direct Employers Census solo admite disparo manual desde main. No comparte
grupo de concurrencia con el tick ni recibe entradas libres. Usa --dry-run y
publica exclusivamente totales. No adjuntar el informe interno como artefacto.
El flujo no se ejecuta al abrir, comprobar o fusionar el PR. No ejecutarlo
sin autorización para consultar la base seleccionada. Cada valor de
catalogCoverage cuenta una referencia del catálogo. Se separan las colisiones,
las referencias sin registro, las que solo existen en inventario, las
deshabilitadas y las habilitadas según la proyección actual.
