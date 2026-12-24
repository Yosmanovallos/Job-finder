import type { JobFilterParams } from "./job-filters.js";

// What a job seeker types is often a sentence, not a job title: "empleo
// ciberseguridad", "vacantes auxiliar contable medio tiempo", "community
// manager remoto". Before the search plan is built, this takes out the words
// that only say "I want a job", and turns a stated condition into the filter
// the dashboard already has for it. A filter the visitor set by hand always
// wins; the words then stay in the search as typed.

function fold(text: string): string {
  return text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
}

// Only dropped when no job name uses them: "trabajo social" and "salud en el
// trabajo" are matched as vocabulary first (job-search-intent.ts).
const FILLER_WORDS = new Set([
  "trabajo", "trabajos", "trabajar", "empleo", "empleos", "vacante", "vacantes", "oferta", "ofertas",
  "laboral", "laborales", "busco", "buscar", "buscando", "necesito", "quiero", "hoy", "job", "jobs"
]);

export function isFillerWord(foldedWord: string): boolean {
  return FILLER_WORDS.has(foldedWord);
}

const CONNECTORS = new Set(["de", "del", "la", "las", "el", "los", "en", "y", "a", "para", "con", "un", "una", "mi", "como"]);

interface Condition {
  phrases: string[];
  isFree(filters: JobFilterParams): boolean;
  apply: Partial<JobFilterParams>;
}

const noModality = (filters: JobFilterParams) => !filters.modality || filters.modality === "all";

const CONDITIONS: Condition[] = [
  {
    phrases: ["medio tiempo", "tiempo parcial", "part time", "media jornada"],
    isFree: (filters) => !filters.schedule,
    apply: { schedule: "medio-tiempo" }
  },
  {
    phrases: ["fines de semana", "fin de semana"],
    isFree: (filters) => !filters.schedule,
    apply: { schedule: "fines-de-semana" }
  },
  { phrases: ["por temporada", "de temporada", "temporada"], isFree: (filters) => !filters.schedule, apply: { schedule: "temporada" } },
  {
    phrases: ["sin experiencia", "primer empleo"],
    isFree: (filters) => !filters.experienceLevel && !filters.experience,
    apply: { experienceLevel: "para-empezar" }
  },
  {
    phrases: ["trabajo remoto", "remoto", "remota", "remotos", "remotas", "teletrabajo", "home office", "desde casa"],
    isFree: noModality,
    apply: { modality: "remoto" }
  },
  { phrases: ["hibrido", "hibrida"], isFree: noModality, apply: { modality: "hibrido" } }
];

const cache = new WeakMap<JobFilterParams, JobFilterParams>();

/** The filters a search really means; the same object when nothing changes. */
export function interpretSearch(filters: JobFilterParams): JobFilterParams {
  if (!filters.search) return filters;
  const known = cache.get(filters);
  if (known) return known;
  const result = compute(filters);
  cache.set(filters, result);
  cache.set(result, result);
  return result;
}

function compute(filters: JobFilterParams): JobFilterParams {
  // Original spelling kept (accents matter to the synonym dictionary); the
  // folded copy is only compared.
  let words = filters.search!.trim().split(/\s+/).filter(Boolean);
  const bare = (word: string) => fold(word).replace(/^[^a-z0-9]+|[^a-z0-9+#]+$/g, "");
  let result: JobFilterParams = filters;

  for (const condition of CONDITIONS) {
    if (!condition.isFree(result)) continue;
    for (const phrase of condition.phrases) {
      const wanted = phrase.split(" ");
      const at = words.findIndex((_, i) => wanted.every((word, k) => words[i + k] !== undefined && bare(words[i + k]) === word));
      if (at === -1) continue;
      words = [...words.slice(0, at), ...words.slice(at + wanted.length)];
      result = { ...result, ...condition.apply };
      break;
    }
  }

  // Nothing left but "busco trabajo en": every job, under the conditions found.
  const folded = words.map(bare);
  const onlyFiller =
    folded.every((word) => isFillerWord(word) || CONNECTORS.has(word) || word === "") &&
    (result !== filters || folded.some(isFillerWord));
  const search = onlyFiller ? undefined : words.join(" ");
  return search === filters.search ? result : { ...result, search };
}
