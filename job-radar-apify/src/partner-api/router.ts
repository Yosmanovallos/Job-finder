import { randomUUID } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { promisify } from "node:util";
import { gzip } from "node:zlib";
import { bearerToken } from "../lib/admin-access.js";
import { PartnerAuth, type PartnerIdentity } from "./auth.js";
import {
  ANONYMOUS_REQUESTS_PER_MINUTE,
  EXPORT_CONCURRENCY,
  EXPORT_MAX_MS,
  GLOBAL_CONCURRENCY,
  GLOBAL_QUEUE_MAX,
  GLOBAL_QUEUE_WAIT_MS,
  GLOBAL_REST_FACTOR,
  GLOBAL_REST_MAX_MS,
  PARTNER_API_PREFIX,
  PARTNER_BASE_PATH,
  PARTNER_PUBLIC_ORIGIN,
  partnerApiEnabled,
  RESPONSE_MAX_MS,
  SANDBOX_REQUESTS_PER_MINUTE,
  TRIAL_CONCURRENCY,
  TRIAL_QUEUE_MAX
} from "./config.js";
import { isMissingTable } from "./db.js";
import { renderDocsPage } from "./docs-page.js";
import { ENDPOINTS, type Context, type Endpoint, type FileResult } from "./endpoints.js";
import { PartnerError } from "./errors.js";
import { isLiveKeyShape, SANDBOX_KEY } from "./keys.js";
import { ClientConcurrency, delivered, Gate, IpWindow, RateLimiter } from "./limits.js";
import { chargeExport, chargeVacancies, readUsage, RequestCounter } from "./metering.js";
import { buildOpenApi } from "./openapi.js";
import { parseParams } from "./params.js";
import { dayResetsAt, effectivePlan, type Plan } from "./plans.js";
import type { PartnerStore } from "./store.js";
import { PgPartnerStore } from "./store-pg.js";
import { SandboxStore } from "./store-sandbox.js";

// Entry point of the partner API. server.ts hands over every /partner path
// before its own middleware, so nothing here is cached by the edge, counted
// by the site's limits or able to block an IP for the website.

const gzipAsync = promisify(gzip);
const MIN_GZIP_BYTES = 1_024;

const auth = new PartnerAuth();
const store = new PgPartnerStore();
const sandbox = new SandboxStore();
const requests = new RequestCounter();
const rate = new RateLimiter();
const perClient = new ClientConcurrency();
const gate = new Gate(GLOBAL_CONCURRENCY, GLOBAL_QUEUE_MAX, GLOBAL_QUEUE_WAIT_MS);
const trialGate = new Gate(TRIAL_CONCURRENCY, TRIAL_QUEUE_MAX, GLOBAL_QUEUE_WAIT_MS);
/** A slow download holds a slot for minutes: one per client. */
const exportsPerClient = new ClientConcurrency();
const anonymous = new IpWindow(ANONYMOUS_REQUESTS_PER_MINUTE, 60_000);
const exportGate = new Gate(EXPORT_CONCURRENCY, 4, GLOBAL_QUEUE_WAIT_MS);
const sandboxIps = new IpWindow(SANDBOX_REQUESTS_PER_MINUTE, 60_000);

const SANDBOX_PLAN: Plan = { ...effectivePlan("pro"), label: "Clave de prueba", requests_per_day: 1_000 };

const ROUTES = ENDPOINTS.map((endpoint) => ({
  endpoint,
  pattern: new RegExp(`^${PARTNER_API_PREFIX}${endpoint.path.replace("{id}", "([^/]+)")}$`)
}));

export function isPartnerPath(pathname: string): boolean {
  return pathname === PARTNER_BASE_PATH || pathname.startsWith(`${PARTNER_BASE_PATH}/`);
}

/** Called after a change made from /admin, so it applies at once. */
export function clearPartnerCaches(): void {
  auth.clear();
  store.clearCache();
}

/** Called after a user creates a token. */
export function partnerKeyCreated(): void {
  auth.keyCreated();
}

export function startPartnerApi(): void {
  if (!partnerApiEnabled()) return;
  requests.start();
  // Saves the last minute of request counts when a deploy stops the process.
  process.once("SIGTERM", () => {
    const timeout = new Promise((resolve) => setTimeout(resolve, 3_000));
    void Promise.race([requests.flush(), timeout]).finally(() => process.exit(0));
  });
}

interface Reply {
  status: number;
  body: string;
  headers?: Record<string, string>;
}

