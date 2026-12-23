# Embudo GA4 de BuscoTrabajo

Implementado en la fase de recuperación SEO de septiembre de 2026. Ningún evento envía correo, nombre, ID de usuario, texto del CV ni la URL externa de la vacante.

## Eventos

| Evento                | Momento                                | Parámetros propios                         |
| --------------------- | -------------------------------------- | ------------------------------------------ |
| `page_view`           | Navegación interna de la SPA           | `page_path`, `page_location`, `page_title` |
| `view_job`            | La API entrega una vacante pública     | `job_id`, `job_source`, `job_company`, `job_city`, `surface` |
| `apply_gate_open`     | Visitante anónimo intenta aplicar      | `job_id`, `job_source`, `job_company`, `job_city`, `surface` |
| `outbound_apply`      | Salida voluntaria a la fuente original | `job_id`, `job_source`, `job_company`, `job_city`, `surface` |
| `share`               | Clic en «Compartir por WhatsApp»       | `method` (`whatsapp`), `job_id`, `job_source`, `job_company`, `job_city`, `surface` |
| `sign_up`             | Supabase acepta un registro            | `method` (`email` o `google`)              |
| `login`               | Supabase acepta un acceso              | `method` (`email` o `google`)              |
| `onboarding_complete` | Se guardan u omiten los roles          | `role_count`, `skipped`                    |

Todos incluyen `page_path` y, cuando existen en la sesión, únicamente `utm_source`, `utm_medium`, `utm_campaign`, `utm_content` y `utm_term`.

## Embudo recomendado en GA4

1. `page_view` en `/empleos/...`
2. `view_job`
3. `apply_gate_open`
4. `sign_up`
5. `onboarding_complete`
6. `outbound_apply`

`outbound_apply`, `sign_up` y `onboarding_complete` deben marcarse como eventos clave después de validar en DebugView que los payloads llegan a la propiedad `G-QV1E0K4KZF`.

## Empresa y ciudad de la vacante (2026-12-05)

`view_job`, `select_job`, `apply_gate_open` y `outbound_apply` llevan además
`job_company` (nombre público del empleador, sin tokens con `@`, máx. 100
caracteres) y `job_city` (primer tramo de la ubicación: «Bogotá, D.C.» →
«Bogotá», máx. 60). Si la vacante está bloqueada o el dato falta, el valor es
`unknown`. Son datos públicos de la vacante, nunca del usuario. Sirven para
responder qué empresas y ciudades reciben más vistas y clics de postulación
(`docs/comercial/DIAGNOSTICO-B2B-2026-12.md`).

En GA4 deben existir como dimensiones personalizadas con alcance de evento:
`job_id`, `job_company`, `job_city`. No son retroactivas: cuentan desde que
se registran. La categoría del cargo no se envía desde el navegador; se
calculará en el servidor (fase M2) con `src/lib/job-search-families.ts`.

`outbound_apply` es un clic de salida hacia la fuente, no una postulación
completada.

`share` es un clic que abre WhatsApp con el mensaje escrito, no un mensaje
enviado. El enlace compartido lleva `utm_source=whatsapp`, `utm_medium=share` y
`utm_campaign=vacante`; quien se registre desde él queda con ese primer
contacto (`src/lib/first-touch.ts`), salvo que su navegador ya tuviera otro.
