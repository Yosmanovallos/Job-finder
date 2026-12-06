import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/auth-provider.js";

// Owner admin panel. Every figure comes from /api/panel/*, which re-checks
// on each call that the caller is the owner (src/lib/admin-access.ts); this
// page only decides what to draw. Read-only: nothing here writes.

type Metric = "job_view" | "outbound_apply" | "company_page_view";
type Country = "CO" | "VE";
interface DayPoint { day: string; value: number }
type Totals = Record<Metric, number>;
interface RankedRow extends Totals { key: string }

const METRICS: Metric[] = ["job_view", "outbound_apply", "company_page_view"];
const METRIC_LABEL: Record<Metric, string> = {
  job_view: "Vistas de vacantes",
  outbound_apply: "Clics para postularse",
  company_page_view: "Visitas a la página de empresa"
};
const METRIC_HINT: Record<Metric, string> = {
  job_view: "Personas que abrieron una vacante (una vez por vacante y pestaña).",
  outbound_apply: "Clics hacia la fuente para postularse. No es una postulación confirmada.",
  company_page_view: "Visitas a /empresas/<empresa>."
};
// Reference categorical slots 1-3 (dataviz palette), one per metric, fixed:
// color follows the metric everywhere, never its rank.
const METRIC_COLOR: Record<Metric, string> = {
  job_view: "#257de0",
  outbound_apply: "#f47230",
  company_page_view: "#00b894"
};

const SECTIONS = [
  { path: "/admin", label: "Resumen" },
  { path: "/admin/empresas", label: "Empresas" },
  { path: "/admin/usuarios", label: "Usuarios" },
  { path: "/admin/contactos", label: "Contactos de empresas" },
  { path: "/admin/problemas", label: "Problemas" }
] as const;

const PREVIEW_KEY = "bt-admin-preview";
const numberFmt = new Intl.NumberFormat("es-CO");
const pctFmt = new Intl.NumberFormat("es-CO", { style: "percent", maximumFractionDigits: 1 });
const dayFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const longDayFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

