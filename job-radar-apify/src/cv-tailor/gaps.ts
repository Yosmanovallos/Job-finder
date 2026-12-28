import { sameWord } from "./evidence.js";
import type { SourceLine } from "./source.js";
import type { Lang, TailoredCv } from "./schema.js";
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
  [/\bnativ\w*/, 6], [/\b(?:fluid\w*|fluent|bilingu\w*|bilingual|avanzad\w*|advanced)\b/, 5], [/\bprofessional\b/, 4], [/\b(?:intermedi\w*|intermediate)\b/, 3], [/\b(?:basic\w*)\b/, 2]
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
    const level = !asked ? "" : /^[abc][12]$/.test(asked.said) ? asked.said.toUpperCase() : asked.said === "basico" ? "básico" : asked.said;
    const label = jobLang === "en" && level && !/\d/.test(level) ? `${level} ${en}` : [jobLang === "en" ? en : es, level].filter(Boolean).join(" ");
    // La vacante ya viene en ese idioma o lo nombra de paso: sin nivel ni mención en el CV no se acusa nada.
    if (!line) return asked ? [{ term: label, state: "missing", quote: "", line: 0, name: re }] : [];
    const quote = line.text.length > 70 ? (line.text.split(/[,;.|]\s*/).find((p) => re.test(norm(p))) ?? line.text) : line.text;
    // «Inglés lectura intermedia» no es «inglés intermedio».
    const onlyReads = /\b(?:lectura|reading|lee|leo)\b/.test(norm(quote)) && !/\b(?:conversa|habla|escri|oral|speak|writ)/.test(norm(quote)) && !/\b(?:lectura|reading)\b/.test(norm(job));
    const state = !asked ? "covered" : own && own.level >= asked.level && !onlyReads ? "covered" : "near";
    return [{ term: label, state, quote, line: line.id, name: re }];
  });
}

const TRAITS = /\b(?:responsab\w+|honest\w+|puntual\w*|proactiv\w+|dinamic\w+|amable\w*|rapid[oa]|actitud|liderazgo|empatia|comprometid\w+|trabajo en equipo|me caracterizo|me gusta|me adapto|bajo presion|salir adelante|ganas|i like|liking|recien graduad\w+|busco|seek|buscando|seeking|references?|referencias?)\b/;
export const isTrait = (text: string) => TRAITS.test(norm(text));
/** Etiquetas de formulario y países: no son información que se pierda. */
const LABEL = /^(?:ciudad|fechas?|tiempo|funciones|cargo|empresa|idiomas?|estudios?|telefono|correo|colombia|venezuela|antioquia|valle del cauca|cundinamarca|norte de santander|santander|remote|remoto|(?:ingles|english|espanol|spanish)(?: [abc][12])?)$/;

/**
 * Cada parte de cada línea que el CV nuevo no cuenta en ninguna sección.
 * `clean` trae la línea ya corregida o traducida: con esa se compara.
 */
const LIST = "§ ";
const COUNT = /^(?:contar|conte|conteos?|cuento|contando|contaba)$/;
export function untold(lines: SourceLine[], clean: Map<number, string>, cv: string, heading: RegExp, traits = false, whole = false): { line: number; text: string }[] {
  // Se mira frase por frase: tres palabras sueltas en tres sitios no cuentan una tarea.
  // «AWS Lambda» en la lista de habilidades no cuenta «Deployed services on AWS Lambda»: de la lista se pide casi toda la frase.
  // Con «whole», la línea que nadie citó: «Subo las guías a Google Classroom» no queda dicha porque Google Classroom esté en la lista.
  const units = cv.split(/\n|(?<=[.;])\s+/).map((u) => ({ words: contentWords(u), enough: u.startsWith(LIST) ? 0.7 : 0.5 })).filter((u) => u.words.length && !(whole && u.enough === 0.7));
  const figures = new Set(numbersIn(cv));
  return lines.flatMap((l) => {
    // Quedó tal cual en su idioma: está contada.
    if (norm(cv).includes(norm(l.text).replace(/^[^a-z0-9]+|[^a-z0-9)]+$/g, ""))) return [];
    if (heading.test(norm(l.text)) && !/:\s*\S/.test(l.text)) return [];
    const own = clean.get(l.id) ?? l.text;
    const parts = own.split(/[.;•|]\s+|,\s+(?![^(]*\))|\s+(?:y|e|and)\s+(?![^(]*\))|:\s+/).map((p) => p.replace(/^[\s*•·–—-]+|[\s.;,]+$/g, "")).filter(Boolean);
    const lost = parts.filter((p) => {
      // «Con ganas de trabajar», «amable»: una cualidad quedó dicha solo si está su palabra.
      const trait = traits ? TRAITS.exec(norm(p))?.[0] : undefined;
      if (trait) return !norm(cv).includes(trait);
      const words = contentWords(p).filter((w) => !/^(?:ano|anos|years?|mes|meses|cargo|empresa|vigente|current)$/.test(w));
      if (!words.length || !/\p{L}/u.test(p) || LABEL.test(norm(p).replace(/:$/, "")) || (heading.test(norm(p)) && words.length < 2) || /^(?:\p{L}+ )?(?:19|20)\d\d$/u.test(p)) return false;
      const here = (unit: string[]) => words.filter((w) => (/^\d/.test(w) ? numbersIn(w).every((n) => figures.has(n)) : unit.some((x) => sameWord(w, x) || (COUNT.test(w) && COUNT.test(x))))).length;
      // Dicho con otras palabras cuenta como dicho; que falte la mitad o más, no.
      return !units.some((u) => here(u.words) / words.length >= (whole ? 0.75 : u.enough));
    });
    if (!lost.length) return [];
    // Si falta toda la línea, se muestra completa: en pedazos no se entiende.
    return lost.length === parts.length ? [{ line: l.id, text: l.text.replace(/^[\s*•·–—-]+/, "") }] : lost.map((text) => ({ line: l.id, text }));
  });
}

/** El CV nuevo como frases: el cargo, su empresa y sus fechas se leen juntos. */
export const phrasesOf = (cv: TailoredCv): string =>
  [cv.headline, cv.summary, ...cv.contact, ...cv.skills.map((s) => `${LIST}${s}`), `${LIST}${cv.skills.join(" ")}`, ...cv.languages, ...(cv.extra ?? []),
    ...cv.experience.flatMap((e) => [[e.role, e.company, e.city, e.dates].join(" "), ...e.bullets]),
    ...cv.education.map((e) => [e.name, e.place, e.date, e.detail].join(" ")), ...cv.credentials.map((e) => [e.name, e.place, e.date].join(" "))].join("\n");
