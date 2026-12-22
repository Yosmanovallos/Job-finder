// JSON Schemas of every response (OpenAPI 3.1). The tests validate real
// responses against them, so a field added in types.ts must be added here.

export type Schema = Record<string, unknown>;

const str = (description?: string, example?: unknown): Schema => ({ type: "string", ...(description && { description }), ...(example !== undefined && { example }) });
const int = (description?: string): Schema => ({ type: "integer", ...(description && { description }) });
const bool = (description?: string): Schema => ({ type: "boolean", ...(description && { description }) });
const nullable = (schema: Schema): Schema =>
  "$ref" in schema ? { anyOf: [schema, { type: "null" }] } : { ...schema, type: [schema.type as string, "null"], ...(schema.enum ? { enum: [...(schema.enum as unknown[]), null] } : {}) };
const list = (items: Schema, description?: string): Schema => ({ type: "array", items, ...(description && { description }) });
const date = (description?: string): Schema => ({ type: "string", format: "date-time", ...(description && { description }) });
const obj = (properties: Record<string, Schema>, description?: string, optional: string[] = []): Schema => ({
  type: "object",
  ...(description && { description }),
  properties,
  required: Object.keys(properties).filter((name) => !optional.includes(name)),
  additionalProperties: false
});
const ref = (name: string): Schema => ({ $ref: `#/components/schemas/${name}` });
const anyObject = (description: string): Schema => ({ type: "object", description, additionalProperties: true });

const country = { type: "string", enum: ["CO", "VE"] };
const workplace = { type: "string", enum: ["remote", "hybrid", "onsite"] };
const openJobs = obj({ total: int(), CO: int(), VE: int() }, "Vacantes activas. Las remotas sin país solo suman en total.");

