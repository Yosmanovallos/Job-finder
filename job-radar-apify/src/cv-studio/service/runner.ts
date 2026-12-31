import { ModelClient, ModelFailure } from "../../cv-tailor/model.js";
import { tailorCv, type TailorEvent, type TailorResult } from "../../cv-tailor/pipeline.js";
import type { EditedTrace } from "../../cv-tailor/edit.js";
import { suggestTemplate, type TemplateId } from "../document/templates.js";
import { alreadyRead } from "./ahead.js";
import { aiTransport } from "./ai.js";
import { RUN_CAP_USD, type CvStudioConfig } from "./config.js";
import { beat, claimRun, failRun, finishRun, recordSpend, saveProgress, type RunRow } from "./store.js";
import { decrypt, encrypt } from "./vault.js";

// Trabaja un CV y cuenta cada paso mientras pasa. Los pasos quedan guardados
// (cifrados): quien recarga la página los vuelve a ver desde el principio, y
// si el servidor se reinicia, el CV se retoma cuando la persona vuelve.

export interface RunInput {
  cv: string;
  job: { title: string; company: string; text: string; url: string | null };
}

export type Finished = Pick<TailorResult, "cv" | "fit" | "fitReason" | "covered" | "near" | "missing" | "confirm" | "caught" | "leftOut" | "removedFromCv" | "job"> & Partial<Pick<TailorResult, "unread">> & { trace: EditedTrace[]; suggested: TemplateId; seconds: number };
export type Failure = "cv_unreadable" | "too_long" | "busy" | "interrupted";
export type RunEvent = TailorEvent | { type: "queued"; ahead: number } | { type: "started" } | { type: "done" } | { type: "failed"; why: Failure };
/** El número de cada paso permite seguir justo donde se cortó la conexión. */
export interface Step {
  n: number;
  /** Milisegundos desde que empezó. */
  at: number;
  e: RunEvent;
}
export interface Vaulted {
  input: RunInput;
  steps: Step[];
  result?: Finished;
  template?: TemplateId;
  /** Versiones anteriores a cada cambio, para deshacer. */
  past?: (Pick<Finished, "cv" | "trace"> & Partial<Pick<Finished, "covered" | "near" | "missing" | "confirm">>)[];
  chat?: { from: "you" | "agent"; text: string }[];
}

interface Live {
  steps: Step[];
  hear: Set<(s: Step) => void>;
  stop: AbortController;
  done: boolean;
}

const LIMIT = 4;
const QUEUE = 16;
const RUN_MS = 150_000;
const STALE_SECONDS = 25;
const MAX_ATTEMPTS = 2;
const live = new Map<string, Live>();
const waiting: { id: string; go: () => void }[] = [];
let working = 0;

export const isLive = (id: string) => live.has(id) && !live.get(id)!.done;
export const queueFull = () => waiting.length >= QUEUE;

/** Pasos ya dados después de `after`, y los que vienen. Devuelve cómo dejar de escuchar. */
export function follow(id: string, after: number, hear: (s: Step) => void): (() => void) | null {
  const run = live.get(id);
  if (!run) return null;
  for (const s of run.steps) if (s.n > after) hear(s);
  if (run.done) return () => undefined;
  run.hear.add(hear);
  return () => run.hear.delete(hear);
}

export function cancel(id: string): void {
  live.get(id)?.stop.abort();
}

/** Empieza (o retoma) un CV. No espera a que termine. */
export function launch(row: Pick<RunRow, "id">, token: string, vault: Vaulted, config: CvStudioConfig): void {
  if (isLive(row.id)) return;
  const run: Live = { steps: [], hear: new Set(), stop: new AbortController(), done: false };
  live.set(row.id, run);
  void work(row.id, run, token, vault, config).catch((error) => {
    // Nunca el contenido: solo qué falló.
    console.error(JSON.stringify({ event: "cv_run_error", code: (error as Error)?.name ?? "error" }));
  }).finally(() => {
    run.done = true;
    run.hear.clear();
    // Un minuto más en memoria: alcanza para quien se estaba reconectando.
    setTimeout(() => live.get(row.id) === run && live.delete(row.id), 60_000).unref();
  });
}

