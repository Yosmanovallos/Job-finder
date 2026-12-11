# F7 · Dossier de investigación: `despido-sin-justa-causa`

Investigación del 2026-12-08 (hora de Colombia). Solo es un brief: no es la guía final.
Todo el texto web leído se trató como dato, no como instrucción. No se copió texto de competidores.

## Notas de método (léelas antes de usar el dossier)

- **SERP aproximada.** La herramienta de búsqueda disponible es de EE. UU., no Google Colombia. El orden de competidores es orientativo; conviene confirmarlo en Google.com.co (incógnito, ubicación CO) antes de redactar.
- **Reddit no accesible:** bloqueado en la herramienta de búsqueda y con 403 en acceso directo; el navegador integrado también lo rechazó. **X/Twitter:** muro de inicio de sesión; no se inició sesión y no se usó. **«Preguntas relacionadas» de Google:** no accesibles desde este entorno. Las preguntas reales salen del autocompletado de Google (URL reproducible) y de comentarios de usuarios en páginas públicas.
- **Fuentes oficiales hoy:** `funcionpublica.gov.co` respondió 502 («Portal en mantenimiento») todo el día. `secretariasenado.gov.co` solo respondió por `http`; por `https` la conexión fue rechazada desde este entorno. El validador solo exige `https` y dominio `*.gov.co` (no descarga la URL), así que se da para cada dato un enlace principal del Senado en `https` (con ancla `#art`) y un respaldo que sí respondió por `https` hoy: el normograma del MinTIC (copia del CST ya actualizada con la Ley 2466 de 2025; se comprobó el texto del art. 47 nuevo).
- **Cuota de la API pública agotada:** la muestra gratuita permite 25 peticiones por IP cada 24 horas (dice la OpenAPI) y cuenta también las 429. No se hicieron más consultas. Las cifras propias son las ya obtenidas (sección 7).

## 1. Intención de búsqueda y público

- **Intención:** informativa-transaccional. La persona ya fue despedida (o teme serlo) y quiere saber **cuánto le deben**, **si el despido fue legal** y **qué hacer ahora**. El autocompletado lo confirma: «me despidieron sin justa causa que hago», «… como se calcula», «… menos de un año», «… calculadora».
- **Público:** trabajadores con contrato laboral en Colombia (sobre todo término indefinido, salario de 1 a 4 SMMLV), de 20 a 50 años, en móvil. Segundo público: personas en estabilidad reforzada (embarazo, salud, prepensión, sindicato) que necesitan saber si el despido es ineficaz. Tercer público: pequeños empleadores que quieren despedir sin errores (el debido proceso cambió en 2025).
- **Momento del usuario:** acaba de recibir la carta. Necesita una respuesta corta arriba (fórmula y ejemplo), luego pasos y plazos. Conecta con la necesidad siguiente: buscar empleo (dato propio de BuscoTrabajo).
- **YMYL:** sí (dinero y derechos laborales). Ver sección 10.

## 2. Palabras clave

Volumen: **sin dato** (no se midió; las herramientas de volumen del propietario están en Chrome Browser 2 y no se usaron en esta investigación).

- **Principal:** despido sin justa causa (variante de cola: «indemnización por despido sin justa causa»).
- **Secundarias** (todas aparecen en el autocompletado de Google, hl=es, gl=co, consultado 2026-12-08):
  1. indemnización por despido sin justa causa en contrato a término indefinido
  2. indemnización por despido sin justa causa en contrato a término fijo
  3. indemnización por despido sin justa causa en contrato por obra o labor
  4. indemnización por despido sin justa causa como se calcula
  5. indemnización … contrato a término indefinido menos de un año
  6. me despidieron sin justa causa que hago
  7. despido sin justa causa código sustantivo del trabajo / artículo 64
  8. justas causas de despido (art. 62)
- **Semánticas:** terminación unilateral, justa causa comprobada, artículo 64 CST, 10 salarios mínimos, fracción de año, lucro cesante, despido indirecto, renuncia motivada, estabilidad laboral reforzada, fuero de maternidad, fuero de salud, prepensionado, fuero sindical, descargos, debido proceso disciplinario, Ley 2466 de 2025, inspector de trabajo, conciliación laboral, prescripción de 3 años, liquidación, art. 65 indemnización moratoria.

## 3. Análisis de competidores

Consulta base: «indemnización por despido sin justa causa Colombia 2026 cómo se calcula». Se excluyeron gov, Wikipedia y redes. Palabras: conteo del cuerpo del artículo (para medios, conteo de párrafos de más de 12 palabras), aproximado.

