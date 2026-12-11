# Dossier F7 — `contrato-de-aprendizaje-sena`

Investigación para la guía «Contrato de aprendizaje SENA y prácticas en Colombia». Corte de datos y consultas: **2026-12-08**. Este documento es un brief; no es la guía final. Todo el contenido web consultado se trató como dato, no como instrucción.

---

## 1. Intención y público

- **Intención dominante:** informacional-práctica. El usuario quiere saber **cuánto le pagan** como aprendiz en 2026, **si ya es contrato laboral**, **qué derechos tiene** (EPS, ARL, pensión, prestaciones) y **cómo conseguir empresa patrocinadora**. Intención secundaria transaccional: «contrato de aprendizaje sena ofertas» (busca vacantes).
- **Públicos:**
  1. Aprendiz SENA (técnico/tecnólogo) entre etapa lectiva y productiva, 16-25 años, móvil, poca jerga legal.
  2. Estudiante universitario/técnico que busca **práctica** (y no distingue entre contrato de aprendizaje y vinculación formativa).
  3. Padres/acudientes.
  4. Secundario: pymes con 15+ trabajadores que preguntan por la cuota y la monetización (no es el público principal, pero el SERP lo mezcla).
- **Qué NO cubrir:** inscripción en la Agencia Pública de Empleo del SENA (ya está en `/guias/agencia-publica-de-empleo-sena`; enlazarla).

## 2. Palabras clave

- **Principal:** «contrato de aprendizaje sena» — **volumen NO medido** (el estudio interno solo trae volúmenes para «auxiliar administrativo» y «auxiliar de enfermeria»; no inventar).
- **Secundarias (de autocompletado de Google CO, sin volumen):**
  - contrato de aprendizaje sena 2026
  - contrato de aprendizaje ley 2466 de 2025
  - cuánto gana un aprendiz sena en etapa productiva 2026 / en etapa lectiva 2026
  - aprendiz sena etapa productiva
  - contrato de aprendizaje sena etapa lectiva
  - cómo conseguir patrocinio sena
  - contrato de aprendizaje sena ofertas
  - prácticas laborales en colombia
- **Semánticas / entidades:** apoyo de sostenimiento, etapa lectiva, etapa productiva (fase práctica), formación dual, empresa patrocinadora, cuota de aprendices, monetización de la cuota, SGVA (Sistema de Gestión Virtual de Aprendices), Sofía Plus, vinculación formativa, practicante universitario, auxilio de práctica, cadena de formación, Decreto 223 de 2026, Ley 2466 de 2025, Ley 789 de 2002, Ley 2043 de 2020, Ley 2039 de 2020, SMMLV 2026.
- Fuente de autocompletado (consultada 2026-12-08): `https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=contrato%20de%20aprendizaje` y `...&q=cuanto%20gana%20un%20aprendiz%20sena`, `...&q=aprendiz%20sena`, `...&q=como%20conseguir%20patrocinio%20sena`, `...&q=practicas%20laborales`.

## 3. Competidores (SERP)

**Cómo se obtuvo el SERP:** Google `hl=es&gl=co` en el navegador del equipo (2026-12-08). **Limitación:** Google geolocalizó en Bello (Antioquia). Para «contrato de aprendizaje sena» el top orgánico lo dominan páginas del propio SENA (sena.edu.co, caprendizaje.sena.edu.co, ejecucionformacion.sena.edu.co, historico.sena.edu.co), un blog de un centro SENA (blogspot), Actualícese y Elempleo, además de un AI Overview que ya da 75 % / 100 %. Se excluyen gov/SENA, Wikipedia y redes. Los 5 competidores reales usados para el análisis salen de ese SERP y de variantes («cuánto gana un aprendiz sena 2026», «cómo conseguir patrocinio sena»).

**Rúbrica /40:** 8 criterios × 5 puntos — (1) vigencia 2026 y reforma, (2) enlaza norma oficial exacta, (3) profundidad, (4) datos propios/originales, (5) utilidad práctica (pasos), (6) señales E-E-A-T (autor, fecha, revisión), (7) estructura y escaneabilidad, (8) poco sesgo comercial/ruido. Palabras ≈ conteo del cuerpo/artículo extraído con script (aproximado; incluye algo de ruido de plantilla cuando no hay `<article>`).

