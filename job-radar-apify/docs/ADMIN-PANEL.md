# Panel de administrador y roles (2026-12)

Pedido del dueño (2026-12-06): tres roles.

- **Administrador**: una sola persona, el dueño. Ve estadísticas, usuarios,
  contactos de empresas y problemas de la plataforma, y prepara las demos
  para empresas.
- **Usuario**: cualquiera que se registra.
- **Empresa**: no se registra como tal. El administrador valida y enlaza a
  mano una cuenta existente con su empresa.

Se construye en dos fases. Cada una se ve primero en local y pasa a
producción solo con la aprobación del dueño.

## Fase A: panel de administrador (solo lectura)

Estado: desplegado APAGADO el 2026-12-06 (PR #180). Se enciende cuando el
dueño guarde `ADMIN_USER_ID` en Render.

| Pieza | Archivo |
|---|---|
| Quién entra | `src/lib/admin-access.ts` |
| Rutas `/admin` y `/api/panel/*` | `src/server/routes/admin-panel.ts` |
| Consultas (solo lectura) | `src/db/admin-panel-repository.ts` |
| Pantallas (con el design system del sitio: tokens de `src/index.css`, Space Grotesk/Inter, logo `/BT.png`) | `src/sections/AdminPanel.tsx` |
| Pruebas | `tests/validate-admin-panel.test.ts`, `tests/validate-admin-panel-http.ts` (suite `admin-panel`) |
| Vista previa local con datos de prueba | `scripts/admin-preview.ts` |

### Reglas de seguridad

- **Apagado por defecto.** Sin la variable `ADMIN_USER_ID`, `/admin` y
  `/api/panel/*` dan un 404 real. Producción queda byte a byte igual; la
  prueba HTTP lo comprueba.
- **El rol se decide solo en el servidor.** `ADMIN_USER_ID` es el id de
  Supabase del dueño (un UUID que no cambia). Cada llamada verifica el token
  con Supabase y lo compara con ese id.
  - Nunca se lee de `user_metadata`, porque el usuario puede editarlo.
  - Nunca se lee de `subscription_tier`, porque es del paywall.
  - Quien no es el dueño recibe 404.
- **Solo lectura.** Cada consulta corre en `BEGIN READ ONLY`, con un tiempo
  límite de 5 s. Una tabla que falta se muestra como «todavía no hay
  datos». El panel no cambia nada en los scrapers: solo los mira.
- **Privado.** Las respuestas llevan `Cache-Control: no-store, private` y
  `X-Robots-Tag: noindex`, más un `<meta robots noindex>`.
  - El panel no aparece en el sitemap, en OpenAPI, en llms.txt ni en las
    superficies para agentes.
  - Las visitas del dueño no se envían a GA4 (`ga-disable`).
  - El panel no muestra el encabezado ni el pie del sitio.
- **Vista previa local.** El token de vista previa solo funciona con
  `NODE_ENV=test`, que producción nunca usa.

### Qué muestra

- **Resumen**:
  - Usuarios registrados: total y nuevos por día.
  - Por dónde llegaron (utm o sitio de origen).
  - Vistas de vacantes, clics para postularse y visitas a páginas de
    empresa, por día.
  - Pendientes (contactos y problemas).
- **Registros** (`/admin/registros`):
  - Elige cualquier mes con cuentas, no solo 7, 30 o 90 días.
  - Registros por día del mes, total, promedio y mejor día.
  - Por dónde llegaron en ese mes y una tabla de registros por mes.
- **Por dónde llegaron** (en Resumen y en Registros):
  - Usa el mismo clasificador que el informe semanal de registros
    (`classifySource`), agrupado en nombres legibles por
    `src/lib/admin-channels.ts`.
  - Ejemplo: google.com, www.google.com y la app de Google son «Google
    (búsqueda)»; `google_jobs_apply` es «Google Empleos».
  - Cuenta todas las cuentas (antes se cortaba en 12 filas). La prueba HTTP
    comprueba que canales más «Sin dato» suman el total.
- **Historial** (`/admin/historial`): clics e impresiones de Search Console,
  y sesiones y clics para postularse de GA4, por mes, más una comparación
  diaria entre el contador propio y GA4.
  - **Automático.** `.github/workflows/measurement-sync.yml` corre cada día a
    las 07:30 de Bogotá. Llama a `scripts/sync-measurements.ts`, que lee las
    API oficiales con la cuenta de servicio
    `indexing-bot@job-finder-503421.iam.gserviceaccount.com` y guarda los
    totales del sitio en `measurement_snapshots` y `measurement_sources`.
    - Cada corrida vuelve a leer los últimos días y **reemplaza** los valores;
      repetirla no duplica nada.
    - El servidor web solo lee esas tablas y nunca llama a Google.
  - **Mientras una fuente no tenga datos automáticos**, el panel muestra la
    copia manual de `src/lib/traffic-history.ts` con la etiqueta «copia
    manual», y el error de la última lectura si la hubo. Nunca mezcla fuentes
    en silencio.
  - **Reglas.**
    - Search Console usa la hora del Pacífico: se muestra por mes, nunca se
      compara día a día.
    - Las sesiones de GA4 salen del total mensual de GA4, no de sumar días.
    - «Impresiones» son apariciones en Google, no visitas.
    - El evento `outbound_apply` de GA4 existe desde el 2026-09-26.
  - **Comparación diaria** (días completos, hora de Bogotá):
    - Clics para postularse: el contador propio cuenta cada vacante una vez
      por pestaña; GA4 cuenta cada clic. Con clics repetidos GA4 queda por
      encima sin error (el 5 dic 2026, 22 de 33 clics fueron de una sola
      persona). La regla que sí debe cumplirse: propio ≥ personas que hicieron
      clic según GA4 (`outbound_apply_users`, usuarios por día, nunca se suman
      al mes). Un día por debajo se marca ⚠ para revisar.
    - Vistas: se muestran como referencia y no son comparables uno a uno.
  - **Para encenderlo** (pasos del dueño):
    1. Aprobar el SQL del bloque `measurement-snapshots` de `schema.sql` y
       correr `measurement-sync.yml` en modo `migrate-dry-run` y luego en
       `migrate`.
    2. Para GA4:
       - Activar «Google Analytics Data API» en el proyecto de Google Cloud
         de la cuenta de servicio.
       - Agregar la cuenta de servicio como «Lector» en GA4 → Administrar →
         Acceso a la propiedad.
    3. La primera corrida con las tablas vacías carga todo desde el
       2026-07-01.
  - **Comprobado el 2026-12-06** en modo simulación con la API real: julio a
    noviembre dan exactamente las cifras copiadas a mano de la pantalla de
    Search Console.
- **Empresas**:
  - Ranking de empresas, ciudades y cargos (CO y VE; 7, 30 o 90 días).
  - Detalle de una empresa: totales, gráficas por día, su participación en
    las vistas del país y su puesto.
- **Modo presentación** (`/admin/presentacion?empresa=…`): una sola
  empresa, sin datos personales ni cifras de otras empresas. Es lo que se
  muestra en la demo a un cliente.
- **Usuarios**: el panel no lista personas (decisión del dueño, 2026-12-06).
  Solo muestra totales: registrados y nuevos por día. Las cuentas siguen en
  la base de datos como siempre.
- **Contactos de empresas**: los formularios de `/para-empresas`.
- **API** (`/admin/api`): clientes de la API, sus claves, consumo y límites, y
  las fuentes que se entregan. También las solicitudes que llegan desde
  `/cuenta#api`, con el nombre y correo de quien escribe. Operación: `docs/PARTNER-API.md`.
- **Problemas**: los reportes de usuarios y el estado de las ejecuciones de
  búsqueda de vacantes de las últimas 24 h (fuentes pausadas y fallos).

### Precisión

- Las cifras de empresas son contadores propios del servidor (ver
  `docs/EMPLOYER-STATS.md`).
- Se miden desde el 2026-12-05.
- Cada despliegue puede perder como máximo 5 min de conteos.
- Un clic para postularse no es una postulación confirmada.
- No hay proyecciones. La pantalla lo dice junto a las cifras.

### Encenderlo en producción (cuando el dueño lo apruebe)

1. Fusionar la rama. Producción no cambia: el panel sigue apagado.
2. En Supabase: Authentication → Users → la cuenta del dueño → copiar el
   **User UID**.
3. En Render: crear la variable `ADMIN_USER_ID` con ese UID y guardar. Esto
   reinicia el servicio.
4. Entrar a `https://buscotrabajo.co/admin` con esa cuenta.
5. Para apagarlo: borrar la variable.

No hace falta ninguna migración de base de datos.

Lista de chequeo al desplegar (el cambio en `AppBody` va en el bundle de
todas las páginas y en el SSR de la home: invariante protegido de
rendimiento):

- TTFB en frío y con URL única en `/`, `/dashboard` y `/ve/dashboard`,
  comparado con `docs/DASHBOARD-PERFORMANCE-RUNBOOK.md`.
- `/seo drift compare` en las líneas base, y la suite de agent-readiness.
- `/admin` y `/api/panel/me` dan 404 en producción mientras
  `ADMIN_USER_ID` no exista.
- Nunca pegar en un chat capturas de la pestaña Contactos real: tiene
  correos reales.

### Vista previa local

```
npx tsx scripts/admin-preview.ts
```

- Levanta un PostgreSQL desechable en Docker con datos inventados
  («Demo …», `@example.com`).
- Compila el frontend con un Supabase falso.
- Imprime la URL con el token de esa ejecución.
- No lee `.env` y no toca producción.
- Ctrl+C lo apaga. Para abrirla en segundo plano y tomar capturas, usa la guía
  `run-job-radar-apify` (`start`, `shot`, `stop`).

## Fase B: perfil de empresa (diseño; se construye después de aprobar la A)

- **Nadie se registra como empresa.**
  1. La persona de la empresa crea una cuenta normal.
  2. El administrador valida a la empresa por su cuenta: correo del dominio
     y conversación.
  3. El administrador enlaza esa cuenta con la empresa desde el panel.
- **Tabla nueva y aditiva**: `company_accounts`, con las columnas `user_id`,
  `company_slug`, `country`, `created_by`, `created_at` y `revoked_at`.
  - Necesita la aprobación del SQL por parte del dueño y una corrida en seco
    primero (`scripts/migrate-company-accounts.ts`).
  - No reutiliza `employers`, que es el corpus de portales oficiales.
- `company_slug` es el mismo slug de `/empresas/<slug>`. Así cruza con
  `employer_daily_stats`.
- **Vista de empresa** (`/empresa`): sus propias cifras, iguales al modo
  presentación.
  - El servidor la limita a la empresa enlazada.
  - Nunca se elige la empresa por un parámetro de la URL.
- **Enlazar una cuenta no da la insignia «Empresa verificada»** ni escribe
  en `data/employer-programs.json`. Esa insignia sigue siendo una decisión
  aparte del dueño.
- Las acciones de escritura del administrador (enlazar o revocar) quedan
  registradas: quién, cuándo y qué. Todas tienen confirmación.
