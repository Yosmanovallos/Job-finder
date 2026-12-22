import type { IncomingMessage, ServerResponse } from "node:http";
import { adminPanelEnabled, bearerToken, isAdminPanelPath, isOwnerAuthId, isPreviewBearer } from "../../lib/admin-access.js";
export { isAdminPanelPath } from "../../lib/admin-access.js";
import {
  readCompanies,
  readCompany,
  readLeads,
  readOverview,
  readHistory,
  readProblems,
  readSignups,
  type Country
} from "../../db/admin-panel-repository.js";
import {
  AdminInputError,
  createClient,
  issueKey,
  lastRefresh,
  listClients,
  listSources,
  revokeKey,
  setSourceEnabled,
  updateClient
} from "../../partner-api/clients.js";
import { partnerApiEnabled } from "../../partner-api/config.js";
import { isMissingTable } from "../../partner-api/db.js";
import { LIMIT_NAMES, PLANS } from "../../partner-api/plans.js";
import { activateRequest } from "../../partner-api/self-service.js";
import { clearPartnerCaches } from "../../partner-api/router.js";
import { listApiRequests, setFeedbackReply, setOpinionDecision, TEAM_REPLY_MAX, type OpinionDecision } from "../../db/site-feedback-repository.js";

// Owner admin panel: GET /admin[/...] (the SPA shell) and GET /api/panel/*.
// See src/lib/admin-access.ts for who gets in. Off = real 404 for all of it.
// Never cached, never indexed, never in the sitemap, OpenAPI, llms.txt or
// any agent surface. Read-only except the partner API management below
// (POST /api/panel/partner) and two owner writes on site_feedback:
// POST /api/panel/feedback-reply (reply to a report, optionally shown on
// /opiniones) and POST /api/panel/opinion-decision (publish or reject an
// opinion).

export interface AdminPanelContext {
  pathname: string;
  method: string;
  parsedUrl: URL;
  loadIndexHtml: () => Promise<string>;
  /** Supabase token -> auth id; injected so tests never call Supabase. */
  verifyAuthUserId: (token: string) => Promise<string | null>;
}

const PRIVATE_HEADERS = {
  "Cache-Control": "no-store, private",
  "X-Robots-Tag": "noindex, nofollow",
  "Referrer-Policy": "no-referrer"
};
const ALLOWED_DAYS = new Set([7, 30, 90]);
/** Same id as index.html's gtag config. */
export const GA_MEASUREMENT_ID = "G-QV1E0K4KZF";
const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const REPLY_PATH = "/api/panel/feedback-reply";
const OPINION_PATH = "/api/panel/opinion-decision";
/** Partner API clients, keys and sources (docs/PARTNER-API.md). */
const PARTNER_PATH = "/api/panel/partner";
const WRITE_PATHS = new Set([REPLY_PATH, OPINION_PATH, PARTNER_PATH]);
const REPLY_BODY_MAX_BYTES = 8 * 1024;

function readBody(req: IncomingMessage, maxBytes: number): Promise<string | null> {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > maxBytes) {
        resolve(null);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

/** { id, reply, public } of POST /api/panel/feedback-reply, or an error message. */
export function parseReplyBody(text: string): { id: string; reply: string; public: boolean } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    return { error: "JSON inválido" };
  }
  const { id, reply, public: isPublic } = (parsed ?? {}) as { id?: unknown; reply?: unknown; public?: unknown };
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Mensaje inválido" };
  if (typeof reply !== "string") return { error: "Respuesta inválida" };
  if (reply.trim().length > TEAM_REPLY_MAX) return { error: `Máximo ${TEAM_REPLY_MAX} caracteres` };
  if (isPublic !== undefined && typeof isPublic !== "boolean") return { error: "Valor inválido" };
  return { id, reply, public: isPublic === true };
}

/** { id, decision, reply } of POST /api/panel/opinion-decision, or an error message. */
export function parseOpinionBody(text: string): { id: string; decision: OpinionDecision; reply: string } | { error: string } {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    return { error: "JSON inválido" };
  }
  const { id, decision, reply } = (parsed ?? {}) as { id?: unknown; decision?: unknown; reply?: unknown };
  if (typeof id !== "string" || !UUID.test(id)) return { error: "Opinión inválida" };
  if (decision !== "publish" && decision !== "reject") return { error: "Decisión inválida" };
  const replyText = reply === undefined ? "" : reply;
  if (typeof replyText !== "string") return { error: "Respuesta inválida" };
  if (replyText.trim().length > TEAM_REPLY_MAX) return { error: `Máximo ${TEAM_REPLY_MAX} caracteres` };
  return { id, decision, reply: replyText };
}

/** One owner action on the partner API. The new key is only ever in this answer. */
async function runPartnerAction(text: string): Promise<object> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text || "{}");
  } catch {
    throw new AdminInputError("JSON inválido");
  }
  const body = (parsed && typeof parsed === "object" ? parsed : {}) as Record<string, unknown>;
  switch (body.action) {
    case "create-client":
      return { client: await createClient(body) };
    case "update-client":
      await updateClient(body.client, body);
      return { ok: true };
    case "issue-key":
      return issueKey(body.client, body);
    case "revoke-key":
      await revokeKey(body.key);
      return { ok: true };
    case "activate-request":
      await activateRequest(body.request, body.plan);
      return { ok: true };
    case "set-source":
      await setSourceEnabled(body.source, body.enabled);
      return { ok: true };
    default:
      throw new AdminInputError("Acción desconocida");
  }
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.writeHead(status, { "Content-Type": "application/json; charset=utf-8", ...PRIVATE_HEADERS });
  res.end(JSON.stringify(body));
}

function notFound(res: ServerResponse): void {
  sendJson(res, 404, { error: "No encontrado" });
}

