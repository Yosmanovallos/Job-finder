/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ModelFailure, type ModelReply, type ModelRequest, type Transport } from "../../src/cv-tailor/model.js";
import { bridgeFiles, CACHE_DIR } from "./common.js";

function bridge(): { url: string; token: string } {
  const [file] = bridgeFiles();
  if (!file) throw new Error("El puente no está abierto. Lo inicia el dueño: scripts/cv-quality/bridge.ts");
  const { port, token } = JSON.parse(readFileSync(file, "utf8"));
  return { url: `http://127.0.0.1:${port}/`, token };
}

export async function bridgeStatus(): Promise<{ available: string[]; spentUsd: number; capUsd: number; calls: number }> {
  const { url, token } = bridge();
  return (await fetch(url, { headers: { "x-bridge-token": token } })).json() as any;
}

/** Guarda cada respuesta en disco: repetir una corrida o volver a puntuar no cuesta. Conserva tiempo y costo reales. */
export function cachedTransport(): Transport {
  return async (request: ModelRequest): Promise<ModelReply> => {
    const { promptId: _id, ...body } = request;
    const file = join(CACHE_DIR, `${createHash("sha256").update(JSON.stringify(body)).digest("hex")}.json`);
    if (existsSync(file)) return JSON.parse(readFileSync(file, "utf8"));
    const { url, token } = bridge();
    for (let attempt = 1; ; attempt++) {
      const res = await fetch(url, { method: "POST", headers: { "x-bridge-token": token }, body: JSON.stringify(body), signal: AbortSignal.timeout(200_000) });
      const reply: any = await res.json();
      if (res.ok) {
        writeFileSync(file, JSON.stringify(reply));
        return reply;
      }
      if (res.status === 402) throw new ModelFailure("budget");
      if (attempt >= 3 || ![429, 500, 502, 503].includes(Number(reply.status ?? 502))) throw new ModelFailure("provider", String(reply.status ?? reply.error));
      await new Promise((r) => setTimeout(r, 4000 * attempt));
    }
  };
}
