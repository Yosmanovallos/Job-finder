# Cuota de avisos de Google

## Alcance
Aplicar tanto el límite móvil de 24 horas como el día del Pacífico.
Detener el lote al recibir HTTP 429 y señalizar fallos en GitHub Actions.
Conservar prioridades, elegibilidad y límite diario. No publicar las URL
de los candidatos ni los cuerpos de respuesta en los registros de error.

## Verificación y reversión
Usar test:job-seo con PostgreSQL desechable. En la primera ejecución real
revisar el presupuesto y el resumen de envíos. No reenviar lotes completos.
Revertir el cambio de código si se bloquean solicitudes válidas después del
reinicio de la cuota. No se necesitan migraciones.
