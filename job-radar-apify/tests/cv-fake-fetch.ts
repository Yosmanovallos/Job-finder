import { appendFileSync, readFileSync } from "node:fs";
import { fakeModel } from "./fixtures/cv-fake-model.js";

// Se carga dentro del servidor de prueba: responde como el modelo, sin red.
// El archivo de control permite demorar o hacer fallar las respuestas.
const real = globalThis.fetch;
const model = fakeModel();
const control = (): { delayMs?: number; fail?: boolean } => {
  try {
    return JSON.parse(readFileSync(process.env.CV_FAKE_CONTROL!, "utf8"));
  } catch {
    return {};
  }
};
globalThis.fetch = (async (input: RequestInfo | URL, init?: RequestInit) => {
  if (String(input) !== "http://127.0.0.1:1/") return real(input, init);
  const { delayMs = 0, fail } = control();
  if (delayMs) await new Promise((r) => setTimeout(r, delayMs));
  init?.signal?.throwIfAborted();
  if (process.env.CV_FAKE_CONTROL) appendFileSync(`${process.env.CV_FAKE_CONTROL}.log`, `${(init?.headers as Record<string, string>)["x-prompt"]}\n`);
  if (fail) return new Response("{}", { status: 503 });
  const reply = await model.transport({ promptId: String((init?.headers as Record<string, string>)["x-prompt"]), ...JSON.parse(String(init?.body)) });
  return new Response(JSON.stringify(reply), { status: 200 });
}) as typeof fetch;
