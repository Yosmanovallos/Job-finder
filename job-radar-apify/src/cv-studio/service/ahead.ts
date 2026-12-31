import { createHash } from "node:crypto";
import { ModelClient } from "../../cv-tailor/model.js";
import { askNeeds } from "../../cv-tailor/pipeline.js";
import type { JobNeeds } from "../../cv-tailor/schema.js";
import { aiTransport } from "./ai.js";
import type { CvStudioConfig } from "./config.js";
import { recordSpend, spentToday } from "./store.js";

// Entender la vacante es la primera espera de cada CV, y no depende del CV. Se
// pide apenas la persona pega el link, mientras busca su archivo. Solo viaja la
// vacante, que es pública. Si falla o nadie la usa, todo sigue como siempre.

const KEEP_MS = 30 * 60_000;
const MAX = 60;
const BUSY = 3;
const CAP_USD = 0.004;
const ready = new Map<string, { until: number; needs: Promise<JobNeeds | null> }>();
let busy = 0;

const keyOf = (job: { title: string; text: string }) => createHash("sha256").update(`${job.title}\n${job.text}`).digest("base64url");

export function readAhead(job: { title: string; text: string }, config: CvStudioConfig): void {
  const key = keyOf(job);
  const now = Date.now();
  for (const [k, v] of ready) if (v.until < now) ready.delete(k);
  const transport = aiTransport();
  if (ready.has(key) || !transport || busy >= BUSY) return;
  while (ready.size >= MAX) ready.delete(ready.keys().next().value!);
  busy++;
  const client = new ModelClient(transport, CAP_USD);
  const needs = (async () => {
    // Una vacante leída por adelantado nunca gasta lo reservado para los CV.
    if ((await spentToday()) >= config.dailyBudgetUsd * 0.8) return null;
    return askNeeds(job, client, config.models.writer);
  })().catch(() => null).finally(() => {
    busy--;
    if (client.calls.length) void recordSpend(client.spentUsd, client.calls.length, false).catch(() => undefined);
  });
  ready.set(key, { until: now + KEEP_MS, needs });
  void needs.then((n) => { if (!n) ready.delete(key); });
}

/** Lo que ya se leyó de esta misma vacante, si se leyó. */
export const alreadyRead = (job: { title: string; text: string }): Promise<JobNeeds | null> | undefined => ready.get(keyOf(job))?.needs;
