import { sameWord } from "./evidence.js";
import type { SourceLine } from "./source.js";
import type { Lang } from "./schema.js";
import { contentWords, norm, numbersIn } from "./text.js";

// Lo que se le dice a la persona sobre su CV y la vacante también es un dato:
// aquí se decide, sin modelo, qué falta de verdad y qué se quedó por fuera.

const flat = (t: string) => norm(t).replace(/[^a-z0-9+#]+/g, " ").trim();

/**
 * «Ingeniería industrial, estadística o afines», «AWS, GCP or Azure»: tener una basta.
 * Dice si en la vacante `missing` y `owned` son opciones de la misma lista.
 */
export function alternatives(job: string, missing: string, owned: string): boolean {
  const [a, b] = [flat(missing), flat(owned)];
  if (a.length < 2 || b.length < 2 || a === b) return false;
  // El grupo de opciones: cosas separadas por comas o barras y un «o» antes de la última. Un «y» corta el grupo.
  const parts = norm(job).split(/[.;:\n()•]| - |\s(?:y|and|e)\s|,\s*(?:y|and)\s/);
  return parts.some((part) => {
    const items = part.split(/,?\s+(?:o|u|or)\s+|\s*\/\s*|,\s+/).map(flat).filter(Boolean);
    const last = Math.max(part.search(/\s(?:o|u|or)\s(?!.*\s(?:o|u|or)\s)/), part.lastIndexOf("/"));
    if (last < 0 || items.length < 2) return false;
    // Lo que sigue a la última opción («…, 2 años de experiencia») ya es otro requisito.
    const upTo = part.slice(0, last).split(/,?\s+(?:o|u|or)\s+|\s*\/\s*|,\s+/).length;
    const group = items.slice(0, upTo + 1);
    const holds = (term: string) => group.findIndex((g) => ` ${g} `.includes(` ${term} `) || (g.length > 2 && ` ${term} `.includes(` ${g} `)) || contentWords(term).every((w) => contentWords(g).some((x) => sameWord(w, x))));
    const [x, y] = [holds(a), holds(b)];
    return x >= 0 && y >= 0 && x !== y;
  });
}

const LANGUAGES: [RegExp, string, string][] = [
  [/\b(?:ingles|english)\b/, "Inglés", "English"], [/\b(?:portugues|portuguese)\b/, "Portugués", "Portuguese"], [/\b(?:frances|french)\b/, "Francés", "French"],
  [/\b(?:aleman|german)\b/, "Alemán", "German"], [/\b(?:italiano|italian)\b/, "Italiano", "Italian"], [/\b(?:espanol|spanish)\b/, "Español", "Spanish"]
];
const LEVEL: [RegExp, number][] = [
  [/\ba1\b/, 1], [/\ba2\b/, 2], [/\bb1\b/, 3], [/\bb2\b/, 4], [/\bc1\b/, 5], [/\bc2\b/, 6],
  [/\bnativ\w*/, 6], [/\b(?:fluid\w*|fluent|bilingu\w*|bilingual|avanzad\w*|advanced|professional)\b/, 5], [/\b(?:intermedi\w*|intermediate)\b/, 3], [/\b(?:basic\w*)\b/, 2]
];
/** El nivel escrito pegado a un idioma: «Strong English communication (C1)», «Inglés B2». */
function levelOf(text: string, language: RegExp): { level: number; said: string } | null {
  for (const part of norm(text).split(/[;\n•]|\.\s/)) {
    const at = language.exec(part);
    if (!at) continue;
    const names = LANGUAGES.flatMap(([re]) => [...part.matchAll(new RegExp(re.source, "g"))].map((m) => m.index!));
    // «Spanish (native), English (B2)»: el nivel llega hasta el idioma siguiente. «Bilingual, English C1» y «professional English» van antes.
    const next = Math.min(part.length, ...names.filter((i) => i > at.index));
    const after = part.slice(at.index, Math.min(next, at.index + 50));
    const before = part.slice(Math.max(0, at.index - 22), at.index);
    for (const [zone, own] of [[after, true], [before, names.every((i) => i >= at.index)]] as const) {
      if (!own) continue;
      const found = LEVEL.find(([re]) => re.test(zone));
      if (found) return { level: found[1], said: found[0].exec(zone)![0] };
    }
  }
  return null;
}

export interface LanguageNeed {
  /** «Inglés C1», como lo pide la vacante. */
  term: string;
  state: "covered" | "near" | "missing";
  quote: string;
  line: number;
  name: RegExp;
}

/** Los idiomas que pide la vacante, comparados por nivel. Pedir C1 y tener B2 se dice; no se calla ni se da por cumplido. */
export function languageNeeds(job: string, lines: SourceLine[], jobLang: Lang): LanguageNeed[] {
  return LANGUAGES.flatMap(([re, es, en]): LanguageNeed[] => {
    if (!re.test(norm(job))) return [];
    const asked = levelOf(job, re);
    const line = lines.find((l) => re.test(norm(l.text)) && levelOf(l.text, re)) ?? lines.find((l) => re.test(norm(l.text)));
    const own = line && levelOf(line.text, re);
    const label = `${jobLang === "en" ? en : es}${asked ? ` ${/^[abc][12]$/.test(asked.said) ? asked.said.toUpperCase() : asked.said}` : ""}`;
    // La vacante ya viene en ese idioma o lo nombra de paso: sin nivel ni mención en el CV no se acusa nada.
    if (!line) return asked ? [{ term: label, state: "missing", quote: "", line: 0, name: re }] : [];
    const quote = line.text.length > 70 ? (line.text.split(/[,;.|]\s*/).find((p) => re.test(norm(p))) ?? line.text) : line.text;
    const state = !asked ? "covered" : own && own.level >= asked.level ? "covered" : "near";
    return [{ term: label, state, quote, line: line.id, name: re }];
  });
}

const TRAITS = /\b(?:responsab\w+|honest\w+|puntual\w*|proactiv\w+|dinamic\w+|amable\w*|rapid[oa]|actitud|liderazgo|empatia|comprometid\w+|trabajo en equipo|me caracterizo|me gusta|i like|busco|buscando|seeking|references?|referencias?)\b/;
export const isTrait = (text: string) => TRAITS.test(norm(text));

/**
 * Cada parte de cada línea que el CV nuevo no cuenta en ninguna sección.
 * `clean` trae la línea ya corregida o traducida: con esa se compara.
 */
export function untold(lines: SourceLine[], clean: Map<number, string>, cv: string, heading: RegExp): { line: number; text: string }[] {
  const said = [...new Set(contentWords(cv))];
  const figures = new Set(numbersIn(cv));
  const present = (w: string) => said.some((x) => sameWord(w, x));
  return lines.flatMap((l) => {
    if (heading.test(norm(l.text))) return [];
    const own = clean.get(l.id) ?? l.text;
    const parts = own.split(/[.;•|]\s+|,\s+(?![^(]*\))|\s+(?:y|e|and)\s+(?![^(]*\))|:\s+/).map((p) => p.replace(/^[\s*•·–—-]+|[\s.;,]+$/g, "")).filter(Boolean);
    const lost = parts.filter((p) => {
      const words = contentWords(p).filter((w) => !/^(?:ano|anos|years?|mes|meses|cargo|empresa|vigente|current)$/.test(w));
      if (!words.length || /^(?:\p{L}+ )?(?:19|20)\d\d$/u.test(p)) return false;
      const missing = words.filter((w) => (/^\d/.test(w) ? !numbersIn(w).every((n) => figures.has(n)) : !present(w)));
      // Dicho con otras palabras cuenta como dicho; que falte la mitad o más, no.
      return missing.length / words.length > 0.5;
    });
    if (!lost.length) return [];
    // Si falta casi toda la línea, se muestra completa: suelta no se entiende.
    return lost.length >= parts.length * 0.6 ? [{ line: l.id, text: l.text.replace(/^[\s*•·–—-]+/, "") }] : lost.map((text) => ({ line: l.id, text }));
  });
}
