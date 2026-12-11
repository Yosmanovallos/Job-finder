# Dominios oficiales de Venezuela para citar en guías (F7)

Comprobación: 2026-12-08, `curl` contra `https://<dominio>/` y `http://<dominio>/` (timeout 20 s) desde un único punto de red (equipo del proyecto, fuera de Venezuela). Muchos sitios del Estado venezolano bloquean IP extranjeras o están intermitentes: un `000` puede ser bloqueo geográfico y no caída real. Repetir la prueba antes de cambiar el validador y, si es posible, desde otra red.

`000` = sin respuesta (timeout, DNS o TLS). `→` = redirección.

## Conclusión para el validador

Un comodín `*.gob.ve` **no basta y tampoco es suficiente por sí solo**:

1. El IVSS redirige `www.ivss.gob.ve` → **`www.ivss.gov.ve`** (dominio `.gov.ve`, no `.gob.ve`).
2. El Banco Central es **`bcv.org.ve`** (no `.gob.ve`) y el Sistema Patria es **`patria.org.ve`**.
3. Varios `.gob.ve` clave (TSJ, Ministerio del Trabajo `minpptrass`, CNE, Imprenta Nacional/Gaceta) no responden por https desde nuestra red.

Propuesta: lista blanca explícita (no comodín abierto) con los dominios marcados «Sí» abajo, más `ivss.gov.ve` y `bcv.org.ve`. Mantener la exigencia de https. Para normas cuyo único texto oficial no responde por https (decretos de salario, inamovilidad), la guía da el número de decreto y de Gaceta **sin enlace** con la nota «fuente oficial https no disponible al 2026-12-08», o enlaza la ficha de la ley en `asambleanacional.gob.ve` cuando exista.

`patria.org.ve` no se recomienda como fuente: es un portal de trámites con acceso por usuario, no publica normas.

## Tabla de resultados