| # | URL | H2 principales | Palabras aprox. | Puntuación /40 (prof./formato/SEO/UX) | Hueco principal |
|---|---|---|---|---|---|
| 1 | https://www.gerencie.com/indemnizacion-en-el-contrato-a-termino-indefinido.html | De cuántos días es; El primer año no se prorratea; Cómo se liquida paso a paso; Régimen de quienes tenían 10 años; Qué salario se toma; Calculadora; Preguntas frecuentes | ~1.760 | 33 (9/8/9/7) | Solo cubre el contrato indefinido. No trata justas causas, estabilidad reforzada, debido proceso nuevo ni dónde reclamar. Sin dato de mercado. |
| 2 | https://www.magneto365.com/co/blog/despido-sin-justa-causa-indemnizacion | Tabla rápida; Cómo se calcula; Tabla de indemnización; Pasos para solicitar; Ejemplo con salario mínimo 2026; Requisitos legales; Errores comunes; Si te niegan la liquidación; Preguntas frecuentes | ~2.080 | 28 (7/8/8/5) | Mucho texto repetido y tablas duplicadas. Fijo y obra o labor solo enlazados. No cita la Ley 2466 (art. 115) ni la prescripción. Fuentes no enlazadas a normas. |
| 3 | https://runahr.com/co/recursos/salario/indemnizacion/ | Qué es; Diferencia con liquidación; Cuándo corresponde; Quién tiene derecho; Cuándo debe pagarse; Cómo se calcula; Papel de RR. HH. | ~2.790 (con relleno) | 20 (5/5/7/3) | Orientado a empresas. FAQ genéricas («aguinaldo», «cultura organizacional») que no aplican en Colombia. Sin ejemplos útiles. |
| 4 | https://www.portafolio.co/economia/empleo/indemnizacion-por-despido-sin-justa-causa-en-2026-asi-se-calcula-segun-salario-contrato-y-antigueedad-laboral-492142 | Cómo se calcula en indefinido; Ejemplo práctico; Término fijo; Salario base; Diferencia con liquidación | ~350 de cuerpo (más enlaces internos) | 18 (4/5/6/3) | Nota corta de medio. Un solo ejemplo, sin ≥10 SMMLV ni obra o labor ni qué hacer. |
| 5 | https://www.infobae.com/colombia/2026/04/15/indemnizacion-por-despido-sin-justa-causa-en-2026-cuanto-pagan-a-trabajadores-con-contrato-indefinido-en-colombia/ | Sin H2 de contenido (la página solo tiene H2 de otras noticias) | ~1.120 | 16 (5/3/5/3) | Sin estructura, mucha publicidad, solo indefinido. |

**Patrones:** todos explican la tabla del art. 64 para indefinido; casi ninguno trae **ejemplo con ≥10 SMMLV**, **fijo con el tope de 4 años** de la reforma, **obra o labor con el mínimo de 15 días**, ni **la ineficacia del despido** en estabilidad reforzada. Ninguno trata el **nuevo procedimiento disciplinario (art. 115 CST, Ley 2466 de 2025)**. Ninguno da **plazos de reclamación** con la norma (3 años; interrupción con reclamo escrito). Ninguno aporta dato propio.

## 4. Huecos y ángulo único (ganancia de información)

**Ángulo:** «Te despidieron: revisa en 5 minutos si fue legal, cuánto te deben y cómo reclamarlo», con la norma vigente a diciembre de 2026 y cuatro ejemplos resueltos.

Ganancia de información concreta:

1. **Los cuatro cálculos en un solo lugar**: indefinido < 10 SMMLV con fracción, indefinido ≥ 10 SMMLV, término fijo y obra o labor (mínimo 15 días), con la cifra del umbral 2026: 10 × $1.750.905 = **$17.509.050**.
2. **El primer año no se prorratea** (el texto dice «tiempo de servicio no mayor de un año»: 30 días aunque hayas trabajado 3 meses). Respuesta directa a la búsqueda «menos de un año».
3. **Reforma laboral 2025 explicada sin mitos**: la Ley 2466 **no cambió** el art. 64 (la tabla sigue igual) pero **sí** cambió el debido proceso disciplinario (art. 115: 7 pasos, mínimo 5 días para defenderse), los contratos fijos (tope de 4 años, art. 46) y la prescripción (art. 488: 3 años desde que la obligación es exigible). Varios medios afirmaron en 2025 que la indemnización subiría; el texto final no lo hizo.
4. **Estabilidad reforzada con consecuencias concretas**: embarazo (despido sin permiso del inspector → 60 días adicionales, art. 239), salud (180 días, Ley 361 art. 26 y SU-049/17), prepensión (3 años, SU-003/18), fuero sindical (calificación judicial previa, art. 405).
5. **Ruta de reclamación con plazos**: carta de reclamo escrita (interrumpe la prescripción una vez, art. 489), conciliación gratuita ante inspector de trabajo (Ley 2220 de 2022 arts. 8 y 13), qué **no** puede hacer el inspector (declarar derechos, art. 486), y la demanda.
6. **Dato propio**: cuántas vacantes nuevas aparecen por semana y el salario publicado típico, para dimensionar el ejemplo y la búsqueda de empleo.

