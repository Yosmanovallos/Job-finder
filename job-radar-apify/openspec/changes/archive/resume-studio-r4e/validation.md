# R4e — Validación: evaluación ATS con 20 vacantes reales

Fecha: 2026-11-29. Rama `codex/resume-studio-r4e` (apilada sobre R4d, PR #154).
Solo conteos: ningún texto del CV del propietario está en este archivo ni en el repo.

## Qué se evaluó

- **Vacantes:** 20 públicas y abiertas (`scripts/eval-data/ats-vacancies.json`).
  - Plataformas: Workday, Greenhouse, Ashby, Lever y SuccessFactors.
  - 14 familias de rol: QA, software, datos, diseño, producto, ventas, servicio al cliente, soporte técnico, marketing, RR. HH., contabilidad, cobranza, legal y ventas farmacéuticas.
  - Las 20 se leen por link.
- **Cohortes:**
  - A: el CV real del propietario × 20 vacantes. Se lee con el mismo parser de `/import` y no se commitea.
  - B: 12 CVs sintéticos del mismo oficio × su vacante, 15 pares.
  - Total: 35 adaptaciones por corrida.
- **Pasos ATS** (`src/lib/resume-tailor/ats-check.ts`):
  1. **Parseo:** el CV final se exporta a DOCX con el builder real y a PDF con la plantilla real, impresa por Chromium. Se lee de vuelta con el extractor de la app y se comprueban nombre, contacto, cargos, empresas, años, secciones en orden, habilidades, viñetas y que no haya palabras pegadas.
  2. **Palabras clave:** cada habilidad que la vacante pide y la persona tiene debe aparecer con el término exacto de la vacante. Lo que no tiene es hueco y nunca se escribe.
  3. **Filtros de descarte:** años, nivel de inglés y título. Se reportan, no se ocultan.
- **Calidad:**
  - 0 datos inventados (validador + marcadores).
  - 0 años atribuidos a otra área.
  - 0 frases copiadas de la vacante que el CV no dice.
  - 0 cambios que bajen el puntaje.
  - 0 resúmenes repetidos entre roles distintos.
  - Explicaciones en español.
- **Herramienta ATS online:** OpenResume (open-resume.com/resume-parser). Se verificó por las peticiones de red que procesa el PDF solo en el navegador; la única petición es `blob:`.

## Resultados por corrida (Qwen real, tope USD 3 por corrida)

| Corrida | Inventados | Bajan puntaje | Sin IA | Resúmenes repetidos | Copias exactas de viñetas | «Por qué» no en español | Fallas | USD |
|---|---|---|---|---|---|---|---|---|
| 1 | 0 | 1 | 1 | 2 | 36/36 | 17 | 2 | 0,048 |
| 2 | 0 | 1 | 1 | 1 | 4/15 | 0 | 3 | 0,056 |
| 3 | 0 | 0 | 0 | 0 | 8/16 | 0 | 0 (*) | 0,054 |
| 4 | 0 | 1 | 0 | 3 | 9/16 | 0 | 2 | 0,054 |
| 5 | 0 | 0 | 0 | 0 | 4/13 | 0 | 0 (*) | 0,051 |
| 6 | 0 | 0 | 1 | 0 | 13/17 (**) | 0 | 1 | 0,056 |
| 7 | 0 | 0 | 0 | 7 | 9/12 (**) | 0 | 1 | 0,057 |
| 8 | 0 | 0 | 0 | 0 | 11/17 (**) | 0 | 0 | 0,057 |
| **9** | **0** | **0** | **0** | **0** | — | **0** | **0** | 0,056 + juez 0,090 |

- (*) La revisión manual encontró problemas que los criterios automáticos no veían:
  - Corrida 3: «4 años … en soporte técnico» cuando el CV dice 4 años de pruebas.
  - Corrida 5: frases copiadas de la vacante («actionable insights», «service excellence», «fast-paced environment»).
  - Ambos se corrigieron con controles deterministas y se agregaron como criterio de la evaluación.
- (**) Desde la corrida 6 son en su mayoría la salida honesta: cuando la reescritura no puede mejorar sin copiar la vacante o sin bajar el puntaje, se sube la viñeta original sin cambios.

Corrida 9 (con juez automático), todo en verde:
- PDF 35/35 y DOCX 35/35 legibles.
- Palabras clave ciertas 54/54.
- Similitud máxima entre resúmenes de roles distintos: 0,46.
- Juez qwen3.8-flash (no es un modelo que redacta), de 0 a 2: fundamento 2,00 en todas las combinaciones; claridad 1,64; razón 1,12; relevancia 0,71. La relevancia baja corresponde a vacantes de otra área para el mismo CV, donde lo honesto es no adaptar.
- Puntaje: QA de Scotiabank 57 → 62, Data Analyst 53 → 58, Analytics Engineer 60 → 65; 7 pares con mejora.
- Revisión manual: 0 años mal atribuidos y 0 afirmaciones nuevas. Las únicas palabras fuera del CV son conectores.

## OpenResume: CV original frente a CV generado

- **CV original del propietario:** el campo «Job Title» queda vacío y empresa y fecha salen mezcladas en «Company».
- **CV generado por la app** (plantilla R4e, cargo y empresa en líneas separadas): cargo, empresa, fechas y viñetas correctos en las 3 experiencias.
- **Límite de la herramienta:** OpenResume asigna secciones solo con títulos en inglés, según su propia documentación. Con un CV en español no llena las secciones. Workday, SuccessFactors y Greenhouse sí leen español; para CVs en español el respaldo es el parseo propio de la evaluación.

## Arreglos de producto en R4e

1. **«✨ Que la IA lo redacte»** reescribe la viñeta que demuestra el requisito: la reemplaza, no la duplica.
   - Conserva herramientas y cifras.
   - No agrega herramientas.
   - No hace relaciones forzadas.
   - No copia frases del requisito.
2. **Ningún cambio** (viñeta, título o perfil) se ofrece si baja la compatibilidad; se usa la misma función de puntaje de la página.
3. **Perfil:**
   - Conserva el enfoque: cargo, tareas y requisitos.
   - Los años se atribuyen solo al área que dice el CV.
   - Una propuesta igual, o que solo recorta el perfil actual, cuenta como «sin cambios».
   - Si sale cortado, se reintenta una vez.
4. **Plantilla:** cargo y empresa en líneas separadas. Pegados, los parsers ATS los mezclaban.
5. **Juez:** marcó propuestas poco relevantes. Ahora un título recortado para otra área cuenta como «sin cambios», una viñeta debe tener relación real con el requisito (raíz de palabra no genérica) y se sugiere la experiencia que mejor demuestra el requisito.
6. **Falso positivo de «contenido activo» en PDFs corregido.** Bytes binarios de fuentes con «/JS» rechazaban PDFs sanos, también los que suben las personas. Los ataques reales siguen bloqueados.

## Lo que no se pudo cerrar

- **Juez automático:** el espacio de Alibaba del propietario responde 403 para qwen4-max y qwen3.8-max, y 404 para los demás. Desde la corrida 9 el juez es qwen3.8-flash (independiente de los redactores), complementado con revisión manual. Un juez más fuerte requiere habilitar qwen4-max en Model Studio, una acción del propietario.
- **Links:** Workable (vacante cerrada) y Jobvite (sin datos estructurados) caen correctamente a «pega el texto». Ashby no trae el nombre de la empresa.
- **Puntaje promedio:** sube poco (33 → 34). Es el resultado honesto: un CV de QA no debe ganar puntos en ventas, legal o RR. HH. Sube donde la experiencia aplica (Data Analyst 53 → 60, Analytics Engineer 60 → 65) y en los CVs sintéticos del mismo oficio (Paid Media 14 → 36).

## Gates

`npx tsc --noEmit` ✅ · `npm run build` ✅ · `npm run test:unit` ✅ · `npm run test:resume-studio` ✅ (54) · `npm run test:integration` ✅ · `scripts/eval-resume-tailor.ts` (mock adversarial 20×10) ✅ · `scripts/eval-resume-ats.ts` (mock) ✅
