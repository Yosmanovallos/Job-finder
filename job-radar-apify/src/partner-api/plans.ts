// What each plan allows. To change a plan, edit it here and deploy. To give ONE
// client something different, set an override in /admin: no code change.
// No prices in this file: the repository is public.

export interface PlanLimits {
  /** Different vacancies the client may receive per period. */
  jobs_per_period: number;
  requests_per_day: number;
  requests_per_second: number;
  concurrent_requests: number;
  max_keys: number;
  /** Downloads of the daily file per day. 0 = the plan has no file. */
  exports_per_day: number;
}

export interface Plan extends PlanLimits {
  label: string;
  /** "month": calendar month in Bogotá. "trial": one single period. */
  period: "month" | "trial";
  /** "daily": new data once a day. "every_refresh": on every refresh. */
  freshness: "daily" | "every_refresh";
  /** Days until access ends when the client is created. null = no end date. */
  duration_days: number | null;
}

export const PLANS = {
  prueba: {
    label: "Prueba",
    period: "trial",
    freshness: "daily",
    duration_days: 14,
    jobs_per_period: 500,
    requests_per_day: 100,
    requests_per_second: 2,
    concurrent_requests: 1,
    max_keys: 1,
    exports_per_day: 0
  },
  basico: {
    label: "Básico",
    period: "month",
    freshness: "daily",
    duration_days: null,
    jobs_per_period: 10_000,
    requests_per_day: 1_000,
    requests_per_second: 2,
    concurrent_requests: 2,
    max_keys: 1,
    exports_per_day: 0
  },
  pro: {
    label: "Pro",
    period: "month",
    freshness: "every_refresh",
    duration_days: null,
    jobs_per_period: 50_000,
    requests_per_day: 5_000,
    requests_per_second: 5,
    concurrent_requests: 2,
    max_keys: 3,
    exports_per_day: 3
  },
  empresa: {
    label: "Empresa",
    period: "month",
    freshness: "every_refresh",
    duration_days: null,
    jobs_per_period: 150_000,
    requests_per_day: 20_000,
    requests_per_second: 10,
    concurrent_requests: 3,
    max_keys: 10,
    exports_per_day: 5
  }
} as const satisfies Record<string, Plan>;

export type PlanId = keyof typeof PLANS;

export const LIMIT_NAMES = [
  "jobs_per_period",
  "requests_per_day",
  "requests_per_second",
  "concurrent_requests",
  "max_keys",
  "exports_per_day"
] as const satisfies readonly (keyof PlanLimits)[];

const LIMIT_MAX: PlanLimits = {
  jobs_per_period: 5_000_000,
  requests_per_day: 200_000,
  requests_per_second: 50,
  concurrent_requests: 4,
  max_keys: 50,
  exports_per_day: 24
};

export function isPlanId(value: unknown): value is PlanId {
  return typeof value === "string" && Object.hasOwn(PLANS, value);
}

/** Keeps only known limits with a sane whole number; throws on anything else. */
export function parseOverrides(value: unknown): Partial<PlanLimits> {
  if (value === null || value === undefined) return {};
  if (typeof value !== "object" || Array.isArray(value)) throw new Error("Los ajustes deben ser un objeto.");
  const out: Partial<PlanLimits> = {};
  for (const [name, raw] of Object.entries(value)) {
    if (!(LIMIT_NAMES as readonly string[]).includes(name)) throw new Error(`Ajuste desconocido: ${name}`);
    const limit = name as keyof PlanLimits;
    const min = limit === "exports_per_day" ? 0 : 1;
    if (typeof raw !== "number" || !Number.isInteger(raw) || raw < min || raw > LIMIT_MAX[limit]) {
      throw new Error(`${name} debe ser un entero entre ${min} y ${LIMIT_MAX[limit]}.`);
    }
    out[limit] = raw;
  }
  return out;
}

export function effectivePlan(id: PlanId, overrides: Partial<PlanLimits> = {}): Plan {
  return { ...PLANS[id], ...overrides };
}

export function bogotaDay(date: Date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Bogota", year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** 0 for a trial, AAAAMM otherwise. */
export function periodFor(plan: Pick<Plan, "period">, date: Date = new Date()): number {
  return plan.period === "trial" ? 0 : Number(bogotaDay(date).slice(0, 7).replace("-", ""));
}

/** First instant (Bogotá, UTC-5) of the next month; null for a trial. */
export function periodResetsAt(plan: Pick<Plan, "period">, date: Date = new Date()): string | null {
  if (plan.period === "trial") return null;
  const [year, month] = bogotaDay(date).split("-").map(Number);
  return new Date(Date.UTC(year!, month!, 1, 5)).toISOString();
}

/** Next midnight in Bogotá (UTC-5, no daylight saving). */
export function dayResetsAt(date: Date = new Date()): Date {
  const [year, month, day] = bogotaDay(date).split("-").map(Number);
  return new Date(Date.UTC(year!, month! - 1, day! + 1, 5));
}
