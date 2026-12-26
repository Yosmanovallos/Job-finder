import type { z } from "zod";
import type { Prompt } from "./prompts.js";

// La única puerta a un modelo: presupuesto de entrada, tope de gasto por
// adaptación, máximo 2 intentos y solo si el JSON no sirvió. Nunca registra
// el texto del CV ni el de la vacante.

export interface ModelRequest {
  promptId: string;
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  /** Tokens de razonamiento; 0 o ausente = sin razonamiento. */
  think?: number;
}

export interface ModelReply {
  content: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export type Transport = (request: ModelRequest) => Promise<ModelReply>;

export interface CallRecord {
  promptId: string;
  version: number;
  model: string;
  attempt: number;
  ok: boolean;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export class ModelFailure extends Error {
  constructor(readonly code: "too_long" | "budget" | "invalid_output" | "provider", detail = "") {
    super(`modelo: ${code}${detail ? ` (${detail})` : ""}`);
    this.name = "ModelFailure";
  }
}

export const estimateTokens = (text: string) => Math.ceil(text.length / 3);

export class ModelClient {
  readonly calls: CallRecord[] = [];
  /** Cambia el razonamiento de los prompts que lo usan; 0 lo apaga. */
  judgeThink: number | undefined;

  constructor(
    private readonly transport: Transport,
    private readonly capUsd: number,
    /** Pasado este tiempo sin respuesta se pide lo mismo otra vez y vale la primera que llegue; 0 lo apaga. Lo que responde sin pensar tarda la mitad: se repite antes. */
    private readonly hedgeMs = 13_000
  ) {}

  /** Una respuesta de cada cien se queda pegada medio minuto. Como mucho se pide dos veces, y las dos se cuentan en el gasto. */
  private send(request: ModelRequest, version: number, attempt: number): Promise<ModelReply> {
    if (!this.hedgeMs) return this.transport(request);
    return new Promise((resolve, reject) => {
      let done = false;
      let waiting = 1;
      const settle = (sent: Promise<ModelReply>) => sent.then((reply) => {
        if (done) this.calls.push({ promptId: request.promptId, version, model: request.model, attempt, ok: true, inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, costUsd: reply.costUsd, latencyMs: reply.latencyMs });
        else {
          done = true;
          clearTimeout(timer);
          resolve(reply);
        }
      }, (error) => {
        waiting--;
        if (!waiting && !done) {
          done = true;
          clearTimeout(timer);
          reject(error);
        }
      });
      const timer = setTimeout(() => {
        if (done || this.spentUsd >= this.capUsd) return;
        waiting++;
        void settle(this.transport(request));
      }, request.think ? this.hedgeMs : this.hedgeMs * 0.6);
      void settle(this.transport(request));
    });
  }

  get spentUsd(): number {
    return this.calls.reduce((sum, c) => sum + c.costUsd, 0);
  }

  async complete<S extends z.ZodTypeAny>(prompt: Prompt<S>, model: string, incomplete?: (data: z.output<S>) => string[]): Promise<z.output<S>> {
    if (estimateTokens(prompt.system) + estimateTokens(prompt.user) > prompt.maxInputTokens) throw new ModelFailure("too_long", prompt.id);
    const think = prompt.think === undefined ? 0 : (this.judgeThink ?? prompt.think);
    let hint = "";
    for (let attempt = 1; attempt <= 2; attempt++) {
      if (this.spentUsd >= this.capUsd) throw new ModelFailure("budget", prompt.id);
      const reply = await this.send({ promptId: prompt.id, model, system: prompt.system + hint, user: prompt.user, maxTokens: prompt.maxOutputTokens, ...(think ? { think } : {}) }, prompt.version, attempt);
      const parsed = prompt.schema.safeParse(parseJson(reply.content));
      this.calls.push({
        promptId: prompt.id, version: prompt.version, model, attempt, ok: parsed.success,
        inputTokens: reply.inputTokens, outputTokens: reply.outputTokens, costUsd: reply.costUsd, latencyMs: reply.latencyMs
      });
      const gaps = parsed.success ? (incomplete?.(parsed.data) ?? []) : [];
      if (parsed.success && !gaps.length) return parsed.data;
      if (parsed.success) {
        hint = `\n\nTu respuesta anterior quedó incompleta. Escribe TODO el objeto JSON otra vez, con todas sus claves. Faltó: ${gaps.join("; ")}.`;
        continue;
      }
      const where = [...new Set(parsed.error.issues.map((i) => i.path.join(".") || "raíz"))].slice(0, 6).join(", ");
      hint = `\n\nTu respuesta anterior no fue un JSON válido (${where}). Responde solo el objeto JSON completo.`;
    }
    throw new ModelFailure("invalid_output", prompt.id);
  }
}

/** «"why":"omite "atención", y cambia"»: comillas sin escapar dentro de un texto. Una comilla cierra solo si lo que sigue es JSON. */
function escapeInner(json: string): string {
  let out = "";
  let inside = false;
  for (let i = 0; i < json.length; i++) {
    const c = json[i];
    if (inside && c === "\\") {
      out += c + (json[++i] ?? "");
      continue;
    }
    if (c === '"') {
      if (inside && !/^\s*(?:[}\]:]|,\s*["{[\d]|$)/.test(json.slice(i + 1, i + 40))) {
        out += '\\"';
        continue;
      }
      inside = !inside;
    }
    out += c;
  }
  return out;
}

export function parseJson(content: string): unknown {
  const text = content.trim().replace(/^```(?:json)?\s*|\s*```$/g, "");
  const body = text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1);
  for (const candidate of [text, body, escapeInner(body)]) {
    try {
      return JSON.parse(candidate);
    } catch {
      // Se prueba el siguiente recorte; si ninguno sirve, el esquema lo rechaza.
    }
  }
  return undefined;
}
