# ADR 0018 — CV adaptado: calidad primero, fuera de `main`

**Fecha:** 2026-12-24
**Estado:** propuesto. El dueño autorizó el trabajo el 2026-12-24; la elección
de versión y modelo queda pendiente de su aprobación.

## Contexto

- El generador de CV anterior se retiró el 2026-10-18 y no se restaura. La
  frase «do not reintroduce it» de `AGENTS.md` se refiere a ese código.
- El intento siguiente (ramas `codex/resume-studio*`) no llegó a `main`. El
  dueño lo rechazó por diseño, flujo y calidad del texto.
- Los ADR 0015 y 0017 de esas ramas no están en `main`. El 0017 de `main` es la
  API de socios. Este documento no depende de ellos.

## Decisión

1. Se rehace en cinco fases, una por sesión y con aprobación entre fases:
   calidad del CV, links, diseños, flujo e integración.
2. Nada llega a `main`, producción ni Supabase hasta que todo esté completo y
   aprobado. Las vacantes siguen gratis y los scrapers no se tocan.
3. La Fase 1 es un módulo aislado, `src/cv-tailor/`, que ninguna ruta ni
   pantalla usa. Se mide con `scripts/cv-quality/` y un banco de CV inventados.
4. Regla de verdad: un hecho nuevo está prohibido; un hecho real del CV dicho
   con el término de la vacante es lo que se busca. Lo que falla se repara y, si
   no se puede, vuelve al texto original o sale, y queda anotado.
5. Se escribe el CV completo de una vez, no viñeta por viñeta. No se usa un
   puntaje de palabras para descartar texto.
6. Proveedor aprobado para CV reales: Qwen en la región de EE. UU. Con otros,
   solo CV inventados. Cambiarlo lo decide el dueño.
7. No se promete pasar filtros automáticos de selección en ningún texto.
8. No se descargan páginas de LinkedIn.

## Resultado de la Fase 1 (2026-12-24)

Diez pares reservados, una sola corrida, con los prompts congelados en `c776b5f`.
«Dato sin respaldo» es un hecho inventado, cambiado o movido de lugar, contado
por Claude leyendo cada CV, sin revisión de otra persona.

| | Actual | Plan + CV (flash) | Un solo paso (flash) | Plan + CV (plus) |
|---|---|---|---|---|
| Casi iguales al original | 4/10 | 0/10 | 0/10 | 0/10 |
| Términos respaldados | 62/66 | 65/66 | 66/66 | 66/66 |
| Datos valiosos conservados | 65/72 | 71/72 | 71/72 | 71/72 |
| CV con datos sin respaldo | 3/10 (3) | 6/10 (15) | 8/10 (10) | 5/10 (8) |
| Encaje bien juzgado | no lo da | 8/10 | 10/10 | 8/10 |
| Segundos, p50 / máx | 12 / 17 | 40 / 53 | 37 / 45 | 52 / 73 |

- **El criterio de cero datos inventados no se cumple en ninguna variante.** No
  se elige versión ni modelo, y la Fase 2 no empieza por este resultado.
- El juez automático prefirió la nueva 9 a 0, con 1 empate, también sin contacto
  ni fechas. Prefirió CV con datos sin respaldo: no sirve como prueba de verdad.
- Causas: palabras de la vacante que pasan al CV, datos movidos entre empleos o
  desde la lista de habilidades, ciudad de residencia usada como la del empleo,
  y años o frecuencias mal resumidos.
- La lista de requisitos sin respaldo se entrega aparte, pero marca como
  faltantes algunos que la persona sí tiene (H01 el título, H04 los años, H06 las
  pruebas). Se revisaron cinco pares; hay que corregirla.
- Los pares H01–H10 quedan gastados. Otra ronda necesita pares nuevos.
- El teléfono inventado del banco (`300 000 00 xx`) no lo reconoce la versión
  actual; uno real sí. No se cuenta como fallo suyo.
- `qwen3.8-max` y `qwen3.7-max` no están habilitados en la cuenta: sin probar.

## Recomendación y piezas anteriores

No aprobar ninguna versión todavía. Corregir las causas en código, escribir 10
pares reservados nuevos y medir otra vez.

- Se conserva la idea de quitar datos personales antes del modelo, el tope de
  gasto y la descarga en PDF y Word (reescrita aquí).
- Se descarta escribir viñeta por viñeta, el extractor que pierde fechas de solo
  año y repite texto, el lector de requisitos (halló 2 o menos en 16 de 19
  vacantes de ajuste, todas inventadas) y las tarjetas con preguntas.

## Consecuencias

- El código de las ramas viejas no se fusiona. Se rescatan piezas sueltas.
- Contacto, documento, edad, estado civil y referencias no llegan al modelo.

## Reversión

Borrar `src/cv-tailor/`, `scripts/cv-quality/` y sus pruebas. Nada más depende
de ellos.
