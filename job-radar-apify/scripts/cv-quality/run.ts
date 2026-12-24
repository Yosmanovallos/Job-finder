/**
 * Corre el banco. Necesita el puente abierto (bridge.ts) salvo lo ya guardado.
 *   npx tsx scripts/cv-quality/run.ts --split dev --variants actual,split:qwen3.7-plus:qwen3.7-plus:2
 * Variante: «actual» (r4f) o modo:redactor:verificador:reparaciones.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ModelClient } from "../../src/cv-tailor/model.js";
import { tailorCv } from "../../src/cv-tailor/pipeline.js";
import { DEV_PAIRS, HELD_PAIRS } from "../../tests/fixtures/cv-quality/index.js";
import { runBaseline } from "./baseline.js";
import { arg, flag, pool, WORK_DIR } from "./common.js";
import { bridgeStatus, cachedTransport } from "./transport.js";

const split = arg("split", "dev");
if (split === "held" && !flag("final")) throw new Error("Los pares reservados se corren una sola vez, con --final y los prompts congelados.");
const only = arg("only").split(",").filter(Boolean);
const pairs = (split === "held" ? HELD_PAIRS : DEV_PAIRS).filter((p) => !only.length || only.includes(p.id));
const variants = arg("variants").split(",").filter(Boolean);
const transport = cachedTransport();
const tasks = variants.flatMap((variant) => pairs.map((pair) => ({ variant, pair })));
let failed = 0;

await pool(tasks, Number(arg("parallel", "4")), async ({ variant, pair }) => {
  const dir = join(WORK_DIR, "runs", split, variant.replace(/[^a-z0-9.-]+/gi, "_"));
  mkdirSync(dir, { recursive: true });
  const save = (body: object) => writeFileSync(join(dir, `${pair.id}.json`), JSON.stringify({ pair: pair.id, variant, ...body }, null, 2));
  try {
    const result: any =
      variant === "actual"
        ? await runBaseline(pair.cv, pair.job, transport)
        : await (() => {
            const [mode, writer, verifier, repairs] = variant.split(":");
            return tailorCv({ cv: pair.cv, job: pair.job }, new ModelClient(transport, 0.4), {
              mode: mode as "split" | "single", writer, verifier: verifier && verifier !== "none" ? verifier : null, maxRepairs: Number(repairs ?? 2)
            });
          })();
    const seconds = result.calls.reduce((n: number, c: any) => n + c.latencyMs, 0) / 1000;
    const costUsd = result.calls.reduce((n: number, c: any) => n + c.costUsd, 0);
    save({ seconds, costUsd, ...result });
    console.log(`${pair.id} ${variant}: ${seconds.toFixed(0)} s, USD ${costUsd.toFixed(4)}`);
  } catch (error) {
    failed++;
    save({ error: String((error as Error).message) });
    console.log(`${pair.id} ${variant}: FALLÓ ${(error as Error).message}`);
  }
});
console.log(`${tasks.length - failed}/${tasks.length} terminadas.`, await bridgeStatus().catch(() => "puente cerrado"));