export const COMPONENT_SCHEMAS: Record<string, Schema> = {
  Job: obj({
    id: { ...str("Identificador estable de la vacante."), format: "uuid" },
    status: { type: "string", enum: ["active", "closed"] },
    title: str("Cargo, tal como lo publica la fuente."),
    company: obj({ id: nullable(str("Úsalo en /companies/{id}.")), name: nullable(str()) }, "Los dos campos son null cuando la empresa es confidencial."),
    location: obj({
      raw: nullable(str("Texto de la fuente.")),
      city: nullable(str("Ciudad normalizada, si es una de /catalogs.")),
      country: { ...nullable(country), description: "null = remota, visible en ambos países." }
    }),
    workplace_type: { ...nullable(workplace), description: "Lo que declara la fuente o, si no lo declara, lo que dice el título o la ubicación." },
    freelance: bool("true = proyecto independiente, no empleo."),
    employment_type: nullable(str("Tipo de empleo que declara la fuente.")),
    roles: list(str(), "Cargos del catálogo que coinciden con el título."),
    salary: {
      ...nullable(obj({ min: nullable({ type: "number" }), max: nullable({ type: "number" }), currency: nullable(str()), raw: nullable(str("Texto original.")) })),
      description: "null = la fuente no lo publica. Nunca se estima. El periodo (mes, hora) solo se conoce si raw lo dice."
    },
    description: nullable(str("Texto de la fuente, sin correos ni teléfonos.")),
    requirements: list(str()),
    technologies: list(str()),
    source: obj({
      primary: str("Portal del enlace original."),
      all: list(str(), "Todos los portales donde se encontró."),
      official: bool("true = está en el portal de empleo de la propia empresa.")
    }),
    links: obj({ original: str("Publicación original. Consérvala al mostrar la vacante."), buscotrabajo: str("Ficha en BuscoTrabajo.co.") }),
    dates: obj({
      published: date(),
      first_seen: date("Primera vez que la encontramos."),
      last_seen: nullable(date("Última vez que la vimos en la fuente.")),
      expires: nullable(date("Vencimiento que declara la fuente.")),
      closed: nullable(date("Cuándo salió de nuestro catálogo."))
    }),
    missing_fields: list(str(), "Datos que la fuente no entregó.")
  }),
  Change: {
    oneOf: [
      obj({ type: { type: "string", enum: ["new", "modified"] }, id: str(), job: ref("Job") }),
      obj({
        type: { type: "string", enum: ["closed"] },
        id: str(),
        closed_at: date(),
        reason: { type: "string", enum: ["replaced", "no_longer_listed", "source_disabled"] },
        replaced_by: nullable(str("Id de la vacante que la reemplaza."))
      })
    ]
  },
  Count: obj({ name: str(), open_jobs: int() }),
  Company: obj({
    id: str("Identificador estable de la empresa."),
    name: str(),
    aliases: list(str(), "Otras formas en que las fuentes escriben el nombre."),
    website: nullable(str()),
    careers_url: nullable(str("Portal oficial de empleo.")),
    careers_platform: nullable(str("Sistema de ese portal.")),
    open_jobs: openJobs,
    cities: list(ref("Count"), "Hasta 10."),
    roles: list(ref("Count"), "Hasta 10."),
    sources: list(ref("Count")),
    reputation: list(
      obj({ source: str(), score: nullable({ type: "number" }), scale: str(), reviews: nullable(int()), url: str() }),
      "Reputación como empleador, con su fuente pública."
    ),
    links: obj({ buscotrabajo: nullable(str()) })
  }),
  Salary: obj({
    city: nullable(str("null = todas las ciudades.")),
    role: nullable(str("null = todos los cargos.")),
    currency: str(),
    sample: int("Vacantes con salario publicado. Mínimo 30."),
    p25: { type: "number" },
    median: { type: "number" },
    p75: { type: "number" }
  }),
  MarketSummary: obj({
    country,
    period: str("AAAA-MM", "2026-12"),
    available_periods: list(str(), "Informes mensuales guardados que puedes pedir con period."),
    report: anyObject("Totales por ciudad, cargo, modalidad, fuente y empresa. Un grupo con menos de 10 vacantes es null o no aparece. report.methodology explica cada cifra.")
  }),
  Catalog: obj({
    country,
    cities: list(ref("Count")),
    roles: list(ref("Count")),
    sources: list(obj({ name: str(), open_jobs: int(), last_seen: nullable(date("Última vez que vimos una vacante en esta fuente.")) })),
    employment_types: list(ref("Count")),
    workplace_types: list(ref("Count"))
  }),
  ExportInfo: obj({
    available: bool(),
    generated_at: nullable(date()),
    change_cursor: nullable(str("Úsalo en /changes después de cargar el archivo.")),
    files: list(obj({ country: { type: "string", enum: ["CO", "VE", "all"] }, jobs: int(), bytes: int("Tamaño comprimido."), url: str() }))
  }),
  Usage: obj({
    client: str(),
    plan: str(),
    access_ends_at: nullable(date()),
    vacancies: obj({ limit: int(), used: int(), remaining: int(), resets_at: nullable(date()) }),
    requests: obj({ limit_per_day: int(), used_today: int(), remaining_today: int(), limit_per_second: int(), resets_at: date() }),
    exports: obj({ limit_per_day: int(), used_today: int() }),
    history: list(obj({ day: { type: "string", format: "date" }, requests: int(), vacancies: int(), exports: int() }), "Últimos 31 días con consumo.")
  }),
  Status: obj({
    api_version: str(),
    refreshed_at: date("Última actualización completa."),
    stale: bool("true = la actualización está retrasada."),
    open_jobs: int("Vacantes activas en el catálogo."),
    change_cursor: str("Posición actual del registro de cambios."),
    sources: list(obj({ name: str(), open_jobs: obj({ CO: int(), VE: int() }, "Las remotas sin país cuentan en los dos."), last_seen: nullable(date()) }))
  }),
  Meta: obj(
    {
      count: int("Elementos en esta respuesta."),
      total: int("Total que cumple los filtros. Solo en la primera página."),
      next_cursor: nullable(str("Envíalo como cursor para seguir. null = no hay más.")),
      has_more: bool(),
      change_cursor: str("Solo en la primera página de /jobs: guárdalo para /changes."),
      refreshed_at: date()
    },
    undefined,
    ["total", "change_cursor"]
  ),
  Error: obj({
    error: obj({ code: str(), message: str(), hint: str("Qué hacer."), request_id: str(), docs: str() }, undefined, ["hint"])
  })
};

export const dataOf = (name: string): Schema => obj({ data: ref(name) });
export const listOf = (name: string): Schema => obj({ data: list(ref(name)) });
export const pageOf = (name: string): Schema => obj({ data: list(ref(name)), meta: ref("Meta") });
