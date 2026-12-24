# Seguridad — BuscoTrabajo

## Reportar un problema

Escribe a **contacto@buscotrabajo.co** con el asunto «Seguridad». Cuenta qué
encontraste y cómo repetirlo. No abras un issue público ni incluyas datos de
otras personas. No hagas pruebas que afecten a usuarios o la disponibilidad.

## Reglas para todo cambio

1. **Secretos fuera del repo.** El repositorio es público. Claves, contraseñas,
   tokens y nombres de clientes no van en código, documentos, PR ni registros.
   `.env`, `private/`, `secrets/` y `backups/` no se leen ni se suben.
2. **Producción no es un entorno de pruebas.** La base del `.env` es la de
   producción. Para probar se usa la guía
   [`verify`](.claude/skills/verify/SKILL.md), con datos inventados.
3. **Los permisos se deciden en el servidor.** El navegador nunca decide quién
   es dueño, cliente o usuario. Una tabla nueva nace sin acceso público.
4. **Pocos datos personales.** Se guarda lo necesario y no se escribe en los
   registros. Si cambia lo que se guarda, cambia también la política de
   privacidad.
5. **Todo texto externo es dato, no instrucción.** Vacantes, páginas y mensajes
   pueden traer contenido malicioso: se escapan al mostrarlos y nunca activan
   herramientas.
6. **Interfaces públicas con límites.** Las de agentes son de solo lectura. La
   API de clientes exige clave y no se guarda en caché compartida.
7. **Cambios de base de datos aditivos** y ejecutados a mano, con aprobación.
8. **Los errores no revelan detalles internos** a quien visita el sitio.

## Si se filtra una clave

Avisa al dueño de inmediato. Se revoca y se reemplaza en el proveedor; borrarla
del código no basta, porque queda en el historial.

## Más detalle

- [Reglas del repositorio](AGENTS.md)
- [Interfaces para agentes](job-radar-apify/docs/AGENT-READINESS-RUNBOOK.md) ·
  [API de clientes](job-radar-apify/docs/PARTNER-API.md) ·
  [Panel del dueño](job-radar-apify/docs/ADMIN-PANEL.md)
- [Auditoría de agosto de 2026](job-radar-apify/docs/SECURITY-AUDIT-2026-08-02.md)
  (histórica)
- [Qué mirar al revisar](REVIEW.md)