**Cajas/tablas deseables** (hoy no admitidas por el validador; proponer cuando se habiliten):
- Caja resumen arriba: «¿Cuánto me deben? 3 preguntas: tipo de contrato, salario frente a $17.509.050, tiempo trabajado».
- Tabla de días por tipo de contrato (4 filas).
- Tabla de estabilidad reforzada: quién, qué protege, consecuencia, norma.
- Mientras tanto: listas con negrita y un ejemplo por H3.

## 5. Preguntas reales de usuarios (con URL de origen)

Autocompletado de Google (hl=es, gl=co), consultado 2026-12-08. URL base reproducible: `https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=<consulta>`.

1. «me despidieron sin justa causa que hago» — https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=me%20despidieron%20sin%20justa%20causa
2. «indemnización por despido sin justa causa en contrato a término indefinido menos de un año» — https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=indemnizacion%20por%20despido%20sin%20justa%20causa
3. «indemnización por despido sin justa causa en contrato por obra o labor» — misma URL que la 2
4. «indemnización por despido sin justa causa en contrato a término fijo» — misma URL que la 2
5. «indemnización por despido sin justa causa como se calcula» — misma URL que la 2
6. «despido sin justa causa ejemplos» — https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=despido%20sin%20justa%20causa

Comentarios de usuarios (preguntas reales, parafraseadas) en Gerencie, https://www.gerencie.com/indemnizacion-en-el-contrato-a-termino-indefinido.html (leídos 2026-12-08):

7. Me terminaron el contrato indefinido sin justa causa y cuando pregunto por qué me dicen que no tienen que darme explicaciones. ¿Es legal? (Respuesta en la guía: art. 62 parágrafo y art. 66 obligan a decir la causal en el momento; si no hay justa causa, se debe la indemnización.)
8. Tengo una enfermedad crónica y me despidieron sin justa causa estando enfermo. ¿Qué hago? (Estabilidad ocupacional reforzada.)
9. Me contrataron verbalmente por un año y me despidieron a las siete semanas sin pagar indemnización. ¿Me deben algo? (Contrato verbal = indefinido; periodo de prueba exige escrito: enlazar `/guias/periodo-de-prueba`.)

Comentarios en https://www.gerencie.com/renuncia-del-trabajador.html (leídos 2026-12-08), útiles para la sección de despido indirecto:

10. Presenté renuncia con fecha futura y el empleador me dijo que me fuera de una vez. ¿Puede hacerlo? (Si te sacan antes de la fecha de tu renuncia, eso es un despido.)
11. Mi jefa me grita y me ignora; me dicen que espere a que me echen para cobrar la indemnización. ¿Qué hago? (Acoso laboral / renuncia motivada; inspector de trabajo.)

## 6. Hechos verificados

Formato: afirmación — cifra — fuente oficial (URL exacta) — consultado 2026-12-08.
Enlaces del Senado: texto leído por `http`; se da la forma `https` que exige el validador. Respaldo `https` verificado hoy: normograma MinTIC del CST, `https://normograma.mintic.gov.co/mintic/compilacion/docs/codigo_sustantivo_trabajo.htm#<art>`.

**Justas causas y forma del despido**

- Las justas causas del empleador son 15 numerales (engaño con certificados falsos, violencia, daño intencional, acto inmoral o delictuoso, violación grave de obligaciones, detención preventiva > 30 días, revelar secretos, rendimiento deficiente, inejecución sistemática, vicio, renuencia a medidas preventivas, ineptitud, pensión reconocida, enfermedad no profesional que no se cure en 180 días) — art. 62 lit. A, num. 1-15 (texto del Decreto 2351 de 1965, art. 7) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#62 — consultado 2026-12-08.
- Para los numerales 9 a 15 del art. 62 el empleador debe avisar con **no menos de 15 días** — mismo art. 62 — misma URL — consultado 2026-12-08.
- Justas causas del trabajador (8 numerales, art. 62 lit. B) — base del despido indirecto — misma URL — consultado 2026-12-08.
- Quien termina el contrato debe decir la causal **en el momento**; después no puede alegar otra — art. 62 parágrafo y art. 66 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#66 — consultado 2026-12-08.
- Causales de terminación del contrato (incluye mutuo consentimiento, expiración del plazo, terminación de la obra, decisión unilateral) — art. 61 (subrogado por Ley 50 de 1990 art. 5) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#61 — consultado 2026-12-08.

