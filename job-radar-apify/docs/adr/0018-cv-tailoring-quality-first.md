# ADR 0018 — CV adaptado: calidad primero, fuera de `main`

**Fecha:** 2026-12-24
**Estado:** en revisión. El dueño autorizó el trabajo el 2026-12-24; la elección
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

## Segunda etapa (2026-12-24 y 25): producto completo en la rama

El dueño pidió terminar el producto y dejó el plan a criterio del equipo. Esto
reemplaza los puntos 1, 3 y 5 de la decisión; los demás siguen.

- **El texto se escribe por trabajo, no de una vez.** Cada viñeta cita las
  líneas de donde sale y el modelo solo ve las de ese trabajo: así un dato no
  puede pasar de un empleo a otro, que era la causa principal de los inventos.
- **La verdad la decide el código primero.** Cifras, frecuencias, fechas,
  verbos, dueños, propósitos y palabras nuevas se comparan con la línea citada
  (`checks.ts`, `limits.ts`, `evidence.ts`, `verbs.ts`). Una palabra nueva solo
  sale si el verificador copia del CV la frase que la prueba y el código la
  encuentra. Lo que no pasa se repara dos veces como máximo; si no, vuelve la
  línea original.
- **Fechas, años, encabezado, primera frase y encaje los arma el código.**
- **El encaje se lee dos veces por separado y vale el más prudente.**
- **Cada paso se cuenta en vivo** (`src/cv-studio/`): la página, los archivos, los
  links, el pago y el guardado cifrado están en
  `docs/CV-ADAPTADO-RUNBOOK.md`. Nada se enciende sin `CV_STUDIO_ENABLED`.
- **Un solo modelo** (`qwen3.8-flash`) para escribir y revisar, con textos
  distintos para cada papel. Subir de modelo no quitó inventos; las reglas sí.

Medido en los 29 pares de ajuste, con IA real y dos lectores independientes que
no conocían las razones del diseño (tanda 30, `69f4a60`):

| | Tanda 26 | Tanda 28 | Tanda 30 |
|---|---|---|---|
| CV completos | 29/29 | 29/29 | 29/29 |
| Segundos, p50 / máx | — | 36 / 49 | 37 / 55 |
| Afirmaciones falsas (CV e informe) | 9 | 8 | 5 (2 en el CV, 3 en el informe) |
| Gana al original a ciegas | 21/29 | no vale: el exportador dañó palabras | 20, 9 empates, 0 pierde |
| Términos respaldados | — | — | 171/173 |
| Datos valiosos conservados | — | — | 198/198 |

- La meta de ganar 8 de cada 10 **no se cumple todavía** (69 %). Cinco de los
  nueve empates son personas a las que les falta lo central de la vacante.
- La versión siguiente corrige esas cinco afirmaciones con reglas y pruebas. Le
  falta otra lectura independiente y los 30 pares reservados.

Lo que se probó y se descartó, con su motivo:

- **Escribir con `qwen3.7-plus`**: no salió mejor, costó cerca de la mitad más y
  tardó unas tres veces más.
- **Un repaso final del CV entero por otro modelo**: sumaba 12 segundos y
  señalaba cosas ciertas.
- **Un repaso solo del informe**: en diez casos no encontró nada. En su lugar hay
  reglas: el volumen («alto volumen», «masiva») y las siglas necesitan prueba, y
  una nota que atribuye algo que el CV no dice no se muestra.

## Tercera etapa (2026-12-26): el CV se piensa entero

La lectura a ciegas de la tanda 36 bajó a 16 de 29: el texto era cierto, pero se
parecía demasiado al original. Se compararon cuatro direcciones sobre los mismos
15 casos y todas quedaron parejas (11 o 12 de 15), así que decidieron la verdad,
el tiempo y el costo:

- **Un paso más, `cv_compose`**, lee la vacante y el CV completos y propone
  titular, perfil y orden de las tareas. Corre a la vez que lo demás, con el
  mismo modelo (`qwen3.8-flash`).
- **Nada de lo que propone sale sin las dos revisiones de siempre.** Si una frase
  no pasa, queda la que ya estaba comprobada.
- **Un tercer lector, `cv_arbiter`**, repasa solo los puntos dudosos del informe.
- **La espera tiene techo.** A los 26 segundos no se empieza otra corrección y a
  los 53 no se espera a nadie: lo que falte queda con las palabras de la persona.
  (Hasta el banco 48 eran 48 segundos.)
- **La gramática que reescribe el código se limita a verbos conocidos.** Una
  frase de perfil mal armada se descarta en vez de arreglarse palabra por palabra.

Medido con IA real en personas nuevas, 25 por tanda y sin repetir ninguna:

| | banco 35 | banco 36 | banco 37 | banco 39 | banco 41 | banco 43 | banco 44 | banco 45 | banco 46 | banco 47 | banco 48 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Afirmaciones falsas en el CV | 3 | 0 | 1 | 1 (y 2 en el aviso) | 1 (y 3 en el aviso) | 3 | 5 (y 3 en el aviso) | 4 (y 3 en el aviso) | 0 (y 1 en el aviso) | 0 | 1 (y 1 en el aviso) |
| Gana al original a ciegas | 20 | 19 | 13 | 19 | 21 | 19 | 22 | 22 | 23 | 21 | 25 |
| Pierde | — | — | 0 | 0 | 0 | 0 | 1 | 0 | 0 | 0 | 0 |

