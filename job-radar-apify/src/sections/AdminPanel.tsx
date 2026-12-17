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
// The site's own design tokens (src/index.css), one per metric, fixed:
// color follows the metric everywhere, never its rank. Every chart is a
// single series with its name as title and a table view, so color is never
// the only way to tell them apart.
const METRIC_COLOR: Record<Metric, string> = {
  job_view: "hsl(var(--primary))",
  outbound_apply: "hsl(var(--accent))",
  company_page_view: "hsl(var(--muted-foreground))"
};

const SECTIONS = [
  { path: "/admin", label: "Resumen" },
  { path: "/admin/registros", label: "Registros" },
  { path: "/admin/historial", label: "Historial" },
  { path: "/admin/empresas", label: "Empresas" },
  { path: "/admin/contactos", label: "Contactos de empresas" },
  { path: "/admin/problemas", label: "Problemas" }
] as const;

const PREVIEW_KEY = "bt-admin-preview";
const numberFmt = new Intl.NumberFormat("es-CO");
const pctFmt = new Intl.NumberFormat("es-CO", { style: "percent", maximumFractionDigits: 1 });
const dayFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "short", timeZone: "UTC" });
const longDayFmt = new Intl.DateTimeFormat("es-CO", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const monthFmt = new Intl.DateTimeFormat("es-CO", { month: "long", year: "numeric", timeZone: "UTC" });

/** "2026-11" -> "noviembre de 2026". */
function fmtMonth(month: string): string {
  const date = new Date(`${month}-01T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? month : monthFmt.format(date);
}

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
    <section className="rounded-xl border border-border bg-card p-5 ">
      {title && <h2 className="mb-3 font-heading text-base font-semibold text-foreground">{title}</h2>}
      {children}
      {note && <p className="mt-3 text-xs leading-relaxed text-muted-foreground">{note}</p>}
    </section>
  );
}

function StatTile({ label, value, hint, accent }: { label: string; value: string; hint?: string; accent?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4 ">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {accent && <span aria-hidden className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: accent }} />}
        {label}
      </div>
      <div className="mt-1 font-heading text-3xl font-bold tabular-nums text-foreground">{value}</div>
      {hint && <div className="mt-1 text-xs leading-snug text-muted-foreground">{hint}</div>}
    </div>
  );
}

function Unavailable({ what }: { what: string }) {
  return <p className="text-sm text-muted-foreground">{what}: todavía no hay datos (la tabla aún no existe en esta base).</p>;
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
              <line x1={padLeft} x2={width} y1={y} y2={y} stroke="hsl(var(--border))" strokeWidth={1} />
              <text x={padLeft - 6} y={y + 4} textAnchor="end" fontSize={11} fill="hsl(var(--muted-foreground))">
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
            <text x={padLeft} y={height - 4} fontSize={11} fill="hsl(var(--muted-foreground))">{fmtDay(series[0].day)}</text>
            <text x={width} y={height - 4} fontSize={11} fill="hsl(var(--muted-foreground))" textAnchor="end">{fmtDay(series[series.length - 1].day)}</text>
          </>
        )}
      </svg>
      {point && (
        <div className="pointer-events-none absolute right-2 top-0 rounded-lg border border-border bg-card px-3 py-1.5 text-xs shadow">
          <span className="font-semibold text-foreground">{numberFmt.format(point.value)}</span>
          <span className="text-muted-foreground"> · {fmtDay(point.day, true)}</span>
        </div>
      )}
      <details className="mt-1 text-xs text-muted-foreground">
        <summary className="cursor-pointer select-none">Ver tabla</summary>
        <table className="mt-2 w-full max-w-xs">
          <tbody>
            {series.filter((p) => p.value > 0).map((p) => (
              <tr key={p.day} className="border-b border-border">
                <td className="py-0.5">{fmtDay(p.day, true)}</td>
                <td className="py-0.5 text-right tabular-nums text-foreground">{numberFmt.format(p.value)}</td>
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
    `rounded-full border px-3 py-1 text-sm ${active ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card text-foreground/80 hover:border-foreground/40"}`;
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
    <p className="rounded-xl bg-background px-4 py-3 text-xs leading-relaxed text-muted-foreground">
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
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Sin datos en este periodo.</p>;
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
            <th className="py-2 pr-3 font-medium">{label}</th>
            <th className="py-2 pr-3 font-medium">Vistas</th>
            <th className="py-2 pr-3 text-right font-medium">Clics postular</th>
            {company && <th className="py-2 text-right font-medium">Visitas página</th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.key} className="border-b border-border">
              <td className="py-2 pr-3">
                {onPick ? (
                  <button type="button" className="text-left font-medium text-primary hover:underline" onClick={() => onPick(row.key)}>
                    {label === "Empresa" ? companyLabel(row.key) : placeLabel(row.key)}
                  </button>
                ) : (
                  <span className="text-foreground">{placeLabel(row.key)}</span>
                )}
              </td>
              <td className="py-2 pr-3">
                <div className="flex items-center gap-2">
                  <span className="h-2 rounded-full" style={{ width: `${Math.max(2, (row.job_view / max) * 120)}px`, background: METRIC_COLOR.job_view }} />
                  <span className="tabular-nums text-foreground">{numberFmt.format(row.job_view)}</span>
                </div>
              </td>
              <td className="py-2 pr-3 text-right tabular-nums text-foreground">{numberFmt.format(row.outbound_apply)}</td>
              {company && <td className="py-2 text-right tabular-nums text-foreground">{numberFmt.format(row.company_page_view)}</td>}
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
          {o.users ? <DailyBars series={o.users.perDay} color="hsl(var(--primary))" label="Registros nuevos" /> : <Unavailable what="Usuarios" />}
          <Link to="/admin/registros" className="mt-3 inline-block text-sm text-primary hover:underline">Ver por mes →</Link>
        </Card>
        <Card title={`Por dónde llegaron (últimos ${days} días)`} note={CHANNEL_NOTE}>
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

const CHANNEL_NOTE =
  "Primer contacto de cada cuenta nueva: la campaña (utm), si no el sitio que la envió, si no «directo o app». Mismas reglas que el informe semanal de registros. «Sin dato»: cuentas sin primer contacto guardado (sobre todo las creadas antes de que empezara esta medición).";

interface SignupsPayload {
  data: {
    today: string;
    month: string;
    months: { month: string; users: number }[];
    total: number;
    perDay: DayPoint[];
    channels: { label: string; users: number }[] | null;
    channelsUnknown: number | null;
    attributionSince: string | null;
  } | null;
}

function SignupsSection({ token }: { token: string }) {
  const [month, setMonth] = useState<string | null>(null);
  const load = usePanel<SignupsPayload>(token, `/api/panel/signups${month ? `?month=${month}` : ""}`);
  if (load.state !== "ok") return <LoadState load={load} />;
  const d = load.data.data;
  if (!d) return <Unavailable what="Usuarios" />;
  const chip = (active: boolean) =>
    `rounded-full border px-3 py-1 text-sm ${active ? "border-primary bg-primary text-primary-foreground" : "border-border-strong bg-card text-foreground/80 hover:border-foreground/40"}`;
  const partial = d.month === d.today.slice(0, 7);
  const best = d.perDay.reduce<DayPoint | null>((top, p) => (top === null || p.value > top.value ? p : top), null);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Mes">
        {d.months.map((m) => (
          <button key={m.month} type="button" className={chip(d.month === m.month)} onClick={() => setMonth(m.month)} aria-pressed={d.month === m.month}>
            {fmtMonth(m.month)}
          </button>
        ))}
      </div>
      <div className="grid gap-4 sm:grid-cols-3">
        <StatTile label={`Registros en ${fmtMonth(d.month)}`} value={numberFmt.format(d.total)} hint={partial ? `Mes en curso, hasta el ${fmtDay(d.today, true)}.` : "Mes completo."} />
        <StatTile label="Promedio por día" value={d.perDay.length > 0 ? numberFmt.format(Math.round((d.total / d.perDay.length) * 10) / 10) : "—"} hint={`${d.perDay.length} días contados`} />
        <StatTile label="Mejor día" value={best && best.value > 0 ? numberFmt.format(best.value) : "—"} hint={best && best.value > 0 ? fmtDay(best.day, true) : undefined} />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Registros por día" note="Cuentas creadas cada día (hora de Bogotá).">
          <DailyBars series={d.perDay} color="hsl(var(--primary))" label="Registros" />
        </Card>
        <Card
          title={`Por dónde llegaron (${fmtMonth(d.month)})`}
          note={`${CHANNEL_NOTE}${d.attributionSince ? ` El primer contacto se guarda desde el ${fmtDay(d.attributionSince, true)}: las cuentas de antes figuran como «Sin dato».` : ""}`}
        >
          {d.channels ? <ChannelBars channels={d.channels} unknown={d.channelsUnknown ?? 0} /> : <Unavailable what="Origen de registros" />}
        </Card>
      </div>
      <Card title="Registros por mes" note="Todas las cuentas creadas, por mes (hora de Bogotá).">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
              <th className="py-2 pr-3 font-medium">Mes</th>
              <th className="py-2 text-right font-medium">Registros</th>
            </tr>
          </thead>
          <tbody>
            {d.months.map((m) => (
              <tr key={m.month} className="border-b border-border">
                <td className="py-2 pr-3 text-foreground">{fmtMonth(m.month)}{m.month === d.today.slice(0, 7) ? " (en curso)" : ""}</td>
                <td className="py-2 text-right tabular-nums text-foreground">{numberFmt.format(m.users)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
    </div>
  );
}

interface HistorySource {
  mode: "auto" | "manual";
  ok: boolean | null;
  message: string | null;
  dataThrough: string | null;
  checkedAt: string | null;
}
interface HistoryPayload {
  today: string;
  gsc: HistorySource;
  ga4: HistorySource;
  manualReadAt: string;
  gscFirstDay: string;
  ga4ApplyFirstDay: string;
  months: { month: string; gscClicks: number | null; gscImpressions: number | null; ga4Sessions: number | null; ga4ApplyClicks: number | null }[];
  comparison: {
    firstServerDay: string | null;
    days: { day: string; serverApply: number; ga4Apply: number; ga4ApplyUsers: number | null; serverViews: number; ga4Views: number; partial: boolean }[];
  } | null;
}

function HistoryBar({ value, max, color }: { value: number | null; max: number; color: string }) {
  if (value === null) return <span className="text-muted-foreground">—</span>;
  return (
    <span className="flex items-center justify-end gap-2">
      <span className="hidden h-2 rounded-full sm:inline-block" style={{ width: `${Math.max(2, (value / Math.max(1, max)) * 90)}px`, background: color }} />
      <span className="tabular-nums text-foreground">{numberFmt.format(value)}</span>
    </span>
  );
}

/** Where a column's numbers come from, and how fresh they are. */
function SourceLine({ name, s, manualReadAt, manualThrough }: { name: string; s: HistorySource; manualReadAt: string; manualThrough: string }) {
  const failed = s.ok === false;
  return (
    <li className="flex flex-wrap items-baseline gap-x-2 text-sm">
      <span className="font-medium text-foreground">{name}:</span>
      {s.mode === "auto" ? (
        <span className="text-foreground/80">automático (lectura diaria de la API de Google), datos hasta el {s.dataThrough ? fmtDay(s.dataThrough, true) : "—"}.</span>
      ) : (
        <span className="text-foreground/80">copia manual de las pantallas de Google del {fmtDay(manualReadAt, true)}, datos hasta el {fmtDay(manualThrough, true)}.</span>
      )}
      {failed && (
        <span className="rounded-full bg-gold-1/30 px-2 py-0.5 text-xs text-gold-ink">
          Última lectura automática falló{s.checkedAt ? ` (${fmtDay(s.checkedAt.slice(0, 10), true)})` : ""}: {s.message}
        </span>
      )}
    </li>
  );
}

function HistorySection({ token }: { token: string }) {
  const load = usePanel<HistoryPayload>(token, "/api/panel/history");
  if (load.state !== "ok") return <LoadState load={load} />;
  const h = load.data;
  const max = (key: "gscClicks" | "gscImpressions" | "ga4Sessions" | "ga4ApplyClicks") => Math.max(1, ...h.months.map((m) => m[key] ?? 0));
  const cell = "py-2 pl-3 text-right";
  const current = h.today.slice(0, 7);
  return (
    <div className="space-y-5">
      <Card title="De dónde salen estas cifras">
        <ul className="space-y-1.5">
          <SourceLine name="Search Console" s={h.gsc} manualReadAt={h.manualReadAt} manualThrough="2026-12-04" />
          <SourceLine name="GA4" s={h.ga4} manualReadAt={h.manualReadAt} manualThrough="2026-12-05" />
        </ul>
        <p className="mt-3 text-xs leading-relaxed text-muted-foreground">
          Son mediciones distintas: no se suman entre sí ni con los contadores propios del Resumen (desde el 5 de diciembre de 2026). Sin
          estimaciones. Search Console usa la hora del Pacífico de EE. UU., por eso se muestra por mes y no se compara día a día.
        </p>
      </Card>
      <Card title="Tráfico por mes">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                <th className="py-2 pr-3 font-medium">Mes</th>
                <th className="py-2 pl-3 text-right font-medium">Clics desde Google</th>
                <th className="py-2 pl-3 text-right font-medium">Apariciones en Google</th>
                <th className="py-2 pl-3 text-right font-medium">Visitas (sesiones GA4)</th>
                <th className="py-2 pl-3 text-right font-medium">Clics para postularse (GA4)</th>
              </tr>
            </thead>
            <tbody>
              {h.months.map((m) => (
                <tr key={m.month} className="border-b border-border">
                  <td className="py-2 pr-3 text-foreground">
                    {fmtMonth(m.month)}
                    {m.month === current && <span className="block text-xs text-muted-foreground">mes en curso</span>}
                  </td>
                  <td className={cell}><HistoryBar value={m.gscClicks} max={max("gscClicks")} color="hsl(var(--primary))" /></td>
                  <td className={cell}><HistoryBar value={m.gscImpressions} max={max("gscImpressions")} color="hsl(var(--muted-foreground))" /></td>
                  <td className={cell}><HistoryBar value={m.ga4Sessions} max={max("ga4Sessions")} color="hsl(var(--primary))" /></td>
                  <td className={cell}><HistoryBar value={m.ga4ApplyClicks} max={max("ga4ApplyClicks")} color="hsl(var(--accent))" /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
      <Card
        title="Comparación diaria: contador propio y GA4"
        note="Días completos (hora de Bogotá). El contador propio cuenta cada vacante una vez por pestaña; GA4 cuenta cada clic, así que con clics repetidos GA4 puede quedar por encima sin que haya error. Lo que no puede pasar: que el contador propio quede por debajo de las personas que hicieron clic según GA4 (cada una suma al menos 1); ese día se marca para revisar. Vistas: no son comparables uno a uno, se muestran solo como referencia."
      >
        {h.comparison === null ? (
          <p className="text-sm text-muted-foreground">
            Aparece cuando GA4 se lea automáticamente. Falta activar la API de Google Analytics en el proyecto de la cuenta de servicio y darle
            acceso de «Lector» en GA4.
          </p>
        ) : h.comparison.days.length === 0 ? (
          <p className="text-sm text-muted-foreground">Todavía no hay días medidos por ambos lados.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">Día</th>
                  <th className="py-2 pl-3 text-right font-medium">Clics postular · propio</th>
                  <th className="py-2 pl-3 text-right font-medium">Clics postular · GA4</th>
                  <th className="py-2 pl-3 text-right font-medium">Personas que hicieron clic · GA4</th>
                  <th className="py-2 pl-3 font-medium">Revisión</th>
                  <th className="py-2 pl-3 text-right font-medium">Vistas · propio</th>
                  <th className="py-2 pl-3 text-right font-medium">Vistas · GA4</th>
                </tr>
              </thead>
              <tbody>
                {h.comparison.days.map((d) => {
                  const low = !d.partial && d.ga4ApplyUsers !== null && d.serverApply < d.ga4ApplyUsers;
                  return (
                    <tr key={d.day} className="border-b border-border">
                      <td className="py-2 pr-3 text-foreground">{fmtDay(d.day, true)}</td>
                      <td className={cell}><span className="tabular-nums text-foreground">{numberFmt.format(d.serverApply)}</span></td>
                      <td className={cell}><span className="tabular-nums text-foreground">{numberFmt.format(d.ga4Apply)}</span></td>
                      <td className={cell}><span className="tabular-nums text-foreground">{d.ga4ApplyUsers === null ? "—" : numberFmt.format(d.ga4ApplyUsers)}</span></td>
                      <td className="py-2 pl-3 text-xs">
                        {d.partial ? (
                          <span className="text-muted-foreground">día incompleto (el contador empezó ese día)</span>
                        ) : low ? (
                          <span className="rounded-full bg-gold-1/30 px-2 py-0.5 text-gold-ink">⚠ propio por debajo de las personas de GA4</span>
                        ) : d.ga4ApplyUsers === null ? (
                          <span className="text-muted-foreground">sin dato de personas</span>
                        ) : (
                          <span className="text-primary">✓ coherente</span>
                        )}
                      </td>
                      <td className={cell}><span className="tabular-nums text-foreground/80">{numberFmt.format(d.serverViews)}</span></td>
                      <td className={cell}><span className="tabular-nums text-foreground/80">{numberFmt.format(d.ga4Views)}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>
      <Card title="Qué significa cada columna">
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-foreground/80">
          <li><strong>Clics desde Google</strong> (Search Console): personas que llegaron desde la Búsqueda de Google. Datos desde el {fmtDay(h.gscFirstDay, true)}.</li>
          <li><strong>Apariciones en Google</strong> (Search Console, «impresiones»): veces que el sitio salió en los resultados. No son visitas.</li>
          <li><strong>Visitas</strong> (GA4, sesiones de todos los canales, total mensual de GA4). GA4 cuenta de menos: no ve a quien bloquea anuncios o rechaza cookies.</li>
          <li><strong>Clics para postularse</strong> (GA4, evento outbound_apply): clics hacia la fuente; no es una postulación confirmada. El evento existe desde el {fmtDay(h.ga4ApplyFirstDay, true)}; antes figura «—».</li>
          <li>«—» en un mes reciente: la fuente todavía no tiene dato de ese mes.</li>
        </ul>
      </Card>
    </div>
  );
}

function ChannelBars({ channels, unknown }: { channels: { label: string; users: number }[]; unknown: number }) {
  const max = Math.max(1, ...channels.map((c) => c.users), unknown);
  const rows = [...channels, ...(unknown > 0 ? [{ label: "Sin dato", users: unknown }] : [])];
  if (rows.length === 0) return <p className="text-sm text-muted-foreground">Sin registros en este periodo.</p>;
  return (
    <ul className="space-y-2">
      {rows.map((c) => (
        <li key={c.label} className="grid grid-cols-[minmax(0,14rem)_1fr_auto] items-center gap-3 text-sm">
          <span className="truncate text-foreground/80" title={c.label}>{c.label}</span>
          <span className="h-2.5 rounded-full" style={{ width: `${Math.max(2, (c.users / max) * 100)}%`, background: c.label === "Sin dato" ? "hsl(var(--border-strong))" : "hsl(var(--primary))" }} />
          <span className="tabular-nums text-foreground">{numberFmt.format(c.users)}</span>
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
        <button type="button" onClick={onBack} className="text-sm text-primary hover:underline">← Todas las empresas</button>
        <Link
          to={`/admin/presentacion?empresa=${encodeURIComponent(slug)}&pais=${country}&dias=${days}`}
          className="rounded-full bg-primary px-4 py-2 text-sm font-medium text-white hover:opacity-90"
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
        <h2 className={`${big ? "text-4xl" : "text-2xl"} font-heading font-bold text-foreground`}>{companyLabel(data.slug)}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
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
        <p className="text-sm text-foreground/80">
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
    <div className="min-h-screen bg-background">
      <div className="mx-auto max-w-6xl px-6 py-10">
        <div className="mb-8 flex items-center justify-between">
          <img src="/BT.png" alt="BuscoTrabajo.co" width={482} height={59} className="block h-7 w-auto" />
          <span className="text-xs text-muted-foreground">
            {preview && <span className="mr-2 rounded-full bg-gold-1/40 px-2.5 py-0.5 font-medium text-gold-ink">Datos de prueba</span>}
            Informe para la empresa
          </span>
        </div>
        {!slug ? (
          <p className="text-muted-foreground">Elige una empresa desde el panel.</p>
        ) : load.state !== "ok" ? (
          <LoadState load={load} />
        ) : !load.data.data ? (
          <Unavailable what="Estadísticas" />
        ) : (
          <CompanyReport data={load.data.data} big />
        )}
        <div className="mt-10 print:hidden">
          <Link to={`/admin/empresas?empresa=${encodeURIComponent(slug)}&pais=${country}`} className="text-sm text-primary hover:underline">
            ← Volver al panel
          </Link>
        </div>
      </div>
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
        <Card><p className="text-sm text-muted-foreground">Todavía no llegó ningún contacto desde /para-empresas.</p></Card>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          {load.data.data.map((lead) => (
            <Card key={lead.id}>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="font-semibold text-foreground">{lead.company}</div>
                  <div className="text-sm text-muted-foreground">{lead.contact_name}{lead.contact_role ? ` · ${lead.contact_role}` : ""}</div>
                </div>
                <span className="rounded-full bg-muted px-2.5 py-0.5 text-xs text-foreground/80">{lead.status === "new" ? "Nuevo" : lead.status === "contacted" ? "Contactado" : "Cerrado"}</span>
              </div>
              <div className="mt-2 text-sm text-foreground/80">
                <a className="text-primary hover:underline" href={`mailto:${lead.email}`}>{lead.email}</a>
                {lead.phone ? ` · ${lead.phone}` : ""}
              </div>
              <div className="mt-2 text-xs text-muted-foreground">{INTEREST_LABEL[lead.interest] || lead.interest} · {lead.created_at}</div>
              {lead.message && <p className="mt-2 whitespace-pre-wrap text-sm text-foreground">{lead.message}</p>}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

interface FeedbackRow {
  id: string;
  created_at: string;
  category: string;
  message: string;
  page_path: string | null;
  status: string;
  team_reply: string | null;
  has_account: boolean;
  is_public: boolean;
}

interface OpinionRow {
  id: string;
  created_at: string;
  category: string;
  message: string;
  rating: number;
  display_name: string | null;
  status: string;
  team_reply: string | null;
}

interface ProblemsPayload {
  feedback: FeedbackRow[] | null;
  opinions?: OpinionRow[] | null;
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
          {!p.runs ? <Unavailable what="Ejecuciones" /> : p.runs.length === 0 ? <p className="text-sm text-muted-foreground">Sin ejecuciones en 24 h.</p> : (
            <ul className="space-y-1 text-sm">
              {p.runs.map((r) => (
                <li key={r.status} className="flex justify-between"><span className="text-foreground/80">{r.status}</span><span className="tabular-nums text-foreground">{numberFmt.format(r.runs)}</span></li>
              ))}
            </ul>
          )}
        </Card>
        <Card title="Fuentes pausadas por fallos">
          {!p.openCircuits ? <Unavailable what="Fuentes" /> : p.openCircuits.length === 0 ? <p className="text-sm text-muted-foreground">Ninguna fuente pausada.</p> : (
            <ul className="space-y-1 text-sm">
              {p.openCircuits.map((c) => (
                <li key={c.source} className="flex justify-between gap-3"><span className="text-foreground/80">{c.source}</span><span className="text-muted-foreground">{c.failures} fallos · hasta {c.open_until}</span></li>
              ))}
            </ul>
          )}
        </Card>
      </div>
      {p.recentFailures && p.recentFailures.length > 0 && (
        <Card title="Últimas ejecuciones fallidas (7 días)">
          <ul className="space-y-1 text-sm">
            {p.recentFailures.map((f, i) => (
              <li key={i} className="text-foreground/80">{f.started_at} · {f.workflow}{f.country ? ` ${f.country}` : ""} · {f.status}{f.reason ? ` (${f.reason})` : ""}</li>
            ))}
          </ul>
        </Card>
      )}
      <Card title="Opiniones por revisar" note="De cuentas registradas. «Publicar» la muestra en /opiniones con su nombre y estrellas; «No publicar» la deja guardada sin mostrar. Se ve en unos 5 minutos.">
        {!p.opinions ? <Unavailable what="Opiniones" /> : p.opinions.length === 0 ? <p className="text-sm text-muted-foreground">Nadie ha dejado una opinión todavía.</p> : (
          <ul className="divide-y divide-border">
            {p.opinions.map((o) => (
              <OpinionReview key={o.id} token={token} row={o} />
            ))}
          </ul>
        )}
      </Card>
      <Card title="Problemas reportados por usuarios" note="Desde «Opiniones y ayuda». Primero los pendientes.">
        {!p.feedback ? <Unavailable what="Reportes" /> : p.feedback.length === 0 ? <p className="text-sm text-muted-foreground">Nadie ha reportado problemas.</p> : (
          <ul className="divide-y divide-border">
            {p.feedback.map((f) => (
              <li key={f.id} className="py-2 text-sm">
                <div className="flex justify-between gap-3 text-xs text-muted-foreground">
                  <span>{f.category}{f.page_path ? ` · ${f.page_path}` : ""}</span>
                  <span>{FEEDBACK_STATUS[f.status] || f.status} · {f.created_at}</span>
                </div>
                <p className="mt-0.5 whitespace-pre-wrap text-foreground">{f.message || "(sin mensaje)"}</p>
                <FeedbackReply token={token} row={f} />
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

const REPLY_MAX = 1000;

const OPINION_STATUS: Record<string, string> = { pending: "Por revisar", published: "Publicada", rejected: "No publicada" };

// One opinion with «Publicar» / «No publicar» and an optional public reply
// (POST /api/panel/opinion-decision).
function OpinionReview({ token, row }: { token: string; row: OpinionRow }) {
  const [status, setStatus] = useState(row.status);
  const [reply, setReply] = useState(row.team_reply || "");
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  const decide = async (decision: "publish" | "reject") => {
    setState("saving");
    try {
      const res = await fetch("/api/panel/opinion-decision", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, decision, reply })
      });
      if (!res.ok) throw new Error(String(res.status));
      setStatus(decision === "publish" ? "published" : "rejected");
      setState("idle");
    } catch {
      setState("error");
    }
  };
  return (
    <li className="py-3 text-sm">
      <div className="flex justify-between gap-3 text-xs text-muted-foreground">
        <span>{"★".repeat(row.rating)}{"☆".repeat(Math.max(0, 5 - row.rating))} · {row.category} · {row.display_name || "(sin nombre)"}</span>
        <span>{OPINION_STATUS[status] || status} · {row.created_at}</span>
      </div>
      <p className="mt-0.5 whitespace-pre-wrap text-foreground">{row.message || "(sin texto, solo estrellas)"}</p>
      <textarea
        value={reply}
        maxLength={REPLY_MAX}
        onChange={(e) => setReply(e.target.value)}
        rows={2}
        className="mt-2 w-full rounded-lg border border-border bg-white p-2 text-sm"
        aria-label="Respuesta pública del equipo (opcional)"
        placeholder="Respuesta pública del equipo (opcional). Se muestra debajo de la opinión."
      />
      <div className="mt-1 flex flex-wrap items-center gap-3 text-xs">
        <button type="button" disabled={state === "saving"} onClick={() => decide("publish")} className="rounded-md bg-foreground px-3 py-1 font-semibold text-white disabled:opacity-50">
          {status === "published" ? "Guardar y mantener publicada" : "Publicar"}
        </button>
        <button type="button" disabled={state === "saving"} onClick={() => decide("reject")} className="font-semibold text-muted-foreground hover:underline disabled:opacity-50">
          {status === "published" ? "Quitar de /opiniones" : "No publicar"}
        </button>
        {state === "saving" && <span className="text-muted-foreground">Guardando…</span>}
        {state === "error" && <span className="text-red-700">No se pudo guardar. Intenta de nuevo.</span>}
      </div>
    </li>
  );
}

// The owner's reply to one report (POST /api/panel/feedback-reply). Only a
// report sent from a signed-in account can be read back (/cuenta «Mis
// mensajes»); without one there is nobody to show it to, so no form.
function FeedbackReply({ token, row }: { token: string; row: FeedbackRow }) {
  const [saved, setSaved] = useState(row.team_reply || "");
  const [draft, setDraft] = useState(row.team_reply || "");
  const [editing, setEditing] = useState(false);
  const [savedPublic, setSavedPublic] = useState(row.is_public);
  const [publicDraft, setPublicDraft] = useState(row.is_public);
  const [state, setState] = useState<"idle" | "saving" | "error">("idle");
  if (!row.has_account) {
    return <p className="mt-1 text-xs text-muted-foreground">Enviado sin cuenta: no hay a quién responderle.</p>;
  }
  const save = async () => {
    setState("saving");
    try {
      const res = await fetch("/api/panel/feedback-reply", {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ id: row.id, reply: draft, public: publicDraft })
      });
      if (!res.ok) throw new Error(String(res.status));
      setSaved(draft.trim());
      setSavedPublic(publicDraft && draft.trim().length > 0 && row.message.length > 0);
      setEditing(false);
      setState("idle");
    } catch {
      setState("error");
    }
  };
  if (!editing) {
    return (
      <div className="mt-1.5">
        {saved && (
          <p className="whitespace-pre-wrap rounded-lg bg-muted px-3 py-2 text-xs text-foreground">
            <span className="font-semibold">Tu respuesta: </span>{saved}
          </p>
        )}
        {saved && (
          <p className="mt-1 text-[11px] text-muted-foreground">
            {savedPublic ? "Publicada en /opiniones, sin nombre." : "Privada: solo la ve la persona en su cuenta."}
          </p>
        )}
        <button type="button" onClick={() => setEditing(true)} className="mt-1 text-xs font-semibold text-primary hover:underline">
          {saved ? "Editar respuesta" : "Responder"}
        </button>
      </div>
    );
  }
  return (
    <div className="mt-1.5 space-y-1.5">
      <textarea
        value={draft}
        maxLength={REPLY_MAX}
        onChange={(e) => setDraft(e.target.value)}
        rows={3}
        className="w-full rounded-lg border border-border bg-white p-2 text-sm"
        aria-label="Respuesta al usuario"
        placeholder="La persona la verá en su cuenta, en «Mis mensajes»."
      />
      <div className="flex items-center gap-3 text-xs">
        <button type="button" disabled={state === "saving"} onClick={save} className="rounded-md bg-foreground px-3 py-1 font-semibold text-white disabled:opacity-50">
          {state === "saving" ? "Guardando…" : "Guardar respuesta"}
        </button>
        <button type="button" onClick={() => { setDraft(saved); setPublicDraft(savedPublic); setEditing(false); setState("idle"); }} className="text-muted-foreground hover:underline">Cancelar</button>
        <span className="text-muted-foreground">{draft.trim().length}/{REPLY_MAX}</span>
        {state === "error" && <span className="text-red-700">No se pudo guardar. Intenta de nuevo.</span>}
      </div>
      {row.message ? (
        <label className="flex items-start gap-2 text-xs text-foreground">
          <input type="checkbox" checked={publicDraft} onChange={(e) => setPublicDraft(e.target.checked)} className="mt-0.5" />
          <span>Mostrar la pregunta y esta respuesta en /opiniones, sin nombre ni datos de la persona.</span>
        </label>
      ) : null}
      <p className="text-[11px] text-muted-foreground">Guardar la marca como resuelta. Dejarla vacía la quita, la saca de /opiniones y vuelve a pendiente.</p>
    </div>
  );
}

function PrivateBanner() {
  return (
    <p className="rounded-xl border border-gold-1 bg-gold-1/20 px-4 py-2 text-xs text-gold-ink">
      Datos personales: solo para el administrador. No compartas esta pantalla en una demo; usa el modo presentación de una empresa.
    </p>
  );
}

function LoadState<T>({ load }: { load: Load<T> }) {
  if (load.state === "loading") return <p className="text-sm text-muted-foreground">Cargando…</p>;
  if (load.state === "error") {
    return <p className="text-sm text-muted-foreground">{load.status === 404 ? "No encontrado." : "No se pudieron cargar los datos. Intenta de nuevo en un momento."}</p>;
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
      case "/admin/registros":
        return <SignupsSection token={token} />;
      case "/admin/historial":
        return <HistorySection token={token} />;
      case "/admin/empresas":
        return <CompaniesSection token={token} />;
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
      `whitespace-nowrap rounded-full px-3 py-1.5 text-sm ${pathname.replace(/\/+$/, "") === path ? "bg-primary text-primary-foreground" : "text-foreground/80 hover:bg-muted"}`,
    [pathname]
  );

  useEffect(() => {
    document.title = "Panel · BuscoTrabajo";
  }, []);

  if (loading) return <p className="p-8 text-sm text-muted-foreground">Cargando…</p>;
  if (!logged) {
    return (
      <div className="mx-auto max-w-md p-8 text-center">
        <p className="text-foreground/80">Inicia sesión para continuar.</p>
        <Link to="/login?return_to=%2Fadmin" className="mt-3 inline-block text-primary hover:underline">Iniciar sesión</Link>
      </div>
    );
  }
  if (me.state === "loading") return <p className="p-8 text-sm text-muted-foreground">Cargando…</p>;
  if (me.state === "error") return <p className="p-8 text-sm text-muted-foreground">No encontrado.</p>;
  if (pathname.startsWith("/admin/presentacion")) return <PresentationMode token={token as string} preview={preview} />;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-card">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-6 py-3">
          <div className="flex items-center gap-3">
            <Link to="/" aria-label="BuscoTrabajo — inicio"><img src="/BT.png" alt="BuscoTrabajo.co" width={482} height={59} className="block h-7 w-auto" /></Link>
            <span className="rounded-full bg-primary px-2.5 py-0.5 text-xs font-medium text-white">Administrador</span>
            {preview && <span className="rounded-full bg-gold-1/40 px-2.5 py-0.5 text-xs font-medium text-gold-ink">Vista previa local · datos de prueba</span>}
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