**Indemnización (art. 64, modificado por Ley 789 de 2002 art. 28; la Ley 2466 de 2025 no lo modificó)**

- Término fijo: salarios del tiempo que falte para el plazo pactado — art. 64 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#64 — consultado 2026-12-08.
- Obra o labor: lapso que falte de la obra, **mínimo 15 días** — art. 64 — misma URL.
- Indefinido, salario **< 10 SMMLV**: **30 días** si el servicio no es mayor de un año; **+20 días** por cada año siguiente y proporcional por fracción — art. 64 lit. a — misma URL.
- Indefinido, salario **≥ 10 SMMLV**: **20 días** el primer año; **+15 días** por cada año siguiente y proporcional por fracción — art. 64 lit. b — misma URL.
- Parágrafo transitorio: quien tenía **10 o más años** de servicio continuo al entrar en vigencia la Ley 789 conserva la tabla de la Ley 50 de 1990 (art. 6, lit. b-d) — art. 64 parágrafo transitorio — misma URL.
- La Ley 2466 de 2025 no modifica el art. 64 (revisión de todos los «Modifíquese el artículo … del CST»; tampoco 249 ni 306) — documento interno `f5-fuentes-calculadoras.md` (2026-11-18) y relectura del texto de la ley hoy — https://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html — consultado 2026-12-08.
- Ley 2466 de 2025: 25 de junio de 2025, Diario Oficial No. 53.160; rige desde su promulgación (art. 70) — https://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html — consultado 2026-12-08. Respaldo: https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_2466_2025.htm
- SMMLV 2026: **$1.750.905** (Decreto 1469 de 2025, D.O. 53.350; mismo valor en el Decreto 159 de 2026) — https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_1469_2025.htm — consultado 2026-12-08 (cifra encontrada en el texto). Umbral de 10 SMMLV 2026: **$17.509.050** (cálculo).

**Contratos (Ley 2466 de 2025, cambia el contexto del ejemplo de término fijo)**

- Término fijo: **máximo 4 años**, por escrito; si no cumple, se entiende indefinido desde el inicio; prórroga automática si nadie avisa **30 días** antes — art. 46 (modificado por Ley 2466 art. 6) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#46 — consultado 2026-12-08.
- Obra o labor: por escrito, con la obra descrita de forma precisa; si no, o si el trabajador sigue después de la obra, es indefinido — art. 46 num. 2 — misma URL.

**Debido proceso disciplinario (nuevo, Ley 2466 de 2025 art. 7, CST art. 115)**

- Siete pasos mínimos: comunicación formal de apertura; hechos por escrito; traslado de todas las pruebas; término para defenderse **no inferior a 5 días**; decisión motivada; sanción proporcional; posibilidad de impugnar — art. 115 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr003.html#115 — consultado 2026-12-08.
- Principios: dignidad, presunción de inocencia, in dubio pro disciplinado, proporcionalidad, defensa, contradicción, non bis in idem — misma norma.
- El empleador debía actualizar el Reglamento Interno de Trabajo **dentro de los 12 meses** siguientes a la vigencia de la ley — art. 115 parágrafo 4 — misma URL.
- **No aplica** a trabajadores del hogar ni a micro y pequeñas empresas de **menos de 10 trabajadores**: solo deben escuchar antes al trabajador — art. 115 parágrafo 6 — misma URL.
- El trabajador sindicalizado puede estar acompañado por 1 o 2 representantes del sindicato; el aparte «que sean trabajadores de la empresa» aparece **tachado como INEXEQUIBLE** en la compilación del Senado — art. 115 parágrafo 2 — misma URL. Número y fecha de la sentencia: ver NO CONFIRMADOS.
- Nota de redacción: el art. 115 regula **sanciones disciplinarias**. Si el procedimiento aplica también al **despido** con justa causa es materia de interpretación judicial; no afirmarlo como regla (ver riesgos).

**Estabilidad reforzada**

