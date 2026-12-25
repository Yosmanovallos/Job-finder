import type { TailoredCv } from "../../cv-tailor/schema.js";

// Un CV se describe una sola vez como bloques. De esos bloques salen el PDF,
// el DOCX y la vista en pantalla, así que los tres dicen lo mismo y en el
// mismo orden. Una plantilla solo decide estructura, medidas y letra.

export type Family = "inter" | "source-serif-4" | "ibm-plex-sans-condensed" | "archivo" | "space-grotesk";

export interface Run {
  t: string;
  bold?: boolean;
  color?: string;
  /** Letra de los títulos de la plantilla. */
  head?: boolean;
  size?: number;
}

export interface Block {
  tag: "H1" | "H2" | "H3" | "P" | "LI";
  runs: Run[];
  size: number;
  /** Título a la izquierda, en su propia columna. */
  gutter?: Run[];
  align?: "center";
  color?: string;
  lead?: number;
  before?: number;
  after?: number;
  indent?: number;
  bullet?: string;
  rule?: { side: "above" | "below"; color: string; width: number };
  /** No se separa del bloque siguiente al cambiar de página. */
  keep?: boolean;
  /** Punto de la línea de tiempo. */
  dot?: boolean;
  /** Pieza del CV a la que pertenece («b0.2», «headline»…), para mostrar su origen y editarla. */
  id?: string;
}

export type Node = Block | { band: Block[]; fill: string; pad: number } | { rail: Block[]; color: string };

export interface Sheet {
  /** Puntos; tamaño carta. */
  margin: { x: number; top: number; bottom: number };
  body: Family;
  head: Family;
  /** Letra equivalente que Word y Google Docs ya tienen. */
  word: { body: string; head: string };
  ink: string;
  nodes: Node[];
}

export const PAGE = { width: 612, height: 792 };

export const LABELS = {
  es: { summary: "Perfil", strengths: "Experiencia clave para el cargo", key: "Lo clave", experience: "Experiencia", projects: "Proyectos", education: "Educación", credentials: "Cursos y certificaciones", skills: "Habilidades", languages: "Idiomas", extra: "Información adicional", highlights: "Logros", more: "Más experiencia", training: "Formación", courses: "Cursos" },
  en: { summary: "Summary", strengths: "Relevant experience for this role", key: "Key match", experience: "Experience", projects: "Projects", education: "Education", credentials: "Courses and certifications", skills: "Skills", languages: "Languages", extra: "Additional information", highlights: "Key results", more: "Other experience", training: "Training", courses: "Certificates" }
};

/** Cada texto del CV con su identificador, igual al que usa el motor en `trace`. */
export interface Piece {
  id: string;
  text: string;
}
export interface JobView {
  id: string;
  kind: "job" | "project";
  role: Piece;
  company: string;
  city: string;
  dates: string;
  bullets: Piece[];
}
export interface CvView {
  lang: "es" | "en";
  name: string;
  contact: string[];
  headline: Piece;
  summary: string;
  strengths: { id: string; text: string; where: string }[];
  jobs: JobView[];
  projects: JobView[];
  education: { id: string; name: string; place: string; date: string; detail: string }[];
  credentials: { id: string; name: string; place: string; date: string }[];
  skills: string[];
  languages: string[];
  extra: string[];
}

export function viewOf(cv: TailoredCv): CvView {
  const all = cv.experience.map((e, i): JobView => ({
    id: `j${i}`, kind: e.kind ?? "job", role: { id: `r${i}`, text: e.role || e.company }, company: e.role ? e.company : "", city: e.city, dates: e.dates,
    bullets: e.bullets.map((text, n) => ({ id: `b${i}.${n}`, text })).filter((b) => b.text.trim())
  }));
  return {
    lang: cv.lang, name: cv.name, contact: cv.contact, headline: { id: "headline", text: cv.headline }, summary: cv.summary,
    strengths: (cv.strengths ?? []).map((x, i) => ({ id: `q${i}`, ...x })).filter((x) => x.text),
    jobs: all.filter((j) => j.kind === "job"), projects: all.filter((j) => j.kind === "project"),
    education: cv.education.map((e, i) => ({ id: `e${i}`, name: e.name, place: e.place, date: e.date, detail: e.detail ?? "" })),
    credentials: cv.credentials.map((e, i) => ({ id: `c${i}`, ...e })),
    skills: cv.skills, languages: cv.languages, extra: cv.extra ?? []
  };
}

export const join = (parts: string[], by: string) => parts.map((p) => p.trim()).filter(Boolean).join(by);
export const plain = (runs: Run[]) => runs.map((r) => r.t).join("");
