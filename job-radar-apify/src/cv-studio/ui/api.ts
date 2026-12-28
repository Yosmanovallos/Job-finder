import type { Finished, Step } from "../service/runner.js";
import type { Balance } from "../service/store.js";
import type { Laid } from "../document/layout.js";
import type { TemplateId } from "../document/templates.js";

export interface JobDraft {
  title: string;
  company: string;
  text: string;
  url: string | null;
}
export interface Home {
  balance: Balance;
  offer: { amountInCents: number; days: number; runs: number; test: boolean; terms: { seller: string; methods: string[]; refund: string; support: string } } | null;
  consent: string;
  hours: number;
  templates: { id: TemplateId; name: string; hint: string }[];
  runs: { id: string; status: "queued" | "running" | "done" | "failed"; createdAt: string; expiresAt: string; title: string; company: string }[];
}
export interface RunState {
  id: string;
  status: "queued" | "running" | "done" | "failed";
  expiresAt: string;
  job: JobDraft;
  steps?: Step[];
  result: Finished | null;
  template: TemplateId | null;
  chat: { from: "you" | "agent"; text: string }[];
  /** Lo primero que decía el CV original. */
  opening: string;
  canUndo: boolean;
}

/** Todo error llega con una frase para la persona. `offline`: ni siquiera hubo respuesta. */
export class ApiError extends Error {
  constructor(message: string, public code: string, public status = 0, public body: Record<string, unknown> = {}) {
    super(message);
  }
}

const OFFLINE = "No hay conexión. Revisa tu internet y toca otra vez.";

async function call<T>(path: string, init: RequestInit & { ms?: number; retry?: number } = {}): Promise<T> {
  const { ms = 20_000, retry = init.method && init.method !== "GET" ? 0 : 2, ...rest } = init;
  for (let attempt = 0; ; attempt++) {
    const limit = AbortSignal.timeout(ms);
    try {
      const res = await fetch(`/api/cv${path}`, { credentials: "same-origin", ...rest, signal: limit });
      const body = (await res.json().catch(() => null)) as Record<string, unknown> | null;
      if (res.ok && body) return body as T;
      if (res.status >= 500 && attempt < retry) throw new TypeError("again");
      throw new ApiError(typeof body?.error === "string" ? body.error : "Algo falló de nuestro lado. Toca otra vez.", typeof body?.code === "string" ? body.code : "error", res.status, body ?? {});
    } catch (error) {
      if (error instanceof ApiError) throw error;
      if (attempt >= retry) throw new ApiError(OFFLINE, "offline");
      await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
    }
  }
}
/** Lo que se leyó del archivo, para que la persona lo compruebe de un vistazo. */
export interface Reading {
  name: string;
  email: string;
  phone: string;
  doubt: string;
}

const send = (method: string, body?: unknown, ms?: number): RequestInit & { ms?: number } => ({ method, ms, ...(body === undefined ? {} : { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }) });

export const api = {
  home: (auth?: string) => call<Home>("", auth ? { headers: { Authorization: `Bearer ${auth}` } } : {}),
  readJob: (url: string) => call<{ ok: true; job: JobDraft & { location?: string } } | { ok: false; reason: string; message: string; alike: { id: string; title: string; company: string | null; location: string | null }[] }>("/job", send("POST", { url }, 30_000)),
  /** Una vacante pegada: el servidor la va leyendo mientras la persona sube su CV. Si falla, no pasa nada. */
  pasted: (title: string, text: string) => void call<{ ok: true }>("/job", send("POST", { title, text }, 10_000)).catch(() => undefined),
  readFile: (file: File) => {
    const form = new FormData();
    form.append("file", file, "cv");
    return call<{ text: string; pages: number | null; pagesRead: number | null; photoPages?: number[]; truncated: boolean; read: Reading }>("/file", { method: "POST", body: form, ms: 60_000 });
  },
  start: (cv: string, job: JobDraft, consent: string) => call<{ id: string }>("/runs", send("POST", { cv, job, consent }, 30_000)),
  run: (id: string) => call<RunState>(`/runs/${id}`),
  similar: (id: string) => call<{ jobs: { id: string; title: string; company: string | null; location: string | null }[] }>(`/runs/${id}/similar`),
  page: (id: string, template: TemplateId) => call<Laid>(`/runs/${id}/page?template=${template}`),
  fileUrl: (id: string, format: "pdf" | "docx", template: TemplateId) => `/api/cv/runs/${id}/file?format=${format}&template=${template}`,
  edit: (id: string, change: { id: string; text: string; term?: string } | { confirm: string; yes: boolean } | { template: TemplateId } | { undo: true }) => call<RunState>(`/runs/${id}`, send("PATCH", change)),
  adjust: (id: string, message: string) => call<RunState>(`/runs/${id}/adjust`, send("POST", { message }, 60_000)),
  remove: (id?: string) => call<{ ok: true }>(id ? `/runs/${id}` : "/runs", send("DELETE")),
  checkout: () => call<{ publicKey: string; reference: string; amountInCents: number; currency: string; signature: string; test: boolean }>("/checkout", send("POST", {})),
  order: (reference: string) => call<{ status: "pending" | "approved" | "declined" | "error"; balance: Balance }>(`/orders/${reference}`),
  code: () => call<{ code: string }>("/code", send("POST", {})),
  redeem: (code: string) => call<{ ok: true; balance: Balance }>("/redeem", send("POST", { code }))
};

/**
 * Los pasos del agente a medida que pasan. Si se corta la conexión, sigue
 * desde el último paso visto; si el navegador se rinde, lo intenta de nuevo.
 */
export function listen(id: string, after: number, on: { step: (s: Step) => void; restart: () => void; link: (ok: boolean) => void; gone: () => void }): () => void {
  let last = after;
  let source: EventSource | null = null;
  let timer = 0;
  let tries = 0;
  let over = false;
  const stop = () => {
    over = true;
    source?.close();
    window.clearTimeout(timer);
    window.removeEventListener("online", now);
  };
  const open = () => {
    source = new EventSource(`/api/cv/runs/${id}/events?after=${last}`);
    source.onopen = () => {
      tries = 0;
      on.link(true);
    };
    source.onmessage = (m) => {
      const step = JSON.parse(m.data) as Step;
      // El servidor empezó de nuevo después de un reinicio: los pasos vuelven a contar.
      if (step.n <= last && step.n === 1) on.restart();
      else if (step.n <= last) return;
      last = step.n;
      on.step(step);
      if (step.e.type === "done" || step.e.type === "failed") stop();
    };
    source.onerror = () => {
      source?.close();
      if (over) return;
      on.link(false);
      timer = window.setTimeout(() => void again(), Math.min(8_000, 800 * 2 ** tries++));
    };
  };
  const again = async () => {
    if (over) return;
    try {
      const run = await api.run(id);
      if (over) return;
      if ((run.steps?.length ?? 0) < last && run.status !== "done") {
        last = 0;
        on.restart();
      }
      for (const s of run.steps ?? []) if (s.n > last) {
        last = s.n;
        on.step(s);
        if (s.e.type === "done" || s.e.type === "failed") return stop();
      }
      open();
    } catch (error) {
      if (over) return;
      if (error instanceof ApiError && error.status === 404) {
        stop();
        return on.gone();
      }
      timer = window.setTimeout(() => void again(), Math.min(8_000, 800 * 2 ** tries++));
    }
  };
  function now() {
    window.clearTimeout(timer);
    source?.close();
    void again();
  }
  window.addEventListener("online", now);
  open();
  return stop;
}
