# Borrador — política de privacidad: contactos de empresas y conteos propios

**Estado:** aprobado por el dueño el 2026-12-05 tal como está (con las
sugerencias de la sección 3: conservación 24 meses, respuesta desde el correo
público, «Última actualización: diciembre de 2026»). Publicado en
`src/lib/legal-content.ts` (`/legal/privacidad`).

No es asesoría legal. Base: Ley 1581 de 2012 y Decreto 1377 de 2013
(autorización previa, expresa e informada; finalidad; derechos del titular).
Conviene que lo revise alguien con criterio jurídico antes de encender el
formulario.

## 1. Párrafo nuevo en «Qué datos recolectamos»

> Si una empresa nos escribe desde /para-empresas, guardamos el nombre de la
> empresa, el nombre, cargo, correo y teléfono (opcional) de la persona de
> contacto, el tema y el mensaje. Los usamos solo para responder esa
> solicitud y hacerle seguimiento; no los usamos para publicidad ni los
> compartimos con terceros. Guardamos también la fecha y la versión de la
> autorización que se aceptó. Puedes pedir que los corrijamos o borremos
> escribiendo a buscotrabajocolombia123@gmail.com.

## 2. Frase nueva en «Publicidad y medición»

> Además, nuestro propio servidor cuenta, en cifras agregadas por día,
> cuántas veces se abren las vacantes de cada empresa, cuántos clics llevan
> a la oferta original y cuántas visitas recibe cada página de empresa. Ese
> conteo no guarda tu dirección IP, tu cuenta ni datos de tu navegador.

(Este conteo ya funciona sin guardar datos personales; la frase es
transparencia, no un requisito para encenderlo.)

## 3. Qué falta decidir (dueño)

- Plazo de conservación de los contactos de empresas (sugerencia: 24 meses
  desde el último intercambio, luego se borran).
- Quién responde y desde qué correo (hoy: el correo público).
- Fecha de «Última actualización» de la política.

## 4. Cómo encender el formulario después de aprobar

1. PR con el texto aprobado en `src/lib/legal-content.ts` y, si cambia, la
   versión `LEAD_CONSENT_VERSION` de `src/lib/employers-page.ts`.
2. Workflow `direct-employers-tick`: `employer-leads-migrate-dry-run`, luego
   `employer-leads-migrate`.
3. Render → `EMPLOYER_LEADS_ENABLED=true`.
4. Revisar con `employer-leads-report` (no imprime datos personales); las
   filas completas se leen en Supabase.