- Hasta el banco 37 leía un solo juez por caso, y el mismo CV cambiaba de
  resultado entre lecturas. Desde el banco 39 leen tres y vale la mayoría.
- En el banco 39, de los 6 casos que no ganó, 5 son personas de otro oficio.
  Entre las que encajan ganó 19 de 20. La meta cuenta a todas.
- El banco 40 sirvió para medir el tiempo sin techo: hasta 90 segundos en una
  noche lenta del proveedor. Por eso cambió el orden del trabajo.

Después del banco 41 cambió esto, y se midió en el banco 43 (mediana 35 s, máximo 47 s):

- **Se escribe desde el principio.** `cv_compose` parte de la vacante y del CV
  mientras se comprueba el encaje, en partes: una arriba y una por trabajo.
- **Se escribe una sola vez.** El paso anterior solo completa lo que faltó.
- **La vacante se lee al pegar el link**, con su propio tope de gasto.
- **Se respeta el tiempo de la persona.** «Buscaba la falla» no pasa a «busqué».
- **Se quitó «Me postulo al cargo de…».** 18 de 18 lecturas lo sintieron suelto.
- **Cada requisito va en una sola lista del informe.**

Después del banco 43 cambió esto, y se midió en el banco 44:

- **En un CV corto (7 tareas o menos) el perfil no repite las tareas.** Las 75
  lecturas anotaron la repetición; lo que convence es la primera frase.
- **Lo que el titular anuncia no vuelve como etiqueta de una tarea.**
- **Un renglón de la vacante que la lectura se saltó también se compara.** Si
  nadie lo comparó, no se le dice a la persona que le falta.

En el banco 44 el perfil corto ganó 22 de 25, pero reescribir de más metió
errores («pacientes» por «internos», dos hechos unidos). Después cambió esto, y
se midió en el banco 45:

- **Última guarda (`strayed`).** Si una tarea reescrita trae un nombre que ni la
  persona ni la vacante dijeron, pierde un día o junta dos tiempos, vuelve la
  línea de la persona.
- **Una etapa no reemplaza el cargo.** El renglón con empresa y fechas manda.
- **Lo que hizo otra persona, o en lo que solo se ayudó, no cumple un requisito.**
- **Una respuesta ilegible del modelo no deja a nadie sin su CV.**

En el banco 45 (mediana 36 s, máximo 46 s) nadie prefirió el original y las 7
fallas fueron imprecisiones, casi todas del tiempo de un verbo. Después cambió
esto, y se midió en el banco 46 (mediana 32 s, máximo 48 s):

- **Cada tarea conserva el tiempo de la persona.** Lo que cuenta en presente en
  su trabajo actual no pasa a pasado, ni al revés. Si no se puede conservar con
  la frase nueva, vuelve su línea.
- **Un renglón de la persona no pierde partes.** Si de tres cosas solo quedó una,
  vuelve su línea.
- **El informe no contradice al CV.** Si el CV dice «cafetería», coincide.
- **Un perfil de una sola frase suma los estudios y las habilidades que la
  persona anotó**, y deja de repetir las empresas que están justo debajo.

En el banco 46 no hubo datos falsos en los CV. El aviso dijo que coincidía «toma
de pedidos» porque la persona atendía mesas. Los dos casos sin diferencia son
personas que no encajan. Después cambió esto, y se midió en los bancos 47 y 48:

- **El informe solo dice «coincide» de lo que el CV nombra.** Lo que se deduce de
  una tarea se muestra como algo por comparar.
- **Los niveles, las tildes y las costumbres quedan como los escribió la
  persona**: «básico», «algo de», «separaba».
- **Las líneas sueltas al final de un trabajo son de ese trabajo.**

El banco 47 (mediana 32 s, máximo 38 s) no tuvo datos falsos. En el 48 el
proveedor respondió un 27 % más lento (mediana 40 s, 4 de 25 en el techo), y un
solo caso concentró las 2 fallas: decía que faltaba «enseñanza de matemáticas»
a quien «dicta matemáticas», y anunciaba «preparación para el ICFES» por un
promedio. Después cambió esto, y **falta medirlo con IA real**:

- **El titular y el perfil no anuncian lo que el informe no da por cumplido.**
- **Un requisito citado solo con el cargo se compara**, no se da por faltante.
- **Una respuesta pegada se pide otra vez antes**, y el techo sube a 53 segundos.

## Piezas anteriores

- Se conserva la idea de quitar datos personales antes del modelo, el tope de
  gasto y la descarga en PDF y Word (reescrita aquí).
- Se descarta escribir viñeta por viñeta con preguntas a la persona, el extractor que pierde fechas de solo
  año y repite texto, el lector de requisitos (halló 2 o menos en 16 de 19
  vacantes de ajuste, todas inventadas) y las tarjetas con preguntas.

## Consecuencias

- El código de las ramas viejas no se fusiona. Se rescatan piezas sueltas.
- Contacto, documento, edad, estado civil y referencias no llegan al modelo.

## Reversión

Apagar: quitar `CV_STUDIO_ENABLED`. Quitar del todo: borrar `src/cv-tailor/`,
`src/cv-studio/`, `src/sections/CvStudio.tsx`, `src/payments/cv-pass.ts`,
`scripts/cv-quality/`, sus pruebas y las tablas `cvt_*`.
