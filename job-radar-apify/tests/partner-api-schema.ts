import { COMPONENT_SCHEMAS, type Schema } from "../src/partner-api/schemas.js";

/** Enough JSON Schema to check our own documents. Returns the first problems found. */
export function schemaErrors(schema: Schema, value: unknown, path = "$"): string[] {
  if (typeof schema.$ref === "string") return schemaErrors(COMPONENT_SCHEMAS[schema.$ref.split("/").pop()!]!, value, path);
  for (const key of ["oneOf", "anyOf"] as const) {
    if (!schema[key]) continue;
    const results = (schema[key] as Schema[]).map((option) => schemaErrors(option, value, path));
    return results.some((errors) => errors.length === 0) ? [] : [`${path}: ninguna forma coincide (${results.flat().join("; ")})`];
  }
  const types = (Array.isArray(schema.type) ? schema.type : [schema.type]) as string[];
  const actual = value === null ? "null" : Array.isArray(value) ? "array" : typeof value === "number" && Number.isInteger(value) ? "integer" : typeof value;
  if (!types.includes(actual) && !(actual === "integer" && types.includes("number"))) return [`${path}: es ${actual}, se esperaba ${types.join("|")}`];
  if (Array.isArray(schema.enum) && !schema.enum.includes(value)) return [`${path}: ${String(value)} no está en la lista`];
  if (schema.format === "date-time" && typeof value === "string" && !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(value)) return [`${path}: fecha ${value}`];
  if (actual === "array") return (value as unknown[]).flatMap((item, index) => schemaErrors(schema.items as Schema, item, `${path}[${index}]`));
  if (actual === "object") {
    const properties = (schema.properties ?? {}) as Record<string, Schema>;
    const record = value as Record<string, unknown>;
    return [
      ...((schema.required ?? []) as string[]).filter((name) => !(name in record)).map((name) => `${path}: falta ${name}`),
      ...(schema.additionalProperties === false ? Object.keys(record).filter((name) => !(name in properties)).map((name) => `${path}: sobra ${name}`) : []),
      ...Object.entries(record).flatMap(([name, item]) => (properties[name] ? schemaErrors(properties[name], item, `${path}.${name}`) : []))
    ];
  }
  return [];
}
