import { getMarketEditions } from "../server/market-reports.js";
import { isUuid } from "../lib/job-seo.js";
import { PAGE_SIZE_DEFAULT, PAGE_SIZE_MAX, PARTNER_API_PREFIX, PARTNER_API_VERSION, PARTNER_PUBLIC_ORIGIN, STALE_AFTER_HOURS } from "./config.js";
import { PartnerError } from "./errors.js";
import { JOB_FILTER_SPECS } from "./job-filters.js";
import type { ChargeResult } from "./metering.js";
import { decodeCursor, encodeCursor, type Params, type ParamSpec, type ParamSpecs } from "./params.js";
import { dayResetsAt, periodResetsAt, type Plan } from "./plans.js";
import { dataOf, listOf, pageOf, type Schema } from "./schemas.js";
import type { ExportInfo, PartnerStore } from "./store.js";
import { cityLabels, ROLE_LABELS } from "./transform.js";
import type { CatalogState, StoredJob } from "./types.js";

// The registry of the partner API. Each entry is one route: the router serves
// it, and the OpenAPI document and the docs page are generated from it.
// To add a route: add an entry here, its schema in schemas.ts, and a test.

export interface UsageReport {
  client: string;
  plan: string;
  access_ends_at: string | null;
  vacancies: number;
  requests_today: number;
  exports_today: number;
  history: Array<{ day: string; requests: number; vacancies: number; exports: number }>;
}

export interface Context {
  store: PartnerStore;
  state: CatalogState;
  plan: Plan;
  /** Highest change this plan may see now. */
  maxSeq: number;
  params: Params;
  id: string;
  /** Charges vacancies against the quota; the sandbox allows everything. */
  charge: (nums: readonly number[]) => Promise<ChargeResult>;
  usage: () => Promise<UsageReport>;
}

export interface FileResult {
  file: { info: ExportInfo; countries: string[]; name: string; jobs: number; bytes: number; changeCursor: string };
}

export interface Endpoint {
  path: string;
  group: "Vacantes" | "Empresas" | "Mercado" | "Cuenta";
  operationId: string;
  summary: string;
  description?: string;
  params: ParamSpecs;
  /** Description of {id}, when the path has one. */
  idParam?: { description: string; example: string };
  /** Response body; undefined = binary file. */
  schema?: Schema;
  /** Uses the vacancy quota. */
  metered?: boolean;
  handler: (ctx: Context) => Promise<object | FileResult>;
}

const COUNTRY: ParamSpec = { type: "string", values: ["CO", "VE"], description: "País. Por defecto CO.", example: "CO" };
const CITY: ParamSpec = { type: "string", values: cityLabels(null), valuesFrom: "/catalogs", description: "Ciudad del catálogo.", example: "Bogotá" };
const ROLE: ParamSpec = { type: "string", values: ROLE_LABELS, valuesFrom: "/catalogs", description: "Cargo del catálogo.", example: "Contador Público" };
const PAGE: ParamSpecs = {
  limit: { type: "integer", min: 1, max: PAGE_SIZE_MAX, default: PAGE_SIZE_DEFAULT, description: `Elementos por página, hasta ${PAGE_SIZE_MAX}.`, example: 100 },
  cursor: { type: "string", maxLength: 1_000, description: "El next_cursor de la página anterior, con los mismos filtros." }
};

const quotaError = (plan: Plan) =>
  new PartnerError(
    "vacancy_quota_exceeded",
    plan.period === "trial" ? "Escríbenos para pasar a un plan." : "Las vacantes ya entregadas en el periodo siguen disponibles. Escríbenos para ampliar el plan."
  );

/** Charges a page in order and cuts it where the quota ends. */
async function deliver(ctx: Context, rows: StoredJob[], charged: (row: StoredJob) => boolean = () => true): Promise<StoredJob[]> {
  const billable = rows.filter(charged);
  if (billable.length === 0) return rows;
  const { allowed } = await ctx.charge(billable.map((row) => row.num));
  if (allowed === billable.length) return rows;
  const cut = rows.slice(0, rows.indexOf(billable[allowed]!));
  if (cut.length === 0) throw quotaError(ctx.plan);
  return cut;
}

