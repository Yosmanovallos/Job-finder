import { classifySource } from "./first-touch.js";

// «Por dónde llegaron» in the owner panel. Uses the same classifier as the
// weekly signups report (scripts/report-signup-attribution.ts), then folds the
// raw labels into names a person reads: google.com, www.google.com and the
// Android Google app are one «Google (búsqueda)» row, google_jobs_apply is
// «Google Empleos», and so on. Every account in the window lands in exactly
// one row or in «Sin dato»: nothing is cut off.

export interface FirstTouchRow {
  path: string | null;
  referrer_host: string | null;
  utm_source: string | null;
  utm_medium: string | null;
}

export interface ChannelCount {
  label: string;
  users: number;
}

const NAMED: Record<string, string> = {
  "google empleos": "Google Empleos",
  "directo / app sin referrer": "Directo o app (sin sitio de origen)",
  chatgpt: "ChatGPT",
  "otra ia": "Otra IA (Gemini, Perplexity, Copilot)",
  google: "Google (búsqueda)",
  bing: "Bing",
  tiktok: "TikTok",
  meta: "Facebook o Instagram",
  x: "X (Twitter)"
};

/** One readable channel per account; null = the account has no first touch stored. */
export function channelLabel(row: FirstTouchRow): string | null {
  const raw = classifySource({
    utmSource: row.utm_source,
    utmMedium: row.utm_medium,
    referrerHost: row.referrer_host,
    landingPath: row.path
  });
  if (raw === "sin dato") return null;
  const key = raw.trim().toLowerCase();
  if (NAMED[key]) return NAMED[key];
  const value = key.startsWith("ref: ") ? key.slice(5) : key;
  if (/(^|\.)chatgpt\.com$|^openai$|^chatgpt$/.test(value)) return NAMED.chatgpt;
  if (value === "com.google.android.googlequicksearchbox" || value === "com.google.android.gm") {
    return value.endsWith(".gm") ? "Gmail" : NAMED.google;
  }
  if (/(^|\.)google\.[a-z.]+$/.test(value)) return NAMED.google;
  if (/(^|\.)gemini\.google\.com$|(^|\.)perplexity\.ai$|(^|\.)copilot\.microsoft\.com$/.test(value)) return NAMED["otra ia"];
  return value.replace(/^www\./, "");
}

/** All accounts grouped, largest first; the unknown ones counted apart. */
export function groupChannels(rows: FirstTouchRow[]): { channels: ChannelCount[]; unknown: number } {
  const counts = new Map<string, number>();
  let unknown = 0;
  for (const row of rows) {
    const label = channelLabel(row);
    if (label === null) unknown += 1;
    else counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const channels = [...counts.entries()]
    .map(([label, users]) => ({ label, users }))
    .sort((a, b) => b.users - a.users || a.label.localeCompare(b.label, "es"));
  return { channels, unknown };
}
