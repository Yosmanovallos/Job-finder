import { PARTNER_API_PREFIX, PARTNER_API_VERSION, PARTNER_CONTACT, PARTNER_PUBLIC_ORIGIN } from "./config.js";
import { ENDPOINTS } from "./endpoints.js";
import { PARTNER_ERRORS } from "./errors.js";
import type { ParamSpec } from "./params.js";
import { COMPONENT_SCHEMAS, type Schema } from "./schemas.js";

function paramSchema(spec: ParamSpec): Schema {
  return {
    type: spec.type === "date" ? "string" : spec.type,
    // A long list (200 cargos) is linked, not printed in every parameter.
    ...(spec.values && !spec.valuesFrom ? { enum: spec.values } : {}),
    ...(spec.min !== undefined ? { minimum: spec.min } : {}),
    ...(spec.max !== undefined ? { maximum: spec.max } : {}),
    ...(spec.type === "string" && !spec.values ? { maxLength: spec.maxLength ?? 100 } : {}),
    ...(spec.default !== undefined ? { default: spec.default } : {})
  };
}

/** Errors grouped by HTTP status, with their codes. */
function errorResponses(): Record<string, unknown> {
  const byStatus = new Map<number, string[]>();
  for (const [code, [status]] of Object.entries(PARTNER_ERRORS)) byStatus.set(status, [...(byStatus.get(status) ?? []), code]);
  return Object.fromEntries(
    [...byStatus.entries()]
      .filter(([status]) => status !== 405)
      .map(([status, codes]) => [
        String(status),
        { description: codes.join(", "), content: { "application/json": { schema: { $ref: "#/components/schemas/Error" } } } }
      ])
  );
}

export function buildOpenApi(): Record<string, unknown> {
  const paths = Object.fromEntries(
    ENDPOINTS.map((endpoint) => [
      endpoint.path,
      {
        get: {
          operationId: endpoint.operationId,
          tags: [endpoint.group],
          summary: endpoint.summary,
          ...(endpoint.description ? { description: endpoint.description } : {}),
          parameters: [
            ...(endpoint.idParam
              ? [{ name: "id", in: "path", required: true, description: endpoint.idParam.description, example: endpoint.idParam.example, schema: { type: "string" } }]
              : []),
            ...Object.entries(endpoint.params).map(([name, spec]) => ({
              name,
              in: "query",
              required: spec.required === true,
              description: spec.valuesFrom ? `${spec.description} Valores en ${spec.valuesFrom}.` : spec.description,
              ...(spec.example !== undefined ? { example: spec.example } : {}),
              schema: paramSchema(spec)
            }))
          ],
          responses: {
            "200": {
              description: "Correcto",
              content: endpoint.schema
                ? { "application/json": { schema: endpoint.schema } }
                : { "application/gzip": { schema: { type: "string", format: "binary" } } }
            },
            ...errorResponses()
          }
        }
      }
    ])
  );
  return {
    openapi: "3.1.0",
    info: {
      title: "API de clientes de BuscoTrabajo.co",
      version: PARTNER_API_VERSION,
      description: "Vacantes, empresas y mercado laboral de Colombia y Venezuela.",
      contact: { email: PARTNER_CONTACT }
    },
    servers: [{ url: `${PARTNER_PUBLIC_ORIGIN}${PARTNER_API_PREFIX}` }],
    security: [{ apiKey: [] }],
    paths,
    components: {
      securitySchemes: { apiKey: { type: "http", scheme: "bearer", description: "Tu clave, o bt_test_demo para datos ficticios." } },
      schemas: COMPONENT_SCHEMAS
    }
  };
}
