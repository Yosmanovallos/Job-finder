# CV adaptado — guía para encenderlo, venderlo y apagarlo

Decisiones: `docs/adr/0018-cv-tailoring-quality-first.md`. Página: `/adaptar-cv`.
Con `CV_STUDIO_ENABLED` sin definir, la página y `/api/cv` responden 404 y nada
del resto del sitio cambia.

## Cómo funciona

1. `src/cv-studio/job-link/` lee la vacante: base propia, API o JSON-LD de la
   página, y si no se permite, pide pegar el texto. LinkedIn nunca se descarga.
2. `src/cv-studio/cv-file/` saca el texto de PDF o Word en un proceso aparte con
   topes de memoria y tiempo. El archivo no se guarda.
3. `src/cv-tailor/` adapta el CV. Nombre, contacto, documento, edad, estado civil
   y referencias se quitan antes de llamar al modelo.
4. `src/cv-studio/service/` guarda el avance cifrado y lo cuenta en vivo.
5. `src/cv-studio/document/` dibuja las seis plantillas en pantalla, PDF y Word.

La vacante se empieza a leer al pegar el link o el texto, antes de subir el CV
(`service/ahead.ts`), con un tope propio y sin pasar del 80 % del tope diario. A
los 48 segundos no se espera más a la IA (`hardMs` en `pipeline.ts`): lo que
falte queda con las palabras de la persona, nunca con un texto sin comprobar.

### Qué portales se leen

Medido el 24 de diciembre de 2026, con una sola visita por vacante: Elempleo 12
de 12, Magneto 12 de 12 y páginas de empresas 12 de 13. Computrabajo rechaza la
lectura (0 de 12) y LinkedIn no se lee: para esas dos se busca la vacante en
nuestra base y, si no está, la página pide pegar el texto y lo explica. No se
intenta saltar ningún bloqueo. Para repetirlo: `scripts/cv-quality/links.ts`.

## Encenderlo (lo hace el dueño, en este orden)

1. Revisar y unir el PR. Unirlo no enciende nada.
2. Crear las tablas `cvt_*` (todas nuevas, con RLS y sin acceso público):
   `npx tsx scripts/migrate-cv-studio.ts --dry-run` y, si está bien, el mismo
   comando con la opción que el propio script pide para la base remota.
3. En Render, definir:

| Variable | Qué es |
|---|---|
| `CV_STUDIO_ENABLED` | `true` para encender |
| `CV_STUDIO_SECRET` | 32 caracteres o más, al azar. Si cambia, los CV guardados dejan de abrirse |
| `CV_AI_API_KEY`, `CV_AI_WORKSPACE_ID` | Llave de Qwen, región de EE. UU. |
| `CV_MODEL_WRITER`, `CV_MODEL_JUDGE`, `CV_MODEL_SECOND`, `CV_MODEL_COMPOSER` | Solo para cambiar de modelo. Sin definir, se usan los que se midieron |
| `CV_FREE_RUNS` | CV gratis por persona (1) |
| `CV_FREE_PER_IP_DAY` | Gratis por conexión y día (8) |
| `CV_DAILY_BUDGET_USD` | Tope diario de gasto en IA (1). Al llegar, se avisa y no se cobra |
| `CV_KEEP_HOURS` | Horas que se guarda el CV cifrado (24) |

4. Hacer un CV propio de principio a fin en producción antes de anunciarlo.
   Ninguna página del sitio enlaza todavía a `/adaptar-cv`.

## Vender

| Variable | Qué es |
|---|---|
| `CV_PASS_PRICE_COP` | Precio en pesos. Sin precio no hay venta |
| `CV_PASS_DAYS`, `CV_PASS_RUNS` | Duración y cantidad de CV (30 y 20) |
| `CV_PASS_METHODS` | Medios de pago activos en Wompi, separados por comas. Sin definir, la pantalla dice que se ven en Wompi |
| `CV_PASS_REFUND` | Regla de devolución, en una frase. Sin definir no se promete ninguna |
| `CV_SUPPORT_EMAIL` | Correo para problemas de pago. Sin definir, el de contacto del sitio |
| `CV_SELLER_NAME` | Quién vende. Sin definir no se muestra |
| `WOMPI_PUBLIC_KEY`, `WOMPI_INTEGRITY_SECRET`, `WOMPI_EVENTS_SECRET` | Llaves de Wompi |
| `CV_PAYMENTS_LIVE` | `true` solo para cobrar de verdad; sin ella, una llave `pub_prod_` no se usa |

- El pase se paga una vez y no se renueva. Lo entrega solo el aviso firmado de
  Wompi, después de comparar monto y moneda. Un aviso repetido no entrega otro.
- El evento de Wompi llega a la misma dirección que ya usa el sitio.
- Un CV que falla o no encaja con la vacante no se descuenta.
- **Antes de cobrar**, el dueño debe actualizar los textos que hoy dicen que el
  sitio es gratis y no procesa pagos: `src/lib/legal-content.ts` y
  `src/lib/agent-readiness.ts`, y revisar con su contador factura e impuestos.

## Mirar cómo va

- `cvt_spend_daily`: gasto, CV y llamadas por día. `cvt_link_outcomes`: qué
  portales se leen y cuáles no. Ninguna guarda datos de personas.
- Registros: `cv_run`, `cv_run_failed`, `cv_run_error`, `cv_purge_error`. Nunca
  llevan texto del CV.

## Apagarlo

Quitar `CV_STUDIO_ENABLED`. Para dejar de vender y seguir entregando, quitar
`CV_PASS_PRICE_COP`: los pases pagados siguen sirviendo.

## Comprobarlo

- `npm run test:unit` incluye el motor, los links, los archivos y los documentos.
- `npx tsx scripts/run-isolated-tests.ts cv-studio-http`: cupos, pagos de prueba,
  cifrado, borrado y reinicios, con una base desechable.
- `scripts/cv-quality/`: medición con IA real, por un puente que abre el dueño con
  tope de gasto. El puente también acepta Gemini, OpenAI y Anthropic si el dueño
  los nombra al abrirlo (`--providers openai,anthropic`), solo para comparar modelos con los mismos
  casos: el producto sigue con Qwen. Cambiarlo en el producto exige ganar esa
  comparación, sumar el proveedor a `src/cv-studio/service/ai.ts` y al aviso de
  privacidad, y no usar una cuenta gratuita que entrene con los datos.