function days(params: URLSearchParams): number {
  const value = Number(params.get("days") || 30);
  return ALLOWED_DAYS.has(value) ? value : 30;
}

function country(params: URLSearchParams): Country {
  return params.get("country") === "VE" ? "VE" : "CO";
}

async function isOwner(req: IncomingMessage, ctx: AdminPanelContext): Promise<boolean> {
  const token = bearerToken(req.headers.authorization);
  if (!token) return false;
  if (isPreviewBearer(token)) return true;
  if (token.startsWith("preview:")) return false;
  try {
    return isOwnerAuthId(await ctx.verifyAuthUserId(token));
  } catch {
    return false;
  }
}

/** Returns true when it answered; false lets the request fall through (panel off = ordinary 404). */
export async function handleAdminPanelRoute(req: IncomingMessage, res: ServerResponse, ctx: AdminPanelContext): Promise<boolean> {
  const { pathname, method, parsedUrl } = ctx;
  if (!isAdminPanelPath(pathname) || !adminPanelEnabled()) return false;
  const isWrite = method === "POST" && WRITE_PATHS.has(pathname);
  if (method !== "GET" && method !== "HEAD" && !isWrite) {
    notFound(res);
    return true;
  }

  // The page itself holds no data: every figure comes from /api/panel/*,
  // which checks the owner on each call.
  if (!pathname.startsWith("/api/")) {
    // The owner's visits are not site traffic: GA's official opt-out flag
    // runs before the inline gtag config, so no hit is ever sent from here.
    const html = (await ctx.loadIndexHtml())
      .replace("<head>", `<head><script>window["ga-disable-${GA_MEASUREMENT_ID}"]=true;</script>`)
      .replace("</head>", '<meta name="robots" content="noindex, nofollow"></head>');
    res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", ...PRIVATE_HEADERS });
    res.end(method === "HEAD" ? undefined : html);
    return true;
  }

  if (!(await isOwner(req, ctx))) {
    notFound(res);
    return true;
  }

  if (isWrite) {
    if (!String(req.headers["content-type"] || "").toLowerCase().startsWith("application/json")) {
      sendJson(res, 415, { error: "Formato no soportado" });
      return true;
    }
    try {
      const text = await readBody(req, REPLY_BODY_MAX_BYTES);
      if (text === null) {
        sendJson(res, 413, { error: "Respuesta demasiado larga" });
        return true;
      }
      if (pathname === PARTNER_PATH) {
        try {
          const result = await runPartnerAction(text);
          clearPartnerCaches();
          sendJson(res, 200, result);
        } catch (error) {
          if (!(error instanceof AdminInputError)) throw error;
          sendJson(res, 400, { error: error.message });
        }
        return true;
      }
      let result: "saved" | "not-found";
      if (pathname === REPLY_PATH) {
        const body = parseReplyBody(text);
        if ("error" in body) {
          sendJson(res, 400, { error: body.error });
          return true;
        }
        result = await setFeedbackReply(body.id, body.reply, body.public);
      } else {
        const body = parseOpinionBody(text);
        if ("error" in body) {
          sendJson(res, 400, { error: body.error });
          return true;
        }
        result = await setOpinionDecision(body.id, body.decision, body.reply);
      }
      sendJson(res, result === "saved" ? 200 : 404, result === "saved" ? { ok: true } : { error: "No encontrado" });
    } catch (error) {
      console.error(`[admin-panel] escritura fallida en ${pathname}: ${(error as Error)?.message || String(error)}`);
      sendJson(res, 503, { error: "No se pudo guardar" });
    }
    return true;
  }

  const params = parsedUrl.searchParams;
  try {
    switch (pathname) {
      case "/api/panel/me":
        sendJson(res, 200, { admin: true });
        return true;
      case "/api/panel/overview":
        sendJson(res, 200, await readOverview(days(params)));
        return true;
      case "/api/panel/signups": {
        const month = params.get("month");
        if (month !== null && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
          sendJson(res, 400, { error: "Mes inválido" });
          return true;
        }
        sendJson(res, 200, { data: await readSignups(month) });
        return true;
      }
      case "/api/panel/history":
        sendJson(res, 200, await readHistory());
        return true;
      case "/api/panel/companies":
        sendJson(res, 200, { data: await readCompanies(country(params), days(params), 50) });
        return true;
      case "/api/panel/company": {
        const slug = (params.get("slug") || "").trim();
        if (!SLUG.test(slug) || slug.length > 160) {
          sendJson(res, 400, { error: "Empresa inválida" });
          return true;
        }
        sendJson(res, 200, { data: await readCompany(slug, country(params), days(params)) });
        return true;
      }
      case "/api/panel/leads":
        sendJson(res, 200, { data: await readLeads(200) });
        return true;
      case "/api/panel/problems":
        sendJson(res, 200, await readProblems());
        return true;
      case PARTNER_PATH: {
        const plans = Object.entries(PLANS).map(([id, plan]) => ({ id, ...plan }));
        const setup = { enabled: partnerApiEnabled(), plans, limit_names: LIMIT_NAMES };
        try {
          const [refresh, clients, sources] = [await lastRefresh(), await listClients(), await listSources()];
          const requests = await listApiRequests();
          sendJson(res, 200, { ...setup, data: { refresh, clients, sources, requests } });
        } catch (error) {
          if (!isMissingTable(error)) throw error;
          sendJson(res, 200, { ...setup, data: null });
        }
        return true;
      }
      default:
        notFound(res);
        return true;
    }
  } catch (error) {
    console.error(`[admin-panel] lectura fallida en ${pathname}: ${(error as Error)?.message || String(error)}`);
    sendJson(res, 503, { error: "Datos no disponibles temporalmente" });
    return true;
  }
}
