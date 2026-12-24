# Proposal: `company-page-content`

- **Estado:** implementado en `codex/seo-company-pages`, sin desplegar.

## Por qué

Las páginas de empresa reciben impresiones, pero su HTML solo tenía el nombre y la lista de
vacantes, y ninguna está en un sitemap. Una empresa sin vacantes respondía un 404 sin salida.

## Qué cambia

1. Bloque de datos en `/empresas/:slug` y `/ve/empresas/:slug` (ciudades, cargos, modalidad,
   fuentes, fecha), calculado con las filas que la página ya carga: sin consultas ni campos
   de API nuevos. `BreadcrumbList` Empresas › empresa.
2. 404 real con `noindex`, sin canonical y con enlaces, para una empresa sin vacantes.
3. `sitemap-companies.xml`: empresas con 10 o más vacantes activas.
4. `/empleos/sin-experiencia` enlaza sus versiones de ciudad que pasan la guarda.
5. La calculadora de liquidación dice que es independiente del Ministerio del Trabajo.

## Decisiones

- **404 y no 200 vacío:** una página sin vacantes sería un soft 404. El cambio ayuda al
  visitante; no conserva el posicionamiento de esa URL.
- **Sin rango salarial:** una misma empresa mezcla pagos por día y por mes.
- **Fuera del sitemap:** iniciales de personas («J.»), portales, nombres genéricos y la versión
  de Venezuela de una empresa ya listada en Colombia. Siguen accesibles, sin `noindex`.
- **Coste:** una consulta por país cada 6 h como máximo, en serie y con caché propia.

## Rollback

`COMPANY_SITEMAP_ENABLED=false` retira el sitemap. El resto se revierte con el commit.