| # | URL | H2 principales (resumen) | Palabras ≈ | /40 | Principal hueco |
|---|-----|--------------------------|-----------|-----|-----------------|
| 1 | https://www.gerencie.com/contratos-de-aprendizaje.html | Qué es; quiénes intervienen; elementos; vs vinculación formativa; quiénes pueden ser aprendices; fases; duración; apoyo de sostenimiento; jornada; sin periodo de prueba; forma; prestaciones y seguridad social; estabilidad reforzada; cuántos contratos; empresas obligadas; terminación | ~4.500 | 30 | Muy jurídico y orientado a empleador; no dice cómo conseguir patrocinio ni cuántas plazas hay; afirma «sin periodo de prueba» sin advertir que ese artículo del Decreto 223 está **suspendido provisionalmente**. |
| 2 | https://colombiatramita.co/trabajo-empleo-extra/aprendiz-sena-derechos/ | Cuánto pagan en 2026; seguridad social; cuota; terminación; universitario vs SENA; si no contratan; acoso/incumplimiento; de aprendiz a trabajador; FAQ | ~1.800 | 27 | Cifras 2026 correctas pero sin enlace a la norma oficial; no explica el paso a paso en SGVA; sin datos de mercado. |
| 3 | https://siemprealdia.co/colombia/derecho-laboral/contrato-de-aprendizaje-sena/ (Alegra) | Qué es; quién está obligado; cálculo de cuota; cambios reforma 2025; seguridad social/ARL; sanción; impacto para empresas; CTA nómina | ~3.000 | 24 | Enfoque empresa + CTA a software; usa SMMLV 2025 en ejemplos; nada para el aprendiz que busca plaza. |
| 4 | https://actualicese.com/apoyo-de-sostenimiento-para-aprendices-2026/ | Apoyo de sostenimiento 2026; qué es el contrato | ~500 (parte tras muro) | 20 | Corto/fragmentado (contenido de pago); no distingue el apoyo de sostenimiento **del SENA** (beneficio socioeconómico) del que paga la empresa. |
| 5 | https://www.infobae.com/colombia/2026/01/07/esto-es-lo-que-ganara-un-aprendiz-del-sena-en-2026-segun-la-reforma-laboral-y-el-ajuste-de-salario-minimo/ | Etapas y nuevo esquema; protección social; aumento del mínimo en la década; qué deben saber; qué es el SENA (+ mucho ruido de noticias) | ~1.100 | 19 | Nota periodística sin pasos ni fuentes enlazadas; no cubre prácticas universitarias ni cómo buscar patrocinio. |

Otros observados en el SERP (no puntuados): kuepa.com (blog de patrocinio con CTA comercial), elblogcga.blogspot.com (centro SENA), epm.com.co FAQ (todavía dice 50 % en etapa lectiva: **desactualizado**), Computrabajo/Elempleo (listados).

## 4. Huecos y ganancia de información concreta

