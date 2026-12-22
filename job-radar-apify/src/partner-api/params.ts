import { createHash } from "node:crypto";
import { foldSearchText } from "../lib/company-identity.js";
import { PartnerError } from "./errors.js";

// Declarative query parameters: one definition is validated here and printed
// in the OpenAPI document and the docs page.

export interface ParamSpec {
  type: "string" | "integer" | "boolean" | "date";
  description: string;
  example?: string | number | boolean;
  required?: boolean;
  /** Closed list. Compared without case or accents; the listed spelling is used. */
  values?: readonly string[];
  /** Where the client can read `values` when the list is long. */
  valuesFrom?: string;
  min?: number;
  max?: number;
  maxLength?: number;
  default?: number;
}

export type ParamSpecs = Record<string, ParamSpec>;
export type ParamValue = string | number | boolean | undefined;
export type Params = Record<string, ParamValue>;

function parseOne(name: string, spec: ParamSpec, raw: string): ParamValue {
  const fail = (hint: string): never => {
    throw new PartnerError("invalid_parameter", hint);
  };
  const value = raw.trim();
  if (!value) return fail(`${name} está vacío.`);
  switch (spec.type) {
    case "integer": {
      const number = /^\d{1,12}$/.test(value) ? Number(value) : NaN;
      if (!Number.isInteger(number) || number < (spec.min ?? 0) || number > (spec.max ?? Number.MAX_SAFE_INTEGER)) {
        return fail(`${name} debe ser un número entero${spec.max === undefined ? "" : ` entre ${spec.min ?? 0} y ${spec.max}`}.`);
      }
      return number;
    }
    case "boolean":
      return value === "true" ? true : value === "false" ? false : fail(`${name} debe ser true o false.`);
    case "date": {
      const ok = /^\d{4}-\d{2}-\d{2}(T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2}))?$/.test(value);
      const time = ok ? Date.parse(value) : NaN;
      // Date.parse rolls 2026-02-31 over to March: reject it instead.
      if (!Number.isFinite(time) || (value.length === 10 && new Date(time).toISOString().slice(0, 10) !== value)) {
        return fail(`${name} debe ser una fecha AAAA-MM-DD o ISO 8601 con zona horaria.`);
      }
      return new Date(time).toISOString();
    }
    case "string": {
      if (value.length > (spec.maxLength ?? 100) || value.includes("\u0000")) return fail(`${name} admite hasta ${spec.maxLength ?? 100} caracteres.`);
      if (!spec.values) return value;
      const match = spec.values.find((option) => foldSearchText(option) === foldSearchText(value));
      return match ?? fail(spec.valuesFrom ? `${name} no está en el catálogo. Consulta ${spec.valuesFrom}.` : `${name} admite: ${spec.values.join(", ")}.`);
    }
  }
}

export function parseParams(specs: ParamSpecs, search: URLSearchParams): Params {
  const out: Params = {};
  for (const name of new Set(search.keys())) {
    const spec = Object.hasOwn(specs, name) ? specs[name] : undefined;
    // A misspelled filter would silently return (and charge) everything.
    if (!spec) throw new PartnerError("invalid_parameter", `Parámetro desconocido: ${name.slice(0, 40)}. Admite: ${Object.keys(specs).join(", ") || "ninguno"}.`);
    const values = search.getAll(name);
    if (values.length > 1) throw new PartnerError("invalid_parameter", `${name} está repetido.`);
    out[name] = parseOne(name, spec, values[0]!);
  }
  for (const [name, spec] of Object.entries(specs)) {
    if (out[name] === undefined && spec.default !== undefined) out[name] = spec.default;
    if (out[name] === undefined && spec.required) throw new PartnerError("invalid_parameter", `Falta ${name}.`);
  }
  return out;
}

// ---- cursors: opaque to the client, tied to the filters that made them ----

function fingerprint(filters: Params): string {
  const entries = Object.entries(filters).filter(([name, value]) => value !== undefined && name !== "cursor" && name !== "limit");
  return createHash("sha256").update(JSON.stringify(entries.sort(([a], [b]) => (a < b ? -1 : 1)))).digest("base64url").slice(0, 10);
}

export function encodeCursor(kind: string, position: readonly (string | number)[], filters: Params = {}): string {
  return Buffer.from(JSON.stringify([kind, fingerprint(filters), ...position])).toString("base64url");
}

export function decodeCursor(kind: string, cursor: string, types: readonly ("number" | "string")[], filters: Params = {}): (string | number)[] {
  const fail = (hint: string) => new PartnerError("invalid_cursor", hint);
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    throw fail("Envía el cursor tal como lo recibiste.");
  }
  if (!Array.isArray(parsed) || parsed[0] !== kind || parsed.length !== types.length + 2) throw fail("Ese cursor es de otra ruta.");
  if (parsed[1] !== fingerprint(filters)) throw fail("Usa los mismos filtros en todas las páginas, o empieza sin cursor.");
  const position = parsed.slice(2) as unknown[];
  if (!position.every((value, index) => typeof value === types[index] && (typeof value !== "number" || (Number.isSafeInteger(value) && value >= 0)))) {
    throw fail("Envía el cursor tal como lo recibiste.");
  }
  return position as (string | number)[];
}
