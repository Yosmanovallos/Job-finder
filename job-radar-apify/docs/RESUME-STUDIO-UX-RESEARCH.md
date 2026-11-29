# Resume Studio — investigación UX y replanteo del flujo (2026-11-29)

Pedido del dueño: «súper sencillo, un clic, todo automático, minimalista».
Este documento resume qué hacen los referentes, qué fallaba en el nuestro
(con datos) y qué se cambió. Nada de esto está en producción.

## 1. Referentes: pasos hasta el resultado

| Producto | Qué pide antes del resultado | Cómo muestra el resultado | Clics al CV adaptado |
|---|---|---|---|
| [Kickresume](https://www.kickresume.com/en/resume-tailoring/) | Subir CV + pegar vacante (o URL) + elegir modo (Conservador/Balanceado/Turbo) | CV reescrito + **informe** de qué cambió, por qué, y qué te falta de verdad | 3 |
| [Jobscan AI Optimize](https://www.jobscan.co/ai-optimize) | Subir CV + pegar texto de la vacante + elegir «AI Optimize» | Sugerencias en contexto, aceptar/rechazar **una por una**; el Match Rate sube en vivo | 3 + 1 por cambio |
| Extensiones de Chrome ([ResuPilot](https://chromewebstore.google.com/detail/resupilot/ficpijfkcnacocognibebnjmlfnpmgkj), [Reztune](https://chromewebstore.google.com/detail/reztune-one-click-ai-resu/jjipfblcecbbhojdiiineiejmpgghppi), [JobsUncle](https://chromewebstore.google.com/detail/dpnicfabpajheepcgfmedfcepldfnpma)) | CV base una sola vez; luego un botón sobre la vacante | PDF adaptado | 1 |
| Teal / Rezi ([comparativa](https://www.visualcv.com/blog/best-resume-tailoring-tools/)) | Vacante + «Scan» dentro de un editor | Palabras clave faltantes, el usuario edita | muchos (manual) |
| [Resume-Matcher](https://github.com/srbhr/resume-matcher) (open source) | CV maestro + vacante | Puntaje + palabras clave; ruta `/tailor` | 2 |

**Patrones que se repiten en los mejores**

1. La zona de subir/pegar ES la página (Kickresume pone «suelta tu CV aquí» como protagonista).
2. Un solo botón y un resultado completo; nada de tarjetas ni pasos intermedios.
3. Lo que falta va en un **informe para leer**, no en una tarea para el usuario.
4. «Nada inventado» como promesa explícita (Kickresume: «solo con lo que ya está en tu CV»).
5. El puntaje sube a la vista (Jobscan), pero solo como confirmación, no como protagonista.

**Modelos.** [ResumeForge-8b](https://huggingface.co/sriksven/ResumeForge-8b) (Qwen2.5‑7B afinado para adaptar CV) no publica evaluaciones: no reemplaza nuestro pipeline con validador. [resume-jd-matcher-mpnet](https://huggingface.co/dlepighe1/resume-jd-matcher-mpnet) solo puntúa afinidad. No hay un modelo «listo» que garantice no inventar; la garantía sigue siendo nuestro validador.

**Skills de UI.** [UI UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (reglas de estilo, tipografía, UX) y el `frontend-design` de [anthropics/skills](https://github.com/anthropics/skills). Instalarlos cambia la configuración del proyecto (`.claude/`): queda a decisión del dueño.

## 2. Qué fallaba en el nuestro (medido)

Evaluación en vivo `ats-live-auto-3` (35 adaptaciones, CV real + 20 vacantes):

- El «un clic» **casi no cambiaba nada**: 0–1 de 26 viñetas reescritas por vacante; el puntaje igual en 26 de 35.
- Los guardas (no inventar, no bajar el puntaje) descartaban casi todas las reescrituras: la persona veía su mismo CV.
- La pantalla de resultado tenía 6+ cosas a la vez (puntaje, aviso, ver cambios, editar a mano, tarjeta de preguntas, descargar), y al inicio 3 casillas de autorización.

## 3. Qué se cambió (R4f, rama `codex/resume-studio-r4f`)

1. **El clic ahora adapta de verdad, sin inventar:** nueva operación `order` (`relevanceOrder` en `src/resume-studio/ai/auto-tailor.ts`). En cada trabajo, las viñetas que cubren un requisito de la vacante (cobertura ≥ 0.3, el mismo umbral de «parcial» del puntaje) suben primero; en Habilidades, las que la vacante nombra van primero. Ni una palabra cambia. Simulación sobre las 20 vacantes: 10/20 con cambio visible (QA/Data/Backend: 9–20 viñetas reordenadas); en las no relacionadas no se mueve nada, porque no hay evidencia que subir.
2. **Pantalla de resultado con una sola acción:** el CV + «Descargar». Una frase de lo que pasó («Listo. Pusimos primero lo que pide la vacante…»). El puntaje solo aparece si subió. «Ver qué cambió» es un enlace discreto («Editar a mano» vive dentro); «Mejorar más (opcional)» solo aparece después de descargar.
3. **Autorización en una casilla** (antes tres): mismos textos y versión, registrados por propósito; «Guardar en mi cuenta» pasa al diálogo de Autorizaciones.
4. **Celular:** «Descargar» fijo encima de la barra inferior; sin el botón flotante de opiniones encima.
5. Arreglo: el nombre de empresa con código interno («1083 … S.A.S.») no se limpiaba (regex sin barras invertidas).

## 4. Flujo resultante

Entrar → marcar 1 casilla (solo la primera vez) → pegar link + subir CV → «Adaptar ahora» → CV adaptado → «Descargar».

## 5. Pendiente / decisiones del dueño

- **Autorización sin casilla** («al tocar Adaptar ahora autorizas…»): Ley 1581 admite conductas inequívocas, pero los datos van a un proveedor en EE. UU.; requiere revisión legal (D4).
- Traducir el CV al idioma de la vacante sería el siguiente cambio más visible (muchas vacantes están en español y el CV en inglés).
- Verificación visual compilada pendiente de reiniciar el servidor local.

## 6. Medición en vivo con Qwen (`ats-live-auto-5`, CV real × 20 vacantes, USD 0,02)

| | Antes (`auto-3`) | Ahora (`auto-5`) |
|---|---|---|
| Vacantes con cambio visible | 8/20 | 11/20 |
| Trabajos con nueva primera viñeta | 5 | 25 |
| Viñetas reescritas | 3 | 5 |
| Inventado / puntaje bajado | 0 / 0 | 0 / 0 |
| Lectura ATS (DOCX y PDF) | 20/20 | 20/20 |

El puntaje promedio no cambia (40 → 40): reordenar no agrega evidencia, solo la pone donde un reclutador la ve primero. En 17 de 20 el perfil quedaba igual (9 volvían como pregunta pese a `noAsk`); con el respaldo `summaryInVacancyOrder` (tus propias frases, primero la que responde a la vacante) 7 de esos 17 ya cambian (simulación sobre los datos guardados). El título sigue igual en 13.

## 7. Medición en vivo con el respaldo del perfil (`ats-live-auto-6`, USD 0,02)

| | auto-3 (antes) | auto-5 (orden) | auto-6 (orden + perfil) |
|---|---|---|---|
| Vacantes con cambio visible | 8/20 | 11/20 | **15/20** |
| Trabajos con nueva primera viñeta | 5 | 25 | 25 |
| Perfil adaptado | 7/20 | 3/20 | **10/20** |
| Inventado / puntaje bajado | 0 / 0 | 0 / 0 | 0 / 0 |
| Lectura ATS (DOCX y PDF) | 20/20 | 20/20 | 20/20 |

Verificado además en el servidor local del dueño con Qwen real (vacante Clara, Data Analyst): una casilla, «Adaptar ahora», resultado 53 % → 58 % con solo «Ver qué cambió» y «Descargar»; en celular, «Descargar» fijo sobre la barra inferior.
