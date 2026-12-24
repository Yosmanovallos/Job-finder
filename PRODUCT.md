# Producto — BuscoTrabajo

> **Borrador.** Los principios de abajo esperan la aprobación del dueño.

[BuscoTrabajo.co](https://buscotrabajo.co) reúne en un solo lugar vacantes
públicas de Colombia y Venezuela, sin duplicados y con enlace a la oferta
original. El código está en `job-radar-apify/`.

## Para quién

1. **Quien busca empleo**, sobre todo desde el celular y en cualquier oficio, no
   solo tecnología. Es la prioridad cuando hay un conflicto.
2. **Empresas** que quieren entender o mejorar cómo se ven sus vacantes.
3. **Clientes de datos y agentes de IA**, por interfaces con límites claros.

## Principios (por aprobar)

1. **Encontrar rápido.** Una persona debe llegar a vacantes útiles en segundos,
   sin cuenta y desde un celular modesto.
2. **Nada inventado.** Si la fuente no dice el salario, el requisito o la fecha,
   se muestra que no lo sabemos.
3. **La fuente siempre visible.** Cada vacante dice de dónde viene y enlaza a la
   publicación original.
4. **La persona decide.** No postulamos por nadie ni enviamos nada en su nombre.
5. **Vigencia honesta.** Las vacantes salen a los 30 días como máximo y no se
   afirma que una siga abierta sin haberlo comprobado.
6. **Pocos datos personales.** Solo los necesarios, sin venderlos.
7. **Crecer sin gastar de más.** Primero optimizar; ningún plan pagado sube sin
   aprobación del dueño.

## Qué no hacemos

- Postulación automática o generación de hojas de vida en producción.
- Sellos o verificación de empresas sin un pedido expreso.
- Saltar CAPTCHA, inicios de sesión o bloqueos de otros sitios.

## Cómo sabemos que va bien

Personas que encuentran una vacante y abren la oferta original, cuentas nuevas,
visitas desde Google y velocidad de la primera visita. Definiciones en
[embudo](job-radar-apify/docs/ANALYTICS-FUNNEL.md) y
[búsquedas](job-radar-apify/docs/ANALYTICS-SEARCH-EVENTS.md).

## Más detalle

- [Plan de producción](job-radar-apify/docs/PROD-IMPROVEMENTS-PLAN.md) y
  [cambios en curso](job-radar-apify/openspec/README.md)
- [Vigencia y archivo de vacantes](job-radar-apify/docs/adr/0008-private-job-archive.md)
- [Vacantes oficiales de empresas](job-radar-apify/docs/adr/0006-direct-employers.md)
- [Interfaces para agentes](job-radar-apify/docs/AGENT-READINESS-RUNBOOK.md)
- [Diseño](DESIGN.md) · [Seguridad](SECURITY.md) · [Revisión](REVIEW.md)
