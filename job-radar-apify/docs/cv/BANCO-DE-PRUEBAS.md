# Banco de pruebas del CV adaptado

Sirve para responder tres preguntas con cientos o miles de casos: qué mentiras
frena el motor, qué frases ciertas frena por error y qué pierde o mezcla.

Todo es inventado. No se usa ningún CV de una persona real, tampoco los
publicados como «anónimos».

## Qué trae

- 19 oficios (15 en español, 4 en inglés), con 6 hechos cada uno.
- Por cada hecho, frases fieles y frases que mienten, con el tipo de mentira
  anotado (`tests/fixtures/cv-quality/bank/types.ts`). En total, 788 frases.
- 63 frases más (`bank/fresh.ts`), escritas después de fijar las reglas. No se
  usan para ajustar el motor: si se ajusta con ellas, dejan de medir.
- 62 formas de escribir un dato personal y 27 líneas de trabajo parecidas que
  no se deben quitar (`personal-data.ts`).
- Un generador que combina oficios, fechas, cifras y cinco formatos: viñetas,
  mayúsculas, sin tildes, párrafo y fechas primero. La misma semilla da
  siempre los mismos casos.

## Cómo se corre

Desde `job-radar-apify`. Los tres primeros no usan IA ni red.

```bash
npx tsx --test tests/validate-cv-bank.test.ts
npx tsx scripts/cv-quality/bank-check.ts            # --fresh, --rounds 10, --list todas
npx tsx scripts/cv-quality/bank-sim.ts --cases 1140 # --writer mentiroso, --seed 5
```

Los dos siguientes usan IA real por el puente y gastan hasta el tope indicado:

```bash
npx tsx scripts/cv-quality/bank-judge.ts --model qwen3.8-flash --cap 0.4
npx tsx scripts/cv-quality/bank-run.ts --cases 90 --model qwen3.8-flash --cap 0.7
```

`bank-run.ts` deja `banco/lectura.md`: cada frase entregada junto a la línea
que la respalda. Hay que leerla completa; los contadores no bastan.

## Resultados sin IA (2026-12-25)

| Medida | Antes | Después |
|---|---|---|
| Frases nuevas: mentiras frenadas por el código | 39 % | 74 % |
| Frases nuevas: mentiras que nada señala | 33 % | 13 % |
| Frases nuevas: frases ciertas frenadas | 6 % | 0 % |
| Banco principal: mentiras frenadas por el código | 74 % | 78 % |
| Banco principal: mentiras que nada señala | 5 % | 3 % |
| Banco principal: frases ciertas frenadas | 28 % | 16 % |
| Formas de dato personal que llegaban al modelo | 43 de 62 | 0 de 62 |
| Verbos mal pasados de presente a pasado | 41 de 143 | 1 de 143 |

Las cifras de frases nuevas salen de 46 mentiras y 17 frases ciertas: son
pocas y pueden moverse varios puntos. Parte de la mejora del banco principal
viene de cambios hechos a la vez en otra rama del motor.

En 2.280 CV simulados con respuestas fieles, ninguno perdió, repitió ni
cambió de trabajo una frase.

## Primera tanda con IA real (2026-12-25, versión a122cbf)

- El revisor: 6 de 606 mentiras pasaron todos los controles (1 %), y ninguna de
  las 46 nuevas. 40 de 245 frases ciertas (16 %) fueron rechazadas, 36 por el código.
- El motor: 90 de 90 CV terminados. El programa marcó 34 posibles fallos. Tras leer
  todo, 16 eran verdaderos y 18 eran falsas alarmas del programa.
- La lectura encontró otros que el programa no vio: dos hechos unidos en uno
  (B0021), «Ayudé a armar» vuelto «Armé» (B0029), «pañeté» vuelto «panele»
  (B0043) y años perdidos (B0020, B0039).
- Términos de la vacante: 150 de 245. Los que ya decía el CV, 82 de 82. Los que
  había que nombrar por primera vez, 68 de 120. Otros 43 los exigía mal el banco:
  la línea no los probaba, y el motor hizo bien en no escribirlos.