const changeCursor = (seq: number) => encodeCursor("changes", [seq]);

async function jobsPage(ctx: Context, filters: Params): Promise<object> {
  const { limit, cursor } = ctx.params as { limit: number; cursor?: string };
  const position = cursor ? decodeCursor("jobs", cursor, ["number", "number"], filters) : null;
  const after = position ? { published_ms: position[0] as number, num: position[1] as number } : null;
  const found = await ctx.store.listJobs(filters, ctx.maxSeq, after, limit + 1);
  const total = after ? undefined : await ctx.store.countJobs(filters, ctx.maxSeq);
  const page = found.slice(0, limit);
  const rows = await deliver(ctx, page);
  const hasMore = found.length > rows.length;
  const last = rows[rows.length - 1];
  return {
    data: rows.map((row) => row.payload),
    meta: {
      count: rows.length,
      ...(total === undefined ? {} : { total, change_cursor: changeCursor(ctx.maxSeq) }),
      next_cursor: hasMore && last ? encodeCursor("jobs", [last.published_ms, last.num], filters) : null,
      has_more: hasMore,
      refreshed_at: ctx.state.refreshed_at
    }
  };
}

function withoutPage(params: Params): Params {
  const { limit: _limit, cursor: _cursor, ...filters } = params;
  return filters;
}

const COMPANY_ID = /^[a-z0-9]{1,255}$/;
function companyId(id: string): string {
  if (!COMPANY_ID.test(id)) throw new PartnerError("not_found", "El id de empresa sale de /companies.");
  return id;
}

function requireExports(ctx: Context): void {
  if (ctx.plan.exports_per_day === 0) throw new PartnerError("not_in_plan", "El archivo diario está en los planes Pro y Empresa. Usa /jobs y /changes.");
}

/** Vacancies without a country (remote for both) go in every file. */
const EXPORT_GROUPS = { CO: ["CO", "XX"], VE: ["VE", "XX"], all: ["CO", "VE", "XX"] } as const;
const sumFiles = (info: ExportInfo, groups: readonly string[], field: "jobs" | "bytes") =>
  info.files.filter((file) => groups.includes(file.country)).reduce((sum, file) => sum + file[field], 0);

