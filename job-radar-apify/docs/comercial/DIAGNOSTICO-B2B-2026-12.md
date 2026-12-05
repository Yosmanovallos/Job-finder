# Diagnóstico comercial B2B — BuscoTrabajo.co (2026-12-05)

Documento interno. Responde a: ¿qué le podemos vender a las empresas hoy, qué datos tenemos para
respaldarlo y qué falta medir? El media kit para empresas (solo cifras verificadas) es una pieza
aparte: `media-kit.html` en esta carpeta, publicado como artifact privado.

## 1. Conclusión

- **Tenemos audiencia real, local y creciendo**, pero todavía es pequeña para vender tráfico por
  CPM: ~3.000 usuarios/mes en Colombia. Un anunciante que compra CPM busca cientos de miles.
- **Lo vendible hoy** no es "tráfico" sino **resultados para el empleador**: vacantes destacadas
  por ciudad/cargo, página de empresa verificada y reportes de demanda laboral (ya tenemos
  `/informes` como prueba de capacidad).
- **No podemos decirle a una empresa cuántas personas vieron o hicieron clic en SUS vacantes.**
  Los eventos de GA4 no llevan empresa, ciudad ni categoría. Ese es el bloqueo n.º 1, y se
  resuelve con código (fase M1-M2 abajo), no con más investigación.

## 2. Lo que medimos hoy (fuentes y ventanas)

Todas las cifras: GA4 propiedad BuscoTrabajo.co y Search Console `sc-domain:buscotrabajo.co`,
**7 nov – 4 dic 2026 (28 días)** salvo que se indique. Ubersuggest = estimación.

### Audiencia (GA4)

| Métrica | Valor |
|---|---|
| Usuarios totales | 3.770 |
| Usuarios en Colombia | 2.969 (79 %) |
| Venezuela | 223 |
| EE. UU. | 267 (parte probablemente bots) |
| China (Weihai, 100 % escritorio) | 64 — patrón de bot, excluir |
| Móvil / escritorio | 57 % / 43 % |

Ciudades (usuarios activos): Bogotá 1.235 · Medellín 348 · Cali 217 · Barranquilla 117 ·
Caracas 88 · Cartagena 87 · Bucaramanga 58 · Cúcuta 47 · sin definir 322.

Primer canal del usuario: orgánico 1.624 (44 %) · directo 1.354 (36 %; incluye TikTok in-app) ·
**asistentes de IA 722 (19 %)** · referidos 27 · social 4.

### Comportamiento (GA4, eventos)

| Evento | Eventos | Usuarios | Lectura correcta |
|---|---|---|---|
| `view_job` | 5.768 | 2.547 | vio el detalle de una vacante |
| `search` | 9.993 | 927 | **usar 927 personas**; el evento se dispara con texto parcial (ver §4) |
| `select_job` | 5.205 | 369 | clic en un resultado de la lista |
| `outbound_apply` | 2.970 | 635 | **clic de postulación hacia la fuente**, NO postulación completada |
| `sign_up` | 724 | 723 | registros (GA4; el reporte real de Supabase puede diferir) |

Interés por fuente de la vacante (usuarios con eventos de vacante, `job_source`):
LinkedIn 1.124 · Magneto 1.087 · Elempleo 691 · Computrabajo 390 · WeRemoto 289 ·
**Portal oficial 225** · Glassdoor 175 · Workana 144 · GetOnBoard 61 · Indeed 41.

### Páginas de empresa más vistas (GA4, usuarios)

Mercado Libre 61 · Bancolombia 50 · TP 31 · Postobón 21 · Colsubsidio 16 · Grupo Éxito 15 ·
Rappi 15 · Avianca 14 · BBVA 14 · Adidas 12 · Falabella 12 · Mastercard 12 · Amazon 9 · Enel 9 ·
Sura 9 · Cargill 8 · Cemex 8 · Claro 8 · Nu 8 · Accenture 7 · Deloitte 7 · Terpel 7.
El directorio `/empresas` tuvo 191 usuarios.

### Qué buscan (GA4, término de búsqueda, usuarios; términos completos)

