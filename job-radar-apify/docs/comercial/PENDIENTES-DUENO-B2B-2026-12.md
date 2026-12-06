# Pendientes del dueño — B2B (2026-12-05)

Todo lo que necesita una decisión o una acción tuya. Nada de esto se envió
ni se publicó.

## 1. Encender los contadores (M2) — 2 minutos

Render → servicio `job-radar-apify` → Environment → agregar
`EMPLOYER_STATS_ENABLED` = `true` → Save (redepliega solo). La tabla ya
está creada en producción (2026-12-05). A los 15 min, el modo
`employer-stats-report` del workflow `direct-employers-tick` debe mostrar
filas. Para apagar: borrar la variable.

## 2. Precios de la competencia — verificación (2026-12-05)

**elempleo** — página oficial https://www.elempleo.com/co/productos-servicios
(«Planes empresariales para publicación de ofertas»), leída el 2026-12-05:

| Producto | Precio publicado | Incluye (según la página) |
|---|---|---|
| Oferta gratis | $0 | 1 oferta, sin ver hojas de vida |
| Basic | $118.487 + IVA | 1 oferta, vigencia 45 días |
| Advance | $238.655 + IVA | 1 oferta, 5 hojas de vida, 45 días |
| Full | $479.832 + IVA | 1 oferta, 10 hojas de vida, 60 días |
| Flexi Lite | $5.231.933 + IVA | 20 ofertas, 100 hojas de vida |
| Flexi Pro | $6.701.681 + IVA | 30 ofertas, 250 hojas de vida |
| Flexi Plus | $9.327.731 + IVA | 50 ofertas, 500 hojas de vida |

(Los días de vigencia se leyeron de la tabla comparativa por orden de
columnas; confirmar al cotizar.)

**Computrabajo** — la página de empresas (empresa.co.computrabajo.com)
rechaza la lectura automática (HTTP 403). Las cifras COP 115.950–168.200 +
IVA vienen de Betterteam (tercero, sin fecha verificable): **no usarlas**
hasta verlas en la página oficial o en una cotización.

Lectura: un aviso de pago en elempleo cuesta entre ~$118 mil y ~$480 mil +
IVA. BuscoTrabajo no debe ponerse precio hasta tener cifras propias de M2.

## 3. Texto de privacidad para el formulario (M3)

✅ Hecho. Aprobado por el dueño el 2026-12-05 tal como estaba (conservación
24 meses) y publicado en `/legal/privacidad` (PR #175). Tabla
`employer_leads` migrada (RLS, sin permisos públicos) y
`EMPLOYER_LEADS_ENABLED=true` en Render desde el 2026-12-06: el formulario de
`/para-empresas` está encendido. Contactos: workflow `employer-leads-report`
(sin datos personales); filas completas en Supabase.

## 4. Borradores de contacto a empresas (M5) — NO enviados

Usar solo con cifras reales de `employer-stats-report` (después de unas
semanas con el contador encendido) y solo con correos de contacto
corporativos públicos. Una empresa, un correo, enviado por ti.

**Asunto:** Cuántas personas vieron las vacantes de {Empresa} en BuscoTrabajo

> Hola, equipo de talento de {Empresa}:
>
> Soy {tu nombre}, de BuscoTrabajo (buscotrabajo.co), un buscador que reúne
> vacantes de portales de empleo y de los portales oficiales de las empresas
> en Colombia y Venezuela.
>
> Entre el {fecha inicio} y el {fecha fin}, las vacantes de {Empresa} se
> abrieron {N vistas} veces en BuscoTrabajo y generaron {N clics} clics
> hacia la oferta original (un clic no es una postulación confirmada). Su
> página de empresa recibió {N visitas} visitas. Son cifras agregadas, sin
> datos de las personas.
>
> Si les sirve, les envío el detalle por ciudad y por tipo de cargo, o
> corregimos lo que vean mal en su página:
> https://buscotrabajo.co/empresas/{slug}
>
> Gracias,
> {tu nombre}

Reglas: nunca redondear hacia arriba, siempre la ventana de fechas, nada
de "candidatos" ni "postulaciones" (no los medimos).

## 5. Informe por empresa — cómo armarlo

`employer-stats-report` da, por país y últimos N días: vistas, clics a la
oferta y visitas a la página, por empresa, ciudad y categoría. Para una
empresa concreta: consulta en Supabase
`SELECT day, metric, count FROM employer_daily_stats WHERE dim_type='company' AND dim_key='{slug}' ORDER BY day;`

## 6. Decisiones abiertas

- **Google Signals / CMP:** siguen apagados (sin banner de consentimiento
  certificado no hay datos demográficos). No bloquea nada de lo anterior.
- **M4 (vacante destacada / empresa verificada):** construido y **apagado**
  (`EMPLOYER_PROGRAMS_ENABLED` sin definir, `data/employer-programs.json`
  vacío). Para encenderlo hace falta que definas qué significa «verificada»
  (qué prueba se acepta y quién la revisa), qué se vende, a qué precio y
  cómo se cobra (hoy no hay pagos activos), y los términos. Lista completa
  en `docs/comercial/EMPLOYER-PROGRAMS.md`.
- **Media kit:** actualizar sus cifras cuando haya 4 semanas de contadores
  propios (fecha sugerida: 2027-01-05).
