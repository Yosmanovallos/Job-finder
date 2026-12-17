import { likeAny, searchTitleText, sqlSearchTitle } from "./job-search-intent.js";
import { classifyExperience, sqlSinExperiencia } from "./job-experience.js";

// "Para empezar" dashboard filter (feedback 2026-12-15: "un filtro para la
// experiencia ... cargos junior o de entrada"). Deterministic and explicit,
// like job-experience.ts: a job counts when
//   1. its TITLE names an entry-level position (junior, practicante,
//      aprendiz, pasante, trainee, recién egresado, ...) and doesn't also
//      name a senior one, or
//   2. job-experience.ts says it is "sin experiencia" (title or description
//      literally says experience is not required, with no N >= 1 minimum).
// Nothing else is inferred: 62 % of Colombian jobs have no description
// (production count 2026-12-16), so the UI says "según el título o la
// descripción" and never promises the rest need experience.
//
// One definition, two outputs (memory and Postgres) over the same
// normalized title (searchTitleText/sqlSearchTitle), checked case by case
// in tests/validate-entry-level.test.ts and, against real Postgres, in
// tests/validate-intent-pages.ts.

export const EXPERIENCE_FILTER_VALUES = ["para-empezar"] as const;
export type ExperienceFilter = (typeof EXPERIENCE_FILTER_VALUES)[number];

/** Whitelist for the ?experience= request parameter; anything else is ignored. */
export function experienceFilterFromParam(value: string | null | undefined): ExperienceFilter | undefined {
  return value === "para-empezar" ? value : undefined;
}

// Whole words of the normalized title (padded with spaces on both sides).
const ENTRY_WORDS = [
  "junior",
  "jr",
  "trainee",
  "practicante",
  "practicantes",
  "practica profesional",
  "practicas profesionales",
  "pasante",
  "pasantes",
  "pasantia",
  "pasantias",
  "aprendiz",
  "aprendices",
  "etapa productiva",
  "contrato de aprendizaje",
  "recien egresado",
  "recien egresada",
  "recien egresados",
  "recien graduado",
  "recien graduada",
  "entry level",
  "primer empleo"
];

const SENIOR_WORDS = [
  "senior",
  "sr",
  "ssr",
  "semi senior",
  "semisenior",
  "lider",
  "lead",
  "jefe",
  "gerente",
  "director",
  "directora",
  "coordinador",
  "coordinadora",
  "manager",
  "head"
];

const ENTRY_LIKES = ENTRY_WORDS.map((word) => `% ${word} %`);
const SENIOR_LIKES = SENIOR_WORDS.map((word) => `% ${word} %`);

export function titleIsEntryLevel(title: string | null | undefined): boolean {
  const t = searchTitleText(title);
  return likeAny(t, ENTRY_LIKES) && !likeAny(t, SENIOR_LIKES);
}

export interface EntryLevelInput {
  title?: string | null;
  description?: string | null;
}

export function isParaEmpezar(job: EntryLevelInput): boolean {
  return titleIsEntryLevel(job.title) || classifyExperience(job) === "sin-experiencia";
}

const sqlString = (value: string) => `'${value.replace(/'/g, "''")}'`;
const likeArray = (patterns: string[]) => `ARRAY[${patterns.map(sqlString).join(", ")}]::text[]`;

/** titleIsEntryLevel() as a SQL boolean over one column. Constants only. */
export function sqlTitleIsEntryLevel(titleColumn: string): string {
  const t = sqlSearchTitle(titleColumn);
  return `(${t} LIKE ANY (${likeArray(ENTRY_LIKES)}) AND NOT (${t} LIKE ANY (${likeArray(SENIOR_LIKES)})))`;
}

/** isParaEmpezar() as a SQL boolean over two columns. Constants only. */
export function sqlParaEmpezar(titleColumn: string, descriptionColumn: string): string {
  return `(${sqlTitleIsEntryLevel(titleColumn)} OR ${sqlSinExperiencia(titleColumn, descriptionColumn)})`;
}