remoto 38 · abogado 26 · auxiliar 24 · analista 20 · asistente 19 · ingeniero 19 · conductor 17 ·
auxiliar administrativo 15 · desarrollador 15 · sin experiencia 15 · servicio al cliente 14 ·
coordinador 13 · digitador 13 · call center 12 · software 12 · data/datos 22 · junior 11 ·
sistemas 11 · auxiliar contable 9 · ingeniero civil 9 · recursos humanos 9 · ambiental 9 ·
asistente virtual 8 · docente 8 · QA 8 · supervisor 8 · java 7 · marketing/mercadeo 12 ·
logística 6 · SST 6 · vigilante 6 · psicología 6.

Familias (suma de usuarios por término, puede haber solapamiento): administrativo/auxiliar ≈ 104 ·
tecnología/datos ≈ 100 · servicio al cliente/comercial ≈ 43 · remoto ≈ 38 · ingeniería ≈ 33 ·
legal 26 · conductores 17 · sin experiencia 15.

Hubs con más usuarios: Bogotá 88 · Medellín 38 · remoto 28 · Barranquilla 25 · Bucaramanga 25 ·
Ibagué 20 · Armenia 17 · asesor comercial 16 · Cali 16 · auxiliar administrativo 14 · Cúcuta 14.

### Google (Search Console)

| Métrica | 28 días | 28 días anteriores |
|---|---|---|
| Clics | 3.310 | 775 (×4,3) |
| Impresiones | 95.100 | 16.200 (×5,9) |
| CTR | 3,5 % | 4,8 % |
| Posición media | 7,5 | 6,8 |

1.705 consultas distintas. Consultas que nombran empresas (impresiones): KMA Construcciones 79 ·
Banco Agrario 73 · Empresas Polar ≈ 150 (varias formas) · «trabaja con ARA» 55 · Prebel 51 ·
Conconcreto 50 · Chaneme 45 · Colsanitas 38 · Undergold ≈ 59 · Nequi 27 · Henkia 27 ·
Fundación Santa Fe 25 · Zentria 24.
Páginas `/empresas/*`: 265 páginas, 7.805 impresiones, 76 clics. Las de más impresiones: Bold 237 ·
Banco Agrario 223 · Xploy 198 · KMA 194 · Prebel 184 · Repsol (VE) 170 · Mentorhub 165 · GHL 156 ·
Distracom 143 · Casa Británica 134.

### Mercado (estimaciones)

- Ubersuggest: «empleos bogota» ≈ 14.800 búsquedas/mes en Colombia; el top 10 promedia DA 63.
  El CPC que muestra Ubersuggest no tiene moneda confirmada: no usarlo como argumento.
- Precios públicos de la competencia (fuente secundaria, Betterteam; **por validar** en cada
  portal): Computrabajo ≈ COP 115.950–168.200 + IVA por oferta; elempleo desde ≈ COP 99.000;
  elempleo y Magneto tienen publicación gratuita limitada. Referencia, no tarifa nuestra.

## 3. Productos realistas (en orden)

1. **Vacante destacada** por ciudad o cargo: aparece primero en el hub y en el buscador, con
   etiqueta «Destacada». Primero piloto gratis con 5-10 empresas para tener casos; luego precio
   por debajo de Computrabajo.
2. **Página de empresa verificada** (`/empresas/:slug` mejorada): logo, descripción, beneficios,
   sello «Portal oficial», vacantes oficiales arriba y reporte mensual de visitas a la página.
3. **Reporte de demanda laboral** (ciudad × cargo): qué buscan los candidatos, salarios
   publicados, volumen de vacantes. Para áreas de RR. HH., cajas de compensación, agencias,
   alcaldías. Ya existe la base en `/informes`.
4. Más adelante: patrocinio de guías/calculadoras/informes; publicidad CPM solo cuando el
   tráfico lo justifique (y AdSense esté aprobado).

Lo que **no** debemos prometer: número de postulaciones (no lo medimos), datos de edad/sexo
(no hay), datos personales de usuarios (nunca; solo agregados y anónimos).

## 4. Brechas de medición (lo que hay que construir)