function acceptsGzip(req: IncomingMessage): boolean {
  return /\bgzip\b(?!\s*;\s*q=0(?:\.0*)?(?:\s*,|\s*$))/i.test(String(req.headers["accept-encoding"] ?? ""));
}

async function send(req: IncomingMessage, res: ServerResponse, reply: Reply): Promise<number> {
  let body = Buffer.from(reply.body);
  const headers: Record<string, string> = { Vary: "Authorization, Accept-Encoding", ...reply.headers };
  if (body.length >= MIN_GZIP_BYTES && acceptsGzip(req)) {
    body = await gzipAsync(body, { level: 5 });
    headers["Content-Encoding"] = "gzip";
  }
  headers["Content-Length"] = String(body.length);
  res.writeHead(reply.status, headers);
  res.end(req.method === "HEAD" ? undefined : body);
  await delivered(res, RESPONSE_MAX_MS);
  return body.length;
}

/** The docs and OpenAPI never change while the process runs: built and compressed once. */
class StaticBody {
  private body: Promise<{ plain: Buffer; gzip: Buffer }> | null = null;
  constructor(private readonly build: () => string) {}

  async send(req: IncomingMessage, res: ServerResponse, headers: Record<string, string>): Promise<number> {
    this.body ??= (async () => {
      const plain = Buffer.from(this.build());
      return { plain, gzip: await gzipAsync(plain) };
    })();
    const { plain, gzip: compressed } = await this.body;
    const zipped = acceptsGzip(req);
    const body = zipped ? compressed : plain;
    res.writeHead(200, { ...headers, Vary: "Authorization, Accept-Encoding", "Content-Length": String(body.length), ...(zipped ? { "Content-Encoding": "gzip" } : {}) });
    res.end(req.method === "HEAD" ? undefined : body);
    await delivered(res, RESPONSE_MAX_MS);
    return body.length;
  }
}

const JSON_TYPE = "application/json; charset=utf-8";

function toPartnerError(error: unknown): PartnerError {
  if (error instanceof PartnerError) return error;
  if (isMissingTable(error)) return new PartnerError("data_unavailable", undefined, 3_600);
  const { code, message } = error as { code?: string; message?: string };
  // Statement timeout, connection limits, or no free connection in time.
  if (code === "57014" || code === "53300" || /timeout/i.test(message ?? "")) return new PartnerError("server_busy", undefined, 5);
  // A hand-made cursor with a number or date the database cannot hold.
  if (code === "22003" || code === "22008") return new PartnerError("invalid_cursor", "Envía el cursor tal como lo recibiste.");
  return new PartnerError("internal_error");
}

function errorReply(error: PartnerError, requestId: string): Reply {
  return {
    status: error.status,
    body: JSON.stringify({
      error: {
        code: error.code,
        message: error.message,
        ...(error.hint ? { hint: error.hint } : {}),
        request_id: requestId,
        docs: `${PARTNER_PUBLIC_ORIGIN}${PARTNER_BASE_PATH}/docs#errores`
      }
    }),
    headers: {
      "Content-Type": JSON_TYPE,
      ...(error.status === 401 ? { "WWW-Authenticate": 'Bearer realm="BuscoTrabajo API"' } : {}),
      ...(error.status === 405 ? { Allow: "GET, HEAD" } : {}),
      ...(error.retryAfterSeconds ? { "Retry-After": String(error.retryAfterSeconds) } : {})
    }
  };
}

function writeChunk(res: ServerResponse, chunk: Buffer): Promise<void> {
  return new Promise((resolve, reject) => {
    if (res.destroyed) return reject(new Error("client closed"));
    if (res.write(chunk)) return resolve();
    const done = () => {
      res.off("drain", onDrain);
      res.off("close", onClose);
    };
    const onDrain = () => {
      done();
      resolve();
    };
    const onClose = () => {
      done();
      reject(new Error("client closed"));
    };
    res.once("drain", onDrain);
    res.once("close", onClose);
  });
}