async function work(id: string, run: Live, token: string, vault: Vaulted, config: CvStudioConfig): Promise<void> {
  const began = Date.now();
  const say = (e: RunEvent) => {
    const step = { n: run.steps.length + 1, at: Date.now() - began, e };
    run.steps.push(step);
    for (const hear of run.hear) hear(step);
  };
  const sealed = (more: Partial<Vaulted> = {}) => encrypt({ ...vault, steps: run.steps, ...more }, config.secret, token, id);

  if (working >= LIMIT) {
    say({ type: "queued", ahead: waiting.length + 1 });
    await new Promise<void>((go) => {
      waiting.push({ id, go });
      run.stop.signal.addEventListener("abort", () => go(), { once: true });
    });
    const at = waiting.findIndex((w) => w.id === id);
    if (at >= 0) waiting.splice(at, 1);
  }
  working++;
  const pulse = setInterval(() => void beat(id).catch(() => undefined), 8_000);
  const limit = setTimeout(() => run.stop.abort(), RUN_MS);
  const transport = aiTransport(process.env, run.stop.signal);
  const client = transport ? new ModelClient(transport, RUN_CAP_USD) : null;
  try {
    const attempt = await claimRun(id, STALE_SECONDS);
    if (attempt === null) return;
    if (attempt > MAX_ATTEMPTS || !client) throw new ModelFailure("provider", client ? "interrumpido" : "sin configurar");
    say({ type: "started" });
    // Guarda el avance sin frenar el trabajo; una escritura a la vez.
    let saving: Promise<void> | null = null;
    const save = () => {
      saving ??= new Promise<void>((r) => setTimeout(r, 700)).then(() => saveProgress(id, sealed())).catch(() => undefined).finally(() => (saving = null));
    };
    const result = await tailorCv({ cv: vault.input.cv, job: vault.input.job }, client, {
      writer: config.models.writer, judge: config.models.judge, second: config.models.second, composer: config.models.composer, compose: "whole", maxRepairs: 2, needs: alreadyRead(vault.input.job),
      onEvent: (e) => {
        say(e);
        save();
      }
    });
    run.stop.signal.throwIfAborted();
    if (saving) await saving;
    const { cv, fit, fitReason, covered, near, missing, confirm, caught, unread, leftOut, removedFromCv, job, trace } = result;
    const finished: Finished = { cv, fit, fitReason, covered, near, missing, confirm, caught, unread, leftOut, removedFromCv, job, trace, suggested: suggestTemplate(cv, fit), seconds: Math.round((Date.now() - began) / 1000) };
    const last: Step = { n: run.steps.length + 1, at: Date.now() - began, e: { type: "done" } };
    const kept = await finishRun(id, sealed({ steps: [...run.steps, last], result: finished, template: finished.suggested }), fit !== "no");
    if (kept) say({ type: "done" });
  } catch (error) {
    const why: Failure = error instanceof ModelFailure ? (error.code === "too_long" ? "too_long" : error.message.includes("cv_vacio") ? "cv_unreadable" : "busy") : "interrupted";
    const last: Step = { n: run.steps.length + 1, at: Date.now() - began, e: { type: "failed", why } };
    await failRun(id, sealed({ steps: [...run.steps, last] }));
    say({ type: "failed", why });
    console.warn(JSON.stringify({ event: "cv_run_failed", why, code: error instanceof ModelFailure ? error.message : (error as Error)?.name }));
  } finally {
    clearInterval(pulse);
    clearTimeout(limit);
    working--;
    waiting.shift()?.go();
    if (client?.calls.length) {
      await recordSpend(client.spentUsd, client.calls.length, true).catch(() => undefined);
      console.log(JSON.stringify({ event: "cv_run", ms: Date.now() - began, calls: client.calls.length, usd: Number(client.spentUsd.toFixed(5)), prompts: [...new Set(client.calls.map((c) => `${c.promptId}@${c.version}`))] }));
    }
  }
}

export const open = (row: RunRow, token: string, config: CvStudioConfig): Vaulted => decrypt<Vaulted>(row.data, config.secret, token, row.id);
/** Se quedó sin nadie trabajándolo (el servidor se reinició). */
export const abandoned = (row: RunRow) => (row.status === "queued" || row.status === "running") && !isLive(row.id) && row.quiet > STALE_SECONDS;