- Embarazo/lactancia: no se puede despedir sin autorización previa del Ministerio del Trabajo que avale una justa causa; se presume el despido por embarazo dentro del embarazo y las **18 semanas** posteriores al parto; sin autorización, indemnización adicional de **60 días** de trabajo, además de lo demás — art. 239 (modificado por Ley 1822 de 2017 y Ley 2141 de 2021) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr008.html#239 — consultado 2026-12-08.
- La protección se extiende al trabajador cuya cónyuge o compañera está embarazada o dentro de las 18 semanas posteriores al parto y no tiene empleo formal (aviso al empleador y declaración; un mes para la prueba) — art. 239 num. 5 y art. 240 — misma URL.
- El permiso lo da el inspector de trabajo (o el alcalde donde no lo haya) y solo con base en las justas causas de los arts. 62 y 63, oyendo antes a la trabajadora — art. 240 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr008.html#240 — consultado 2026-12-08.
- No produce efecto el despido comunicado durante la licencia de maternidad o licencia por enfermedad del embarazo o parto — art. 241 — misma página, `#241`.
- Si el empleador **no conocía** el embarazo, no procede la protección de estabilidad reforzada (ni reintegro ni pago de licencia por esa vía); si lo conocía, el despido sin permiso es ineficaz — Corte Constitucional, SU-075 de 2018 — https://www.corteconstitucional.gov.co/relatoria/2018/SU075-18.htm — consultado 2026-12-08 (frase verificada con búsqueda literal en el texto: «Cuando el empleador no conoce el estado de gestación de la trabajadora, con independencia de que se haya aducido una justa causa, no hay lugar a la protección derivada de la estabilidad laboral reforzada»).
- Salud/discapacidad: nadie puede ser despedido por razón de su discapacidad sin autorización de la oficina de Trabajo; si ocurre, indemnización de **180 días** de salario, además de las demás — Ley 361 de 1997 art. 26 — https://www.secretariasenado.gov.co/senado/basedoc/ley_0361_1997.html#26 — consultado 2026-12-08. Respaldo: https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_0361_1997.htm
- La estabilidad ocupacional reforzada protege a quien tiene una afectación de salud que le impide o dificulta sustancialmente trabajar, **con independencia de si tiene calificación** de pérdida de capacidad; se extiende a contratos de prestación de servicios; la violación da lugar a la indemnización de 180 días — Corte Constitucional, SU-049 de 2017 (frase del texto verificada con búsqueda literal) — https://www.corteconstitucional.gov.co/relatoria/2017/SU049-17.htm — consultado 2026-12-08.
- Prepensionados: personas vinculadas «al sector público o privado» a las que les faltan **3 años o menos** para cumplir edad y semanas; si solo falta la edad (semanas completas), no hay fuero — Corte Constitucional, SU-003 de 2018 (frases verificadas con búsqueda literal; el caso concreto era un cargo público de libre nombramiento) — https://www.corteconstitucional.gov.co/relatoria/2018/SU003-18.htm — consultado 2026-12-08.
- Fuero sindical: garantía de no ser despedido, desmejorado ni trasladado **sin justa causa previamente calificada por el juez del trabajo** — art. 405; amparados: fundadores (hasta 2 meses tras la inscripción, máx. 6), junta directiva (mandato + 6 meses), etc. — art. 406 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr013.html#405 — consultado 2026-12-08.
- Ley 2466 de 2025 añadió prohibiciones al empleador: despedir o presionar la renuncia por razones religiosas, políticas, raciales o étnicas (num. 13) y por **enfermedad o afectaciones a la salud mental** (num. 15) — CST art. 59 (adicionado por Ley 2466 art. 17) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#59 — consultado 2026-12-08.

**Pago, plazos y reclamación**