/** Sends the prepared parts one after another; memory holds one part at a time. */
async function sendFile(req: IncomingMessage, res: ServerResponse, source: PartnerStore, file: FileResult["file"], beforeStart: () => Promise<void>): Promise<number> {
  const parts = file.info.files.filter((entry) => file.countries.includes(entry.country)).flatMap((entry) => Array.from({ length: entry.parts }, (_, index) => ({ country: entry.country, part: index + 1 })));
  const read = async (index: number) => {
    const body = await source.exportPart(file.info.refresh_id, parts[index]!.country, parts[index]!.part);
    if (!body) throw new PartnerError("export_unavailable", "Se está publicando un archivo nuevo. Inténtalo otra vez.", 60);
    return body;
  };
  const headOnly = req.method === "HEAD";
  let next = headOnly || parts.length === 0 ? null : await read(0);
  if (!headOnly) await beforeStart();
  res.writeHead(200, {
    "Content-Type": "application/gzip",
    "Content-Disposition": `attachment; filename="${file.name}"`,
    "Content-Length": String(file.bytes),
    "X-Change-Cursor": file.changeCursor,
    "X-Total-Jobs": String(file.jobs),
    "X-Generated-At": file.info.generated_at
  });
  if (headOnly) {
    res.end();
    return 0;
  }
  const deadline = setTimeout(() => res.destroy(), EXPORT_MAX_MS);
  try {
    for (let index = 0; index < parts.length; index++) {
      await writeChunk(res, next ?? (await read(index)));
      next = null;
    }
    res.end();
    return file.bytes;
  } catch (error) {
    // The size was announced, so the client sees an incomplete download.
    res.destroy();
    throw error;
  } finally {
    clearTimeout(deadline);
  }
}

interface RequestLog {
  route: string;
  client: number | "sandbox" | null;
}

async function enterGates(identity: PartnerIdentity): Promise<() => void> {
  const leaveTrial = identity.planId === "prueba" ? await trialGate.enter() : () => undefined;
  try {
    const leave = await gate.enter();
    return () => {
      leave();
      leaveTrial();
    };
  } catch (error) {
    leaveTrial();
    throw error;
  }
}

async function serve(req: IncomingMessage, res: ServerResponse, url: URL, ip: string, log: RequestLog): Promise<number> {
  const match = ROUTES.map(({ endpoint, pattern }) => ({ endpoint, found: pattern.exec(url.pathname) })).find((entry) => entry.found);
  if (!match) throw new PartnerError("not_found", `Las rutas están en ${PARTNER_BASE_PATH}/docs.`);
  const endpoint: Endpoint = match.endpoint;
  log.route = endpoint.path;
  if (req.method !== "GET" && req.method !== "HEAD") throw new PartnerError("method_not_allowed");

  const key = bearerToken(req.headers.authorization);
  if (!key) throw new PartnerError("missing_api_key");

  let identity: PartnerIdentity | null = null;
  let plan = SANDBOX_PLAN;
  if (key === SANDBOX_KEY) {
    log.client = "sandbox";
    if (sandboxIps.blocked(ip)) throw new PartnerError("rate_limit_exceeded", `La clave de prueba admite ${SANDBOX_REQUESTS_PER_MINUTE} por minuto.`, 60);
    sandboxIps.add(ip);
  } else {
    identity = await auth.identify(key, ip);
    plan = identity.plan;
    log.client = identity.clientId;
    rate.take(identity.clientId, plan.requests_per_second);
    const today = await requests.count(identity.clientId, identity.keyId, plan);
    res.setHeader("X-RateLimit-Limit", String(plan.requests_per_day));
    res.setHeader("X-RateLimit-Remaining", String(plan.requests_per_day - today));
    res.setHeader("X-RateLimit-Reset", String(Math.floor(dayResetsAt().getTime() / 1000)));
  }

  const params = parseParams(endpoint.params, url.searchParams);
  let id = "";
  try {
    id = decodeURIComponent(match.found![1] ?? "");
  } catch {
    throw new PartnerError("not_found");
  }

  const leaveClient = identity ? perClient.enter(identity.clientId, plan.concurrent_requests) : () => undefined;
  try {
    const source: PartnerStore = identity ? store : sandbox;
    const leaveGate = identity ? await enterGates(identity) : () => undefined;
    const workStarted = Date.now();
    let result: object | FileResult;
    try {
      const state = await source.state();
      if (!state) throw new PartnerError("data_unavailable", undefined, 3_600);
      const context: Context = {
        store: source,
        state,
        plan,
        maxSeq: plan.freshness === "daily" ? state.daily_seq : state.max_seq,
        params,
        id,
        charge: async (nums) => {
          if (!identity || nums.length === 0) return { allowed: nums.length, used: 0 };
          const charged = await chargeVacancies(identity.clientId, plan, nums);
          res.setHeader("X-Vacancies-Limit", String(plan.jobs_per_period));
          res.setHeader("X-Vacancies-Remaining", String(Math.max(0, plan.jobs_per_period - charged.used)));
          return charged;
        },
        usage: async () => {
          if (!identity) {
            return { client: "Clave de prueba", plan: plan.label, access_ends_at: null, vacancies: 0, requests_today: 0, exports_today: 0, history: [] };
          }
          const usage = await readUsage(identity.clientId, plan);
          return {
            client: identity.name,
            plan: plan.label,
            access_ends_at: identity.endsAt,
            vacancies: usage.vacancies,
            requests_today: requests.today(identity.clientId),
            exports_today: usage.exportsToday,
            history: usage.history
          };
        }
      };
      result = await endpoint.handler(context);
    } finally {
      // The answer goes out now; only the slot waits.
      setTimeout(leaveGate, Math.min((Date.now() - workStarted) * GLOBAL_REST_FACTOR, GLOBAL_REST_MAX_MS));
    }

    if ("file" in result) {
      const leaveOwn = identity ? exportsPerClient.enter(identity.clientId, 1) : () => undefined;
      let leaveExport = () => undefined as void;
      try {
        // The sandbox file is in memory: it never takes a place from a client.
        if (identity) leaveExport = await exportGate.enter();
        return await sendFile(req, res, source, (result as FileResult).file, async () => {
          if (identity) await chargeExport(identity.clientId, plan);
        });
      } finally {
        leaveExport();
        leaveOwn();
      }
    }
    return await send(req, res, { status: 200, body: JSON.stringify(result), headers: { "Content-Type": JSON_TYPE } });
  } finally {
    leaveClient();
  }
}

