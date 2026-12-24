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

## Consecuencias

- El código de las ramas viejas no se fusiona. Se rescatan piezas sueltas.
- Contacto, documento, edad, estado civil y referencias no llegan al modelo.

## Reversión

Borrar `src/cv-tailor/`, `scripts/cv-quality/` y sus pruebas. Nada más depende
de ellos.