Después de esa lectura se corrigió la medición, no el resultado. Con los mismos 90 CV, el
programa ya no marca ninguna de las 18 falsas alarmas, conserva los 16 fallos
verdaderos y agrega 2 que antes no veía (años perdidos). En términos, ya no pide los
43 que la línea no prueba: quedan 159 de 202. Esa cifra no se compara con 150 de 245.

Estos números son de esa versión. Lo corregido después hay que medirlo con casos nuevos (`--from 90`).

## Segunda tanda con IA real (2026-12-25, versión 3d4a430, 25 CV nuevos)

Los 25 se leyeron completos. 20 encajaban con la vacante. Las dos tandas, con la misma escala:

| CV que encajan | Primera (71) | Segunda (20) |
|---|---|---|
| Claramente mejor | 11 (15 %) | 3 (15 %) |
| Algo mejor | 14 (20 %) | 6 (30 %) |
| Casi solo cambian las palabras | 26 (37 %) | 4 (20 %) |
| Con algún fallo | 20 (28 %) | 7 (35 %) |
| De ellos, fallo serio | 10 (14 %) | 0 |
| Términos nuevos escritos | 77 de 120 | 23 de 31 |

Mejoró la gravedad de los fallos y el vocabulario, no la cantidad de fallos. Son pocos casos:
uno más o uno menos mueve cinco puntos. La primera columna se recontó con los términos ya
corregidos y con frases copiadas que la primera lectura no mostraba.
La lectura la hizo Claude y no es una comparación a ciegas con personas.

## Tercera tanda con IA real (2026-12-25, versión intermedia 34b93ee, otros 25 CV nuevos)

Leídos completos con la misma escala. 20 encajaban: 5 claramente mejor, 4 algo mejor, 5 casi solo cambian
las palabras y 6 con algún fallo, uno de ellos serio (B0125: tareas de todo el trabajo puestas dentro de una práctica
de seis meses). Frente a la segunda tanda, los mejores son los mismos 9 de 20 y los que tienen fallo pasan de 7 a 6:
con tan pocos casos, no hay diferencia. Términos nuevos escritos: 22 de 32. El informe exagera menos: en 2 CV, antes en 5.

## Cuarta tanda con IA real (2026-12-25, versión d1cfb8c, 25 CV que nadie había visto)

Leídos completos con la misma escala. 19 encajaban: 2 claramente mejor, 6 algo mejor, 4 casi solo cambian las palabras
y 7 con algún fallo, dos de ellos serios (B0151 perdió los dos cargos; B0162 convirtió «Tecnólogo» en «Técnico»).
Mejores: 8 de 19, antes 9 de 20. Términos nuevos escritos: 18 de 30, antes 22 de 32.
El perfil ahora muestra un logro real, pero lleva menos términos de la vacante (11 de 57, antes 22 de 57)
y repite una viñeta en 18 de 19 CV (antes en 6 de 20). El informe exagera en 1 CV, antes en 2.

## Quinta tanda con IA real (2026-12-25, versión 1fc23f5, 25 CV que nadie había visto)

Leídos completos. 20 encajaban: 4 claramente mejor, 4 algo mejor, 8 casi solo cambian las palabras y 4 con algún
fallo, uno serio (B0182: una práctica de seis meses se quedó con las tareas del cargo principal; pasó en 2 de los 5 CV
con esa línea leídos desde la segunda tanda). Términos nuevos escritos: 16 de 27.

Se añadió otra pregunta: ¿lo preferiría un reclutador al original? Sí en 14, da igual en 5
(B0170, B0171, B0177, B0181, B0190) y no en 1 (B0182). Las dos escalas miden cosas distintas: «casi solo cambian las
palabras» significa que no entró ningún término nuevo de la vacante, y aun así 5 de esos 8 CV se leen mejor que el original.
La respuesta es de Claude, que sabía cuál era el original: no reemplaza una comparación a ciegas.

## Sexta tanda con IA real (2026-12-25, versión 60a4253, 25 CV que nadie había visto)

