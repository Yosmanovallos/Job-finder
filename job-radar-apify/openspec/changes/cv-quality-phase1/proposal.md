# Calidad del CV adaptado (Fase 1)

**Estado:** en curso, fuera de `main`. Decisión: `docs/adr/0018-cv-tailoring-quality-first.md`.

## Qué

Demostrar, antes de construir pantallas, que el CV adaptado es bueno: cierto,
completo, con los términos de la vacante que el CV respalda y bien escrito.

## Cómo se mide

- Banco inventado en `tests/fixtures/cv-quality/`: 16 pares de ajuste y 10
  reservados, sin personas en común. Etiquetas hechas a mano antes de los prompts.
- `scripts/cv-quality/run.ts` corre la versión anterior (su código real, commit
  `4eef043`) y las nuevas. `score.ts` puntúa contra las etiquetas, no contra el
  verificador de la tubería.
- `verifier-eval.ts` mide el verificador solo; `judge.ts` compara a ciegas con
  otro modelo y el orden cambiado; `export.ts` y `read_back.py` comprueban que
  PDF y DOCX se lean completos y en orden con lectores independientes.
- La clave la usa solo `bridge.ts`, que inicia el dueño, con tope de gasto.

## Fuera de alcance

Links, diseños, pantallas, pagos, base de datos y producción.
