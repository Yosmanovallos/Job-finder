// Automatic traffic history and counter check (owner panel «Historial»).
// A scheduled job (scripts/sync-measurements.ts, .github/workflows/
// measurement-sync.yml) reads Google's own APIs and stores the numbers in
// measurement_snapshots; the panel only reads that table. The production
// web server never calls Google.
//
// Pure helpers only (request bodies, response parsing, date math), so they
// are unit-tested on fixture responses without touching the network.
//
// Rules that keep the numbers honest:
// - Search Console dates are Pacific Time (Google's documentation), not
//   Bogotá: they are stored per day and shown per MONTH only, never compared
//   day by day with the server or GA4.
// - GA4 sessions are not additive across days (a session over midnight
//   counts on both days): monthly sessions come from GA4's own yearMonth
//   report, never from summing days. Event counts are additive.
// - Days a source returns nothing for are stored as 0 only inside the range
//   that source answered for.

export const GSC_SITE = "sc-domain:buscotrabajo.co";
export const GA4_PROPERTY = "547156816";
export const GSC_SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
export const GA4_SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
/** First day either source has data for this site. */
export const HISTORY_START = "2026-07-01";
/** GA4 event names the panel compares with the server counters. */
export const GA4_EVENTS = ["outbound_apply", "view_job", "select_job"] as const;

export type SnapshotRow = {
  periodType: "day" | "month";
  /** YYYY-MM-DD (for a month: its first day). */
  period: string;
  source: "gsc" | "ga4";
  metric: string;
  value: number;
};

const DAY = /^\d{4}-\d{2}-\d{2}$/;

export function isDay(value: string): boolean {
  return DAY.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));
}

export function addDays(day: string, delta: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + delta * 86400000).toISOString().slice(0, 10);
}

export function daysBetween(start: string, end: string): string[] {
  const out: string[] = [];
  for (let d = start; d <= end; d = addDays(d, 1)) out.push(d);
  return out;
}

// ------------------------------------------------------------ Search Console

/** Body for searchAnalytics.query, one row per day, web search only (the default of the Search Console screen). */
export function gscDailyBody(startDate: string, endDate: string): Record<string, unknown> {
  return { startDate, endDate, dimensions: ["date"], type: "web", dataState: "all", rowLimit: 25000 };
}

export function parseGscDaily(json: unknown, startDate: string, endDate: string): SnapshotRow[] {
  const rows = (json as { rows?: Array<{ keys?: unknown[]; clicks?: unknown; impressions?: unknown }> })?.rows ?? [];
  const byDay = new Map<string, { clicks: number; impressions: number }>();
  for (const row of rows) {
    const day = String(row.keys?.[0] ?? "");
    const clicks = Number(row.clicks);
    const impressions = Number(row.impressions);
    if (!isDay(day) || !Number.isFinite(clicks) || !Number.isFinite(impressions)) continue;
    byDay.set(day, { clicks: Math.round(clicks), impressions: Math.round(impressions) });
  }
  return daysBetween(startDate, endDate).flatMap((day) => {
    const v = byDay.get(day) ?? { clicks: 0, impressions: 0 };
    return [
      { periodType: "day" as const, period: day, source: "gsc" as const, metric: "clicks", value: v.clicks },
      { periodType: "day" as const, period: day, source: "gsc" as const, metric: "impressions", value: v.impressions }
    ];
  });
}

/** Last day with data in a GSC response (Google publishes with ~2 days of delay). */
export function lastGscDay(json: unknown): string | null {
  const rows = (json as { rows?: Array<{ keys?: unknown[] }> })?.rows ?? [];
  const days = rows.map((r) => String(r.keys?.[0] ?? "")).filter(isDay).sort();
  return days.at(-1) ?? null;
}

// ---------------------------------------------------------------------- GA4

export function ga4DailyEventsBody(startDate: string, endDate: string): Record<string, unknown> {
  return {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }, { name: "eventName" }],
    metrics: [{ name: "eventCount" }],
    dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: [...GA4_EVENTS] } } },
    limit: 10000
  };
}

