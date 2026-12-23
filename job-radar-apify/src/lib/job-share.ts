import { isPlaceholderEmployer } from "./company-key.js";
import { FREELANCE_SOURCES } from "./job-modality.js";
import { buildJobUrl } from "./job-seo.js";

// «Compartir por WhatsApp» on a vacancy. The message carries only facts the
// posting states, and always links to our own canonical page (never the
// source's URL, never the address bar, which may hold someone else's query).

export interface ShareableJob {
  jobId: string;
  title: string;
  company?: string | null;
  location?: string | null;
  source?: string | null;
}

const SHARE_UTM = "utm_source=whatsapp&utm_medium=share&utm_campaign=vacante";
const COUNTRY_ONLY = /^(colombia|venezuela)$/i;

const oneLine = (value: string | null | undefined) => (value || "").replace(/\s+/g, " ").trim();

/** "Bogotá, D.C., Colombia" -> "Bogotá"; null when the source states no city. */
function shareCity(job: ShareableJob): string | null {
  // A freelance project's location is its client's country.
  if (job.source && FREELANCE_SOURCES.includes(job.source)) return null;
  const city = oneLine((job.location || "").split(/[,|;(]/, 1)[0]);
  return city && !COUNTRY_ONLY.test(city) ? city : null;
}

export function buildJobShareUrl(job: ShareableJob): string {
  return `${buildJobUrl({ jobId: job.jobId, title: job.title, location: job.location ?? "" })}?${SHARE_UTM}`;
}

export function buildJobShareMessage(job: ShareableJob): string {
  const company = isPlaceholderEmployer(job.company) ? null : oneLine(job.company);
  const place = [company, shareCity(job)].filter(Boolean).join(" · ");
  // The link goes last and alone on its line, so WhatsApp detects it whole.
  return [`Mira esta vacante: ${oneLine(job.title)}`, place, buildJobShareUrl(job)].filter(Boolean).join("\n");
}

export function buildJobWhatsAppHref(job: ShareableJob): string {
  return `https://wa.me/?text=${encodeURIComponent(buildJobShareMessage(job))}`;
}