| Dominio | Entidad | https | http | Estado / uso |
|---|---|---|---|---|
| www.asambleanacional.gob.ve | Asamblea Nacional | Sí (200) | 000 | **Recomendado.** Única fuente oficial https con el texto de la LOTTT (PDF escaneado, 72 págs., 200 OK). Ficha: https://www.asambleanacional.gob.ve/leyes/sancionadas/decreto-n0-8938-mediante-el-cual-se-dicta-el-decreto-con-rango-valor-y-fuerza-de-la-ley-organica-del-trabajo-los-trabajadores-y-las-trabajadoras · PDF: https://www.asambleanacional.gob.ve/storage/documentos/leyes/decreto-n0-8938-mediante-el-cual-se-dicta-el-decreto-con-rango-valor-y-fuerza-de-la-ley-organica-del-trabajo-los-trabajadores-y-las-trabajadoras-20211109135532.pdf |
| www.mppef.gob.ve | Min. Economía y Finanzas | Sí (200) | 302 | Recomendado. Publicó el «Plan Venezuela Renace» (nov. 2026) que menciona el ingreso mínimo integral; el PDF concreto devolvió 404 a `curl` el 2026-12-08 (visto solo en el índice del buscador). |
| www.presidencia.gob.ve | Presidencia | Sí (200) | 301 | Funciona; las notas encontradas son antiguas. No se encontró nota del anuncio del 30-04-2026. |
| www.saime.gob.ve | SAIME (cédula, pasaporte) | Sí (200) | 000 | Recomendado para documentos de identidad. |
| siic.saime.gob.ve | SAIME (trámites) | Sí (200) | 000 | Portal de trámites. |
| www.ivss.gob.ve → **www.ivss.gov.ve** | IVSS (seguro social) | Sí (200, tras redirección a `.gov.ve`) | 301 | Recomendado, pero el validador debe aceptar `ivss.gov.ve`. |
| www.seniat.gob.ve → seniatenlinea.seniat.gob.ve | SENIAT (RIF) | Redirige; destino 403 | 301 | Intermitente / bloquea bots. Citar con cautela. |
| www.inpsasel.gob.ve | INPSASEL (salud laboral) | Sí (200) | 403 | Utilizable. |
| www.banavih.gob.ve | BANAVIH (FAOV) | Sí (200) | 301 | Utilizable. |
| www.inces.gob.ve | INCES | Sí (200) | 200 | Funciona, pero el PDF de la LOTTT que alojaba (`/wp-content/uploads/2017/10/lot.pdf`) da 404. |
| www.ine.gob.ve → ine.gob.ve | INE (estadística) | Sí (200) | 301 | Utilizable. |
| www.mppre.gob.ve → mppre.gob.ve | Cancillería VE | Sí (200) | 302 | Utilizable. |
| www.conatel.gob.ve → conatel.gob.ve | CONATEL | Sí (200) | 302 | Utilizable (no pertinente). |
| www.cgr.gob.ve | Contraloría | Sí (200) | 403 | No pertinente. |
| www.mintur.gob.ve | Turismo | Sí (200) | 522 | No pertinente. |
| www.bcv.org.ve | Banco Central (tasa oficial) | Sí (200) | 301 | **Útil** (tasa BCV, tasas de interés de prestaciones). Dominio `.org.ve`. |
| www.patria.org.ve | Sistema Patria | Sí (200) | 302 | No recomendado como fuente (portal con login). |
| www.tsj.gob.ve / tsj.gob.ve / historico.tsj.gob.ve | TSJ (Gaceta Oficial digital) | **No (000)** | 000 | Caído o bloqueado. Era la vía habitual para consultar Gacetas. |
| www.minpptrass.gob.ve | Ministerio del Trabajo | **No (000)** | 000 | Caído o bloqueado. |
| www.cne.gob.ve | CNE | **No (000)** | 000 | Caído o bloqueado. |
| www.imprentanacional.gob.ve | Imprenta Nacional (Gaceta) | **No (000)** | 200 | Solo http: no cumple la regla https. |
| www.ministeriopublico.gob.ve | Ministerio Público | **No (000)** | 200 | Solo http. |
| www.gacetaoficial.gob.ve | (Gaceta) | No (000) | n/d | Sin respuesta. |
| spgoin.imprentanacional.gob.ve | Imprenta Nacional | No (000) | n/d | Sin respuesta. |
| www.minci.gob.ve | Comunicación | No (000) | 000 | Sin respuesta. |
| www.mppeu.gob.ve | Educación Universitaria | No (000) | 000 | Sin respuesta. |
| www.vtv.gob.ve | VTV | No (000) | 000 | Sin respuesta (y es medio, no fuente normativa). |
| www.mintrabajo.gob.ve / www.vicepresidencia.gob.ve | (no existen o no responden) | No | n/d | No usar. |

## No oficiales que aparecen al buscar Gacetas (no usar como fuente oficial)

- `pandectasdigital.blogspot.com` (responde 200): blog que reproduce Gacetas. Útil para que el redactor verifique, **no** para citar.
- `accesoalajusticia.org`, `finanzasdigital.com`, `vlexvenezuela.com`, `traviesoevans.com`, KPMG/Deloitte: secundarias.
- `faolex.fao.org/docs/pdf/ven219669.pdf`: copia de la LOTTT en la base FAOLEX de la FAO (organismo internacional, no venezolano), escaneada.

## Dominios mínimos a añadir al validador (propuesta)

`asambleanacional.gob.ve`, `mppef.gob.ve`, `presidencia.gob.ve`, `saime.gob.ve`, `ivss.gov.ve`, `inpsasel.gob.ve`, `banavih.gob.ve`, `bcv.org.ve`, `seniat.gob.ve` (con advertencia), `mppre.gob.ve`, `ine.gob.ve`. Si se acepta `*.gob.ve` como patrón, añadir aparte `ivss.gov.ve` y `bcv.org.ve`.
