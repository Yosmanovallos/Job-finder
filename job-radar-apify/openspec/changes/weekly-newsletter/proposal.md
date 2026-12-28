# Proposal: `weekly-newsletter`

- **Estado:** implementado en `codex/weekly-newsletter`, desplegado el 2026-12-23 (PR #214).

## Por qué

Un correo semanal con vacantes nuevas hace volver a quien lo pide. Hoy el sitio no tiene
ningún permiso para enviarlo.

## Qué cambia

1. Casilla sin marcar en el registro con correo. La cuenta se crea igual sin marcarla.
2. Párrafo en la política de privacidad.
3. `scripts/newsletter.ts` y `newsletter.yml` (manual): `preview` muestra las vacantes,
   `check` solo lee y `draft` iguala los contactos de Resend y deja un **borrador** por país.

## Decisiones

- **Solo la casilla** (dueño, 2026-12-23): sin invitación tras entrar ni opción en la cuenta.
  Quien entra con Google o ya tenía cuenta no puede suscribirse por ahora.
- **Sin tabla nueva:** la aceptación (versión del texto y país) va en los datos del registro
  de Supabase y la fecha es la del registro. Llega aunque el correo se confirme en otro navegador.
- **La baja vive en Resend:** el código nunca vuelve a suscribir a un contacto existente.
- **El código no envía.** El dueño prueba y envía cada borrador en Resend.
- **Tope:** 1.000 contactos (plan gratis). Si se pasa, se detiene antes de escribir.

## Rollback

Revertir el commit quita la casilla. Los borradores se borran en Resend.
