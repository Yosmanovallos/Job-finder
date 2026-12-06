// Monthly traffic before BuscoTrabajo's own counters existed (owner panel,
// «Historial»). Every number here was read by hand from Google's own screens
// and is copied as shown there, never estimated:
//
// - Search Console → Rendimiento → Resultados de búsqueda, property
//   sc-domain:buscotrabajo.co, «16 meses», by day, summed per month.
//   Data through 2026-12-04 (Google publishes with ~2 days of delay).
// - GA4 property 547156816 → Adquisición de tráfico (sessions, total row)
//   and Eventos (outbound_apply), one custom range per calendar month.
//   Data through 2026-12-05.
//
// Read on 2026-12-06. To add a month: read the same screens with the same
// ranges and append a row; never change a past row without re-reading it.
// These are separate measurements: Search Console clicks, GA4 sessions and
// GA4 clicks to apply are never added together or mixed with the server
// counters (docs/EMPLOYER-STATS.md), which started on 2026-12-05.

export interface HistoryMonth {
  /** YYYY-MM */
  month: string;
  /** Last day each source covers, when the month was not complete at reading time. */
  gscThrough?: string;
  ga4Through?: string;
  /** Search Console: clicks from Google Search to the site. */
  gscClicks: number | null;
  /** Search Console: times the site appeared in Google results (not visits). */
  gscImpressions: number | null;
  /** GA4: sessions, all channels. Undercounts: ad blockers and rejected cookies are not counted. */
  ga4Sessions: number | null;
  /** GA4: outbound_apply events (click to the source to apply). Event exists since 2026-09-26. */
  ga4ApplyClicks: number | null;
}

export interface TrafficHistory {
  readAt: string;
  gscFirstDay: string;
  ga4ApplyFirstDay: string;
  months: HistoryMonth[];
}

export const TRAFFIC_HISTORY: TrafficHistory = {
  readAt: "2026-12-06",
  gscFirstDay: "2026-07-26",
  ga4ApplyFirstDay: "2026-09-26",
  months: [
    { month: "2026-07", gscClicks: 8, gscImpressions: 24, ga4Sessions: 119, ga4ApplyClicks: null },
    { month: "2026-08", gscClicks: 47, gscImpressions: 1389, ga4Sessions: 591, ga4ApplyClicks: null },
    { month: "2026-09", gscClicks: 41, gscImpressions: 1423, ga4Sessions: 353, ga4ApplyClicks: 20 },
    { month: "2026-10", gscClicks: 142, gscImpressions: 5629, ga4Sessions: 914, ga4ApplyClicks: 234 },
    { month: "2026-11", gscClicks: 3518, gscImpressions: 93002, ga4Sessions: 7096, ga4ApplyClicks: 3888 },
    {
      month: "2026-12",
      gscThrough: "2026-12-04",
      ga4Through: "2026-12-05",
      gscClicks: 523,
      gscImpressions: 16274,
      ga4Sessions: 1192,
      ga4ApplyClicks: 404
    }
  ]
};