- Si al terminar el contrato no se pagan salarios y prestaciones: un día de salario por cada día de retardo hasta **24 meses**; desde el mes 25, intereses moratorios (para quien gana más de 1 SMMLV); para quien gana 1 SMMLV o menos sigue el texto original sin tope — art. 65 (modificado por Ley 789 art. 29) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#65 — consultado 2026-12-08. **Ya lo cubre `/guias/liquidacion-del-contrato`: enlazar, no repetir.**
- Al despedir sin justa causa, el empleador debe informar por escrito dentro de los **60 días** siguientes el estado de pago de seguridad social y parafiscales de los últimos **3 meses**; si no demuestra el pago, «la terminación del contrato no producirá efecto» — art. 65 parágrafo 1 — misma URL. (Ya mencionado en liquidación; aquí solo enlazar o tratar desde el ángulo «despido ineficaz».)
- Prescripción: **3 años** desde que la obligación es exigible — art. 488 (modificado por Ley 2466 art. 62) — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr016.html#488 — consultado 2026-12-08.
- El reclamo escrito del trabajador, recibido por el empleador, sobre un derecho determinado **interrumpe la prescripción una sola vez** — art. 489 — misma página, `#489`.
- Los inspectores de trabajo **no pueden declarar derechos individuales ni definir controversias** de competencia de los jueces, pero sí actuar como **conciliadores** — art. 486 num. 1 — https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr016.html#486 — consultado 2026-12-08.
- La conciliación extrajudicial laboral puede hacerse ante jueces laborales, **inspectores de trabajo**, Defensoría del Pueblo y Ministerio Público; a falta de ellos, personeros y jueces civiles o promiscuos municipales — Ley 2220 de 2022 art. 13 — https://www.secretariasenado.gov.co/senado/basedoc/ley_2220_2022.html#13 — consultado 2026-12-08. Respaldo: https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_2220_2022.htm
- La conciliación ante servidores públicos facultados, centros de entidades públicas y consultorios jurídicos es **gratuita**; los consultorios no atienden cuantías de más de **50 SMMLV** — Ley 2220 de 2022 art. 8 — https://www.secretariasenado.gov.co/senado/basedoc/ley_2220_2022.html#8 — consultado 2026-12-08.
- En lo laboral solo se concilia si no se afectan derechos ciertos e indiscutibles — Ley 2220 de 2022 art. 7 (asuntos conciliables) — https://www.secretariasenado.gov.co/senado/basedoc/ley_2220_2022.html#7 — consultado 2026-12-08.

### NO CONFIRMADOS (no publicar como hecho)

- Número y fecha de la(s) sentencia(s) que declararon inexequibles apartes de la Ley 2466 (art. 115 par. 2; art. 59 num. 10). La compilación del Senado los marca como inexequibles, pero las notas no se descargan en el HTML y no se encontró el comunicado.
- Si el procedimiento del art. 115 es obligatorio antes de un **despido** con justa causa (no solo de una sanción). Hay jurisprudencia de la Corte Constitucional y de la Corte Suprema sobre el tema con criterios que pueden diferir; no se verificó cuál prevalece a diciembre de 2026.
- Criterios de la **Corte Suprema (Sala Laboral)** sobre estabilidad por salud y prepensión, que pueden ser distintos de los de la Corte Constitucional. Riesgo: no presentar las SU como única regla.
- SMMLV 2027: aún no decretado a la fecha de corte. No dar el umbral de 10 SMMLV para 2027.
- Canal digital vigente del Ministerio del Trabajo para pedir audiencia de conciliación (URL exacta del trámite). No verificado hoy.
- Si el art. 64 parágrafo transitorio aún aplica a alguien (requiere 10 años antes de 2002-2003 en el mismo empleador): sí puede aplicar, pero no hay dato oficial de cuántos casos.

## 7. Datos propios de BuscoTrabajo

Hora de las consultas: 2026-12-09 ~00:51 UTC = **2026-12-08 ~19:51 hora de Colombia**. Corte: **2026-12-08**.

| Dato | URL exacta | Total | Corte | Uso propuesto |
|---|---|---|---|---|
| Vacantes activas en Colombia | https://buscotrabajo.co/api/v1/jobs?country=CO&limit=1 | 34.982 | 2026-12-08 | Contexto del mercado al que vuelve quien fue despedido. |
| Vacantes publicadas en los últimos 7 días | https://buscotrabajo.co/api/v1/jobs?country=CO&limit=1&freshness=7d | 6.335 (≈18 % del total) | 2026-12-08 | «Cada semana aparecen unas 6.300 vacantes nuevas»: argumento para empezar a buscar de inmediato mientras reclamas. |
| Vacantes con «abogado» en título, empresa o ubicación | https://buscotrabajo.co/api/v1/jobs?country=CO&limit=1&search=abogado | 496 | 2026-12-08 | Opcional. `search` busca en título, empresa y ubicación y **sobrestima** (cuenta, p. ej., empresas con «abogados» en el nombre). Mejor no usar en el cuerpo. |
| Salario publicado típico (mediana) | https://buscotrabajo.co/informes/empleo-colombia-2026-12 | $2.250.001; la mitad entre $1.750.905 y $3.250.001; solo 19,4 % de 33.845 vacantes publica salario | 2026-12-04 (edición congelada) | Base del ejemplo principal de cálculo (salario ≈ $2.250.000): muestra que la gran mayoría está por debajo del umbral de 10 SMMLV. |

Descartados: `search=nomina` y `search=recursos humanos` devolvieron exactamente 650 los dos (probable artefacto): **NO CONFIRMADO, no usar**.

## 8. Esquema ganador