const docs = new StaticBody(renderDocsPage);
const openApi = new StaticBody(() => JSON.stringify(buildOpenApi(), null, 2));

/** Returns false when the API is off: the site then answers its ordinary 404. */
export async function handlePartnerRequest(req: IncomingMessage, res: ServerResponse, url: URL, ip: string): Promise<boolean> {
  if (!partnerApiEnabled()) return false;
  const started = Date.now();
  const requestId = randomUUID();
  const log: RequestLog = { route: "unknown", client: null };
  let bytes = 0;
  let code: string | null = null;
  res.setHeader("X-Request-Id", requestId);
  res.setHeader("X-Robots-Tag", "noindex");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  // Never public: the site's default for non-/api pages would let the edge
  // hand one client's answer to another.
  res.setHeader("Cache-Control", "private, no-store");
  try {
    // Without a key that can be real, each IP has a small allowance.
    const withKey = isLiveKeyShape(bearerToken(req.headers.authorization) ?? "");
    if (!withKey && anonymous.blocked(ip)) throw new PartnerError("rate_limit_exceeded", "Espera un minuto.", 60);
    const isRead = req.method === "GET" || req.method === "HEAD";
    if (isRead && !url.pathname.startsWith(`${PARTNER_API_PREFIX}/`)) anonymous.add(ip);
    if (isRead && url.pathname === PARTNER_BASE_PATH) {
      log.route = "home";
      res.writeHead(302, { Location: `${PARTNER_BASE_PATH}/docs` });
      res.end();
    } else if (isRead && url.pathname === `${PARTNER_BASE_PATH}/docs`) {
      log.route = "docs";
      bytes = await docs.send(req, res, {
        "Content-Type": "text/html; charset=utf-8", "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
      });
    } else if (isRead && url.pathname === `${PARTNER_BASE_PATH}/openapi.json`) {
      log.route = "openapi";
      bytes = await openApi.send(req, res, { "Content-Type": JSON_TYPE });
    } else {
      req.resume();
      bytes = await serve(req, res, url, ip, log);
    }
  } catch (error) {
    const known = toPartnerError(error);
    code = known.code;
    if (log.client === null && known.status >= 400 && known.status < 500 && known.status !== 429) anonymous.add(ip);
    if (known.code === "internal_error" || (known.status === 503 && !(error instanceof PartnerError))) {
      console.error(JSON.stringify({ event: "partner_error", request_id: requestId, route: log.route, message: (error as Error)?.message }));
    }
    if (!res.headersSent) bytes = await send(req, res, errorReply(known, requestId));
  }
  // A flood without a key must not flood the logs too.
  if (log.client === null && code === "rate_limit_exceeded") return true;
  console.log(
    JSON.stringify({ event: "partner_request", request_id: requestId, client: log.client, route: log.route, status: res.statusCode, code, ms: Date.now() - started, bytes })
  );
  return true;
}
