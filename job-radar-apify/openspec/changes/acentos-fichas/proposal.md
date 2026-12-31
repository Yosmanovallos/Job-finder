# Acentos en fichas

Convertir solo entidades españolas de texto en las descripciones de HiringRoom y al presentar fichas existentes. Conservar el escape HTML, los filtros, las URL y las fechas.

Verificar que el cuerpo, JobPosting y la metadescripción muestran los mismos acentos y que el marcado externo permanece inerte. Comprobar el panel React y ejecutar el PR gate. Para revertir, revertir el cambio de código. No se reescriben registros históricos.

## Control de memoria del sitemap

Compactar la copia de respaldo en bloques UTF-8 de 250 fragmentos. Publicar la copia solo tras completar el XML. Mantener el envío por entrada, el límite de 50.000 URL y la vigencia del respaldo. Validar con validate-sitemap-streaming sin modificar los límites de heap o RSS.
