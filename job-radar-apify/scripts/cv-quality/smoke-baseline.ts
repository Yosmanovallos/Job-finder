/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
/** Sin red ni gasto: comprueba que la versión anterior se puede ejecutar aquí, con su propio modelo de mentira. */
import { DEV_PAIRS } from "../../tests/fixtures/cv-quality/index.js";
import { pathToFileURL } from "node:url";
import { runBaseline } from "./baseline.js";

const calls: string[] = [];
let mock: any;
const pair = DEV_PAIRS[0];
const result = await runBaseline(pair.cv, pair.job, async (r) => {
  mock ??= (await import(pathToFileURL(`${process.cwd()}/.cv-quality/r4f/src/resume-studio/ai/mock.ts`).href)).mockTransport();
  calls.push(`${r.promptId}:${r.model}`);
  const reply = await mock({ ...r, timeoutMs: 1000 });
  return { content: reply.content, inputTokens: 1, outputTokens: 1, costUsd: 0, latencyMs: 1 };
});
console.log(calls, result.notes, result.cv.experience.map((e) => `${e.role} | ${e.company} | ${e.dates} | ${e.bullets.length}`));
