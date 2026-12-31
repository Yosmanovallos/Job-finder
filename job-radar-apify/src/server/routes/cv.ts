import type { IncomingMessage, ServerResponse } from "node:http";
import { randomUUID } from "node:crypto";
import { adjustCv, canEdit, confirmPoint, setText, settlePoint } from "../../cv-tailor/edit.js";
import { openingOf } from "../../cv-tailor/opening.js";
import { ModelClient, ModelFailure } from "../../cv-tailor/model.js";
import { parseCvFile, readBodyCapped, multipartBoundary, extractFilePart, CV_UPLOAD_BODY_MAX_BYTES } from "../../cv-studio/cv-file/cv-file-import.js";
import { readingOf } from "../../cv-studio/cv-file/doubt.js";
import { pastedCv } from "../../cv-studio/cv-file/columns.js";
import { CV_FILE_MESSAGES, CV_TEXT_MAX_CHARS, CvFileError, normalizeExtractedText } from "../../cv-studio/cv-file/cv-file-types.js";
import { readAhead } from "../../cv-studio/service/ahead.js";
import { jobLinkDeps } from "../../cv-studio/job-link/deps.js";
import { findSimilar } from "../../cv-studio/job-link/repository.js";
import { recordLinkOutcome } from "../../cv-studio/job-link/repository.js";
import { resolveJobLink } from "../../cv-studio/job-link/resolve.js";
import { docxOf } from "../../cv-studio/document/docx.js";
import { fitted } from "../../cv-studio/document/layout.js";
import { pdfOf } from "../../cv-studio/document/pdf.js";
import { isTemplate, sheetFor, TEMPLATES } from "../../cv-studio/document/templates.js";
import { integritySignature } from "../../payments/cv-pass.js";
import { aiTransport } from "../../cv-studio/service/ai.js";
import { CONSENT_VERSION, cvStudioConfig, wompiKeys } from "../../cv-studio/service/config.js";
import { abandoned, cancel, follow, isLive, launch, open, queueFull, type Step, type Vaulted } from "../../cv-studio/service/runner.js";
import * as store from "../../cv-studio/service/store.js";
import { encrypt, TOKEN } from "../../cv-studio/service/vault.js";
import { checkRateLimit } from "../../lib/security-monitor.js";
import { readJsonBodyCapped } from "../http-helpers.js";

// /api/cv/*: el CV adaptado. La persona es quien tiene la cookie; ninguna ruta
// recibe de quién es un CV, y lo ajeno responde igual que lo que no existe.

interface Deps {
  pathname: string;
  method: string;
  params: URLSearchParams;
  clientIp: string;
  verifySession: (req: IncomingMessage) => Promise<{ id: string } | null>;
}

/** Los archivos se leen de a uno para cuidar la memoria. Quien llega al tiempo espera su turno en vez de recibir un error. */
let line: Promise<unknown> = Promise.resolve();
let inLine = 0;
async function inTurn<T>(read: () => Promise<T>): Promise<T> {
  if (inLine >= 6) throw new CvFileError("busy");
  inLine++;
  const mine = line.then(read, read);
  line = mine.catch(() => undefined);
  try {
    return await mine;
  } finally {
    inLine--;
  }
}

const COOKIE = "cv_owner";
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const JOB_TEXT_MIN = 80;

const REFUSED: Record<store.Refusal, [number, string]> = {
  no_runs: [402, "Ya usaste tu CV de prueba."],
  ip_limit: [429, "Desde esta conexión ya se hicieron muchas pruebas hoy. Vuelve mañana o usa un pase."],
  day_budget: [503, "Hoy ya hicimos todos los CV que podíamos. Vuelve mañana: no se te cobró nada."],
  already_running: [409, "Ya estoy trabajando en otro CV tuyo."],
  too_many: [429, "Hiciste muchos CV hoy. Vuelve mañana."]
};

