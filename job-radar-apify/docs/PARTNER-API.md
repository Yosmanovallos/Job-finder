# API de clientes: guía de operación

Arquitectura: `docs/adr/0017-partner-api.md`. Lo que ve el cliente:
`/partner/docs`. Los precios no van en este repositorio, que es público.

## Encenderla por primera vez

Cada paso necesita el visto bueno del dueño. Con el código desplegado y todo
apagado, el sitio no cambia.

1. **Tablas.** En GitHub Actions, *Partner API Refresh* → `migrate-dry-run` y
   después `migrate`. Solo crea tablas nuevas.
2. **Primera carga.** `refresh-dry-run` hace todo y lo deshace: revisa que el
   total sea el del sitio. Después, `refresh`.
3. **Cargas automáticas.** Variable del repositorio
   `PARTNER_API_REFRESH_ENABLED` = `true`. Cuatro al día.
4. **API.** En Render, `PARTNER_API_ENABLED` = `true`.
   Antes, revisar el puerto de `DATABASE_URL` en Render. Con 6543 (pooler de
   transacciones de Supabase) la API no fija el límite de 8 s en la base, solo
   en el servidor; con 5432 fija los dos.
5. **Cloudflare.** Desde fuera, con curl y con Python, y sin navegador:

   ```
   curl -i "https://buscotrabajo.co/partner/v1/status" -H "Authorization: Bearer bt_test_demo"
   ```

   Debe responder 200, JSON, `Cache-Control: private, no-store` y
   `cf-cache-status` distinto de `HIT`. Si aparece una página de verificación,
   hay que exceptuar `/partner/v1/*` en Cloudflare antes de vender.
6. **Cliente de prueba.** Crear uno en `/admin/api`, usar su clave, mirar el
   consumo y revocarla. Repetirlo desde `/cuenta#api` con una cuenta normal:
   al encender la API, cualquier usuario registrado ve esa sección.

7. **Medir cuánto cambia el catálogo, antes de la primera venta.** Las nuevas y
   las modificadas de `/changes` gastan cupo; el archivo diario no. Anota el
   `max_seq` de `partner_refreshes` un día y, una semana después, cuenta:

   ```sql
   SELECT count(*) FROM partner_jobs WHERE active AND change_seq > :max_seq_inicial;
   ```

   Son las vacantes distintas que gastaría en esa semana quien siga todo el
   catálogo. Llévalo al mes y compáralo con el cupo de Pro. Si no alcanza, hay
   que subir el cupo en `plans.ts` antes de vender.

## Lo que hace cada usuario solo

En `/cuenta#api`, con sesión iniciada: conocer la API, probarla con datos
ficticios, crear y revocar su token, ver su consumo y escribir para pedir más.
La sección solo aparece con `PARTNER_API_ENABLED` encendida y las tablas
creadas; nada público la anuncia y no muestra precios.

- Crear el primer token activa la **Prueba**: datos reales, 14 días, 500
  vacantes, una vez por cuenta. No necesita aprobación.
- Topes en `config.ts`: 50 pruebas nuevas al día entre todos y 10 tokens al día
  por usuario.
- Los mensajes llegan a `/admin/api` → Solicitudes (y a Problemas). La respuesta
  le aparece a la persona en «Mensajes», no por correo.
- Para vender: en Solicitudes, «Activar» le da el plan a quien todavía no tiene
  acceso, y la persona crea su token. Si ya tenía la prueba, se le cambia el
  plan más abajo y su token sigue siendo el mismo.
- Borrar al usuario de la tabla `users` borra también su acceso y sus tokens.

Código: `src/partner-api/self-service.ts`, `src/server/routes/my-api.ts` y
`src/sections/AccountApi.tsx`.

## Clientes y claves

En `/admin/api`: crear el cliente, elegir plan y crear la clave. La clave
aparece **una sola vez**; compártela por un canal privado. Ahí mismo se cambia
el plan, se ajustan límites para un cliente, se pone fecha final, se suspende y
se revoca. Cambiar de plan conserva la clave.

Desde un computador: `npm run partner-api:admin -- list` (los demás comandos
están al inicio de `scripts/partner-api-admin.ts`). Nunca en GitHub Actions:
sus registros son públicos.

Un cambio hecho en `/admin` aplica al momento. Hecho con el script, tarda hasta
60 segundos.

## Protección ante peticiones masivas

Los números están en `config.ts`; `tests/validate-partner-api-attacks.ts` los
prueba contra el servidor real.

- Sin clave: 60 pedidos por minuto y por IP (documentación incluida).
- Claves inventadas: se descartan en memoria, sin consultar la base; tras 20 en
  cinco minutos, la IP espera. Una clave creada con el script sirve a los 5 s.
- Las cuentas de prueba tienen su propia fila corta: nunca llenan la de quienes
  pagan. La clave pública de prueba no usa ninguna.
