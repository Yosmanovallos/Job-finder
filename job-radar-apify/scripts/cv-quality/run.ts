/* eslint-disable @typescript-eslint/no-explicit-any -- herramienta de medición: lee JSON suelto de corridas y del puente */
/**
 * Corre el banco. Necesita el puente abierto (bridge.ts) salvo lo ya guardado.
 *   npx tsx scripts/cv-quality/run.ts --split dev --variants v2:qwen3.8-flash:qwen3.7-plus:2
 * Variante: «actual» (r4f) o nombre:lector:juez:reparaciones:razonamiento:redactor:segundo juez:quien piensa el CV entero:hasta dónde (profile, whole o labels). El nombre solo separa carpetas.
 * `--only` acepta también casos del banco grande (B0147).
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ModelClient } from "../../src/cv-tailor/model.js";
import { normalizeExtractedText } from "../../src/cv-studio/cv-file/cv-file-types.js";
import { tailorCv, type TailorEvent } from "../../src/cv-tailor/pipeline.js";
import { bankCase } from "./bank.js";
import { runBaseline } from "./baseline.js";
import { arg, pairsOf, pool, OUT_DIR } from "./common.js";
import { bridgeStatus, cachedTransport } from "./transport.js";

const split = arg("split", "dev");
const only = arg("only").split(",").filter(Boolean);
const pairs = [...pairsOf(split), ...only.filter((id) => /^B\d{4}$/.test(id)).map((id) => bankCase(Number(id.slice(1)) - 1, 7).pair)].filter((p) => !only.length || only.includes(p.id));
const variants = arg("variants").split(",").filter(Boolean);
const transport = cachedTransport();
const tasks = variants.flatMap((variant) => pairs.map((pair) => ({ variant, pair })));
let failed = 0;

await pool(tasks, Number(arg("parallel", "4")), async ({ variant, pair }) => {
  const dir = join(OUT_DIR, "runs", split, variant.replace(/[^a-z0-9.-]+/gi, "_"));
  mkdirSync(dir, { recursive: true });
  const save = (body: object) => writeFileSync(join(dir, `${pair.id}.json`), JSON.stringify({ pair: pair.id, variant, ...body }, null, 2));
  const began = Date.now();
  // Cada paso con su momento real: con esto se graba el recorrido tal como pasó.
  const events: { at: number; e: TailorEvent }[] = [];
  try {
    const result: any =
      variant === "actual"
        ? await runBaseline(pair.cv, pair.job, transport)
        : await (() => {
            const [, writer, judge, repairs, think, author, second, composer, compose] = variant.split(":");
            return tailorCv({ cv: normalizeExtractedText(pair.cv).text, job: pair.job }, new ModelClient(transport, 0.4), {
              onEvent: (e) => events.push({ at: Date.now() - began, e }),
              writer, judge, maxRepairs: Number(repairs ?? 2), ...(think ? { think: Number(think) } : {}), ...(author ? { author } : {}), ...(second ? { second } : {}), ...(composer ? { composer, compose: (compose || "whole") as "profile" | "whole" | "labels" } : {})
            });
          })();
    const seconds = result.calls.reduce((n: number, c: any) => n + c.latencyMs, 0) / 1000;
    const costUsd = result.calls.reduce((n: number, c: any) => n + c.costUsd, 0);
    // Varias llamadas van a la vez: lo que espera la persona es el reloj, no la suma. Con respuestas guardadas, el reloj no sirve.
    const wall = (Date.now() - began) / 1000;
    save({ seconds, wall, costUsd, ...result, events });
    console.log(`${pair.id} ${variant}: ${wall.toFixed(0)} s de reloj, USD ${costUsd.toFixed(4)}`);
  } catch (error) {
    failed++;
    save({ error: String((error as Error).message) });
    console.log(`${pair.id} ${variant}: FALLÓ ${(error as Error).message}`);
  }
});
console.log(`${tasks.length - failed}/${tasks.length} terminadas.`, await bridgeStatus().catch(() => "puente cerrado"));