/** Qué hacer cuando un link no se puede leer: siempre hay una salida. */
const PASTE: Record<string, string> = {
  linkedin: "LinkedIn no permite leer sus vacantes y no la encontré en otro lado. Abre la vacante, copia el texto y pégalo aquí.",
  login_wall: "Este portal no nos deja leer la vacante. Ábrela, copia el texto y pégalo aquí.",
  anti_bot: "Este portal no nos deja leer la vacante. Ábrela, copia el texto y pégalo aquí.",
  robots: "Este portal pide no leer sus páginas. Abre la vacante, copia el texto y pégalo aquí.",
  no_structured_data: "Abrí el link, pero no encontré la vacante completa. Copia el texto y pégalo aquí.",
  not_found: "Esa vacante ya no está en su página. Si la tienes abierta, copia el texto y pégalo aquí.",
  fetch_failed: "La página no respondió. Prueba otra vez, o copia el texto de la vacante y pégalo aquí."
};

export async function handleCvRoute(req: IncomingMessage, res: ServerResponse, deps: Deps): Promise<void> {
  const { pathname, method, params, clientIp } = deps;
  const headers = { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "private, no-store" };
  const json = (status: number, body: unknown) => {
    res.writeHead(status, headers);
    res.end(JSON.stringify(body));
  };
  const no = (status: number, error: string, code = "invalid") => json(status, { error, code });
  const config = cvStudioConfig();
  const path = pathname.slice("/api/cv".length).split("/").filter(Boolean);
  if (!config) return no(404, "No disponible", "off");

  // Escribir solo desde nuestra propia página: la cookie es SameSite y además se mira el origen.
  if (method !== "GET") {
    const origin = req.headers.origin;
    const site = req.headers["sec-fetch-site"];
    if ((origin && hostWithPort(origin) !== req.headers.host) || (site && site !== "same-origin")) return no(403, "Origen no permitido", "origin");
    // Lo que gasta tiempo o dinero tiene su propio límite por conexión.
    if (!checkRateLimit(clientIp, 40, 60_000, "cv-write")) {
      res.setHeader("Retry-After", "60");
      return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
    }
  }
  const cookie = /(?:^|;\s*)cv_owner=([^;]+)/.exec(req.headers.cookie ?? "")?.[1] ?? "";
  const owner = TOKEN.test(cookie) ? await store.findOwner(cookie) : null;
  const newOwner = async () => {
    const made = await store.createOwner();
    const secure = req.headers["x-forwarded-proto"] === "https" || process.env.RENDER ? "; Secure" : "";
    res.setHeader("Set-Cookie", `${COOKIE}=${made.token}; Path=/api/cv; Max-Age=31536000; HttpOnly; SameSite=Lax${secure}`);
    return made;
  };
  const body = async (max: number): Promise<Record<string, unknown> | null> => {
    if (!String(req.headers["content-type"] ?? "").startsWith("application/json")) return null;
    const read = await readJsonBodyCapped(req, max, 15_000);
    return read.ok && read.value && typeof read.value === "object" ? (read.value as Record<string, unknown>) : null;
  };

  // GET /api/cv — lo que la página necesita para empezar.
  if (!path.length && method === "GET") {
    if (owner && req.headers.authorization) {
      const user = await deps.verifySession(req).catch(() => null);
      if (user) await store.linkUser(owner.id, user.id);
    }
    const keys = wompiKeys();
    const runs = owner ? await store.recentRuns(owner.id) : [];
    return json(200, {
      balance: owner ? await store.balanceOf(owner.id, config) : { freeLeft: config.freeRuns, pass: null },
      offer: config.pass ? { ...config.pass, test: keys?.test ?? true, terms: config.terms } : null,
      consent: CONSENT_VERSION, hours: config.hours, templates: TEMPLATES,
      runs: runs.flatMap((r) => {
        try {
          const v = open(r, owner!.token, config);
          return [{ id: r.id, status: r.status, createdAt: r.createdAt, expiresAt: r.expiresAt, title: v.result?.job.title || v.input.job.title, company: v.result?.job.company || v.input.job.company }];
        } catch {
          return [];
        }
      })
    });
  }

  // POST /api/cv/job — lee la vacante de un link.
  if (path[0] === "job" && path.length === 1 && method === "POST") {
    if (!checkRateLimit(clientIp, 15, 60_000, "cv-link")) return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
    const input = await body(100 * 1024);
    // El texto pegado: solo se adelanta su lectura.
    if (typeof input?.text === "string") {
      const pasted = jobOf(input.title, input.text);
      if (pasted.text.length >= JOB_TEXT_MIN) readAhead(pasted, config);
      return json(200, { ok: true });
    }
    if (typeof input?.url !== "string") return no(400, "Pega el link de la vacante.");
    const result = await resolveJobLink(input.url, jobLinkDeps());
    void recordLinkOutcome(hostOf(input.url), result.status === "resolved" ? "resolved" : result.reason);
    if (result.status === "resolved") {
      const s = result.snapshot;
      // La misma vacante que después llega con el botón: se empieza a entender ya.
      readAhead(jobOf(s.title, s.description), config);
      return json(200, { ok: true, job: { title: s.title, company: s.company, location: s.location, text: s.description, url: s.sourceUrl } });
    }
    if (result.status === "invalid") return no(422, result.reason === "invalid_url" ? "Ese link no está completo. Cópialo otra vez desde el navegador." : "Ese link no abre una página pública.", "bad_link");
    return json(200, { ok: false, reason: result.reason, message: PASTE[result.reason], alike: result.alike ?? [] });
  }

  // POST /api/cv/file — saca el texto de un PDF o Word. El archivo no se guarda.
  if (path[0] === "file" && path.length === 1 && method === "POST") {
    if (!checkRateLimit(clientIp, 12, 60_000, "cv-file")) return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
    const boundary = multipartBoundary(req.headers["content-type"]);
    if (!boundary) return no(400, CV_FILE_MESSAGES.malformed, "malformed");
    const read = await readBodyCapped(req, CV_UPLOAD_BODY_MAX_BYTES);
    if (!read.ok) return no(read.code === "too_large" ? 413 : 400, CV_FILE_MESSAGES[read.code], read.code);
    const file = extractFilePart(read.body, boundary);
    if (!file?.length) return no(400, CV_FILE_MESSAGES.malformed, "malformed");
    try {
      const { text, pages, truncated, pagesRead, photoPages, kind } = await inTurn(() => parseCvFile(file, { firstPages: true }));
      return json(200, { text, pages, truncated, pagesRead: pagesRead ?? pages, photoPages: photoPages ?? [], read: readingOf(text, kind === "pdf" ? (pagesRead ?? pages) : null, kind) });
    } catch (error) {
      const code = error instanceof CvFileError ? error.code : "malformed";
      return no(code === "busy" ? 503 : 422, CV_FILE_MESSAGES[code], code);
    }
  }

  // POST /api/cv/runs — el botón.
  if (path[0] === "runs" && path.length === 1 && method === "POST") {
    const input = await body(200 * 1024);
    if (!input) return no(400, "No llegó completo. Intenta otra vez.");
    const cv = pastedCv(typeof input.cv === "string" ? input.cv : "").slice(0, CV_TEXT_MAX_CHARS);
    const job = (input.job ?? {}) as Record<string, unknown>;
    const { title, text } = jobOf(job.title, job.text);
    if (cv.length < 60) return no(422, "Tu CV tiene muy poco texto. Sube otro archivo o pega el texto.", "cv_short");
    if (text.length < JOB_TEXT_MIN) return no(422, "Falta el texto de la vacante. Copia también las funciones y los requisitos.", "job_short");
    if (input.consent !== CONSENT_VERSION) return no(409, "La página cambió. Recárgala para seguir.", "consent");
    if (!aiTransport() || queueFull()) return no(503, "Hay mucha gente ahora mismo. Intenta en un minuto: no se te cobró nada.", "busy");
    const who = owner ?? (await newOwner());
    const id = randomUUID();
    const vault: Vaulted = { input: { cv, job: { title, company: short(job.company), text, url: typeof job.url === "string" && /^https?:\/\//.test(job.url) ? job.url.slice(0, 2000) : null } }, steps: [] };
    const started = await store.startRun({ id, ownerId: who.id, data: encrypt(vault, config.secret, who.token, id), ip: clientIp, consent: CONSENT_VERSION }, config);
    if (!started.ok) {
      const [status, error] = REFUSED[started.why];
      return json(status, { error, code: started.why, ...(started.runId ? { id: started.runId } : {}) });
    }
    launch({ id }, who.token, vault, config);
    return json(202, { id });
  }

  // DELETE /api/cv/runs — borra todos los CV de esta persona. El pase pagado sigue.
  if (path[0] === "runs" && path.length === 1 && method === "DELETE") {
    if (owner) {
      for (const r of await store.recentRuns(owner.id)) cancel(r.id);
      await store.deleteAllRuns(owner.id);
    }
    return json(200, { ok: true });
  }

  if (path[0] === "runs" && UUID.test(path[1] ?? "") && path.length <= 3) return oneRun(path[1], path[2]);

  // ---------- Pase ----------
  if (path[0] === "checkout" && path.length === 1 && method === "POST") {
    const keys = wompiKeys();
    if (!config.pass || !keys) return no(503, "Por ahora no estamos vendiendo pases.", "no_payments");
    if (!checkRateLimit(clientIp, 8, 60_000, "cv-checkout")) return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
    const who = owner ?? (await newOwner());
    const reference = await store.createOrder(who.id, config.pass);
    return json(200, { publicKey: keys.publicKey, reference, amountInCents: config.pass.amountInCents, currency: "COP", signature: integritySignature(reference, config.pass.amountInCents, "COP", keys.integritySecret), test: keys.test });
  }
  if (path[0] === "orders" && path.length === 2 && method === "GET") {
    const status = owner && store.ORDER.test(path[1]) ? await store.orderStatus(owner.id, path[1]) : null;
    return status ? json(200, { status, balance: await store.balanceOf(owner!.id, config) }) : no(404, "No encontramos ese pago.", "not_found");
  }
  if (path[0] === "code" && path.length === 1 && method === "POST") {
    const code = owner ? await store.passCode(owner.id, config) : null;
    return code ? json(200, { code }) : no(404, "No tienes un pase activo en este celular.", "not_found");
  }
  if (path[0] === "redeem" && path.length === 1 && method === "POST") {
    if (!checkRateLimit(clientIp, 5, 60_000, "cv-redeem")) return no(429, "Muchos intentos. Espera un minuto.", "slow_down");
    const input = await body(1024);
    const paid = typeof input?.code === "string" ? input.code.trim().toLowerCase().slice(0, 60) : "";
    if (store.ORDER.test(paid)) {
      const who = owner ?? (await newOwner());
      return (await store.recoverPass(who.id, paid)) ? json(200, { ok: true, balance: await store.balanceOf(who.id, config) }) : no(404, "No hay un pase activo con esa referencia. Mira que esté completa.", "bad_code");
    }
    const code = store.cleanCode(typeof input?.code === "string" ? input.code.slice(0, 60) : "");
    if (code.length !== 16) return no(422, "Escribe el código de 16 letras y números, o la referencia completa de tu pago.", "bad_code");
    const who = owner ?? (await newOwner());
    return (await store.redeemCode(who.id, code, config)) ? json(200, { ok: true, balance: await store.balanceOf(who.id, config) }) : no(404, "Ese código no sirve o ya se usó.", "bad_code");
  }
  return no(404, "No existe", "not_found");

  async function oneRun(id: string, what: string | undefined): Promise<void> {
    const row = owner ? await store.getRun(owner.id, id) : null;
    if (!owner || !row || !config) return no(404, "Este CV ya no está. Los borramos solos por tu privacidad.", "gone");
    if (method === "DELETE" && !what) {
      cancel(id);
      await store.deleteRun(owner.id, id);
      return json(200, { ok: true });
    }
    const vault = open(row, owner.token, config);
    if (abandoned(row)) launch(row, owner.token, vault, config);

    if (method === "GET" && !what) return json(200, stateOf(row, vault));
    if (method === "GET" && what === "events") return stream(id, owner, vault, row);

    const doc = vault.result;
    if (!doc) return no(409, "Todavía no está listo.", "not_ready");

    // Otras vacantes de su oficio que tenemos hoy. Si falla, el resultado sigue igual.
    if (method === "GET" && what === "similar") {
      if (!checkRateLimit(clientIp, 20, 60_000, "cv-similar")) return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
      const own = doc.cv.experience.find((e) => e.kind !== "project" && e.role)?.role ?? "";
      const job = { title: doc.job.title || vault.input.job.title, company: doc.job.company || vault.input.job.company };
      const city = doc.cv.contact.find((c) => !/[\d@]|https?:|www\.|\.com/i.test(c))?.split(",")[0] ?? "";
      return json(200, { jobs: await findSimilar(doc.fit === "yes" ? job.title : own, city, job).catch(() => []) });
    }

    if (method === "GET" && (what === "page" || what === "file")) {
      const asked = params.get("template");
      const sheet = sheetFor(doc.cv, isTemplate(asked) ? asked : (vault.template ?? doc.suggested));
      if (what === "page") return json(200, fitted(sheet));
      const title = `CV ${doc.cv.name}`.trim();
      const word = params.get("format") === "docx";
      const file = word ? docxOf(sheet, { title, lang: doc.cv.lang }) : await pdfOf(sheet, { title, lang: doc.cv.lang });
      const name = `${title}${doc.job.title ? ` - ${doc.job.title}` : ""}`.normalize("NFD").replace(/[^A-Za-z0-9 .-]/g, "").replace(/\s+/g, " ").trim().slice(0, 90);
      res.writeHead(200, {
        "Content-Type": word ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document" : "application/pdf",
        "Content-Disposition": `attachment; filename="${name || "CV"}.${word ? "docx" : "pdf"}"`,
        "Content-Length": file.length, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff"
      });
      res.end(file);
      return;
    }

    // PATCH: escribir a mano, cambiar de plantilla o deshacer. POST adjust: pedirlo por chat.
    const save = async (next: Vaulted) => {
      if (!(await store.saveEdit(owner.id, id, row.data, encrypt(next, config.secret, owner.token, id)))) return no(409, "Este CV cambió en otra pestaña. Recarga para seguir.", "conflict");
      return json(200, { ...stateOf(row, next), steps: undefined });
    };
    const before = { cv: doc.cv, trace: doc.trace, covered: doc.covered, near: doc.near, missing: doc.missing, confirm: doc.confirm };
    if (method === "PATCH" && !what) {
      const input = await body(16 * 1024);
      if (isTemplate(input?.template)) return save({ ...vault, template: input.template });
      if (input?.undo === true) {
        const past = [...(vault.past ?? [])];
        const back = past.pop();
        return back ? save({ ...vault, past, result: { ...doc, ...back } }) : no(409, "No hay nada que deshacer.", "nothing");
      }
      const kept = (next: Partial<typeof before>) => save({ ...vault, past: [...(vault.past ?? []), before].slice(-20), result: { ...doc, ...next } });
      if (typeof input?.confirm === "string" && typeof input.yes === "boolean") {
        const next = confirmPoint(before, input.confirm, input.yes);
        return next ? kept(next) : no(409, "Ese punto ya lo respondiste.", "nothing");
      }
      if (typeof input?.id !== "string" || typeof input.text !== "string" || !canEdit(input.id)) return no(400, "No se pudo cambiar ese texto.");
      const next = setText(before, input.id, input.text);
      if (!next) return no(422, "Ese texto no puede quedar vacío.");
      // Lo que contó sobre un punto de la vacante también cuenta en el resumen.
      const settled = typeof input.term === "string" && input.text.trim() ? settlePoint({ ...before, ...next }, input.term, input.text.trim().slice(0, 400)) : null;
      return kept(settled ?? next);
    }
    if (method === "POST" && what === "adjust") {
      if (!checkRateLimit(clientIp, 10, 60_000, "cv-adjust")) return no(429, "Vas muy rápido. Espera un minuto.", "slow_down");
      const input = await body(4 * 1024);
      const ask = typeof input?.message === "string" ? input.message.replace(/\s+/g, " ").trim().slice(0, 400) : "";
      if (!ask) return no(422, "Escribe qué quieres cambiar.");
      const chat = vault.chat ?? [];
      if (chat.length >= 40) return no(429, "Ya hicimos muchos ajustes a este CV. Puedes seguir editándolo a mano.", "too_many");
      const transport = aiTransport();
      if (!transport) return no(503, "No pude hacerlo ahora. Intenta en un minuto.", "busy");
      const client = new ModelClient(transport, 0.01);
      try {
        const done = await adjustCv(before, ask, client, config.models);
        const changed = done.changed.length > 0;
        const next: Vaulted = {
          ...vault, chat: [...chat, { from: "you" as const, text: ask }, { from: "agent" as const, text: done.reply }],
          ...(changed ? { past: [...(vault.past ?? []), before].slice(-20), result: { ...doc, ...done.doc } } : {})
        };
        return await save(next);
      } catch (error) {
        if (error instanceof ModelFailure) return no(503, "No pude hacerlo ahora. Tu CV sigue igual; intenta en un minuto.", "busy");
        throw error;
      } finally {
        await store.recordSpend(client.spentUsd, client.calls.length, false).catch(() => undefined);
      }
    }
    return no(405, "Método no permitido");
  }

  function stateOf(row: store.RunRow, v: Vaulted) {
    return { id: row.id, status: isLive(row.id) ? "running" : row.status, createdAt: row.createdAt, expiresAt: row.expiresAt, job: v.input.job, steps: v.steps, result: v.result ?? null, template: v.template ?? null, chat: v.chat ?? [], opening: v.result ? openingOf(v.input.cv) : "", canUndo: (v.past?.length ?? 0) > 0 };
  }

  /** Avance en vivo. Al reconectar, el navegador dice cuál fue el último paso que vio. */
  function stream(id: string, who: store.Owner, vault: Vaulted, row: store.RunRow): void {
    let last = Number(req.headers["last-event-id"] ?? params.get("after") ?? 0) || 0;
    res.writeHead(200, { "Content-Type": "text/event-stream; charset=utf-8", "Cache-Control": "private, no-store, no-transform", "X-Accel-Buffering": "no", Connection: "keep-alive" });
    res.write("retry: 1500\n\n");
    let off: (() => void) | null = null;
    const end = () => {
      off?.();
      clearInterval(pulse);
      if (!res.writableEnded) res.end();
    };
    const send = (s: Step) => {
      if (s.n <= last || res.writableEnded) return;
      last = s.n;
      res.write(`id: ${s.n}\ndata: ${JSON.stringify(s)}\n\n`);
      if (s.e.type === "done" || s.e.type === "failed") setImmediate(end);
    };
    const pulse = setInterval(() => void res.write(": sigo aquí\n\n"), 15_000);
    req.on("close", end);
    off = follow(id, last, send);
    if (off) return;
    for (const s of vault.steps) send(s);
    if (row.status === "done" || row.status === "failed") return void setImmediate(end);
    // Lo está trabajando otro proceso (un despliegue): se mira la base cada tanto.
    let looks = 0;
    const look = async () => {
      if (res.writableEnded) return;
      const now = await store.getRun(who.id, id).catch(() => null);
      if (!now || ++looks > 90) return end();
      const seen = open(now, who.token, config!);
      if (abandoned(now)) {
        launch(now, who.token, seen, config!);
        last = 0;
        off = follow(id, 0, send);
        return;
      }
      for (const s of seen.steps) send(s);
      setTimeout(() => void look(), 2_000);
    };
    setTimeout(() => void look(), 1_000);
  }
}

const hostOf = (url: string) => {
  try {
    return new URL(url.trim()).hostname.toLowerCase();
  } catch {
    return "invalid";
  }
};
/** «null» (una página aislada) no es nuestra página. */
const hostWithPort = (origin: string) => {
  try {
    return new URL(origin).host;
  } catch {
    return "invalid";
  }
};
const short = (v: unknown) => (typeof v === "string" ? v.replace(/\s+/g, " ").trim().slice(0, 200) : "");
/** La vacante, siempre recortada igual: así la que se leyó por adelantado es la misma que llega con el CV. */
const jobOf = (title: unknown, raw: unknown) => {
  const text = normalizeExtractedText(typeof raw === "string" ? raw : "").text.slice(0, 20_000);
  return { title: short(title) || firstLine(text), text };
};
const firstLine = (text: string) => (text.split("\n").find((l) => l.trim().length > 3) ?? "").trim().slice(0, 120);

/** Borra lo vencido cada 15 minutos, aunque nadie entre. */
export function startCvStudio(): void {
  // Con esta opción, Node deja sin efecto el límite de memoria de quien lee los archivos: un PDF dañino podría tumbar el sitio.
  if (/--max[-_]old[-_]space[-_]size/.test(`${process.env.NODE_OPTIONS ?? ""} ${process.execArgv.join(" ")}`)) console.warn(JSON.stringify({ event: "cv_worker_memory_unbounded", reason: "max-old-space-size" }));
  if (!cvStudioConfig()) return;
  const sweep = () => void store.purgeExpired().catch((error) => console.warn(JSON.stringify({ event: "cv_purge_error", code: (error as { code?: string })?.code })));
  sweep();
  setInterval(sweep, 15 * 60_000).unref();
}