- Quien no lee su respuesta ocupa solo su propio lugar y se corta a los 30 s.
- Una descarga del archivo a la vez por cliente.
- Cinco pruebas nuevas al día por IP y 60 pedidos por minuto y cuenta en
  `/api/me/api`.

## Cambiar algo

| Quiero | Archivo | Además |
| --- | --- | --- |
| Límites de un plan, o un plan nuevo | `src/partner-api/plans.ts` | Un plan nuevo aparece solo en `/admin/api` |
| Un filtro de vacantes | `src/partner-api/job-filters.ts` | Columna en `partner_jobs` si el dato es nuevo |
| Un campo de la vacante | `transform.ts` y `schemas.ts` | Subir `TRANSFORM_VERSION`: el siguiente refresco revisa todo y las vacantes cuyo contenido cambie llegan como `modified`. **Gastan cupo**: si son muchas, sube antes el cupo de los clientes en `/admin/api` |
| Una ruta | `endpoints.ts` y `schemas.ts` | Una prueba |
| La página de documentación | Textos en `docs-page.ts`, aspecto en `docs-style.ts`, ejemplos en `docs-examples.ts` | Las respuestas de ejemplo salen de los datos ficticios, no se escriben a mano |
| Título, descripción o datos para Google de la documentación | `docs-seo.ts` | Subir `UPDATED`. Si la API se apaga, quitar los enlaces de `Footer.tsx` y `/para-empresas` |
| Un mensaje de error | `errors.ts` | No cambiar los códigos publicados |
| Límites del servidor | `config.ts` | Repetir `npm run bench:partner-api` |

El enrutador, OpenAPI, la documentación y los datos de prueba salen de esos
archivos. Dentro de `/v1` solo se agrega; quitar o cambiar un campo es otra
versión.

Después de cualquier cambio: `npx tsc --noEmit`, `npm run test:unit` y
`npm run test:partner-api` (necesita Docker local).

## Cuánto consume

Medición local del 21 de diciembre de 2026, con 40.130 vacantes ficticias
(`npm run build` y `npm run bench:partner-api`). No son cifras de producción.

| | Sin carga de la API | Con nueve procesos pidiendo páginas de 500 sin pausa |
| --- | --- | --- |
| Primera entrada a `/dashboard`, proceso recién iniciado | 442 ms | 545 ms |
| `/dashboard`, p95 | 22 ms | 21 ms |
| Búsqueda en `/api/jobs`, mitad de los casos / p95 | 155 / 191 ms | 207 / 329 ms |
| Memoria máxima del proceso | 157 MB | 290 MB (Render Starter tiene 512) |

La API sola entrega una página de 500 en 117 ms y una búsqueda en 67 ms (mitad
de los casos). Las tablas ocupan 75 MB. El refresco tarda 22 s la primera vez y
2 a 3 s sin cambios, en GitHub Actions. La primera entrada varía entre
mediciones: sin carga dio de 374 a 859 ms.

Protecciones: dos conexiones propias a la base, dos consultas a la vez en
total, y cada turno descansa el triple de lo que trabajó (`GLOBAL_REST_FACTOR`).
Si la cola de veinte se llena, responde 503 con `Retry-After`. Los límites por
cliente están en `plans.ts`.

Falta medir en producción el tráfico de salida de Render y el uso de disco de
Supabase. Revísalos la primera semana y con cada cliente nuevo.

## Si algo falla

| Señal | Qué hacer |
| --- | --- |
| El refresco falla con «no cuadra» | Los clientes siguen con la copia anterior. Volver a ejecutar; si se repite, revisar el código |
| Falla con «bajó de … a …» | El catálogo cayó más de la mitad. Revisar las fuentes. Si es real, `refresh-allow-drop` |
| `/partner/v1/status` dice `stale: true` | Más de 30 horas sin refresco: revisar el workflow |
| Muchos 503 `server_busy` | Buscar `partner_request` en los registros: `client` dice quién. Bajar sus límites en `/admin/api` |
| Una fuente pide salir | `/admin/api` → Fuentes → Quitar. Efecto inmediato; el sitio no cambia |
| Una clave filtrada | Revocar y crear otra |

Los registros traen el número del cliente, la ruta, el estado y el tiempo.
Nunca la clave, el nombre ni la búsqueda.

**Apagar todo:** quitar `PARTNER_API_ENABLED` en Render y
`PARTNER_API_REFRESH_ENABLED` en GitHub. Nada más lee esas tablas; no hace
falta borrarlas.

## Lista pública del sitio

`PUBLIC_JOBS_MAX_DEPTH` (Render, apagada por defecto) define hasta cuántas
vacantes se puede avanzar en una misma lista de `/api/jobs`. Mínimo 500. Por
ejemplo, `2400` son cien páginas del dashboard; al llegar, la lista termina.
No depende de la API de clientes.