| # | Brecha | Efecto | Arreglo | Tipo |
|---|---|---|---|---|
| B1 | Eventos de vacante sin `company`, `city`, `category` | no sabemos qué empresas generan más vistas/clics | añadir parámetros en `src/lib/analytics.ts` + registrar dimensiones | código + admin GA4 |
| B2 | `job_id` se envía pero no está registrado como dimensión | no se puede consultar | registrar en GA4 (no retroactivo: cuanto antes) | admin GA4, requiere tu OK |
| B3 | `search` se dispara con texto parcial ("a", "au", "aux") | 9.993 eventos inflados | disparar solo con la consulta asentada (debounce / submit) | código |
| B4 | GA4 tiene umbrales y bloqueadores | no sirve para facturar a una empresa | contadores propios en Postgres por empresa/día (vistas, clics de salida, vistas de página de empresa), agregados, sin PII | código + migración (requiere tu OK; ojo Disk IO de Supabase) |
| B5 | `users.preferred_roles` y `user_saved_jobs.company` sin explotar | perdemos la señal de demanda más limpia | reporte agregado de solo lectura | código |
| B6 | Sin edad/sexo (Google Signals apagado, CMP pendiente) | no hay demografía | solo tras CMP (D5) y aviso de privacidad | decisión |
| B7 | No hay página para empresas ni captura de leads | no hay embudo B2B | `/para-empresas` + formulario + reporte por empresa | código |
| B8 | Política de privacidad no cubre venta de datos agregados | riesgo Ley 1581 | revisar texto antes de vender reportes | legal |
| B9 | Medición mejorada de GA4 lee `?search=` sin sanear | posible PII | desactivar «Búsqueda en el sitio» (ya recomendado en `ANALYTICS-SEARCH-EVENTS.md`) | admin GA4 |

## 5. Embudo B2B propuesto

```
Empresa busca su nombre en Google ─┐
Candidato ve /empresas/:slug ──────┼─► banda «¿Eres de esta empresa? Ve cuántos candidatos te
Hubs ciudad / cargo ───────────────┘     ven» ─► /para-empresas (cifras en vivo) ─► formulario
                                         ─► reporte gratuito de su página ─► piloto de vacante
                                         destacada ─► plan pago
Prospección directa: empresas con señal (Banco Agrario, Empresas Polar, ARA, Prebel,
Conconcreto, Colsanitas, Nequi, Mercado Libre, Bancolombia) ─► correo con SUS números.
```

La prospección directa necesita B1+B4 (sus números) y un correo del dominio (D4 pendiente).

## 6. Fases de implementación (una por sesión)

Estado 2026-12-05: **M0 hecho** (dimensiones `job_id`, `job_company`, `job_city` creadas en
GA4; «Búsqueda en el sitio» ya estaba desactivada). **M1 hecho en código** (rama
`codex/b2b-event-dimensions`): empresa y ciudad en los eventos de vacante, búsqueda asentada.
La categoría se movió a M2 (se calcula en el servidor). Los datos nuevos empiezan a contar
desde el despliegue.

**M1 en producción** (PR #169, 2026-12-05). **M2 en código** (rama `codex/b2b-employer-stats`):
tabla `employer_daily_stats`, beacon `POST /api/metrics` y volcado cada 5 min detrás de
`EMPLOYER_STATS_ENABLED` (apagado por defecto). Operación y reversa: `docs/EMPLOYER-STATS.md`.
**M2 en producción y encendido** (PR #170; tabla migrada y `EMPLOYER_STATS_ENABLED=true` el 2026-12-05 18:43 UTC; primer reporte con filas a las 18:55 UTC).
**M3 en producción** (PR #171): página `/para-empresas` con contacto por
correo; formulario de contactos detrás de `EMPLOYER_LEADS_ENABLED` (apagado hasta aprobar
`docs/comercial/PRIVACIDAD-CONTACTOS-EMPRESAS-BORRADOR.md`).

- **M0 — configuración (sin código, la haces tú o la apruebas):** registrar `job_id` como
  dimensión; desactivar búsqueda en el sitio de la medición mejorada; dejar Signals apagado.
- **M1 — eventos enriquecidos:** `company`, `city`, `category` en `view_job`, `select_job`,
  `outbound_apply`, `apply_gate_open`; `search` asentado; pruebas en `tests/validate-analytics`.
- **M2 — contadores propios:** tabla agregada `employer_daily_stats` (upsert diario, sin filas
  por evento) + endpoint de beacon sin PII + reporte por empresa. Medir Disk IO antes/después.
- **M3 — `/para-empresas` + leads:** landing con cifras en vivo, formulario, reporte por empresa.
- **M4 — productos:** vacante destacada y página verificada (sin pagos al principio: piloto).
- **M5 — prospección:** primeras 20 empresas con su reporte.

Nota: se dejó en GA4 una exploración guardada «Formato libre 1» (usada para este análisis).
