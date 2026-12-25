// Toda la configuración del CV adaptado. Apagado si falta algo: sin
// CV_STUDIO_ENABLED la página y la API responden 404, como si no existieran.

type Env = Record<string, string | undefined>;

const whole = (value: string | undefined, fallback: number, min: number, max: number) => {
  const n = Number(value);
  return value?.trim() && Number.isInteger(n) && n >= min && n <= max ? n : fallback;
};

export interface PassOffer {
  amountInCents: number;
  days: number;
  runs: number;
}

export interface CvStudioConfig {
  secret: string;
  freeRuns: number;
  /** null: no hay venta (falta el precio o las llaves). */
  pass: PassOffer | null;
  dailyBudgetUsd: number;
  freePerIpDay: number;
  hours: number;
  models: { writer: string; judge: string; second: string; auditor: string };
}

export const RUN_CAP_USD = 0.06;
export const CONSENT_VERSION = "2026-12";

export function cvStudioConfig(env: Env = process.env): CvStudioConfig | null {
  const secret = env.CV_STUDIO_SECRET?.trim() ?? "";
  if (env.CV_STUDIO_ENABLED !== "true" || secret.length < 32) return null;
  const pesos = whole(env.CV_PASS_PRICE_COP, 0, 1_500, 1_000_000);
  return {
    secret,
    freeRuns: whole(env.CV_FREE_RUNS, 1, 0, 50),
    pass: pesos && wompiKeys(env) ? { amountInCents: pesos * 100, days: whole(env.CV_PASS_DAYS, 30, 1, 366), runs: whole(env.CV_PASS_RUNS, 20, 1, 500) } : null,
    dailyBudgetUsd: Math.min(Number(env.CV_DAILY_BUDGET_USD) || 1, 50),
    freePerIpDay: whole(env.CV_FREE_PER_IP_DAY, 8, 1, 1000),
    hours: whole(env.CV_KEEP_HOURS, 24, 1, 168),
    models: { writer: env.CV_MODEL_WRITER || "qwen3.8-flash", judge: env.CV_MODEL_JUDGE || "qwen3.8-flash", second: env.CV_MODEL_SECOND || "qwen3.8-flash", auditor: env.CV_MODEL_AUDITOR || "qwen3.8-flash" }
  };
}

/** Las llaves de producción solo valen con CV_PAYMENTS_LIVE=true: hasta entonces, modo de prueba de Wompi. */
export function wompiKeys(env: Env = process.env): { publicKey: string; integritySecret: string; eventsSecret: string; test: boolean } | null {
  const publicKey = env.WOMPI_PUBLIC_KEY?.trim() ?? "";
  const integritySecret = env.WOMPI_INTEGRITY_SECRET?.trim() ?? "";
  const eventsSecret = env.WOMPI_EVENTS_SECRET?.trim() ?? "";
  const test = publicKey.startsWith("pub_test_");
  if (!integritySecret || !eventsSecret || !(test || (publicKey.startsWith("pub_prod_") && env.CV_PAYMENTS_LIVE === "true"))) return null;
  return { publicKey, integritySecret, eventsSecret, test };
}
