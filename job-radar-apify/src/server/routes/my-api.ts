import type { IncomingMessage, ServerResponse } from "node:http";
import { SiteFeedbackUnavailableError } from "../../db/site-feedback-repository.js";
import { AdminInputError } from "../../partner-api/clients.js";
import { partnerApiEnabled, SELF_SERVICE_REQUESTS_PER_MINUTE } from "../../partner-api/config.js";
import { isMissingTable } from "../../partner-api/db.js";
import { IpWindow } from "../../partner-api/limits.js";
import { clearPartnerCaches, partnerKeyCreated } from "../../partner-api/router.js";
import { createOwnKey, getApiOverview, requestApiAccess, revokeOwnKey, type ApiUser } from "../../partner-api/self-service.js";

// GET and POST /api/me/api: the signed-in user's own API access (/cuenta#api).
// The user is always the one the JWT resolved, never the body. While the API
// is off, GET says so and the account page does not show the section.

export const MY_API_PATH = "/api/me/api";
const BODY_MAX_BYTES = 8 * 1024;

/** Per account, on top of the site's own limit per IP. */
const perUser = new IpWindow(SELF_SERVICE_REQUESTS_PER_MINUTE, 60_000);

interface Deps {
  clientIp: string;
  verifySession: (req: IncomingMessage) => Promise<ApiUser | null>;
  readSmallBody: (req: IncomingMessage, maxBytes: number) => Promise<string | null>;
}

export async function handleMyApiRoute(req: IncomingMessage, res: ServerResponse, { clientIp, verifySession, readSmallBody }: Deps): Promise<void> {
  const json = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json", "Cache-Control": "private, no-store" });
    res.end(JSON.stringify(body));
  };
  if (req.method !== "GET" && req.method !== "POST") return json(405, { error: "Método no permitido" });
  const user = await verifySession(req);
  if (!user) return json(401, { error: "No autenticado" });
  if (!partnerApiEnabled()) return req.method === "GET" ? json(200, { enabled: false }) : json(503, { error: "La API no está disponible por ahora." });

  if (perUser.blocked(user.id)) return json(429, { error: "Demasiadas solicitudes. Espera un minuto." });
  perUser.add(user.id);

  try {
    if (req.method === "GET") return json(200, await getApiOverview(user.id));

    const text = await readSmallBody(req, BODY_MAX_BYTES);
    if (text === null) return json(413, { error: "Mensaje demasiado largo" });
    let body: Record<string, unknown>;
    try {
      const parsed: unknown = JSON.parse(text || "{}");
      body = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
    } catch {
      return json(400, { error: "JSON inválido" });
    }
    switch (body.action) {
      case "create-key": {
        const created = await createOwnKey(user, body.label, clientIp);
        partnerKeyCreated();
        return json(201, created);
      }
      case "revoke-key":
        if (await revokeOwnKey(user.id, body.key)) clearPartnerCaches();
        return json(200, { ok: true });
      case "contact":
        await requestApiAccess(user.id, body);
        return json(201, { ok: true });
      default:
        return json(400, { error: "Acción desconocida" });
    }
  } catch (error) {
    if (error instanceof AdminInputError) return json(400, { error: error.message });
    const unavailable = isMissingTable(error) || error instanceof SiteFeedbackUnavailableError;
    if (unavailable && req.method === "GET") return json(200, { enabled: false });
    if (!unavailable) console.error(JSON.stringify({ event: "my_api_error", message: (error as Error)?.message }));
    return json(503, { error: "No se pudo completar. Inténtalo en un momento." });
  }
}
