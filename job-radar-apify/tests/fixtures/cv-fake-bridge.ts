import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import http from "node:http";
import { fakeModel, type Override } from "./cv-fake-model.js";

/** El modelo de mentira detrás del mismo puente local que usa la IA real: el servidor no nota la diferencia. */
export async function startFakeBridge(file: string, options: { delayMs?: number; overrides?: Record<string, unknown | Override> } = {}) {
  const token = randomBytes(12).toString("hex");
  const state = { delayMs: options.delayMs ?? 0, fail: 0, calls: 0 };
  const model = fakeModel(options.overrides ?? {});
  const server = http.createServer((req, res) => {
    let raw = "";
    req.on("data", (c) => (raw += c));
    req.on("end", async () => {
      state.calls++;
      if (state.delayMs) await new Promise((r) => setTimeout(r, state.delayMs));
      if (req.headers["x-bridge-token"] !== token || state.fail > 0) {
        state.fail--;
        res.writeHead(502);
        return res.end("{}");
      }
      const reply = await model.transport({ promptId: String(req.headers["x-prompt"]), ...JSON.parse(raw) });
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify(reply));
    });
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  writeFileSync(file, JSON.stringify({ port: (server.address() as { port: number }).port, token }));
  return { state, close: () => server.close() };
}
