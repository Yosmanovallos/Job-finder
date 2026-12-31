import { readCv } from "../../cv-tailor/source.js";
import { countLetters } from "./cv-file-types.ts";

/**
 * Señales de que el archivo se leyó mal, todas aquí para poder ajustarlas. Los
 * límites salieron de 101 archivos inventados y 543 reales (26-27 dic 2026): ven
 * 13 de 35 malas lecturas, sin falsas alarmas en 47 buenas. No usar columnas
 * mezcladas ni falta de fechas o de título: avisaban de más.
 */
export const DOUBTS: Record<string, (lines: string[], text: string, pages: number | null, kind: string) => boolean> = {
  "letras separadas": (lines) => lines.filter((l) => /^\p{L}(?: +\p{L}){3,}$/u.test(l)).length >= 3,
  "tildes sueltas": (_, text) => (text.match(/[´`¨˜]\s?\p{L}/gu) ?? []).length >= 3,
  "viñetas sin texto": (lines) => lines.filter((l) => /^[•·●▪■◦○‣►▶➢➤✓✔*–—-]$/u.test(l)).length >= 3,
  "renglones cortados": (lines) => lines.length >= 12 && lines.filter((l, i) => i > 0 && /^\p{Ll}/u.test(l) && !/[.;:]$/.test(lines[i - 1])).length > lines.length * 0.15 && lines.filter((l) => /^[^\p{L}]*\p{Ll}/u.test(l)).length < lines.length * 0.5,
  // En Word lo disparan las tablas.
  "una palabra por renglón": (lines, _, __, kind) => kind === "pdf" && lines.length >= 12 && lines.filter((l) => !/\s/.test(l)).length > lines.length * 0.4,
  "casi sin letras": (_, text, pages) => Boolean(pages) && countLetters(text) < 250 * pages!
};

export interface Reading {
  name: string;
  email: string;
  phone: string;
  /** Por qué conviene mirar el texto; vacío si se leyó bien. */
  doubt: string;
}

/** Lo que la persona puede comprobar de un vistazo antes de gastar un CV. */
export function readingOf(text: string, pages: number | null, kind = "pdf"): Reading {
  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const { name, email, phone } = readCv(text);
  return { name, email, phone, doubt: Object.keys(DOUBTS).find((k) => DOUBTS[k](lines, text, pages, kind)) ?? "" };
}
