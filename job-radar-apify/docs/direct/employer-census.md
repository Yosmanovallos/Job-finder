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