- **H1 (`titulo`):** Despido sin justa causa en Colombia: indemnización, cálculo y cómo reclamar
- **`titulo_seo`:** `Despido sin justa causa: indemnización y cálculo` (48 caracteres; con « | BuscoTrabajo» serían 63, así que el validador usará `titulo_seo` solo).
- **Meta descripción (`descripcion`):** `Cuánto te deben si te despiden sin justa causa en Colombia: cálculo por tipo de contrato y salario, estabilidad reforzada y dónde reclamar en 2026.` (147 caracteres).
- **Fragmento destacado objetivo:** párrafo-definición de 40-50 palabras bajo el primer H2 («Despido sin justa causa es…» + «el empleador te debe una indemnización que depende de…») y lista numerada de la fórmula del indefinido (30 días + 20 por año + fracción). Segundo objetivo: lista «Qué hacer si te despidieron» (5 pasos).
- **Extensión objetivo:** 1.600-1.900 palabras útiles (competidor fuerte ~1.760; Magneto ~2.080 con relleno).

Estructura:

1. Intro (≈90 palabras): situación, promesa, aviso de que no sustituye asesoría.
2. `## Qué es un despido sin justa causa` (≈150): definición; deber de decir la causal en el momento (art. 62 par., art. 66); diferencia con terminación por plazo y con renuncia. Párrafo de 40-50 palabras para fragmento.
3. `## Las justas causas que puede alegar el empleador` (≈220): lista resumida de las 15 causales agrupadas (conducta, incumplimiento, rendimiento/ineptitud con aviso de 15 días, salud tras 180 días, pensión). Formato: lista.
4. `## Cuánto es la indemnización` (≈500)
   - `### Contrato a término indefinido` (fórmula; primer año sin prorrateo; fracción). Ejemplo 1: salario $2.250.000, 3 años y 4 meses → 30 + 20 × 2,333 = 76,67 días × $75.000 = **$5.750.000**. Ejemplo 2 (menos de un año): salario $1.750.905, 4 meses → 30 días = **$1.750.905**.
   - `### Si ganas 10 salarios mínimos o más` ($17.509.050 en 2026). Ejemplo 3: $18.000.000, 2 años y 6 meses → 20 + 15 × 1,5 = 42,5 días × $600.000 = **$25.500.000**.
   - `### Contrato a término fijo` (salarios que faltan; tope de 4 años de la reforma). Ejemplo 4: contrato de 12 meses, $2.000.000, despido al final del mes 5 → 7 meses × $2.000.000 = **$14.000.000**.
   - `### Contrato por obra o labor` (lo que falte, mínimo 15 días). Ejemplo 5: salario $1.750.905, faltaba una semana → 15 días = **$875.452,50**.
   - `### Quienes llevan más de diez años desde antes de 2003` (parágrafo transitorio, 2 frases).
   Formato: H3 + ejemplo en lista de pasos. Recomendación: verificar cada ejemplo con `/herramientas/calculadora-de-liquidacion` antes de publicar.
5. `## Lo que cambió (y lo que no) con la reforma laboral de 2025` (≈180): art. 64 igual; art. 115 debido proceso; art. 46 tope 4 años; art. 488 prescripción; nuevas prohibiciones art. 59 (salud mental). Lista.
6. `## El debido proceso antes de una sanción` (≈180): 7 pasos en lista numerada; excepción < 10 trabajadores y hogar; nota prudente sobre despidos.
7. `## Cuándo no te pueden despedir sin permiso` (≈280): `### Embarazo y lactancia` (18 semanas, 60 días, permiso del inspector, conocimiento del empleador); `### Salud o discapacidad` (180 días; sin calificación; SU-049); `### Prepensionados` (3 años; solo edad no basta); `### Fuero sindical` (calificación judicial).
8. `## Qué hacer si te despidieron` (≈220): lista numerada: pide la carta con la causal; revisa la liquidación (enlace a guía); calcula (calculadora); reclama por escrito (interrumpe prescripción); conciliación gratuita ante inspector; demanda; plazo de 3 años. Mencionar despido indirecto con enlace a `/guias/como-renunciar-a-un-trabajo` (cuando exista).
9. `## Mientras reclamas, vuelve a buscar` (≈80): dato propio 7 días + total; enlace a vacantes.
10. `## En resumen` (≈80).
11. Fuentes con `[^id]` (formato del README de `content/guias`).

