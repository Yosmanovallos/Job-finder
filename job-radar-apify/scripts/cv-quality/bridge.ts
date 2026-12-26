/**
 * Puente local a los modelos de IA para medir la calidad del CV. LO INICIA EL DUEÑO, en su
 * terminal, porque es quien tiene la clave:
 *
 *   npx tsx scripts/cv-quality/bridge.ts --env-file <ruta al .env> --cap 3
 *
 * - Del archivo solo toma RESUME_AI_API_KEY y RESUME_AI_WORKSPACE_ID. Para
 *   comparar otros modelos hay que nombrarlos: `--providers openai,anthropic`
 *   (o gemini); solo entonces lee OPENAI_API_KEY, ANTHROPIC_API_KEY o
 *   GEMINI_API_KEY. No los muestra, no los guarda y no los entrega a quien llama.
 * - Mientras está abierto, los scripts de esta carpeta (también si los corre
 *   un agente) pueden usar la clave SOLO para pedir texto a los modelos de la
 *   lista (Qwen, en la región de EE. UU.), hasta el tope de gasto.
 * - Solo escucha en este computador, exige un código que cambia en cada inicio
 *   y rechaza peticiones que vengan de una página web.
 * - Se cierra solo a las 6 horas, o con Ctrl+C.
 */
import { randomBytes } from "node:crypto";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import http from "node:http";
import { arg, bridgeFile, usd } from "./common.js";
import { modelsFor, outputLimit, readKeys, readReply, requestFor } from "./providers.js";

/** El dueño autorizó USD 3 por apertura: un número mayor se recorta. */
const cap = Math.min(Number(arg("cap", "3")) || 3, 3);
const envFile = arg("env-file");
const keys = readKeys(envFile ? readFileSync(envFile, "utf8") : "", arg("providers").split(",").map((p) => p.trim()));
keys.qwen ??= process.env.RESUME_AI_API_KEY;
keys.workspace ??= process.env.RESUME_AI_WORKSPACE_ID;
const candidates = modelsFor(keys);
if (!candidates.length) {
  console.error("Falta RESUME_AI_API_KEY y RESUME_AI_WORKSPACE_ID, o la clave de otro proveedor (o su formato no es válido).");
  process.exit(1);
}
const token = randomBytes(24).toString("hex");
let spent = 0;
let reserved = 0;
let calls = 0;

/** `think` = tokens de razonamiento (0 = apagado). El formato de cada proveedor está en providers.ts. */
async function ask(model: string, system: string, user: string, maxTokens: number, think = 0) {
  const started = Date.now();
  const request = { model, system, user, maxTokens, think };
  const { url, headers, body } = requestFor(request, keys);
  const res = await fetch(url, {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(180_000),
    headers: { "Content-Type": "application/json", ...headers },
    body: JSON.stringify(body)
  });
  if (!res.ok) {
    await res.body?.cancel();
    return { status: res.status };
  }
  const { content, inputTokens, outputTokens } = readReply(request, await res.json());
  const costUsd = usd(model, inputTokens, outputTokens);
  spent += costUsd;
  return { status: 200, reply: { content, inputTokens, outputTokens, costUsd, latencyMs: Date.now() - started } };
}

const available: string[] = [];
for (const model of candidates) {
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
      worst = usd(model, (system.length + user.length) / 2, outputLimit({ model, maxTokens, think }));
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
