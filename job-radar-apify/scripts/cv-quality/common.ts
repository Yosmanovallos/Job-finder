import { mkdirSync, readdirSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DEV_PAIRS, HELD_PAIRS, type QualityPair } from "../../tests/fixtures/cv-quality/index.js";

/** Todo lo generado vive fuera del repositorio. */
export const WORK_DIR = join(tmpdir(), "bt-cv-quality");
/** Resultados y respuestas guardadas. `BT_CV_OUT` los deja en otra carpeta, sin mover el código del puente. */
export const OUT_DIR = process.env.BT_CV_OUT || WORK_DIR;
export const CACHE_DIR = join(OUT_DIR, "cache");
/** Cada puente abierto escribe su propio archivo: cerrar uno viejo no corta al nuevo. */
export const bridgeFile = (id: string | number) => join(WORK_DIR, `bridge-${id}.json`);
export const bridgeFiles = () =>
  readdirSync(WORK_DIR).filter((f) => /^bridge(-\d+)?\.json$/.test(f)).map((f) => join(WORK_DIR, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs);
mkdirSync(CACHE_DIR, { recursive: true });
mkdirSync(WORK_DIR, { recursive: true });

/** USD por millón de tokens, alcance «United States» (Virginia), página oficial leída el 2026-12-24. Los flash vienen de r4f (2026-11-21). */
export const PRICES: Record<string, { input: number; output: number }> = {
  "qwen3.7-flash": { input: 0.03, output: 0.13 },
  "qwen3.8-flash": { input: 0.15, output: 0.47 },
  "qwen3.7-plus": { input: 0.4, output: 1.6 },
  "qwen3.8-max": { input: 2, output: 6 },
  "qwen3.7-max": { input: 2.5, output: 7.5 },
  // Solo para comparar en la medición; precios oficiales leídos el 2026-12-25.
  "gemini-2.5-flash-lite": { input: 0.1, output: 0.4 },
  "gemini-3.1-flash-lite": { input: 0.25, output: 1.5 },
  "gpt-6-luna": { input: 0.1, output: 0.5 },
  "claude-haiku-5-5": { input: 0.1, output: 0.5 }
};

export const usd = (model: string, input: number, output: number) => (input * PRICES[model].input + output * PRICES[model].output) / 1e6;

export function arg(name: string, fallback = ""): string {
  const i = process.argv.indexOf(`--${name}`);
  return i > 0 ? (process.argv[i + 1] ?? fallback) : fallback;
}
export const flag = (name: string) => process.argv.includes(`--${name}`);

export async function pool<T>(items: T[], size: number, work: (item: T) => Promise<void>): Promise<void> {
  const queue = [...items];
  await Promise.all(Array.from({ length: size }, async () => {
    for (let item = queue.shift(); item !== undefined; item = queue.shift()) await work(item);
  }));
}

/**
 * «dev»: pares de ajuste, más los diez reservados de la Fase 1, que ya se gastaron.
 * «held»: el archivo de casos nuevos de `BT_CV_CASES`, escrito por otra persona.
 * Se corre con --final y con el motor congelado.
 */
export function pairsOf(split: string): QualityPair[] {
  if (split !== "held") return [...DEV_PAIRS, ...HELD_PAIRS];
  if (!flag("final")) throw new Error("Los casos reservados se corren con --final y el motor congelado.");
  return JSON.parse(readFileSync(process.env.BT_CV_CASES ?? "", "utf8"));
}
