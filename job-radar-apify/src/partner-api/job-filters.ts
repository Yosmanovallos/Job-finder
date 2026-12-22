import { foldSearchText } from "../lib/company-identity.js";
import type { ParamSpec, Params } from "./params.js";
import { cityLabels, ROLE_LABELS } from "./transform.js";
import type { JobRecord } from "./types.js";

/** Adds a value to the query and returns its placeholder ($1, $2…). */
export type Bind = (value: unknown) => string;
type FilterRow = Omit<JobRecord, "payload">;

interface JobFilter extends ParamSpec {
  /** Condition over partner_jobs. */
  sql: (value: never, bind: Bind, params: Params) => string;
  /** The same condition for the sandbox. */
  test: (value: never, row: FilterRow, params: Params) => boolean;
}

function filter<T extends string | number | boolean>(
  spec: ParamSpec,
  sql: (value: T, bind: Bind, params: Params) => string,
  test: (value: T, row: FilterRow, params: Params) => boolean
): JobFilter {
  return { ...spec, sql: sql as JobFilter["sql"], test: test as JobFilter["test"] };
}

const words = (query: string) => foldSearchText(query).split(/\s+/).filter(Boolean).slice(0, 8);
const like = (word: string) => `%${word.replace(/[\\%_]/g, "\\$&")}%`;
const currencyOf = (params: Params) => String(params.salary_currency ?? "COP").toUpperCase();

/**
 * Every filter of GET /jobs. To add one: a line here (and a column in
 * partner_jobs plus transform.ts if the data is new). The router, OpenAPI,
 * the docs and the sandbox pick it up from this list.
 */
export const JOB_FILTERS: Record<string, JobFilter> = {
  q: filter<string>(
    { type: "string", maxLength: 120, description: "Palabras que deben estar en el cargo o la empresa.", example: "analista datos" },
    (value, bind) => words(value).map((word) => `p.search_text LIKE ${bind(like(word))}`).join(" AND ") || "TRUE",
    (value, row) => words(value).every((word) => row.search_text.includes(word))
  ),
  country: filter<string>(
    { type: "string", values: ["CO", "VE"], description: "País. Incluye las remotas sin país.", example: "CO" },
    (value, bind) => `(p.country = ${bind(value)} OR p.country IS NULL)`,
    (value, row) => row.country === value || row.country === null
  ),
  city: filter<string>(
    { type: "string", values: cityLabels(null), valuesFrom: "/catalogs", description: "Ciudad del catálogo.", example: "Bogotá" },
    (value, bind) => `${bind(value)} = ANY(p.cities)`,
    (value, row) => row.cities.includes(value)
  ),
  role: filter<string>(
    { type: "string", values: ROLE_LABELS, valuesFrom: "/catalogs", description: "Cargo del catálogo.", example: "Contador Público" },
    (value, bind) => `${bind(value)} = ANY(p.roles)`,
    (value, row) => row.roles.includes(value)
  ),
  company_id: filter<string>(
    { type: "string", maxLength: 255, description: "Empresa: el id de /companies.", example: "empresaejemplo" },
    (value, bind) => `p.company_id = ${bind(value)}`,
    (value, row) => row.company_id === value
  ),
  source: filter<string>(
    { type: "string", maxLength: 100, description: "Portal donde se encontró, escrito como en /catalogs.", example: "Computrabajo" },
    (value, bind) => `${bind(value)} = ANY(p.sources)`,
    (value, row) => row.sources.includes(value)
  ),
  workplace_type: filter<string>(
    { type: "string", values: ["remote", "hybrid", "onsite"], description: "Modalidad." },
    (value, bind) => `p.workplace_type = ${bind(value)}`,
    (value, row) => row.workplace_type === value
  ),
  employment_type: filter<string>(
    { type: "string", maxLength: 50, description: "Tipo de empleo, escrito como en /catalogs." },
    (value, bind) => `lower(p.employment_type) = lower(${bind(value)})`,
    (value, row) => row.employment_type?.toLowerCase() === value.toLowerCase()
  ),
  salary_min: filter<number>(
    { type: "integer", min: 1, max: 999_999_999_999, description: "Vacantes que publican un salario de al menos este valor.", example: 3_000_000 },
    (value, bind, params) => `(p.salary_top >= ${bind(value)} AND p.salary_currency = ${bind(currencyOf(params))})`,
    (value, row, params) => row.salary_top !== null && row.salary_top >= value && row.salary_currency === currencyOf(params)
  ),
  salary_currency: filter<string>(
    { type: "string", maxLength: 10, description: "Moneda del salario (COP, USD…). Con salary_min, por defecto COP.", example: "COP" },
    (value, bind) => `p.salary_currency = ${bind(value.toUpperCase())}`,
    (value, row) => row.salary_currency === value.toUpperCase()
  ),
  has_salary: filter<boolean>(
    { type: "boolean", description: "Solo con (true) o sin (false) salario publicado." },
    (value) => (value ? "p.has_salary" : "NOT p.has_salary"),
    (value, row) => row.has_salary === value
  ),
  has_description: filter<boolean>(
    { type: "boolean", description: "Solo con (true) o sin (false) descripción." },
    (value) => (value ? "p.has_description" : "NOT p.has_description"),
    (value, row) => row.has_description === value
  ),
  published_from: filter<string>(
    { type: "date", description: "Publicadas desde esta fecha.", example: "2026-12-01" },
    (value, bind) => `p.published_at >= ${bind(value)}::timestamptz`,
    (value, row) => row.published_at >= value
  ),
  published_to: filter<string>(
    { type: "date", description: "Publicadas antes de esta fecha.", example: "2026-12-15" },
    (value, bind) => `p.published_at < ${bind(value)}::timestamptz`,
    (value, row) => row.published_at < value
  )
};

const active = (params: Params) => Object.entries(JOB_FILTERS).filter(([name]) => params[name] !== undefined);

export function jobFilterSql(params: Params, bind: Bind): string[] {
  return active(params).map(([name, spec]) => spec.sql(params[name] as never, bind, params));
}

export function jobMatches(params: Params, row: FilterRow): boolean {
  return active(params).every(([name, spec]) => spec.test(params[name] as never, row, params));
}

/** The documented part of each filter, without its implementation. */
export const JOB_FILTER_SPECS: Record<string, ParamSpec> = Object.fromEntries(
  Object.entries(JOB_FILTERS).map(([name, { sql: _sql, test: _test, ...spec }]) => [name, spec])
);