function fmtDay(day: string, long = false): string {
  const date = new Date(`${day}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? day : (long ? longDayFmt : dayFmt).format(date);
}

/** "activos-s-a-s" -> "Activos S.A.S." (display only; the slug is the key). */
export function companyLabel(slug: string): string {
  const legal = slug.replace(/-s-a-s$/, " S.A.S.").replace(/-sas$/, " SAS").replace(/-s-a$/, " S.A.").replace(/-ltda$/, " Ltda.");
  return legal
    .split("-")
    .map((part) => (part.length > 0 ? part[0].toUpperCase() + part.slice(1) : part))
    .join(" ");
}

const ACCENTED: Record<string, string> = {
  bogota: "Bogotá",
  medellin: "Medellín",
  ibague: "Ibagué",
  monteria: "Montería",
  popayan: "Popayán",
  cucuta: "Cúcuta",
  "santa-marta": "Santa Marta",
  "san-jose-del-guaviare": "San José del Guaviare"
};

function placeLabel(slug: string): string {
  if (ACCENTED[slug]) return ACCENTED[slug];
  if (slug === "sin-ciudad") return "Sin ciudad";
  if (slug === "otros") return "Otros cargos";
  return companyLabel(slug);
}

// ------------------------------------------------------------------ data

function usePanelToken(): { token: string | null; preview: boolean; loading: boolean } {
  const { accessToken, loading } = useAuth();
  const [preview, setPreview] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(PREVIEW_KEY);
    } catch {
      return null;
    }
  });
  useEffect(() => {
    // Local preview only (the server honors it solely under NODE_ENV=test).
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get("preview");
    if (!fromUrl) return;
    try {
      sessionStorage.setItem(PREVIEW_KEY, fromUrl);
    } catch {
      // private mode: keep it in memory
    }
    setPreview(fromUrl);
    params.delete("preview");
    const rest = params.toString();
    window.history.replaceState(null, "", `${window.location.pathname}${rest ? `?${rest}` : ""}`);
  }, []);
  if (preview) return { token: `preview:${preview}`, preview: true, loading: false };
  return { token: accessToken, preview: false, loading };
}

type Load<T> = { state: "loading" } | { state: "error"; status: number } | { state: "ok"; data: T };

function usePanel<T>(token: string | null, url: string | null): Load<T> {
  const [result, setResult] = useState<Load<T>>({ state: "loading" });
  useEffect(() => {
    if (!token || !url) return;
    let cancelled = false;
    setResult({ state: "loading" });
    fetch(url, { headers: { Authorization: `Bearer ${token}` }, cache: "no-store" })
      .then(async (res) => {
        if (cancelled) return;
        if (!res.ok) return setResult({ state: "error", status: res.status });
        setResult({ state: "ok", data: (await res.json()) as T });
      })
      .catch(() => !cancelled && setResult({ state: "error", status: 0 }));
    return () => {
      cancelled = true;
    };
  }, [token, url]);
  return result;
}

// ---------------------------------------------------------------- pieces

function Card({ title, children, note }: { title?: string; children: ReactNode; note?: ReactNode }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      {title && <h2 className="mb-3 text-base font-semibold text-slate-900">{title}</h2>}
      {children}
      {note && <p className="mt-3 text-xs leading-relaxed text-slate-500">{note}</p>}
    </section>
  );
}

function StatTile({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: string }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-slate-500">
        {accent && <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: accent }} />}
        {label}
      </div>
      <div className="mt-1 text-3xl font-bold tabular-nums text-slate-900">{value}</div>
      {hint && <div className="mt-1 text-xs leading-snug text-slate-500">{hint}</div>}
    </div>
  );
}

function Unavailable({ what }: { what: string }) {
  return <p className="text-sm text-slate-500">{what}: todavía no hay datos (la tabla aún no existe en esta base).</p>;
}

/** Daily columns, one series. Hover shows the day; a table view sits below. */
function DailyBars({ series, color, label, height = 150 }: { series: DayPoint[]; color: string; label: string; height?: number }) {
  const [hover, setHover] = useState<number | null>(null);
  const max = Math.max(1, ...series.map((p) => p.value));
  // Drawn at roughly its on-screen size so the 11px labels stay readable.
  const width = 340;
  const padLeft = 30;
  const padBottom = 20;
  const plotH = height - padBottom - 8;
  const step = (width - padLeft) / Math.max(1, series.length);
  const barW = Math.max(2, step - 2);
  const total = series.reduce((sum, p) => sum + p.value, 0);
  const point = hover !== null ? series[hover] : null;
  return (
    <figure className="relative">
      <svg viewBox={`0 0 ${width} ${height}`} className="h-auto w-full" role="img" aria-label={`${label}: ${numberFmt.format(total)} en ${series.length} días`}>
        {[0, 0.5, 1].map((t) => {
          const y = 8 + plotH - plotH * t;
          return (
            <g key={t}>
              <line x1={padLeft} x2={width} y1={y} y2={y} stroke="#e5e7eb" strokeWidth={1} />
              <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize={11} fill="#6b7280">
                {numberFmt.format(Math.round(max * t))}
              </text>
            </g>
          );
        })}
        {series.map((p, i) => {
          const h = p.value === 0 ? 0 : Math.max(2, (p.value / max) * plotH);
          const x = padLeft + i * step + 1;
          return (
            <g key={p.day} onMouseEnter={() => setHover(i)} onMouseLeave={() => setHover(null)}>
              <rect x={padLeft + i * step} y={8} width={step} height={plotH} fill="transparent" />
              {h > 0 && (
                <path
                  d={`M${x},${8 + plotH} v${-(h - Math.min(4, h / 2))} q0,${-Math.min(4, h / 2)} ${Math.min(4, barW / 2)},${-Math.min(4, h / 2)} h${barW - 2 * Math.min(4, barW / 2)} q${Math.min(4, barW / 2)},0 ${Math.min(4, barW / 2)},${Math.min(4, h / 2)} v${h - Math.min(4, h / 2)} z`}
                  fill={color}
                  opacity={hover === null || hover === i ? 1 : 0.45}
                />
              )}
            </g>
          );
        })}
        {series.length > 0 && (
          <>
            <text x={padLeft} y={height - 4} fontSize={11} fill="#6b7280">{fmtDay(series[0].day)}</text>
            <text x={width} y={height - 4} fontSize={11} fill="#6b7280" textAnchor="end">{fmtDay(series[series.length - 1].day)}</text>
          </>
        )}
      </svg>
      {point && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs shadow">
          <span className="font-semibold text-slate-900">{numberFmt.format(point.value)}</span>
          <span className="text-slate-500"> · {fmtDay(point.day, true)}</span>
        </div>
      )}
      <details className="mt-1 text-xs text-slate-500">
        <summary className="cursor-pointer select-none">Ver tabla</summary>
        <table className="mt-2 w-full max-w-xs">
          <tbody>
            {series.filter((p) => p.value > 0).map((p) => (
              <tr key={p.day} className="border-b border-slate-100">
                <td className="py-0.5">{fmtDay(p.day, true)}</td>
                <td className="py-0.5 text-right tabular-nums text-slate-900">{numberFmt.format(p.value)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </figure>
  );
}

function MetricCharts({ perDay }: { perDay: Record<Metric, DayPoint[]> }) {
  return (
    <div className="grid gap-4 lg:grid-cols-3">
      {METRICS.map((metric) => (
        <Card key={metric} title={METRIC_LABEL[metric]} note={METRIC_HINT[metric]}>
          <DailyBars series={perDay[metric]} color={METRIC_COLOR[metric]} label={METRIC_LABEL[metric]} />
        </Card>
      ))}
    </div>
  );
}

function Filters({ days, setDays, country, setCountry }: { days: number; setDays: (d: number) => void; country?: Country; setCountry?: (c: Country) => void }) {
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-slate-900 bg-slate-900 text-white" : "border-slate-300 bg-white text-slate-700 hover:border-slate-500"}`;
  return (
    <div className="flex flex-wrap items-center gap-2">
      {[7, 30, 90].map((d) => (
        <button key={d} type="button" className={chip(days === d)} onClick={() => setDays(d)}>
          {d} días
        </button>
      ))}
      {country && setCountry && (
        <span className="ml-2 flex gap-2">
          {(["CO", "VE"] as Country[]).map((c) => (
            <button key={c} type="button" className={chip(country === c)} onClick={() => setCountry(c)}>
              {c === "CO" ? "Colombia" : "Venezuela"}
            </button>
          ))}
        </span>
      )}
    </div>
  );
}

function AccuracyNote({ firstDay }: { firstDay: string | null }) {
  return (
    <p className="rounded-xl bg-slate-50 px-4 py-3 text-xs leading-relaxed text-slate-600">
      Cifras propias de BuscoTrabajo, contadas en el servidor (no dependen de bloqueadores de anuncios).
      {firstDay ? ` Se miden desde el ${fmtDay(firstDay, true)}.` : " Aún no hay días medidos."} Cada despliegue puede perder
      como máximo 5 minutos de conteos. Un clic para postularse lleva a la fuente: no es una postulación confirmada. Sin
      proyecciones ni estimaciones.
    </p>
  );
}

/** Ranked rows with an inline magnitude bar on the first metric. */
function RankTable({ rows, label, onPick }: { rows: RankedRow[]; label: string; onPick?: (key: string) => void }) {
  const max = Math.max(1, ...rows.map((r) => r.job_view));
  // Company-page visits only exist per company, never per city or role.
  const company = label === "Empresa";
  if (rows.length === 0) return <p className="text-sm text-slate-500">Sin datos en este periodo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
            <th className="py-2 pr-3 font-medium">{label}</th>
            <th className="py-2 pr-3 font-medium">Vistas</th>
            <th className="py-2 pr-3 text-right font-medium">Clics postular</th>
            {company && <th className="py-2 text-right font-medium">Visitas página</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-slate-100">
              <td className="py-2 pr-3">
                {onPick ? (
                  <button type="button" className="text-left font-medium text-blue-700 hover:underline" onClick={() => onPick(row.key)}>
                    {label === "Empresa" ? companyLabel(row.key) : placeLabel(row.key)}
                  </button>
                ) : (
                  <span className="text-slate-800">{placeLabel(row.key)}</span>
                )}
              </td>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 rounded-full" style={{ width: `${Math.max(2, (row.job_view / max) * 120)}px`, background: METRIC_COLOR.job_view }} />
                  <span className="tabular-nums text-slate-900">{numberFmt.format(row.job_view)}</span>
                </div>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums text-slate-900">{numberFmt.format(row.outbound_apply)}</td>
              {company && <td className="py-2 text-right tabular-nums text-slate-900">{numberFmt.format(row.company_page_view)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

// -------------------------------------------------------------- sections

interface Overview {
  today: string;
  days: number;
  users: { total: number; newInWindow: number; newLast7: number; perDay: DayPoint[] } | null;
  channels: { label: string; users: number }[] | null;
  channelsUnknown: number | null;
  stats: { firstDay: string | null; totals: Record<Country, Totals>; perDay: Record<Metric, DayPoint[]> } | null;
  leads: { total: number; new: number } | null;
  problems: { pending: number } | null;
}

function OverviewSection({ token }: { token: string }) {
  const [days, setDays] = useState(30);
  const load = usePanel<Overview>(token, `/api/panel/overview?days=${days}`);
  if (load.state !== "ok") return <LoadState load={load} />;
  const o = load.data;
  const co = o.stats?.totals.CO;
  const ve = o.stats?.totals.VE;
  const sum = (m: Metric) => (co?.[m] ?? 0) + (ve?.[m] ?? 0);
  return (
    <div className="space-y-5">
      <Filters days={days} setDays={setDays} />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatTile label="Usuarios registrados" value={o.users ? numberFmt.format(o.users.total) : "—"} hint={o.users ? `${numberFmt.format(o.users.newInWindow)} nuevos en ${days} días · ${numberFmt.format(o.users.newLast7)} en 7 días` : undefined} />
        <StatTile label={METRIC_LABEL.job_view} accent={METRIC_COLOR.job_view} value={o.stats ? numberFmt.format(sum("job_view")) : "—"} hint={co && ve ? `CO ${numberFmt.format(co.job_view)} · VE ${numberFmt.format(ve.job_view)}` : undefined} />
        <StatTile label={METRIC_LABEL.outbound_apply} accent={METRIC_COLOR.outbound_apply} value={o.stats ? numberFmt.format(sum("outbound_apply")) : "—"} hint={co && ve ? `CO ${numberFmt.format(co.outbound_apply)} · VE ${numberFmt.format(ve.outbound_apply)}` : undefined} />
        <StatTile label="Pendientes" value={`${o.leads ? o.leads.new : "—"} · ${o.problems ? o.problems.pending : "—"}`} hint="Contactos de empresas nuevos · problemas reportados sin revisar" />
      </div>
      {o.stats ? (
        <>
          <AccuracyNote firstDay={o.stats.firstDay} />
          <MetricCharts perDay={o.stats.perDay} />
        </>
      ) : (
        <Unavailable what="Estadísticas de vacantes" />
      )}
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Registros nuevos por día" note="Cuentas creadas por día (hora de Bogotá).">
          {o.users ? <DailyBars series={o.users.perDay} color="#257de0" label="Registros nuevos" /> : <Unavailable what="Usuarios" />}
        </Card>
        <Card title={`Por dónde llegaron (últimos ${days} días)`} note="Primer contacto de cada cuenta nueva: utm_source, si no el sitio que la refirió, si no «directo». Las cuentas anteriores a la medición no tienen dato.">
          {o.channels ? (
            <ChannelBars channels={o.channels} unknown={o.channelsUnknown ?? 0} />
          ) : (
            <Unavailable what="Origen de registros" />
          )}
        </Card>
      </div>
    </div>
  );
}

function ChannelBars({ channels, unknown }: { channels: { label: string; users: number }[]; unknown: number }) {
  const max = Math.max(1, ...channels.map((c) => c.users), unknown);
  const rows = [...channels, ...(unknown > 0 ? [{ label: "Sin dato", users: unknown }] : [])];
  if (rows.length === 0) return <p className="text-sm text-slate-500">Sin registros en este periodo.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li key={c.label} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-slate-700" title={c.label}>{c.label}</span>
          <span className="h-2.5 rounded-full" style={{ width: `${Math.max(2, (c.users / max) * 100)}%`, background: c.label === "Sin dato" ? "#cbd5e1" : "#257de0" }} />
          <span className="tabular-nums text-slate-900">{numberFmt.format(c.users)}</span>
        </li>
      ))}
    </ul>
  );
}

interface CompaniesPayload {
  data: { country: Country; days: number; firstDay: string | null; companies: RankedRow[]; cities: RankedRow[]; categories: RankedRow[] } | null;
}
interface CompanyPayload {
  data: {
    slug: string;
    country: Country;
    days: number;
    today: string;
    firstDay: string | null;
    totals: Totals;
    perDay: Record<Metric, DayPoint[]>;
    viewShare: number | null;
    rank: number | null;
    companiesWithViews: number;
  } | null;
}

function CompaniesSection({ token }: { token: string }) {
  const { search } = useLocation();
  const navigate = useNavigate();
  const params = new URLSearchParams(search);
  const [days, setDays] = useState(30);
  const [country, setCountry] = useState<Country>(params.get("pais") === "VE" ? "VE" : "CO");
  const picked = params.get("empresa");
  const load = usePanel<CompaniesPayload>(token, picked ? null : `/api/panel/companies?country=${country}&days=${days}`);
  if (picked) return <CompanyDetail token={token} slug={picked} country={country} onBack={() => navigate("/admin/empresas")} />;
  return (
    <div className="space-y-5">
      <Filters days={days} setDays={setDays} country={country} setCountry={setCountry} />
      {load.state !== "ok" ? (
        <LoadState load={load} />
      ) : !load.data.data ? (
        <Unavailable what="Estadísticas por empresa" />
      ) : (
        <>
          <AccuracyNote firstDay={load.data.data.firstDay} />
          <Card title="Empresas" note="Toca una empresa para ver su detalle y su modo presentación para la demo.">
            <RankTable rows={load.data.data.companies} label="Empresa" onPick={(slug) => navigate(`/admin/empresas?empresa=${encodeURIComponent(slug)}&pais=${country}`)} />
          </Card>
          <div className="grid gap-4 lg:grid-cols-2">
            <Card title="Ciudades">
              <RankTable rows={load.data.data.cities} label="Ciudad" />
            </Card>
            <Card title="Cargos">
              <RankTable rows={load.data.data.categories} label="Cargo" />
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

function CompanyDetail({ token, slug, country, onBack }: { token: string; slug: string; country: Country; onBack: () => void }) {
  const [days, setDays] = useState(30);
  const load = usePanel<CompanyPayload>(token, `/api/panel/company?slug=${encodeURIComponent(slug)}&country=${country}&days=${days}`);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <button type="button" onClick={onBack} className="text-sm text-blue-700 hover:underline">← Todas las empresas</button>
        <Link
          to={`/admin/presentacion?empresa=${encodeURIComponent(slug)}&pais=${country}&dias=${days}`}
          className="rounded-full bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-700"
        >
          Abrir modo presentación
        </Link>
      </div>
      <Filters days={days} setDays={setDays} />
      {load.state !== "ok" ? <LoadState load={load} /> : !load.data.data ? <Unavailable what="Estadísticas" /> : <CompanyReport data={load.data.data} />}
    </div>
  );
}

/** Shared by the detail view and the presentation mode: one company, no personal data, no other company's numbers. */
function CompanyReport({ data, big = false }: { data: NonNullable<CompanyPayload["data"]>; big?: boolean }) {
  const ctr = data.totals.job_view > 0 ? data.totals.outbound_apply / data.totals.job_view : null;
  return (
    <div className="space-y-5">
      <div>
        <h2 className={`${big ? "text-4xl" : "text-2xl"} font-bold text-slate-900`}>{companyLabel(data.slug)}</h2>
        <p className="mt-1 text-sm text-slate-500">
          {data.country === "CO" ? "Colombia" : "Venezuela"} · últimos {data.days} días, hasta el {fmtDay(data.today, true)}
        </p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {METRICS.map((m) => (
          <StatTile key={m} label={METRIC_LABEL[m]} accent={METRIC_COLOR[m]} value={numberFmt.format(data.totals[m])} />
        ))}
        <StatTile label="Clics por cada vista" value={ctr === null ? "—" : pctFmt.format(ctr)} hint="Clics para postularse ÷ vistas de sus vacantes." />
      </div>
      {data.viewShare !== null && data.rank !== null && (
        <p className="text-sm text-slate-700">
          Sus vacantes recibieron el <strong>{pctFmt.format(data.viewShare)}</strong> de todas las vistas de vacantes en{" "}
          {data.country === "CO" ? "Colombia" : "Venezuela"} en este periodo: puesto <strong>{data.rank}</strong> de{" "}
          {numberFmt.format(data.companiesWithViews)} empresas con vistas.
        </p>
      )}
      <MetricCharts perDay={data.perDay} />
      <AccuracyNote firstDay={data.firstDay} />
    </div>
  );
}

function PresentationMode({ token, preview }: { token: string; preview: boolean }) {
  const { search } = useLocation();
  const params = new URLSearchParams(search);
  const slug = params.get("empresa") || "";
  const country: Country = params.get("pais") === "VE" ? "VE" : "CO";
  const days = [7, 30, 90].includes(Number(params.get("dias"))) ? Number(params.get("dias")) : 30;
  const load = usePanel<CompanyPayload>(token, slug ? `/api/panel/company?slug=${encodeURIComponent(slug)}&country=${country}&days=${days}` : null);
  return (
    <div className="min-h-screen bg-slate-50">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <span className="text-lg font-bold text-slate-900">BuscoTrabajo<span className="text-blue-600">.co</span></span>
          <span className="text-xs text-slate-500">
            {preview && <span className="mr-2 rounded-full bg-amber-100 px-2.5 py-0.5 font-medium text-amber-900">Datos de prueba</span>}
            Informe para la empresa
          </span>
        </div>
        {!slug ? (
          <p className="text-slate-600">Elige una empresa desde el panel.</p>
        ) : load.state !== "ok" ? (
          <LoadState load={load} />
        ) : !load.data.data ? (
          <Unavailable what="Estadísticas" />
        ) : (
          <CompanyReport data={load.data.data} big />
        )}
        <div className="mt-10 print:hidden">
          <Link to={`/admin/empresas?empresa=${encodeURIComponent(slug)}&pais=${country}`} className="text-sm text-blue-700 hover:underline">
            ← Volver al panel
          </Link>
        </div>
      </div>
    </div>
  );
}

interface UsersPayload {
  data: { total: number; users: { id: string; email: string; name: string | null; tier: string; created_at: string; channel: string | null; first_path: string | null }[] } | null;
}

function UsersSection({ token }: { token: string }) {
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [offset, setOffset] = useState(0);
  const load = usePanel<UsersPayload>(token, `/api/panel/users?q=${encodeURIComponent(query)}&offset=${offset}`);
  return (
    <div className="space-y-4">
      <PrivateBanner />
      <form
        className="flex gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          setOffset(0);
          setQuery(input.trim());
        }}
      >
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder="Buscar por correo o nombre" className="w-full max-w-sm rounded-lg border border-slate-300 px-3 py-2 text-sm" />
        <button type="submit" className="rounded-lg bg-slate-900 px-4 py-2 text-sm text-white">Buscar</button>
      </form>
      {load.state !== "ok" ? (
        <LoadState load={load} />
      ) : !load.data.data ? (
        <Unavailable what="Usuarios" />
      ) : (
        <Card>
          <p className="mb-2 text-sm text-slate-600">{numberFmt.format(load.data.data.total)} cuentas{query ? ` que coinciden con «${query}»` : ""}.</p>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="py-2 pr-3 font-medium">Correo</th>
                  <th className="py-2 pr-3 font-medium">Nombre</th>
                  <th className="py-2 pr-3 font-medium">Plan</th>
                  <th className="py-2 pr-3 font-medium">Registro</th>
                  <th className="py-2 font-medium">Llegó por</th>
                </tr>
              </thead>
              <tbody>
                {load.data.data.users.map((u) => (
                  <tr key={u.id} className="border-b border-slate-100">
                    <td className="py-2 pr-3 text-slate-900">{u.email}</td>
                    <td className="py-2 pr-3 text-slate-700">{u.name || "—"}</td>
                    <td className="py-2 pr-3 text-slate-700">{u.tier}</td>
                    <td className="py-2 pr-3 tabular-nums text-slate-700">{u.created_at}</td>
                    <td className="py-2 text-slate-700">{u.channel || (u.first_path ? `directo (${u.first_path})` : "—")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={offset === 0} onClick={() => setOffset(Math.max(0, offset - 50))} className="rounded-lg border border-slate-300 px-3 py-1 text-sm disabled:opacity-40">Anteriores</button>
            <button type="button" disabled={offset + 50 >= load.data.data.total} onClick={() => setOffset(offset + 50)} className="rounded-lg border border-slate-300 px-3 py-1 text-sm disabled:opacity-40">Siguientes</button>
          </div>
        </Card>
      )}
    </div>
  );
}

interface LeadsPayload {
  data: { id: string; created_at: string; company: string; contact_name: string; contact_role: string | null; email: string; phone: string | null; interest: string; message: string; status: string }[] | null;
}

const INTEREST_LABEL: Record<string, string> = {
  informe: "Quiere sus cifras",
  correccion: "Pide una corrección",
  "portal-oficial": "Enlazar portal oficial",
  otro: "Otro"
};

function LeadsSection({ token }: { token: string }) {
  const load = usePanel<LeadsPayload>(token, "/api/panel/leads");
  return (
    <div className="space-y-4">
      <PrivateBanner />
      {load.state !== "ok" ? (
        <LoadState load={load} />
      ) : !load.data.data ? (
        <Unavailable what="Contactos de empresas" />
      ) : load.data.data.length === 0 ? (
        <Card><p className="text-sm text-slate-600">Todavía no llegó ningún contacto desde /para-empresas.</p></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {load.data.data.map((lead) => (
            <Card key={lead.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-slate-900">{lead.company}</div>
                  <div className="text-sm text-slate-600">{lead.contact_name}{lead.contact_role ? ` · ${lead.contact_role}` : ""}</div>
                </div>
                <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-700">{lead.status === "new" ? "Nuevo" : lead.status === "contacted" ? "Contactado" : "Cerrado"}</span>
              </div>
              <div className="mt-2 text-sm text-slate-700">
                <a className="text-blue-700 hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a>
                {lead.phone ? ` · ${lead.phone}` : ""}
              </div>
              <div className="mt-2 text-xs text-slate-500">{INTEREST_LABEL[lead.interest] || lead.interest} · {lead.created_at}</div>
              {lead.message && <p className="mt-2 whitespace-pre-wrap text-sm text-slate-800">{lead.message}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

interface ProblemsPayload {
  feedback: { id: string; created_at: string; category: string; message: string; page_path: string | null; status: string }[] | null;
  runs: { status: string; runs: number }[] | null;
  recentFailures: { workflow: string; country: string | null; status: string; reason: string | null; started_at: string }[] | null;
  openCircuits: { source: string; failures: number; open_until: string }[] | null;
}

const FEEDBACK_STATUS: Record<string, string> = { pending: "Pendiente", resolved: "Resuelto", published: "Publicado", rejected: "Rechazado" };

function ProblemsSection({ token }: { token: string }) {
  const load = usePanel<ProblemsPayload>(token, "/api/panel/problems");
  if (load.state !== "ok") return <LoadState load={load} />;
  const p = load.data;
  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Ejecuciones de búsqueda de vacantes (24 h)" note="Solo lectura: el panel no cambia nada de los scrapers.">
          {!p.runs ? <Unavailable what="Ejecuciones" /> : p.runs.length === 0 ? <p className="text-sm text-slate-500">Sin ejecuciones en 24 h.</p> : (
            <ul className="space-y-1 text-sm">
              {p.runs.map((r) => (
                <li key={r.status} className="flex justify-between"><span className="text-slate-700">{r.status}</span><span className="tabular-nums text-slate-900">{numberFmt.format(r.runs)}</span></li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Fuentes pausadas por fallos">
          {!p.openCircuits ? <Unavailable what="Fuentes" /> : p.openCircuits.length === 0 ? <p className="text-sm text-slate-500">Ninguna fuente pausada.</p> : (
            <ul className="space-y-1 text-sm">
              {p.openCircuits.map((c) => (
                <li key={c.source} className="flex justify-between gap-3"><span className="text-slate-700">{c.source}</span><span className="text-slate-500">{c.failures} fallos · hasta {c.open_until}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {p.recentFailures && p.recentFailures.length > 0 && (
        <Card title="Últimas ejecuciones fallidas (7 días)">
          <ul className="space-y-1 text-sm">
            {p.recentFailures.map((f, i) => (
              <li key={i} className="text-slate-700">{f.started_at} · {f.workflow}{f.country ? ` ${f.country}` : ""} · {f.status}{f.reason ? ` (${f.reason})` : ""}</li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Problemas reportados por usuarios" note="Desde «Opiniones y ayuda». Primero los pendientes.">
        {!p.feedback ? <Unavailable what="Reportes" /> : p.feedback.length === 0 ? <p className="text-sm text-slate-500">Nadie ha reportado problemas.</p> : (
          <ul className="divide-y divide-slate-100">
            {p.feedback.map((f) => (
              <li key={f.id} className="py-2 text-sm">
                <div className="flex justify-between gap-3 text-xs text-slate-500">
                  <span>{f.category}{f.page_path ? ` · ${f.page_path}` : ""}</span>
                  <span>{FEEDBACK_STATUS[f.status] || f.status} · {f.created_at}</span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-slate-800">{f.message || "(sin mensaje)"}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

function PrivateBanner() {
  return (
    <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-2 text-xs text-amber-900">
      Datos personales: solo para el administrador. No compartas esta pantalla en una demo; usa el modo presentación de una empresa.
    </p>
  );
}

function LoadState<T>({ load }: { load: Load<T> }) {
  if (load.state === "loading") return <p className="text-sm text-slate-500">Cargando…</p>;
  if (load.state === "error") {
    return <p className="text-sm text-slate-600">{load.status === 404 ? "No encontrado." : "No se pudieron cargar los datos. Intenta de nuevo en un momento."}</p>;
  }
  return null;
}

// ----------------------------------------------------------------- shell

export default function AdminPanel() {
  const { pathname } = useLocation();
  const { token, preview, loading } = usePanelToken();
  const me = usePanel<{ admin: boolean }>(token, "/api/panel/me");
  const logged = Boolean(token);

  const content = useMemo(() => {
    if (!token) return null;
    switch (pathname.replace(/\/+$/, "")) {
      case "/admin/empresas":
        return <CompaniesSection token={token} />;
      case "/admin/usuarios":
        return <UsersSection token={token} />;
      case "/admin/contactos":
        return <LeadsSection token={token} />;
      case "/admin/problemas":
        return <ProblemsSection token={token} />;
      default:
        return <OverviewSection token={token} />;
    }
  }, [pathname, token]);

  const navClass = useCallback(
    (path: string) =>
      `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${pathname.replace(/\/+$/, "") === path ? "bg-slate-900 text-white" : "text-slate-700 hover:bg-slate-200"}`,
    [pathname]
  );

  useEffect(() => {
    document.title = "Panel · BuscoTrabajo";
  }, []);

  if (loading) return <p className="p-8 text-sm text-slate-500">Cargando…</p>;
  if (!logged) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="text-slate-700">Inicia sesión para continuar.</p>
        <Link to="/login?return_to=%2Fadmin" className="mt-3 inline-block text-blue-700 hover:underline">Iniciar sesión</Link>
      </div>
    );
  }
  if (me.state === "loading") return <p className="p-8 text-sm text-slate-500">Cargando…</p>;
  if (me.state === "error") return <p className="p-8 text-sm text-slate-600">No encontrado.</p>;
  if (pathname.startsWith("/admin/presentacion")) return <PresentationMode token={token as string} preview={preview} />;

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Link to="/" className="text-lg font-bold text-slate-900">BuscoTrabajo<span className="text-blue-600">.co</span></Link>
            <span className="rounded-full bg-slate-900 px-2.5 py-0.5 text-xs font-medium text-white">Administrador</span>
            {preview && <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-900">Vista previa local · datos de prueba</span>}
          </div>
          <nav className="flex gap-1 overflow-x-auto">
            {SECTIONS.map((s) => (
              <Link key={s.path} to={s.path} className={navClass(s.path)}>{s.label}</Link>
            ))}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-6 py-6">{content}</main>
    </div>
  );
}