export const ENDPOINTS: readonly Endpoint[] = [
  {
    path: "/jobs",
    group: "Vacantes",
    operationId: "listJobs",
    summary: "Lista las vacantes activas, de la más nueva a la más antigua.",
    description: "Todo el catálogo, con filtros combinables. Sigue next_cursor hasta que sea null.",
    params: { ...JOB_FILTER_SPECS, ...PAGE },
    schema: pageOf("Job"),
    metered: true,
    handler: (ctx) => jobsPage(ctx, withoutPage(ctx.params))
  },
  {
    path: "/jobs/{id}",
    group: "Vacantes",
    operationId: "getJob",
    summary: "Una vacante, activa o cerrada en los últimos 60 días.",
    params: {},
    idParam: { description: "id de la vacante.", example: "00000000-0000-4000-8000-000000000001" },
    schema: dataOf("Job"),
    metered: true,
    handler: async (ctx) => {
      const job = isUuid(ctx.id) ? await ctx.store.getJob(ctx.id, ctx.maxSeq) : null;
      if (!job) throw new PartnerError("not_found", "La vacante no existe o salió del catálogo hace más de 60 días.");
      const [allowed] = await deliver(ctx, [job]);
      return { data: allowed!.payload };
    }
  },
  {
    path: "/changes",
    group: "Vacantes",
    operationId: "listChanges",
    summary: "Vacantes nuevas, modificadas y cerradas desde un punto.",
    description:
      "Empieza con el change_cursor de /jobs, /status o el archivo diario. Guarda siempre el último next_cursor. Entrega el estado más reciente de cada vacante, no cada cambio intermedio. Las cerradas no gastan cupo; si no tienes esa vacante, ignórala.",
    params: { cursor: { ...PAGE.cursor!, required: true, description: "change_cursor inicial o el último next_cursor." }, limit: PAGE.limit! },
    schema: pageOf("Change"),
    metered: true,
    handler: async (ctx) => {
      const { limit, cursor } = ctx.params as { limit: number; cursor: string };
      const [after] = decodeCursor("changes", cursor, ["number"]) as [number];
      if (after < ctx.state.pruned_seq) throw new PartnerError("cursor_expired", "Recorre /jobs otra vez, o descarga el archivo diario, y sigue desde su change_cursor.");
      const found = await ctx.store.listChanges(after, ctx.maxSeq, limit + 1);
      const rows = await deliver(ctx, found.slice(0, limit), (row) => row.active);
      const hasMore = found.length > rows.length;
      return {
        data: rows.map((row) =>
          row.active
            ? { type: row.added_seq > after ? "new" : "modified", id: row.payload.id, job: row.payload }
            : { type: "closed", id: row.payload.id, closed_at: row.payload.dates.closed, reason: row.close_reason, replaced_by: row.replaced_by }
        ),
        meta: {
          count: rows.length,
          next_cursor: changeCursor(hasMore ? rows[rows.length - 1]!.change_seq : Math.max(after, ctx.maxSeq)),
          has_more: hasMore,
          refreshed_at: ctx.state.refreshed_at
        }
      };
    }
  },
  {
    path: "/exports",
    group: "Vacantes",
    operationId: "getExportInfo",
    summary: "Datos del archivo diario disponible.",
    description: "Planes con archivo diario.",
    params: {},
    schema: dataOf("ExportInfo"),
    handler: async (ctx) => {
      requireExports(ctx);
      const info = await ctx.store.exportInfo();
      return {
        data: {
          available: info !== null,
          generated_at: info?.generated_at ?? null,
          change_cursor: info ? changeCursor(info.max_seq) : null,
          files: info
            ? Object.entries(EXPORT_GROUPS).map(([country, groups]) => ({
                country,
                jobs: sumFiles(info, groups, "jobs"),
                bytes: sumFiles(info, groups, "bytes"),
                url: `${PARTNER_PUBLIC_ORIGIN}${PARTNER_API_PREFIX}/exports/jobs${country === "all" ? "" : `?country=${country}`}`
              }))
            : []
        }
      };
    }
  },
  {
    path: "/exports/jobs",
    group: "Vacantes",
    operationId: "downloadJobs",
    summary: "Descarga el catálogo completo del día (JSON Lines comprimido con gzip).",
    description:
      "Una vacante por línea, con el mismo formato de /jobs. No gasta cupo de vacantes; cuenta como una descarga del día. El encabezado X-Change-Cursor sirve para seguir con /changes.",
    params: { country: { ...COUNTRY, description: "Solo un país. Sin este parámetro, todo." } },
    handler: async (ctx) => {
      requireExports(ctx);
      const info = await ctx.store.exportInfo();
      if (!info) throw new PartnerError("export_unavailable", "El archivo se genera una vez al día.", 3_600);
      const country = (ctx.params.country as "CO" | "VE" | undefined) ?? "all";
      const countries = [...EXPORT_GROUPS[country]];
      return {
        file: {
          info,
          countries,
          name: `buscotrabajo-${country.toLowerCase()}-${info.generated_at.slice(0, 10)}.jsonl.gz`,
          jobs: sumFiles(info, countries, "jobs"),
          bytes: sumFiles(info, countries, "bytes"),
          changeCursor: changeCursor(info.max_seq)
        }
      };
    }
  },
  {
    path: "/companies",
    group: "Empresas",
    operationId: "listCompanies",
    summary: "Directorio de empresas, de más a menos vacantes activas.",
    params: {
      q: { type: "string", maxLength: 120, description: "Palabras del nombre.", example: "ejemplo" },
      country: { ...COUNTRY, description: "Solo empresas con vacantes activas en ese país." },
      hiring: { type: "boolean", description: "Con (true) o sin (false) vacantes activas." },
      has_careers_url: { type: "boolean", description: "Con (true) o sin (false) portal oficial de empleo." },
      has_reputation: { type: "boolean", description: "Con (true) o sin (false) reputación pública." },
      ...PAGE
    },
    schema: pageOf("Company"),
    handler: async (ctx) => {
      const { limit, cursor } = ctx.params as { limit: number; cursor?: string };
      const filters = withoutPage(ctx.params);
      const position = cursor ? decodeCursor("companies", cursor, ["number", "string"], filters) : null;
      const after = position ? { open_jobs: position[0] as number, id: position[1] as string } : null;
      const found = await ctx.store.listCompanies(filters, after, limit + 1);
      const total = after ? undefined : await ctx.store.countCompanies(filters);
      const rows = found.slice(0, limit);
      const last = rows[rows.length - 1];
      const hasMore = found.length > limit;
      return {
        data: rows,
        meta: {
          count: rows.length,
          ...(total === undefined ? {} : { total }),
          next_cursor: hasMore && last ? encodeCursor("companies", [last.open_jobs.total, last.id], filters) : null,
          has_more: hasMore,
          refreshed_at: ctx.state.refreshed_at
        }
      };
    }
  },
  {
    path: "/companies/{id}",
    group: "Empresas",
    operationId: "getCompany",
    summary: "Perfil de una empresa.",
    params: {},
    idParam: { description: "id de la empresa.", example: "empresaejemplo" },
    schema: dataOf("Company"),
    handler: async (ctx) => {
      const company = await ctx.store.getCompany(companyId(ctx.id));
      if (!company) throw new PartnerError("not_found", "El id de empresa sale de /companies.");
      return { data: company };
    }
  },
  {
    path: "/companies/{id}/jobs",
    group: "Empresas",
    operationId: "listCompanyJobs",
    summary: "Vacantes activas de una empresa.",
    params: PAGE,
    idParam: { description: "id de la empresa.", example: "empresaejemplo" },
    schema: pageOf("Job"),
    metered: true,
    handler: async (ctx) => {
      const id = companyId(ctx.id);
      if (!ctx.params.cursor && !(await ctx.store.getCompany(id))) throw new PartnerError("not_found", "El id de empresa sale de /companies.");
      return jobsPage(ctx, { company_id: id });
    }
  },
  {
    path: "/market/summary",
    group: "Mercado",
    operationId: "getMarketSummary",
    summary: "Totales del mercado por ciudad, cargo, modalidad, fuente y empresa.",
    description: "Sin period, el cálculo del día. Con period, el informe mensual guardado.",
    params: { country: COUNTRY, period: { type: "string", maxLength: 7, description: "Mes AAAA-MM de available_periods.", example: "2026-12" } },
    schema: dataOf("MarketSummary"),
    handler: async (ctx) => {
      const country = (ctx.params.country as string | undefined) ?? "CO";
      const editions = getMarketEditions(country);
      const period = ctx.params.period as string | undefined;
      const report = period ? editions.find((edition) => edition.period === period) : await ctx.store.market(country);
      if (!report) {
        if (!period) throw new PartnerError("data_unavailable", "Se calcula una vez al día.", 3_600);
        throw new PartnerError("not_found", `Hay informes de: ${editions.map((edition) => edition.period).join(", ") || "ningún mes"}.`);
      }
      return { data: { country, period: report.period, available_periods: editions.map((edition) => edition.period), report } };
    }
  },
  {
    path: "/market/salaries",
    group: "Mercado",
    operationId: "listSalaries",
    summary: "Salarios publicados por ciudad y cargo.",
    description:
      "Mediana y rango central de los salarios que publican las fuentes, calculados una vez al día. Solo grupos con 30 o más vacantes con salario. No se convierte la moneda ni el periodo de pago.",
    params: { country: COUNTRY, city: CITY, role: ROLE },
    schema: listOf("Salary"),
    handler: async (ctx) => {
      const rows = await ctx.store.salaries((ctx.params.country as string | undefined) ?? "CO");
      if (!rows) throw new PartnerError("data_unavailable", "Se calcula una vez al día.", 3_600);
      const { city, role } = ctx.params;
      return { data: rows.filter((row) => (city === undefined || row.city === city) && (role === undefined || row.role === role)) };
    }
  },
  {
    path: "/catalogs",
    group: "Mercado",
    operationId: "getCatalogs",
    summary: "Valores que admiten los filtros, con sus vacantes activas.",
    params: { country: COUNTRY },
    schema: dataOf("Catalog"),
    handler: async (ctx) => {
      const country = (ctx.params.country as string | undefined) ?? "CO";
      const catalog = await ctx.store.catalog(country);
      if (!catalog) throw new PartnerError("data_unavailable", undefined, 3_600);
      return { data: { country, ...catalog } };
    }
  },
  {
    path: "/usage",
    group: "Cuenta",
    operationId: "getUsage",
    summary: "Tu plan, lo que llevas usado y lo que te queda.",
    params: {},
    schema: dataOf("Usage"),
    handler: async (ctx) => {
      const usage = await ctx.usage();
      const { plan } = ctx;
      return {
        data: {
          client: usage.client,
          plan: usage.plan,
          access_ends_at: usage.access_ends_at,
          vacancies: {
            limit: plan.jobs_per_period,
            used: usage.vacancies,
            remaining: Math.max(0, plan.jobs_per_period - usage.vacancies),
            resets_at: periodResetsAt(plan)
          },
          requests: {
            limit_per_day: plan.requests_per_day,
            used_today: usage.requests_today,
            remaining_today: Math.max(0, plan.requests_per_day - usage.requests_today),
            limit_per_second: plan.requests_per_second,
            resets_at: dayResetsAt().toISOString()
          },
          exports: { limit_per_day: plan.exports_per_day, used_today: usage.exports_today },
          history: usage.history
        }
      };
    }
  },
  {
    path: "/status",
    group: "Cuenta",
    operationId: "getStatus",
    summary: "Última actualización de los datos, por fuente.",
    params: {},
    schema: dataOf("Status"),
    handler: async (ctx) => {
      const catalogs = [await ctx.store.catalog("CO"), await ctx.store.catalog("VE")];
      const sources = new Map<string, { name: string; countries: Record<string, number>; last_seen: string | null }>();
      catalogs.forEach((catalog, index) => {
        for (const source of catalog?.sources ?? []) {
          const entry = sources.get(source.name) ?? { name: source.name, countries: {}, last_seen: null };
          entry.countries[index === 0 ? "CO" : "VE"] = source.open_jobs;
          if (source.last_seen && (!entry.last_seen || source.last_seen > entry.last_seen)) entry.last_seen = source.last_seen;
          sources.set(source.name, entry);
        }
      });
      return {
        data: {
          api_version: PARTNER_API_VERSION,
          refreshed_at: ctx.state.refreshed_at,
          stale: Date.now() - Date.parse(ctx.state.refreshed_at) > STALE_AFTER_HOURS * 3_600_000,
          open_jobs: ctx.state.catalog_total,
          change_cursor: changeCursor(ctx.maxSeq),
          sources: [...sources.values()]
            .map(({ name, countries, last_seen }) => ({ name, open_jobs: { CO: countries.CO ?? 0, VE: countries.VE ?? 0 }, last_seen }))
            .sort((a, b) => b.open_jobs.CO + b.open_jobs.VE - (a.open_jobs.CO + a.open_jobs.VE) || a.name.localeCompare(b.name))
        }
      };
    }
  }
];
