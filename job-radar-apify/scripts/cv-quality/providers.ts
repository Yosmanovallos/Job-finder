/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee la respuesta JSON de cada proveedor */
import { PRICES } from "./common.js";

// Cómo se le pide lo mismo a cada proveedor, para comparar modelos con los
// mismos casos. Solo lo usa el puente de medición: el producto sigue con Qwen.
// Parámetros leídos en la documentación oficial el 2026-12-25.

export interface Ask {
  model: string;
  system: string;
  user: string;
  maxTokens: number;
  /** Tokens de razonamiento; 0 = apagado. */
  think: number;
}

export type Keys = Partial<Record<"qwen" | "workspace" | "gemini" | "openai" | "anthropic", string>>;

/** Nombres aceptados en el archivo del dueño. Todo lo demás del archivo se ignora. */
const NAMES: Record<string, keyof Keys> = {
  RESUME_AI_API_KEY: "qwen",
  RESUME_AI_WORKSPACE_ID: "workspace",
  GEMINI_API_KEY: "gemini",
  GOOGLE_API_KEY: "gemini",
  GOOGLE_GENERATIVE_AI_API_KEY: "gemini",
  OPENAI_API_KEY: "openai",
  ANTHROPIC_API_KEY: "anthropic"
};

/** `others`: los proveedores que el dueño nombró al abrir. Sin nombrarlos, su clave ni se lee: nada se gasta en otra cuenta por descuido. */
export function readKeys(text: string, others: string[] = []): Keys {
  const keys: Keys = {};
  for (const line of text.split(/\r?\n/)) {
    const m = /^\s*(?:export\s+)?([A-Z_]+)\s*=\s*["']?([^"'\s#]+)/.exec(line);
    const name = m && Object.hasOwn(NAMES, m[1]) ? NAMES[m[1]] : undefined;
    if (m && name && (name === "qwen" || name === "workspace" || others.includes(name))) keys[name] ??= m[2];
  }
  return keys;
}

type Provider = "qwen" | "gemini" | "openai" | "anthropic";
const providerOf = (model: string): Provider => (model.startsWith("gemini") ? "gemini" : model.startsWith("gpt") ? "openai" : model.startsWith("claude") ? "anthropic" : "qwen");

/** Qwen respeta el presupuesto de razonamiento; los demás solo reciben un nivel, así que se les deja más espacio. */
const thinkRoom = (model: string, think: number) => {
  if (providerOf(model) === "qwen") return think;
  // Gemini 3 no permite apagar el razonamiento.
  return think || model.startsWith("gemini-3") ? Math.max(think, 2000) : 0;
};

/** Lo más que se puede cobrar por salida. */
export const outputLimit = (r: Pick<Ask, "model" | "maxTokens" | "think">) => r.maxTokens + thinkRoom(r.model, r.think);

export const modelsFor = (keys: Keys) =>
  Object.keys(PRICES).filter((model) => {
    const provider = providerOf(model);
    return Boolean(keys[provider]) && (provider !== "qwen" || /^[a-z0-9][a-z0-9-]{2,62}$/.test(keys.workspace ?? ""));
  });

export function requestFor(r: Ask, keys: Keys): { url: string; headers: Record<string, string>; body: Record<string, unknown> } {
  const provider = providerOf(r.model);
  const messages = [{ role: "system", content: r.system }, { role: "user", content: r.user }];
  const limit = outputLimit(r);
  const bearer = { Authorization: `Bearer ${keys[provider]}` };
  if (provider === "gemini") {
    const off = r.model.startsWith("gemini-3") ? "minimal" : "none";
    return {
      url: "https://generativelanguage.googleapis.com/v1beta/openai/chat/completions", headers: bearer,
      body: { model: r.model, messages, max_tokens: limit, temperature: 0, reasoning_effort: r.think ? "low" : off, response_format: { type: "json_object" } }
    };
  }
  if (provider === "openai") {
    return {
      url: "https://api.openai.com/v1/chat/completions", headers: bearer,
      body: { model: r.model, messages, max_completion_tokens: limit, reasoning_effort: r.think ? "low" : "none", response_format: { type: "json_object" }, store: false }
    };
  }
  if (provider === "anthropic") {
    return {
      url: "https://api.anthropic.com/v1/messages", headers: { "x-api-key": keys.anthropic ?? "", "anthropic-version": "2023-06-01" },
      body: {
        model: r.model, system: r.system, messages: [{ role: "user", content: r.user }], max_tokens: limit,
        ...(r.think ? { thinking: { type: "adaptive" }, output_config: { effort: "low" } } : { thinking: { type: "disabled" } })
      }
    };
  }
  return {
    url: `https://${keys.workspace}.us-east-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions`, headers: bearer,
    body: {
      model: r.model, messages, max_tokens: limit, temperature: 0,
      ...(r.think ? { enable_thinking: true, thinking_budget: r.think } : { enable_thinking: false, response_format: { type: "json_object" } })
    }
  };
}

/** Texto y consumo de la respuesta. El razonamiento se cobra como salida aunque el proveedor lo reporte aparte. */
export function readReply(r: Ask, json: any): { content: string; inputTokens: number; outputTokens: number } {
  const guess = Math.ceil((r.system.length + r.user.length) / 3);
  if (providerOf(r.model) === "anthropic") {
    const text = (json?.content ?? []).filter((b: any) => b?.type === "text").map((b: any) => String(b.text)).join("");
    return { content: text, inputTokens: Number(json?.usage?.input_tokens) || guess, outputTokens: Number(json?.usage?.output_tokens) || 0 };
  }
  const usage = json?.usage ?? {};
  const inputTokens = Number(usage.prompt_tokens) || guess;
  const outputTokens = Math.max(Number(usage.completion_tokens) || 0, (Number(usage.total_tokens) || 0) - inputTokens);
  return { content: String(json?.choices?.[0]?.message?.content ?? ""), inputTokens, outputTokens };
}
