# Pendientes del dueño — B2B (2026-12-05)

Todo lo que necesita una decisión o una acción tuya. Nada de esto se envió
ni se publicó.

## 1. Encender los contadores (M2) — 2 minutos

Render → servicio `job-radar-apify` → Environment → agregar
`EMPLOYER_STATS_ENABLED` = `true` → Save (redepliega solo). La tabla ya
está creada en producción (2026-12-05). A los 15 min, el modo
`employer-stats-report` del workflow `direct-employers-tick` debe mostrar
filas. Para apagar: borrar la variable.

## 2. Precios de la competencia — verificación

| Portal | Página oficial revisada | ¿Precio público para Colombia? |
|---|---|---|
| Computrabajo | co.computrabajo.com (empresas) | No publica tarifas abiertas; las cifras COP 115.950–168.200 + IVA vienen de Betterteam (tercero, sin fecha verificable). |
| elempleo | elempleo.com/co/productos-servicios | No publica tarifas para Colombia; ofrece 1 publicación gratis a empresas nuevas (desde 2025) y cotización con asesor. La cifra «desde COP 99.000» es de un tercero. |

Conclusión: **no usar esos precios en ningún material** hasta tener una
cotización real (pedirla como empresa en cada portal). El media kit no
muestra precios.

## 3. Texto de privacidad para el formulario (M3)

Borrador en `PRIVACIDAD-CONTACTOS-EMPRESAS-BORRADOR.md`. Mientras no lo
apruebes, `/para-empresas` solo muestra el correo y el formulario sigue
apagado.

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
- **M4 (vacante destacada / empresa verificada):** no se construyó. Antes
  hace falta que definas: qué significa «verificada» (cómo se comprueba que
  quien escribe representa a la empresa), qué se vende, a qué precio y cómo
  se cobra (hoy no hay pagos activos). Con eso se implementa detrás de un
  flag apagado.
- **Media kit:** actualizar sus cifras cuando haya 4 semanas de contadores
  propios (fecha sugerida: 2027-01-05).
