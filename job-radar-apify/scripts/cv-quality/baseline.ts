/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import type { ModelClient, Transport, CallRecord } from "../../src/cv-tailor/model.js";
import type { TailoredCv } from "../../src/cv-tailor/schema.js";
import { PRICES } from "./common.js";

// La versión ACTUAL: el código real de codex/resume-studio-r4f, sacado de git
// a una carpeta ignorada y ejecutado tal cual (extraer → startTailor →
// autoTailor → aplicar), con sus modelos y su tope. Aquí no se copia lógica.

const COMMIT = "4eef043";
const DIR = join(process.cwd(), ".cv-quality", "r4f");

async function load(path: string): Promise<any> {
  if (!existsSync(join(DIR, "src"))) {
    mkdirSync(DIR, { recursive: true });
    const tar = execFileSync("git", ["archive", COMMIT, "src", "tsconfig.json"], { maxBuffer: 1 << 28 });
    execFileSync("tar", ["-xf", "-"], { input: tar, cwd: DIR });
  }
  return import(pathToFileURL(join(DIR, path)).href);
}

export async function runBaseline(cvText: string, job: { title: string; text: string }, transport: Transport): Promise<{ cv: TailoredCv; calls: CallRecord[]; notes: unknown }> {
  const [service, auto, ops, gateway, config, ledger, studio] = await Promise.all(
    ["src/resume-studio/ai/tailor-service.ts", "src/resume-studio/ai/auto-tailor.ts", "src/lib/resume-tailor/auto-ops.ts", "src/resume-studio/ai/gateway.ts", "src/resume-studio/ai/config.ts", "src/resume-studio/ai/ledger.ts", "src/lib/resume-studio.ts"].map(load)
  );
  const calls: CallRecord[] = [];
  const base = config.parseResumeAiConfig({ RESUME_AI_PROVIDER: "mock" });
  const gw = gateway.createGateway({
    config: { ...base, prices: { fast: PRICES[base.models.fast], rewrite: PRICES[base.models.rewrite] } },
    ledger: new ledger.MemoryLedger(),
    transport: async (r: any) => {
      const reply = await transport({ promptId: r.promptId, model: r.model, system: r.system, user: r.user, maxTokens: r.maxTokens });
      calls.push({ promptId: r.promptId, version: 0, model: r.model, attempt: 1, ok: true, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, costUsd: reply.costUsd, latencyMs: reply.latencyMs });
      return { content: reply.content, usage: { promptTokens: reply.inputTokens, completionTokens: reply.outputTokens, cachedTokens: 0 }, finishReason: "stop" };
    }
  });
  const ctx = { userId: "banco", adaptationId: "banco" };
  const extracted = await service.extractCvFacts(gw, { ...ctx, purpose: "extract" }, cvText);
  if (!extracted.ok) throw new Error(`extracción: ${extracted.code}`);
  const facts = extracted.result.facts;
  const target = { title: job.title, description: job.text };
  const start = await service.startTailor(gw, ctx, { facts, ...target });
  const result = await auto.autoTailor(gw, ctx, start, facts, target);
  const final = result.ops.reduce((f: unknown, op: unknown) => ops.applyOp(f, op), facts);
  const lang = extracted.result.language ?? "es";
  const month = (v: string) => studio.formatResumeMonth(v, lang);
  return {
    calls,
    notes: result.notes,
    cv: {
      lang,
      name: final.basics.fullName,
      contact: [final.basics.city, final.basics.phone, final.basics.email, ...final.basics.links].filter(Boolean),
      headline: final.basics.headline,
      summary: final.summary,
      experience: final.experience.map((e: any) => ({ role: e.role, company: e.company, city: e.city, dates: studio.formatResumeRange(e.startDate, e.endDate, e.current, lang), bullets: e.bullets.map((b: any) => b.text) })),
      education: final.education.map((e: any) => ({ name: e.degree, place: e.institution, date: month(e.endDate || e.startDate) })),
      credentials: final.certifications.map((c: any) => ({ name: c.name, place: c.issuer, date: month(c.date) })),
      skills: final.skills.map((s: any) => s.name),
      languages: final.languages.map((l: any) => (l.level ? `${l.name} (${l.level})` : l.name))
    }
  };
}

export type { ModelClient };