1. **Dos «apoyos de sostenimiento» distintos que todo el mundo confunde.** (a) El que **paga la empresa patrocinadora** dentro del contrato (75 % / 100 % del SMMLV). (b) El **apoyo de sostenimiento del SENA** (beneficio socioeconómico por convocatoria, para aprendices sin contrato, vía Sofía Plus; Circular SENA 20 de 2026 de la convocatoria I-2026, 7.830 cupos). Ningún competidor lo separa con claridad. Ganancia directa.
2. **Universitario: contrato de aprendizaje vs vinculación formativa.** Con contrato de aprendizaje el apoyo no puede ser inferior a 1 SMMLV; en vinculación formativa el auxilio es **opcional y nunca es salario** (Decreto 223 de 2026, art. 2.2.6.3.2.8), pero exige ARL. Esa comparación no aparece en el top.
3. **Experiencia: dos leyes, dos efectos.** Ley 2043 de 2020 (reconoce la práctica como experiencia profesional/relacionada y obliga a certificar el tiempo) y Ley 2039 de 2020 art. 2 (equivalencia de experiencias antes del título, solo si se relaciona con el programa, y cuenta una vez terminado el programa). Además, Ley 2466 art. 21 parágrafo 3 reconoce la fase práctica del aprendiz como experiencia laboral. Ningún competidor junta las tres.
4. **Dato propio:** cuántas vacantes de aprendiz/práctica hay hoy y en qué ciudades, y evidencia de que las ofertas de aprendiz 2026 ya publican $1.750.905 (100 % del SMMLV). Nadie tiene esto.
5. **Paso a paso real para conseguir patrocinio:** SGVA (`caprendizaje.sena.edu.co`) + alternativas oficiales de etapa productiva (contrato de aprendizaje, monitoría, contrato de vínculo formativo, proyecto productivo, vínculo laboral, prácticas en la economía popular y/o campesina), y el límite de una sola aplicación activa a la vez según el instructivo de aprendices del SGVA.
6. **Advertencia de vigencia:** partes del Decreto 223 están suspendidas (art. 2.2.6.3.3.26, periodo de prueba) y páginas institucionales (EPM FAQ, SGVA) aún muestran porcentajes previos a la reforma. Útil y honesto.
7. **Cuota explicada con ejemplo numérico** (1 por cada 20 + 1 por fracción ≥ 10; empresas de 15 a 20 trabajadores: 1) y monetización a 1,5 SMMLV = $2.626.358 por aprendiz/mes en 2026 (cálculo propio sobre cifras oficiales; marcar «cálculo»).

## 5. Preguntas reales

**Reddit:** bloqueado — la herramienta de búsqueda rechaza `reddit.com` y la extensión de Chrome lo tiene restringido por seguridad; la API JSON también falló. **X/Twitter:** no se intentó. En el SERP apareció un hilo de r/Colombia («¿dónde puedo buscar patrocinio mientras realizo la etapa…?», hace ~3 años) pero **no se obtuvo su URL**, así que no se cita. Fuentes usadas: «Más preguntas» de Google y autocompletado.

| # | Pregunta | Fuente (URL) |
|---|----------|--------------|
| 1 | ¿Qué es un contrato de aprendizaje en el SENA? | https://www.google.com/search?q=contrato+de+aprendizaje+sena&hl=es&gl=co (PAA) |
| 2 | ¿Cuánto pagan en un contrato de aprendizaje SENA? | mismo SERP (PAA) |
| 3 | ¿Cómo conseguir un contrato de aprendizaje en el SENA? | mismo SERP (PAA) |
| 4 | ¿Cómo funciona el contrato de aprendizaje SENA 2026? | mismo SERP (PAA) |
| 5 | ¿Cómo conseguir un patrocinador en el SENA? | https://www.google.com/search?q=como+conseguir+patrocinio+sena+etapa+productiva&hl=es&gl=co (PAA) |
| 6 | ¿Cuánto paga un patrocinio del SENA? | mismo SERP (PAA) |
| 7 | ¿Hay alguna oferta de patrocinio para la etapa lectiva del SENA en 2026? | mismo SERP (PAA) |
| 8 | ¿Cuánto es el patrocinio del SENA en 2026? | mismo SERP (PAA) |
| 9 | cuánto gana un aprendiz sena en etapa lectiva 2026 / en etapa productiva 2026 | https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=cuanto%20gana%20un%20aprendiz%20sena |
| 10 | aprendiz sena etapa lectiva: ¿se le paga auxilio de transporte? | https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=aprendiz%20sena |
| 11 | contrato de aprendizaje ley 2466 de 2025 (¿qué cambió?) | https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=contrato%20de%20aprendizaje |
| 12 | aprendiz sena remoto / desarrollo de software remoto | https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=aprendiz%20sena |
| 13 | prácticas laborales en Colombia / Ministerio de Trabajo | https://suggestqueries.google.com/complete/search?client=firefox&hl=es&gl=co&q=practicas%20laborales |