/**
 * People (GA4 users) who clicked «postular» at least once that day. Every
 * such person makes the site's own counter add at least 1 (it counts once
 * per posting and tab), so the counter must not fall below this number;
 * GA4's click count can exceed it legitimately (repeated clicks). Users are
 * not additive across days: stored per day, never summed.
 */
export function ga4DailyApplyUsersBody(startDate: string, endDate: string): Record<string, unknown> {
  return {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "date" }],
    metrics: [{ name: "totalUsers" }],
    dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { matchType: "EXACT", value: "outbound_apply" } } },
    limit: 1000
  };
}

export function ga4MonthlySessionsBody(startDate: string, endDate: string): Record<string, unknown> {
  return {
    dateRanges: [{ startDate, endDate }],
    dimensions: [{ name: "yearMonth" }],
    metrics: [{ name: "sessions" }],
    limit: 1000
  };
}

type Ga4Response = { rows?: Array<{ dimensionValues?: Array<{ value?: string }>; metricValues?: Array<{ value?: string }> }> };

/** "20261205" -> "2026-12-05". */
function ga4Day(raw: string): string | null {
  const day = /^\d{8}$/.test(raw) ? `${raw.slice(0, 4)}-${raw.slice(4, 6)}-${raw.slice(6, 8)}` : "";
  return isDay(day) ? day : null;
}

export function parseGa4DailyEvents(json: unknown, startDate: string, endDate: string): SnapshotRow[] {
  const counts = new Map<string, number>();
  for (const row of (json as Ga4Response)?.rows ?? []) {
    const day = ga4Day(row.dimensionValues?.[0]?.value ?? "");
    const event = row.dimensionValues?.[1]?.value ?? "";
    const value = Number(row.metricValues?.[0]?.value);
    if (!day || !(GA4_EVENTS as readonly string[]).includes(event) || !Number.isFinite(value)) continue;
    counts.set(`${day}|${event}`, Math.round(value));
  }
  return daysBetween(startDate, endDate).flatMap((day) =>
    GA4_EVENTS.map((event) => ({ periodType: "day" as const, period: day, source: "ga4" as const, metric: event, value: counts.get(`${day}|${event}`) ?? 0 }))
  );
}

export function parseGa4DailyApplyUsers(json: unknown, startDate: string, endDate: string): SnapshotRow[] {
  const users = new Map<string, number>();
  for (const row of (json as Ga4Response)?.rows ?? []) {
    const day = ga4Day(row.dimensionValues?.[0]?.value ?? "");
    const value = Number(row.metricValues?.[0]?.value);
    if (!day || !Number.isFinite(value)) continue;
    users.set(day, Math.round(value));
  }
  return daysBetween(startDate, endDate).map((day) => ({
    periodType: "day" as const,
    period: day,
    source: "ga4" as const,
    metric: "outbound_apply_users",
    value: users.get(day) ?? 0
  }));
}

export function parseGa4MonthlySessions(json: unknown): SnapshotRow[] {
  const out: SnapshotRow[] = [];
  for (const row of (json as Ga4Response)?.rows ?? []) {
    const ym = row.dimensionValues?.[0]?.value ?? "";
    const value = Number(row.metricValues?.[0]?.value);
    if (!/^\d{6}$/.test(ym) || !Number.isFinite(value)) continue;
    out.push({ periodType: "month", period: `${ym.slice(0, 4)}-${ym.slice(4, 6)}-01`, source: "ga4", metric: "sessions", value: Math.round(value) });
  }
  return out.sort((a, b) => a.period.localeCompare(b.period));
}

/** Google's error body -> one short line for the panel (no tokens, no keys). */
export function googleErrorSummary(status: number, body: string): string {
  let message = "";
  try {
    message = String((JSON.parse(body) as { error?: { message?: unknown } })?.error?.message ?? "");
  } catch {
    message = "";
  }
  const clean = message.replace(/\s+/g, " ").slice(0, 240);
  return `HTTP ${status}${clean ? `: ${clean}` : ""}`;
}
