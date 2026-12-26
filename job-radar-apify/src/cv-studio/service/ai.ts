import { readFileSync } from "node:fs";
import { ModelFailure, type ModelReply, type Transport } from "../../cv-tailor/model.js";

// Conexión con el modelo (Qwen, región de EE. UU.). Sin redirecciones, con
// tiempo límite, respuesta con tope y sin registrar nunca el contenido.

/** USD por millón de tokens, página oficial leída el 2026-12-24. */
export const PRICES: Record<string, { input: number; output: number }> = {
  "qwen3.7-flash": { input: 0.03, output: 0.13 },
  "qwen3.8-flash": { input: 0.15, output: 0.47 },
  "qwen3.7-plus": { input: 0.4, output: 1.6 }
};
const CALL_MS = 40_000;
const MAX_REPLY = 256 * 1024;

type Env = Record<string, string | undefined>;

export function aiTransport(env: Env = process.env, signal?: AbortSignal): Transport | null {
  const local = localBridge(env);
  const key = env.CV_AI_API_KEY?.trim() || env.RESUME_AI_API_KEY?.trim();
  const workspace = env.CV_AI_WORKSPACE_ID?.trim() || env.RESUME_AI_WORKSPACE_ID?.trim() || "";
  if (!local && (!key || !/^[a-z0-9][a-z0-9-]{2,62}$/.test(workspace))) return null;
  const once = async (url: string, headers: Record<string, string>, body: unknown) => {
    const res = await fetch(url, { method: "POST", redirect: "error", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.any([AbortSignal.timeout(CALL_MS), ...(signal ? [signal] : [])]) });
    const text = await res.text();
    if (!res.ok) return { status: res.status };
    if (text.length > MAX_REPLY) throw new ModelFailure("provider", "respuesta muy grande");
    return { status: 200, json: JSON.parse(text) };
  };
  return async (r): Promise<ModelReply> => {
    if (!PRICES[r.model]) throw new ModelFailure("provider", "modelo desconocido");
    const started = Date.now();
    for (let attempt = 1; ; attempt++) {
      signal?.throwIfAborted();
      let status = 0;
      try {
        if (local) {
          const { promptId, ...body } = r;
          const res = await once(local.url, { "x-bridge-token": local.token, "x-prompt": promptId }, body);
          if (res.json) return res.json as ModelReply;
          status = res.status;
        } else {
          const think = r.think ?? 0;
          const res = await once(`https://${workspace}.us-east-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions`, { Authorization: `Bearer ${key}` }, {
            model: r.model, messages: [{ role: "system", content: r.system }, { role: "user", content: r.user }], max_tokens: r.maxTokens + think, temperature: 0,
            ...(think ? { enable_thinking: true, thinking_budget: think } : { enable_thinking: false, response_format: { type: "json_object" } })
          });
          if (res.json) {
            const inputTokens = Number(res.json.usage?.prompt_tokens) || Math.ceil((r.system.length + r.user.length) / 3);
            const outputTokens = Number(res.json.usage?.completion_tokens) || 0;
            const price = PRICES[r.model];
            return { content: String(res.json.choices?.[0]?.message?.content ?? ""), inputTokens, outputTokens, costUsd: (inputTokens * price.input + outputTokens * price.output) / 1e6, latencyMs: Date.now() - started };
          }
          status = res.status;
        }
      } catch (error) {
        if (signal?.aborted || error instanceof ModelFailure) throw error;
      }
      // Un intento más, solo cuando el fallo puede ser pasajero.
      if (attempt >= 2 || (status !== 0 && ![429, 500, 502, 503, 504].includes(status))) throw new ModelFailure(status === 402 ? "budget" : "provider", status ? String(status) : "sin respuesta");
      await new Promise((done) => setTimeout(done, 1200));
    }
  };
}

/**
 * Solo para probar en un computador: el puente de scripts/cv-quality o un
 * modelo de mentira, siempre en 127.0.0.1. En Render no se mira.
 */
function localBridge(env: Env): { url: string; token: string } | null {
  if (!env.CV_AI_BRIDGE_FILE || env.RENDER || env.NODE_ENV === "production") return null;
  try {
    const { port, token } = JSON.parse(readFileSync(env.CV_AI_BRIDGE_FILE, "utf8"));
    return Number.isInteger(port) && typeof token === "string" ? { url: `http://127.0.0.1:${port}/`, token } : null;
  } catch {
    return null;
  }
}