## 6. Hechos verificados

Formato: afirmación — cifra — fuente oficial (URL exacta) — consultado 2026-12-08. Varios textos se leyeron en el compilado normativo de Colpensiones (`normativa.colpensiones.gov.co`, dominio `.gov.co`) porque `secretariasenado.gov.co` rechazó la conexión y `funcionpublica.gov.co` devolvió 502.

1. **Naturaleza:** el contrato de aprendizaje es «contrato laboral especial y a término fijo» (art. 81 del CST, modificado por el art. 21 de la Ley 2466 de 2025) — duración no superior a 3 años — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_2466_2025.htm — consultado 2026-12-08.
2. **Ley 2466 de 2025:** publicada en el Diario Oficial 53.160 el **25 de junio de 2025** — misma URL — consultado 2026-12-08.
3. **Apoyo de sostenimiento (formación tradicional):** mínimo **75 % del SMMLV en fase lectiva** y **100 % en fase práctica** — Ley 2466 art. 21 y Decreto 223 de 2026 art. 2.2.6.3.3.4 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_2466_2025.htm y https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_0223_2026.htm — consultado 2026-12-08.
4. **Formación dual:** 75 % del SMMLV el primer año, 100 % el segundo — mismas URL.
5. **Estudiante universitario con contrato de aprendizaje:** apoyo no inferior a **1 SMMLV** — mismas URL.
6. **El apoyo no se puede fijar por convenios, convenciones colectivas ni fallos arbitrales; la cotización a seguridad social se hace sobre 1 SMMLV** — Decreto 223, art. 2.2.6.3.3.4 parágrafos 1 y 2 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_0223_2026.htm.
7. **Afiliaciones:** fase lectiva → salud y riesgos laborales pagados por la empresa como dependiente; fase práctica o dual → salud, pensión y riesgos laborales, más prestaciones, auxilios y demás derechos del CST — Ley 2466 art. 21; Decreto 223 arts. 2.2.6.3.3.6 y 2.2.6.3.3.7 — mismas URL.
8. **Experiencia:** el tiempo de la fase práctica o de la formación dual se reconoce como experiencia laboral — Ley 2466 art. 21 parágrafo 3 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_2466_2025.htm.
9. **Decreto 223 de 2026:** expedido el **5 de marzo de 2026** (Diario Oficial 53.419, 6 de marzo de 2026); subroga el capítulo del Decreto 1072 de 2015 sobre prácticas laborales, vinculación formativa y contrato de aprendizaje — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_0223_2026.htm (copia probable en el normograma SENA: https://normograma.sena.edu.co/compilacion/docs/decreto_0223_2026.htm — URL inferida del SERP, no abierta).
10. **No se puede firmar un contrato solo para la fase lectiva**; universitarios: semestre de práctica o al menos 24 horas semanales; máximo un contrato simultáneo; «cadena de formación» hasta dos contratos — Decreto 223 arts. 2.2.6.3.3.5 par. 2, 2.2.6.3.3.9, 2.2.6.3.3.16, 2.2.6.3.3.19 — misma URL.
11. **Reporte por SGVA:** suspensiones/terminaciones se notifican al SENA por el Sistema de Gestión Virtual de Aprendices — Decreto 223 art. 2.2.6.3.3.20 — misma URL. Portal: https://caprendizaje.sena.edu.co/sgva/sgva_diseno/pag/login.aspx.
12. **Reemplazo:** si termina un contrato, la empresa debe reemplazar al aprendiz en 20 días hábiles y reportarlo al SENA — Decreto 223 arts. 2.2.6.3.3.29-30 — misma URL.
13. **Empresas obligadas:** privadas con **al menos 15 trabajadores** que no sean de construcción, más empresas industriales y comerciales del Estado y de economía mixta — Ley 789 de 2002 art. 32 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_0789_2002.htm.
14. **Proporción de la cuota:** **1 aprendiz por cada 20 trabajadores y 1 adicional por fracción de 10 o superior** que no exceda de 20; empresas de **15 a 20 trabajadores: 1 aprendiz** — Ley 789 art. 33 — misma URL. La regula la regional del SENA (Decreto 223 art. 2.2.6.3.3.35).
15. **Universitarios dentro de la cuota:** no pueden superar el **25 %** del total de aprendices de la empresa — Ley 789 art. 32 — misma URL.
16. **Monetización:** **1,5 SMMLV** mensual por cada aprendiz no contratado (antes 1 SMMLV); 25 % a apoyos para aprendices, 25 % a formación rural, 50 % al Fondo Emprender — Ley 789 art. 34 modificado por el art. 23 de la Ley 2466 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_0789_2002.htm y ley_2466_2025.htm. Nota: en el mismo compilado el art. 40 de la Ley 789 aún menciona 80 % al Fondo Emprender (inconsistencia del compilado; citar el art. 34 vigente).
17. **Sanción por incumplir:** 1,6 SMMLV por aprendiz faltante más indexación, intereses y multa — Decreto 223 art. 2.2.6.3.3.39 — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_0223_2026.htm.
18. **Contrato voluntario adicional:** hasta 40 % (15-50 trabajadores), 30 % (51-200), 20 % (más de 200) — Decreto 223 art. 2.2.6.3.3.36 — misma URL.
19. **SMMLV 2026:** **$1.750.905** (aumento del 23 % sobre $1.423.500 de 2025). Decreto 1469 de 2025; tras su suspensión provisional, el Decreto 0159 del 19-feb-2026 lo fijó transitoriamente en el mismo valor; nota de vigencia: el 0159 «cumplió su objeto» al levantarse la suspensión — https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_0159_2026.htm — consultado 2026-12-08.
20. **Auxilio de transporte 2026:** **$249.095** para quienes devengan hasta 2 SMMLV; Decreto 1470 del 29-dic-2025, rige desde 1-ene-2026; la página no registra suspensión — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_1470_2025.htm — consultado 2026-12-08.
21. **Cálculos derivados (marcar «cálculo de BuscoTrabajo sobre cifras oficiales»):** 75 % de $1.750.905 = **$1.313.179** (redondeado); 100 % = **$1.750.905**; monetización 1,5 × $1.750.905 = **$2.626.358** por aprendiz/mes. Ejemplo de cuota: 45 trabajadores → 2 aprendices (fracción 5 < 10); 55 trabajadores → 3 (fracción 15 ≥ 10).
22. **Prácticas / vinculación formativa:** «no constituye relación de trabajo» (Decreto 223 art. 2.2.6.3.2.1); auxilio mensual **opcional, no es salario** (art. 2.2.6.3.2.8); afiliación obligatoria a riesgos laborales (art. 2.2.6.3.2.9); la jornada no puede igualar ni superar la ordinaria (art. 2.2.6.3.2.2); edad mínima 15 años, de 15 a 17 con autorización del inspector (arts. 2.2.6.3.1.4-5) — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/decreto_0223_2026.htm.
23. **Ley 2043 de 2020 (27-jul-2020):** reconoce las prácticas laborales como experiencia profesional y/o relacionada; incluye contrato de aprendizaje, judicatura, docencia-servicio en salud y pasantía; la entidad certifica el tiempo; entidades públicas: al menos una convocatoria anual de prácticas; subsidio de transporte/alimentación en entidades públicas hasta 1 SMMLV, no salario — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_2043_2020.htm.
24. **Ley 2039 de 2020 art. 2 (27-jul-2020):** pasantías, prácticas, judicaturas, monitorías, contratos laborales/prestación de servicios y grupos de investigación cuentan como experiencia profesional válida **si se relacionan directamente con el programa**; vale una vez terminado el programa aunque no haya título; la experiencia previa al título vale menos que la posterior en la tabla de equivalencias — https://normativa.colpensiones.gov.co/colpens/compilacion/docs/ley_2039_2020.htm.
25. **Alternativas oficiales de etapa productiva SENA:** contrato de aprendizaje, monitoría, contrato de vínculo formativo, proyecto productivo, vínculo laboral, prácticas en la economía popular y/o campesina — https://ejecucionformacion.sena.edu.co/etapa-productiva/alternativas/contrato-aprendizaje — consultado 2026-12-08 (vía navegador; la página es JS).
26. **Convocatoria apoyos de sostenimiento regular SENA I-2026:** 7.830 cupos, beneficio abril-diciembre (8,5 meses), inscripción en Sofía Plus — Circular SENA 20 del 22-ene-2026 — https://normograma.sena.edu.co/compilacion/docs/circular_sena_0020_2026.htm. (Circular 141 de 2026, convocatoria agosto-diciembre, 4,5 meses: https://normograma.sena.edu.co/compilacion/docs/circular_sena_0141_2026.htm — solo visto en snippet; verificar antes de usar.)

### NO CONFIRMADOS (no publicar sin verificar)
- **Monto en pesos/porcentaje del apoyo de sostenimiento regular del SENA** (snippets dicen 50 % SMMLV regular y 60 % FIC): NO CONFIRMADO en texto oficial leído.
- **Auxilio de transporte para aprendices en etapa lectiva:** NO CONFIRMADO. Para etapa práctica se infiere de «prestaciones, auxilios y demás derechos» + Decreto 1470 (hasta 2 SMMLV), pero el texto exacto no se leyó en una fuente SENA; el ABC SENA (`https://www.sena.edu.co/es-co/Empresarios/ContratoAprendizaje/ABC-CONTRATO-LABORAL-20032026-.pdf`) no se pudo leer (bloqueo anti-bot).
- **Circular MinTrabajo 0083 de 2025** (aplicación a contratos vigentes al 25-jun-2025): solo vista en resúmenes. NO CONFIRMADO.
- **Art. 2.2.6.3.3.26 (sin periodo de prueba):** el compilado lo marca **suspendido provisionalmente**; no afirmar ni negar el periodo de prueba sin revisar el auto del Consejo de Estado.
- **Estado judicial del Decreto 1469 de 2025:** el proceso de nulidad 11001-03-25-000-2026-00004-00 sigue (según el 0159); no se halló sentencia. Mencionar el valor como vigente con fecha de consulta.
- Pasos detallados de postulación dentro del SGVA (más allá de «una aplicación activa a la vez», visto en snippet del instructivo `caprendizaje.sena.edu.co/.../aprendices`): NO CONFIRMADO al detalle.

## 7. Datos propios de BuscoTrabajo (corte 2026-12-08)

**Método (leer antes de citar):**
- La API pública `https://buscotrabajo.co/api/v1/jobs` limita a **25 solicitudes/día por IP** y `limit` de 1 a 3 (código `src/lib/public-api-policy.ts`), y otros agentes la estaban usando; por eso casi todos los totales se tomaron del endpoint del propio sitio `https://buscotrabajo.co/api/jobs` **con los mismos filtros**. Se comprobó que coinciden: `search=auxiliar administrativo` → 2.308 en ambos. El muestreo de salarios con `limit=50` pedido en el brief **no es reproducible por `/api/v1`**; se hizo paginando `/api/jobs` (`limit=100&offset=…`).
- La búsqueda es **por familia de rol**, no por título: `aprendiz`, `practicante`, `etapa productiva` y `practica profesional` devuelven **el mismo total (781)** porque caen en la familia «intern» (aprendiz*, practicante*, pasante*, intern…). Por eso se reportan dos cifras: total de API (familia) y conteo estricto por título.
- En la guía, citar la página pública + corte (p. ej. `https://buscotrabajo.co/dashboard?search=aprendiz` o `https://buscotrabajo.co/empleos/sin-experiencia`), no el endpoint interno.

| Medida | URL (reproducible, `limit=1`) | Total | Nota |
|---|---|---|---|
| Familia «prácticas/aprendices» Colombia | `https://buscotrabajo.co/api/v1/jobs?country=CO&limit=1&search=aprendiz` | **781** (780 únicos al paginar) | incluye practicantes y pasantes |
| Familia, últimos 7 días | `...&search=aprendiz&freshness=7d` | **124** | |
| «aprendiz sena» | `...&search=aprendiz%20sena` | **60** | |
| «aprendiz sena», 7 días | `...&search=aprendiz%20sena&freshness=7d` | **14** | |
| «aprendiz sena» por ciudad | `...&search=aprendiz%20sena&cities=bogota` | Bogotá 26 · Medellín 5 · Cali 1 · Barranquilla 6 · Bucaramanga 1 · Cartagena 0 · Pereira 0 | filtro `cities` de la API |
| «aprendiz sena» remoto | `...&search=aprendiz%20sena&modality=remoto` | 0 | |
| «contrato de aprendizaje» (texto) | `...&search=contrato%20de%20aprendizaje` | 6 | término poco usado en títulos |
| Título contiene «aprendiz» (estricto, sobre los 780) | paginación `/api/jobs?search=aprendiz` | **347** | |
| Menciona «SENA» en título o descripción | idem | **83** | |
| Título contiene «practicante/práctica» | idem | **363** | |
| Ciudades (título «aprendiz», parseo de ubicación) | idem | Medellín 111 · Bogotá 97 · otra/remoto 70 · Cali 24 · Barranquilla 17 · Bucaramanga 5 · Cartagena 5 | parseo propio del texto de ubicación, distinto del filtro API |

**Salarios publicados (muestra, no promedio oficial):** de 347 ofertas con «aprendiz» en el título, **75 publican salario** (todas de la fuente Magneto). **50 de 75 publican exactamente $1.750.905** (= 100 % del SMMLV 2026), lo que coincide con la regla de la fase práctica. 10 avisos casi idénticos de un mismo anunciante («Aprendiz patrocinado – Técnico laboral…») publican $1.300.000 (concentración: no generalizar). Hay un aviso en $1.067.625, que es exactamente el 75 % del SMMLV **2025**: evidencia de avisos con cifras desactualizadas. **No** escribir «X ofertas pagan por debajo del mínimo».

**Hubs del sitio:** no existe hub `/empleos/aprendiz-sena` ni `/empleos/practicas` (404). Sí existen `/empleos/sin-experiencia`, `/empleos/bogota/sin-experiencia`, `/empleos/medellin/sin-experiencia`. Propuesta (fuera de esta fase): hub de prácticas/aprendices.

## 8. Esquema ganador

- **H1:** Contrato de aprendizaje SENA y prácticas en Colombia: pagos, derechos y cómo conseguir patrocinio (2026)
- **`titulo_seo`:** «Contrato de aprendizaje SENA 2026: pago y derechos» (50 caracteres; verificado con script)
- **Meta (`descripcion`):** «Cuánto se paga al aprendiz SENA en 2026 (75 % y 100 % del mínimo), qué cambió con la Ley 2466, cómo conseguir patrocinio y prácticas.» (133 caracteres; verificado con script)
- **Fragmento destacado (párrafo 40-55 palabras, bajo el H1):** «Desde la Ley 2466 de 2025, el contrato de aprendizaje es un contrato laboral especial a término fijo. En 2026 el aprendiz recibe como mínimo el 75 % del salario mínimo en etapa lectiva ($1.313.179) y el 100 % en etapa práctica ($1.750.905), con salud, ARL y, en la práctica, pensión y prestaciones.» (con notas al pie a Ley 2466/Decreto 223/Decreto 0159).

| Sección | Palabras | Formato |
|---|---|---|
| Intro + fragmento destacado | 120 | párrafo + resumen en 3 viñetas |
| ## Qué es el contrato de aprendizaje después de la reforma laboral | 180 | párrafo; ### Antes y después de la Ley 2466 (lista comparativa; **tabla ideal aquí** si se habilitan) |
| ## Cuánto le pagan al aprendiz SENA en 2026 | 220 | ### Formación tradicional (lectiva/práctica) ### Formación dual ### Universitarios con contrato · lista con cifras + nota «cálculo» · **tabla ideal** |
| ## El otro apoyo: el beneficio de sostenimiento del SENA | 120 | párrafo: no confundir con el pago de la empresa; convocatoria por Sofía Plus |
| ## Afiliaciones y derechos: EPS, ARL, pensión y prestaciones | 170 | lista por fase; estabilidad reforzada; COPASST |
| ## Duración, terminación y cadena de formación | 120 | lista |
| ## Cómo conseguir empresa patrocinadora (paso a paso) | 230 | lista ordenada: SGVA → perfil → aplicar (una a la vez) → alternativas de etapa productiva → buscar vacantes con «aprendiz» en BuscoTrabajo → enlace a la guía APE · dato propio por ciudad |
| ## Cuota de aprendices: cuántos debe contratar una empresa | 150 | regla + 2 ejemplos + monetización 1,5 SMMLV |
| ## Prácticas universitarias: vinculación formativa vs contrato de aprendizaje | 180 | ### Qué recibe el practicante ### Qué recibe el aprendiz universitario · **tabla ideal** |
| ## Que la práctica cuente como experiencia | 130 | Ley 2043 + Ley 2039 + parágrafo 3 Ley 2466; qué certificado pedir |
| ## Cuántas vacantes de aprendiz y práctica hay hoy | 110 | dato propio con corte |
| ## Preguntas frecuentes | 150 | 4-5 ### cortas (auxilio de transporte, ¿pueden despedirme?, ¿puedo trabajar remoto?, ¿qué pasa si la empresa no paga?) |
| **Total** | **~1.880** (recortar a 1.600-1.800) | |

## 9. Enlaces internos y externos oficiales

**Internos (verificados 200 el 2026-12-08):**
- `/guias/agencia-publica-de-empleo-sena` — ancla «inscribirte en la Agencia Pública de Empleo del SENA».
- `/guias/tipos-de-contrato-de-trabajo` — ancla «otros tipos de contrato en Colombia».
- `/guias/trabajo-sin-experiencia` y `/empleos/sin-experiencia` — ancla «vacantes sin experiencia».
- `/guias/prestaciones-sociales` — ancla «prestaciones sociales del aprendiz en etapa práctica».
- `/herramientas/calculadora-salario-neto` — opcional.
- **Pendientes (404 al corte; enlazar solo cuando respondan 200):** `/guias/como-hacer-una-hoja-de-vida`, `/guias/entrevista-de-trabajo`.

**Externos oficiales:** Ley 2466 (compilado `.gov.co`), Decreto 223 de 2026, Ley 789 de 2002, Ley 2043 y 2039 de 2020, Decreto 0159 de 2026, Decreto 1470 de 2025, SGVA `https://caprendizaje.sena.edu.co/sgva/sgva_diseno/pag/login.aspx`, `https://ejecucionformacion.sena.edu.co/etapa-productiva/alternativas/contrato-aprendizaje`, Circular SENA 20 de 2026. Todos los hosts pasan `isOfficialSourceUrl` (`*.gov.co`, `*.sena.edu.co`, https) en `src/lib/guides.ts`.

## 10. E-E-A-T y riesgos

- **E-E-A-T:** fecha de revisión visible; nota «Normas leídas en su texto compilado oficial el 2026-12-08»; aclarar que BuscoTrabajo no es el SENA ni asesoría jurídica; dato propio con método y corte.
- **Riesgos:**
  1. Cambios normativos y judiciales (Consejo de Estado sobre Decreto 223 y Decreto 1469/0159). Revisar en enero de 2027 (nuevo SMMLV → recalcular 75 %, 100 %, 1,5 SMMLV).
  2. Confusión entre los dos «apoyos de sostenimiento» → dedicar sección propia.
  3. El validador exige fuente oficial en **todo** párrafo con dígitos o con palabras «ley/decreto/artículo»: cada párrafo así debe llevar nota al pie.
  4. No dar asesoría personalizada sobre despidos; remitir al inspector de trabajo/MinTrabajo.
  5. Cifras de avisos: describir como muestra (n=75, una sola fuente), sin promedio.
  6. Canibalización: no repetir el contenido de la guía APE; enlazarla.
