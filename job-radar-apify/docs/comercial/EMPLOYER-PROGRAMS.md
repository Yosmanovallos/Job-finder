# M4 — Empresa verificada y vacante destacada (dormido)

Estado: **construido y apagado**. En producción no cambia nada hasta que el
dueño apruebe la lista de abajo, se agregue un registro revisado a
`data/employer-programs.json` y se ponga `EMPLOYER_PROGRAMS_ENABLED=true`
en Render.

## Qué hace

En la página de una empresa (`/empresas/:slug`, `/ve/empresas/:slug` y su
API `/api/companies/:slug`), y solo ahí:

- **Insignia «Empresa verificada»** junto al nombre.
- **Una vacante «Destacada por la empresa»** arriba de la lista, con esa
  etiqueta visible.

No toca: el dashboard ni su orden, el schema JobPosting, los sitemaps, los
hubs de ciudad/rol, el title, la descripción, el canonical ni el JSON-LD de
la página de empresa. Mismas vacantes, solo cambia el orden en esa página.

## Reglas (fallan cerradas)

| Caso | Resultado |
|---|---|
| Flag apagado (default) | Nada. HTML y API idénticos byte a byte (probado en `validate-employer-programs-http.ts`). |
| Registro sin `slug`, `country`, `verified_at`, `method` o `verified_by` | Ignorado: sin insignia. Se registra en el log una vez. |
| Archivo JSON roto | Programas apagados, log una vez, el servidor sigue. |
| Vacante destacada que no está activa en esa página (cerrada, de otra empresa u otro país) | No se destaca; la insignia queda. |
| Hoy (hora Bogotá) fuera de `featured_from`…`featured_until` | No se destaca; la insignia queda. |
| Registro de otro país (CO vs VE) | No aplica. |

## Formato del registro

El archivo del repo **es** el registro de verificación: cada insignia
queda en un commit revisado que dice quién verificó, cómo y cuándo.

```json
{
  "programs": [
    {
      "slug": "acme-sas",
      "country": "CO",
      "verified_at": "2027-01-10",
      "method": "Correo desde @acme.com.co + certificado de Cámara de Comercio revisado",
      "verified_by": "Nombre de quien verificó",
      "featured_job_id": "<jobId de /api/companies/acme-sas?country=CO>",
      "featured_from": "2027-01-10",
      "featured_until": "2027-02-09"
    }
  ]
}
```

`slug` es el de la URL canónica `/empresas/<slug>`. Los tres campos
`featured_*` son opcionales, pero van los tres o ninguno.

## Lista para el dueño antes de encender

1. **Definir «verificada»**: qué prueba se acepta (correo desde el dominio
   de la empresa, certificado de Cámara de Comercio, RUT) y quién la
   revisa. Escribirlo en `method`.
2. **Qué se vende y a qué precio**: hoy no hay pagos activos. Mientras
   tanto puede ser gratis/piloto; no publicar precios en `/para-empresas`
   sin aprobarlos.
3. **Texto legal**: términos del servicio para empresas (qué significa la
   insignia, que no es aval de la oferta, retiro si la empresa deja de
   cumplir).
4. **Primer registro**: PR con la entrada en `data/employer-programs.json`;
   CI corre `employer-programs` (unit + integración).
5. **Encender**: `EMPLOYER_PROGRAMS_ENABLED=true` en Render (redeploy).
   Verificar `/api/companies/<slug>?country=CO` (campo `program`), la
   página con la insignia, y `seo-drift compare` de esa página (0 CRITICAL).
6. **Apagar**: quitar la variable o el registro. No hay datos en base de
   datos que limpiar.

## Pruebas

`npx tsx scripts/run-isolated-tests.ts employer-programs` (también corren en
`unit` e `integration`).