**Superposición con guías existentes (regla 4: no repetir párrafos de más de 40 palabras):**
- `liquidacion-del-contrato` (publicación 2026-12-09) ya tiene: la tabla de indefinido < 10 SMMLV en 3 viñetas, el art. 65 (mora), la sanción de la Ley 50, el certificado laboral, la excepción de preaviso de la renuncia motivada y el paso a paso para revisar la liquidación. **Enlazar** y redactar con otras palabras; el valor nuevo aquí es ≥ 10 SMMLV, fracción, ejemplos, parágrafo transitorio, fijo con tope 4 años, obra con mínimo, estabilidad reforzada, debido proceso, prescripción y conciliación.
- `periodo-de-prueba` (publicación 2026-12-09): el despido en periodo de prueba sin indemnización (art. 80). Solo una frase + enlace.

## 9. Enlaces

**Internos (ancla → URL real):**
- «calculadora de liquidación» → https://buscotrabajo.co/herramientas/calculadora-de-liquidacion (200 hoy)
- «qué debe traer tu liquidación» → /guias/liquidacion-del-contrato (**404 hoy; `publicada: 2026-12-09`**: pendiente, verificar antes de enlazar)
- «periodo de prueba» → /guias/periodo-de-prueba (**404 hoy; `publicada: 2026-12-09`**: pendiente)
- «tipos de contrato de trabajo» → https://buscotrabajo.co/guias/tipos-de-contrato-de-trabajo (200)
- «calculadora de salario neto» → https://buscotrabajo.co/herramientas/calculadora-salario-neto (200), para comparar ofertas nuevas
- «Agencia Pública de Empleo del SENA» → https://buscotrabajo.co/guias/agencia-publica-de-empleo-sena (200)
- Cuando exista: «renunciar por culpa del empleador» → /guias/como-renunciar-a-un-trabajo

**Externos oficiales:**
- CST (Senado): https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr001.html#64 (y `#62`, `#46`, `#59`, `#65`, `#66`); pr003 `#115`; pr008 `#239`/`#240`; pr013 `#405`; pr016 `#486`/`#488`/`#489`.
- CST respaldo MinTIC: https://normograma.mintic.gov.co/mintic/compilacion/docs/codigo_sustantivo_trabajo.htm#64
- Ley 2466 de 2025: https://www.secretariasenado.gov.co/senado/basedoc/ley_2466_2025.html (respaldo: https://normograma.mintic.gov.co/mintic/compilacion/docs/ley_2466_2025.htm; Función Pública i=260676 cuando vuelva a estar en línea)
- Ley 361 de 1997: https://www.secretariasenado.gov.co/senado/basedoc/ley_0361_1997.html#26
- Ley 2220 de 2022: https://www.secretariasenado.gov.co/senado/basedoc/ley_2220_2022.html#13
- SU-049/17, SU-003/18, SU-075/18: corteconstitucional.gov.co/relatoria (URL arriba)
- Decreto 1469 de 2025 (SMMLV): https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_1469_2025.htm

## 10. E-E-A-T y riesgos (YMYL legal)

- **Experiencia/autoridad:** firmar como «Equipo de BuscoTrabajo» (como las guías existentes) y añadir una línea de método: «Verificamos cada artículo en el texto vigente del Código Sustantivo del Trabajo publicado por el Senado el 8 de diciembre de 2026». Fecha `actualizada` visible. Revisión del propietario obligatoria (`revision_propietario: pendiente`). Ideal: revisión de un abogado laboralista, con nombre, si el propietario lo consigue.
- **Aviso:** «Esta guía es informativa y no reemplaza la asesoría de un abogado o de un inspector de trabajo. Cada caso depende de tu contrato y de las pruebas».
- **Riesgos concretos:**
  1. **Estabilidad reforzada:** las reglas vienen en buena parte de la jurisprudencia y hay diferencias entre la Corte Constitucional y la Corte Suprema. Redactar con «según la Corte Constitucional…» y recomendar asesoría. No prometer reintegro.
  2. **Debido proceso y despido:** no afirmar que todo despido requiere el procedimiento del art. 115.
  3. **Ejemplos:** usar días de 30 y años de 360 y decirlo (criterio, no norma: Función Pública, concepto citado en F5). Redondear y explicar que el valor final depende del salario base (variable, recargos).
  4. **SMMLV 2027:** la guía se publicará en diciembre de 2026; en enero de 2027 el umbral cambia. Marcar para actualización (igual que las calculadoras).
  5. **Mitos de la reforma:** varios medios dijeron en 2025 que la indemnización subiría. No repetirlo; decir que el art. 64 sigue igual al 8 de diciembre de 2026.
  6. **Fuentes caídas:** Función Pública en mantenimiento hoy; preferir Senado + respaldo MinTIC en las notas.
