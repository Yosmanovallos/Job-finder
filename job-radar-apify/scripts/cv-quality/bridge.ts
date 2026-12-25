/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
/**
 * Puente local a Qwen para medir la calidad del CV. LO INICIA EL DUEÑO, en su
 * terminal, porque es quien tiene la clave:
 *
 *   npx tsx scripts/cv-quality/bridge.ts --env-file <ruta al .env> --cap 3
 *
 * - Del archivo solo toma RESUME_AI_API_KEY y RESUME_AI_WORKSPACE_ID. No los
 *   muestra, no los guarda y no los entrega a quien llama.
 * - Mientras está abierto, los scripts de esta carpeta (también si los corre
 *   un agente) pueden usar la clave SOLO para pedir texto a los modelos de la
 *   lista, en la región de EE. UU., hasta el tope de gasto.
 * - Solo escucha en este computador, exige un código que cambia en cada inicio
 *   y rechaza peticiones que vengan de una página web.
 * - Se cierra solo a las 6 horas, o con Ctrl+C.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { arg, bridgeFile, PRICES, usd } from "./common.js";

/** El dueño autorizó USD 3 por apertura: un número mayor se recorta. */
const cap = Math.min(Number(arg("cap", "3")) || 3, 3);
const envFile = arg("env-file");
const settings: Record<string, string> = {};
if (envFile) {
  for (const line of readFileSync(envFile, "utf8").split(/\r?\n/)) {
    const m = /^\s*(RESUME_AI_API_KEY|RESUME_AI_WORKSPACE_ID)\s*=\s*["']?([^"'\s]+)/.exec(line);
    if (m) settings[m[1]] = m[2];
  }
}
const key = settings.RESUME_AI_API_KEY ?? process.env.RESUME_AI_API_KEY ?? "";
const workspace = settings.RESUME_AI_WORKSPACE_ID ?? process.env.RESUME_AI_WORKSPACE_ID ?? "";
if (!key || !/^[a-z0-9][a-z0-9-]{2,62}$/.test(workspace)) {
  console.error("Falta RESUME_AI_API_KEY o RESUME_AI_WORKSPACE_ID (o su formato no es válido).");
  process.exit(1);
}
const endpoint = `https://${workspace}.us-east-1.maas.aliyuncs.com/compatible-mode/v1/chat/completions`;
const token = randomBytes(24).toString("hex");
let spent = 0;
let reserved = 0;
let calls = 0;

/** `think` = tokens de razonamiento (0 = apagado). Con razonamiento, el modo JSON no se pide: lo valida quien llama. */
async function ask(model: string, system: string, user: string, maxTokens: number, think = 0) {
  const started = Date.now();
  const res = await fetch(endpoint, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(180_000),
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
    body: JSON.stringify({
      model,
      messages: [{ role: "system", content: system }, { role: "user", content: user }],
      max_tokens: maxTokens + think,
      temperature: 0,
      ...(think ? { enable_thinking: true, thinking_budget: think } : { enable_thinking: false, response_format: { type: "json_object" } })
    })
  });
  if (!res.ok) {
    await res.body?.cancel();
    return { status: res.status };
  }
  const json: any = await res.json();
  const inputTokens = Number(json?.usage?.prompt_tokens) || Math.ceil((system.length + user.length) / 3);
  const outputTokens = Number(json?.usage?.completion_tokens) || 0;
  const costUsd = usd(model, inputTokens, outputTokens);
  spent += costUsd;
  return { status: 200, reply: { content: String(json?.choices?.[0]?.message?.content ?? ""), inputTokens, outputTokens, costUsd, latencyMs: Date.now() - started } };
}

const available: string[] = [];
for (const model of Object.keys(PRICES)) {
  try {
    const r = await ask(model, "Responde solo JSON.", 'Devuelve el JSON {"ok":true}', 20);
    if (r.status === 200) available.push(model);
    console.log(`${model}: ${r.status === 200 ? "disponible" : `no disponible (${r.status})`}`);
  } catch {
    console.log(`${model}: sin respuesta`);
  }
}
if (!available.length) {
  console.error("Ningún modelo respondió. No se abre el puente.");
  process.exit(1);
}

const server = http.createServer((req, res) => {
  const send = (status: number, body: unknown) => {
    res.writeHead(status, { "Content-Type": "application/json" });
    res.end(JSON.stringify(body));
  };
  if (req.headers.origin || req.headers["x-bridge-token"] !== token) return send(403, { error: "forbidden" });
  if (req.method === "GET") return send(200, { available, spentUsd: spent, capUsd: cap, calls });
  let raw = "";
  req.setEncoding("utf8");
  req.on("data", (chunk: string) => {
    raw += chunk;
    if (raw.length > 300_000) req.destroy();
  });
  req.on("end", async () => {
    let worst = 0;
    try {
      const { model, system, user, maxTokens, think = 0 } = JSON.parse(raw);
      if (!available.includes(model) || typeof system !== "string" || typeof user !== "string" || !(maxTokens > 0 && maxTokens <= 8000) || !(think >= 0 && think <= 4000)) return send(400, { error: "bad_request" });
      worst = usd(model, (system.length + user.length) / 2, maxTokens + think);
      if (spent + reserved + worst > cap) return send(402, { error: "cap", spentUsd: spent });
      reserved += worst;
      // Una llamada que falla o se corta pudo cobrarse igual: se cuenta a su costo máximo.
      const before = spent;
      const r = await ask(model, system, user, maxTokens, think).catch(() => ({ status: 504, reply: undefined }));
      if (r.status >= 500 && spent === before) spent += worst;
      calls++;
      if (calls % 20 === 0) console.log(`${calls} llamadas, USD ${spent.toFixed(3)} de ${cap}`);
      send(r.status === 200 ? 200 : 502, r.reply ?? { error: "provider", status: r.status });
    } catch {
      send(502, { error: "provider" });
    } finally {
      reserved -= worst;
    }
  });
});

let file = "";
const close = () => {
  if (file) rmSync(file, { force: true });
  console.log(`Puente cerrado. ${calls} llamadas, USD ${spent.toFixed(3)}.`);
  process.exit(0);
};
process.on("SIGINT", close);
setTimeout(close, 6 * 3_600_000);
server.listen(0, "127.0.0.1", () => {
  const { port } = server.address() as { port: number };
  file = bridgeFile(port);
  writeFileSync(file, JSON.stringify({ port, token }), { mode: 0o600 });
  console.log(`\nPuente listo. Tope USD ${cap}. Déjalo abierto y ciérralo con Ctrl+C.`);
});