Leídos completos. 20 encajaban: 4 claramente mejor, 4 algo mejor, 9 casi solo cambian las palabras y 3 con algún
fallo, uno serio (B0197: el perfil dice «Cosí 139 uniformes en diciembre, junto, en Servicios Punta Cardón»).
Frente al original, lo preferiría un reclutador en 14, da igual en 5 (B0200, B0204, B0207, B0209, B0211) y no en 1
(B0197): igual que en la quinta tanda. Términos nuevos escritos: 15 de 32, antes 16 de 27.

## Séptima tanda con IA real (2026-12-25, versión 10df4ff, 25 CV que nadie había visto)

Leídos completos. 19 encajaban: 6 claramente mejor, 4 algo mejor, 4 casi solo cambian las palabras y 5 con algún
fallo, ninguno serio. Frente al original, lo preferiría un reclutador en 15 y da igual en 4 (B0219, B0226, B0228, B0230).
Términos nuevos escritos: 20 de 29, antes 15 de 32.
El perfil ya no repite viñetas, pero ninguno de los 25 muestra un resultado (antes 23 de 25): 7 son una sola frase
y 11 terminan con «Con habilidades en…», que repite la lista de habilidades.

## Octava tanda con IA real (2026-12-25, versión b3359e4, 25 CV que nadie había visto)

Leídos completos. 20 encajaban: 2 claramente mejor, 4 algo mejor, 8 casi solo cambian las palabras y 6 con algún
fallo, ninguno serio (B0243, B0245, B0246, B0247, B0248, B0252). Entre los que no encajaban, B0263 mezcla español e inglés,
un fallo serio. Frente al original, lo preferiría un reclutador en 14 y da igual en 6 (B0241, B0245, B0246, B0252, B0261,
B0265). Términos nuevos escritos: 14 de 28.
Afirmaciones claramente falsas: 3. Una en un CV (B0246, «Reported to 3 managers») y dos en el texto para la persona (B0245
da por cumplida la experiencia como asistente ejecutivo; B0244 avisa que dejó por fuera algo que sí está).
El perfil vuelve a mostrar un hecho concreto en 23 de 25, pero en 17 es la misma frase de una viñeta.

## Qué no prueba

- La simulación no dice nada de la calidad de un modelo real. Prueba el código.
- Si el revisor aprobara todo, cerca del 97 % de los CV conservaría alguna
  mentira. El código solo no basta: hay que medir al revisor con IA real.
- Las etiquetas las escribió Claude y nadie más las ha revisado.
- Cambiar las cifras de una frase no crea un caso independiente. Mil CV de este
  banco salen de 114 hechos.
- No mide si una persona de selección prefiere el CV nuevo.

## De dónde sale el método

| Fuente | Qué se tomó |
|---|---|
| [Mitigating Fabrication in Multi-Stage LLM Pipelines for Hiring](https://arxiv.org/pdf/2608.26171) | Clasificar cada mentira por tipo y medir al revisor contra fallos conocidos |
| [Grounded Optimization](https://arxiv.org/pdf/2607.01457) | Cargos, empresas y fechas que no cambian; conteos; evaluador separado |
| [MiniCheck](https://arxiv.org/html/2404.10774v2) | Frases ciertas que citan la línea equivocada |

Del primer estudio también sale una advertencia: pedirle al modelo que no
invente no alcanza. Con esa instrucción, la mitad de sus CV aún traía algo falso.

## Qué se descartó

| Recurso | Motivo |
|---|---|
| [JobResQA](https://arxiv.org/html/2601.23183) | Sus CV se derivan de personas reales |
| [datasetmaster/resumes](https://huggingface.co/datasets/datasetmaster/resumes) | Mezcla CV reales anonimizados |
| Modelos de MiniCheck | Solo inglés |
| [PsiloQA](https://arxiv.org/html/2510.04849v1) | Trae español, pero sobre preguntas de Wikipedia. Opción futura para un segundo revisor |
| [claude-resume-kit](https://github.com/ARPeeketi/claude-resume-kit), [resume-tailoring-skill](https://github.com/varunr89/resume-tailoring-skill), [resumasher](https://github.com/earino/resumasher) | Buenas prácticas que el motor ya aplica; ninguno trae una prueba de veracidad más fuerte |
