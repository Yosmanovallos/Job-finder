import type { QualityPair } from "../types.js";

export type CleanCase = QualityPair;

/** Un caso escrito a mano, en una sola llamada: así se lee el CV completo y no su armazón. */
export function clean(
  id: string, family: QualityPair["family"], fit: QualityPair["fit"], cv: string, title: string, company: string, jobLang: "es" | "en", text: string,
  terms: [term: string, any: string[], src: string][], traps: string[], keep: string[]
): CleanCase {
  return { id, split: "dev", family, fit, cvId: `limpio-${id}`, cv, job: { title, company, text }, jobLang, terms: terms.map(([term, any, src]) => ({ term, any, src })), traps, keep };
}
