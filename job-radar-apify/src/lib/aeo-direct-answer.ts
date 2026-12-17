// Answer-engine blocks: a question heading, a 40–60 word answer, and an
// optional table of facts the caller already computed. This module never
// looks up jobs or invents a count, a salary, or a date.

export interface FactRow {
  label: string;
  value: string;
}

export interface DirectAnswer {
  question: string;
  /** Visible paragraph. FAQPage JSON-LD must copy this string exactly. */
  answer: string;
  facts?: ReadonlyArray<FactRow>;
}

export interface FaqItem {
  question: string;
  answer: string;
}

export interface SalaryRangeFact {
  currency: string;
  min: number;
  max: number;
  jobCount: number;
}

const SALARY_RANGE_MIN_JOBS = 3;

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function faqPageJsonLd(items: ReadonlyArray<FaqItem>): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer }
    }))
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Question, answer paragraph, and a table only when `facts` is non-empty. */
export function renderDirectAnswerHtml(answer: DirectAnswer, tag: "section" | "div" = "section"): string {
  const facts = answer.facts ?? [];
  const table =
    facts.length > 0
      ? `<table><caption>Datos de esta página</caption><tbody>${facts
          .map((row) => `<tr><th>${escapeHtml(row.label)}</th><td>${escapeHtml(row.value)}</td></tr>`)
          .join("")}</tbody></table>`
      : "";
  return (
    `<${tag} data-aeo-direct aria-label="${escapeHtml(answer.question)}">` +
    `<h2>${escapeHtml(answer.question)}</h2>` +
    `<p>${escapeHtml(answer.answer)}</p>` +
    table +
    `</${tag}>`
  );
}

export function renderTipListHtml(heading: string, tips: ReadonlyArray<string>): string {
  if (tips.length === 0) return "";
  return `<h2>${escapeHtml(heading)}</h2><ul>${tips.map((tip) => `<li>${escapeHtml(tip)}</li>`).join("")}</ul>`;
}

export function renderFaqListHtml(items: ReadonlyArray<FaqItem>): string {
  if (items.length === 0) return "";
  return (
    `<h2>Preguntas frecuentes</h2><dl>` +
    items.map((item) => `<div><dt>${escapeHtml(item.question)}</dt><dd>${escapeHtml(item.answer)}</dd></div>`).join("") +
    `</dl>`
  );
}

function positiveNumber(value: unknown): number | null {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Same rule as the category salary range: a number counts only with a
 * published currency, and only the most common currency is shown, once at
 * least three visible offers carry it.
 */
export function salaryRangeFromJobs(
  jobs: ReadonlyArray<{ salaryMin?: number | null; salaryMax?: number | null; salaryCurrency?: string | null }>
): SalaryRangeFact | null {
  const byCurrency = new Map<string, { min: number; max: number; jobCount: number }>();
  for (const job of jobs) {
    const currency = typeof job.salaryCurrency === "string" ? job.salaryCurrency.trim().toUpperCase() : "";
    if (!currency) continue;
    const min = positiveNumber(job.salaryMin);
    const max = positiveNumber(job.salaryMax);
    const low = min ?? max;
    const high = max ?? min;
    if (low === null || high === null) continue;
    const current = byCurrency.get(currency);
    if (current) {
      current.min = Math.min(current.min, low, high);
      current.max = Math.max(current.max, low, high);
      current.jobCount += 1;
    } else {
      byCurrency.set(currency, { min: Math.min(low, high), max: Math.max(low, high), jobCount: 1 });
    }
  }
  const [best] = [...byCurrency.entries()].sort(([a, x], [b, y]) => y.jobCount - x.jobCount || a.localeCompare(b));
  if (!best || best[1].jobCount < SALARY_RANGE_MIN_JOBS) return null;
  return { currency: best[0], ...best[1] };
}

/** Newest visible publication date, in America/Bogota. Future dates are ignored. */
export function latestPublishedLabel(
  jobs: ReadonlyArray<{ publishedAt?: string | Date | null }>,
  asOf: Date = new Date()
): string | null {
  const asOfMs = Number.isFinite(asOf.getTime()) ? asOf.getTime() : Date.now();
  let latest: number | null = null;
  for (const job of jobs) {
    if (!job.publishedAt) continue;
    const ms = new Date(job.publishedAt).getTime();
    if (!Number.isFinite(ms) || ms > asOfMs) continue;
    latest = latest === null ? ms : Math.max(latest, ms);
  }
  if (latest === null) return null;
  return new Date(latest).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "America/Bogota"
  });
}

function formatAmount(currency: string, amount: number): string {
  return `${currency} ${new Intl.NumberFormat("es-CO", { maximumFractionDigits: 0 }).format(amount)}`;
}

export interface LiveFactsInput {
  total: number;
  companyCount?: number | null;
  salaryRange?: SalaryRangeFact | null;
  updatedLabel?: string | null;
  /** Intent answer blocks omit salary (SIP-032). Hubs include it when present. */
  includeSalary?: boolean;
}

/** Rows for the summary table. A missing figure is left out, never filled in. */
export function buildLiveFactRows(input: LiveFactsInput): FactRow[] {
  const rows: FactRow[] = [];
  if (Number.isFinite(input.total) && input.total >= 0) {
    rows.push({ label: "Vacantes activas", value: String(input.total) });
  }
  if (input.companyCount != null && input.companyCount > 0) {
    rows.push({ label: "Empresas en la muestra", value: String(input.companyCount) });
  }
  const salary = input.salaryRange;
  if (input.includeSalary !== false && salary && salary.jobCount >= SALARY_RANGE_MIN_JOBS) {
    const range =
      salary.min === salary.max
        ? formatAmount(salary.currency, salary.min)
        : `${formatAmount(salary.currency, salary.min)} – ${formatAmount(salary.currency, salary.max)}`;
    rows.push({
      label: "Rango salarial publicado",
      value: `${range} (${salary.jobCount} ofertas de la muestra)`
    });
  }
  if (input.updatedLabel) {
    rows.push({ label: "Última publicación visible", value: input.updatedLabel });
  }
  return rows;
}
