import { lostFrequencies, lostNumbers, sameWord } from "./evidence.js";
import { HEADING } from "./headings.js";
import type { Trace } from "./pipeline.js";
import type { Lang } from "./schema.js";
import { contentWords, norm, similarity } from "./text.js";
import { withoutPlace } from "./tidy.js";
import { lostActions, lostItems } from "./verbs.js";

// Lo que la persona ya escribió bien no se cambia por cambiarlo. En la prueba final
// del 2026-12-28 la mitad de las derrotas fueron por frases suyas, claras y ciertas,
// que salieron dañadas o con los tiempos mezclados. Aquí se decide, tarea por tarea,
// si la otra forma de decirla de verdad no pierde ni daña nada; si hay duda, queda la suya.

const words = (t: string) => t.toLowerCase().normalize("NFC").match(/\p{L}+/gu) ?? [];
const PRESENT = /^(?:hago|tengo|pongo|doy|soy|voy|digo|traigo|mantengo|\p{L}{2,}o)$/u;
const PAST = /^(?:hice|tuve|puse|fui|di|dije|traje|mantuve|obtuve|estuve|\p{L}{2,}[éí])$/u;

/**
 * «Digitación y archivé contable», «Recibo pagos y cuadre el dinero», «Added caching and fix queries»: la frase cambió de voz a la mitad.
 * Se mira solo lo que la persona no escribió así.
 */
export function brokenVoice(text: string, own: string, lang: Lang, timeOf: (t: string) => string): boolean {
  const said = new Set(words(own));
  // El tiempo lo da el primer verbo: «Added caching and fix queries» empieza en pasado aunque adentro cambie.
  const lead = USED_TO.test(text) ? "then" : timeOf(text.split(/\s+/).slice(0, 2).join(" "));
  const joined = [...text.matchAll(/(?:,| y| e| and|;) (?:(?:l[oae]s?|les?|me|se|then) )?(\p{L}+)/giu)].map((m) => m[1].toLowerCase()).filter((w) => !said.has(w));
  // «RabbitMQ workers» → «RabbitMQ message queues workers»: la palabra de la vacante, metida a la fuerza.
  if (lang === "en" && [...text.toLowerCase().matchAll(/\b([a-z]{4,}[^s\W]s) ([a-z]{4,}s)\b/g)].some(([, a, b]) => !said.has(a) && said.has(b))) return true;
  if (lang === "en") return joined.some((w) => { const t = timeOf(`${w} it`); return t !== "" && lead !== "" && t !== lead; });
  const fresh = words(text).slice(1).filter((w) => !said.has(w));
  // Un verbo conjugado que la persona no escribió, en una frase que no empieza con verbo o que va en otro tiempo.
  if (fresh.some((w) => PAST.test(w)) && lead !== "then") return true;
  if (joined.some((w) => PRESENT.test(w) && timeOf(`${w} la`) === "now") && lead !== "now") return true;
  // «cuadro» → «cuadre»: la misma palabra con otra terminación, en medio de la frase.
  return joined.some((w) => !PAST.test(w) && !PRESENT.test(w) && [...said].some((x) => x !== w && x.length > 4 && x.length === w.length && x.slice(0, -1) === w.slice(0, -1) && !/^[aeo]s?$/.test(w.slice(-1) + x.slice(-1))));
}

export interface Wording {
  lang: Lang;
  /** La línea de la persona, bien escrita. */
  own: (id: number) => string;
  /** La línea sin tocar y la corregida, para comparar. */
  both: (id: number) => string;
  /** Otras formas de esa línea que ya pasaron las dos revisiones, y los términos comprobados que se apoyan en ella. */
  forms: (id: number) => string[];
  termsOf: (ids: number[]) => string[];
  /** Todo lo que pide la vacante y quedó comprobado en alguna línea. */
  known?: string[];
  timeOf: (t: string) => "now" | "then" | "";
  /** La línea contada en pasado, para un trabajo que ya terminó. */
  past?: (t: string) => string;
  /** Vacío si la frase cuenta lo mismo. */
  strays: (b: Trace) => string;
}

/** «Preparaba», «hacía», «era»: así se cuenta lo de todos los días en un trabajo que ya terminó. */
export const USED_TO = /^(?:\p{L}+(?:aba|ía)|era|iba|veía)(?!\p{L})/iu;

/** ¿La forma adaptada cuenta exactamente lo mismo y suena entera? `current` dice si es el trabajo de hoy. */
export function sound(b: Trace, w: Wording, current?: boolean): boolean {
  const ids = [...new Set(b.from.map((f) => f.line))];
  const own = ids.map(w.own).join("\n");
  if (!ids.length || !own.trim() || w.strays(b)) return false;
  // En un renglón unido, cada pedazo aporta lo suyo: se mira que no falte nada de ninguno.
  if (lostNumbers(b.text, own).length || lostFrequencies(b.text, own).length || lostActions(b.text, own).length || lostItems(b.text, own).length) return false;
  // Dos o más palabras de peso que ya no están: algo se perdió, aunque ninguna lista lo nombre.
  const said = contentWords(b.text);
  const gone = contentWords(own).slice(1).filter((x) => !/^(?:mes|semana|dia|ano|month|week|day|year|cada|every)s?$/.test(x) && !said.some((y) => sameWord(y, x) || y.slice(0, 4) === x.slice(0, 4) || (/^\p{L}+[aei]r(?:l[oae]s?|se)?$/u.test(x) && y.slice(0, 3) === x.slice(0, 3))));
  if (gone.length > 1) return false;
  // «Por mil días de ventilador»: la medida de una tasa se copia entera.
  if ((norm(own).match(/\bpor (?:cada )?(?:mil|cien|\d+) [a-z]+(?: de [a-z]+)?/g) ?? []).some((x) => !norm(b.text).includes(x))) return false;
  // «Le mando al dueño un resumen» sin «al dueño»: a quién se le entrega también es del dato.
  if ((norm(own).match(/^\W*les? [a-z]+ (?:al?|a la) ([a-z]+)/)?.slice(1) ?? []).some((x) => !norm(b.text).includes(x))) return false;
  // «Programas de crónicos» → «ejecuté programas»: ese verbo de peso no lo dijo.
  if ([...norm(b.text).matchAll(/\b(ejecut|implement|lider|dirig|gestion|execut|implement)[a-z]*/g)].some((m) => !norm(own).includes(m[1]))) return false;
  const [mine, theirs] = [w.timeOf(own.split("\n")[0]), USED_TO.test(b.text) ? "then" : w.timeOf(b.text)];
  const dated = /\b(?:19|20)\d\d\b/.test(own);
  // En un trabajo que ya terminó, «manejo» puede contarse como «manejaba»; en el de hoy, lo que hace no pasa a «manejé», ni al revés.
  if (mine && theirs !== mine && !(current === false && theirs === "then")) return false;
  if (!mine && theirs && current !== undefined && theirs !== (current ? "now" : "then") && !(current && dated)) return false;
  if (unprovenLabel(b.text, own, [...w.termsOf(ids), ...(w.known ?? [])])) return false;
  return !brokenVoice(b.text, own, w.lang, w.timeOf);
}

/** «Llevo la preparación de grupos: el promedio subió de 51 a 65» de quien solo escribió el promedio: lo de delante no lo dijo nadie ni quedó probado. */
export function unprovenLabel(text: string, own: string, terms: string[]): boolean {
  const [, label = "", rest = ""] = /^([^:.\d]{3,60}): (.+)$/su.exec(text) ?? [];
  if (!label || norm(own).includes(norm(label))) return false;
  const added = contentWords(label).slice(/^\p{L}+(?:o|é|í|aba|ía|ed)(?= )/u.test(label) ? 1 : 0).filter((x) => !contentWords(own).some((y) => sameWord(x, y)));
  return added.length > 0 && contentWords(rest).length > 2 && !added.every((x) => terms.some((t) => contentWords(t).some((y) => sameWord(x, y))));
}

/** «react» de la persona y «React» en la otra forma: vale la mayúscula del nombre. */
export function cased(own: string, other: string): string {
  const names = new Map([...other.matchAll(/(?<=\S\s)\S*\p{Lu}\S*/gu)].map((m) => m[0].replace(/^[^\p{L}]+|[^\p{L}\d+#]+$/gu, "")).filter((x) => x.length > 1).map((x) => [x.toLowerCase(), x]));
  return own.replace(/(?<=\s)\p{Ll}[\p{Ll}\d.+#]*(?=[\s,;.)]|$)/gu, (w) => names.get(w.replace(/\.$/, "")) ?? w);
}

/** Con esto o menos, un CV no se ve «casi igual» al original. */
const ALIKE = 0.84;

/**
 * Tarea por tarea: la forma adaptada si está entera; si no, otra forma que ya pasó las revisiones; y si ninguna sirve, la línea de la persona.
 * Un trabajo no queda con unas tareas en verbo y otras en sustantivo cuando hay cómo evitarlo.
 */
export function chooseWording(jobs: Trace[][], w: Wording, current: boolean[] = [], extra: number[] = []): Trace[][] {
  const near = (text: string, from: { line: number }[]) => Math.max(0, ...from.map((f) => similarity(text, w.both(f.line).split("\n")[0])));
  type Pick = { now: Trace; more: Trace[] };
  const picks = jobs.map((list, at) => {
    const used = new Set<number>();
    return list.flatMap((b): Pick[] => {
      const ids = [...new Set(b.from.map((f) => f.line))].filter((id) => !used.has(id));
      ids.forEach((id) => used.add(id));
      // Un renglón que se unió al de encima para entenderse sigue unido, y una forma entera no se toca.
      const good = b.how === "adapted" && sound(b, w, current[at]);
      if (b.from.length > 1 && (b.how !== "adapted" || good)) return [{ now: b, more: [] }];
      return ids.map((id, n): Pick => {
        const from = b.from.filter((f) => f.line === id);
        const says = (t: string) => w.termsOf([id]).filter((x) => norm(t).includes(norm(x)));
        const base = { ...b, id: n ? `${b.id}.${n}` : b.id, from };
        const line = cased(current[at] === false && w.past ? w.past(w.own(id)) : w.own(id), b.text);
        const own: Trace = { ...base, text: line, terms: says(line), how: "original" };
        const made = [...new Set([...(b.from.length === 1 && b.how === "adapted" ? [b.text] : []), ...w.forms(id)])]
          .map((t) => (current[at] === false && w.past ? w.past(t) : t))
          .map((t): Trace => ({ ...base, text: t, terms: says(t), how: "adapted" }))
          .filter((t) => norm(t.text) !== norm(own.text) && sound(t, w, current[at]) && (b.how === "adapted" || !w.timeOf(b.text) || w.timeOf(t.text) === w.timeOf(b.text)))
          .sort((x, y) => y.terms.length - x.terms.length || near(x.text, from) - near(y.text, from));
        if (good) return { now: b, more: made.filter((t) => t.text !== b.text) };
        // Lo que ya iba con sus palabras viene además con los tiempos y las mayúsculas puestos.
        if (b.how !== "adapted") return { now: b, more: made };
        return made.length ? { now: made[0], more: made.slice(1) } : { now: own, more: [] };
      });
    });
  });
  for (const list of picks) {
    const nouns = list.filter((x) => !w.timeOf(x.now.text) && !USED_TO.test(x.now.text));
    if (nouns.length && nouns.length < list.length) for (const x of nouns) { const verb = x.more.find((t) => w.timeOf(t.text)); if (verb) x.now = verb; }
  }
  const alike = () => { const all = [...picks.flat().map((x) => near(x.now.text, x.now.from)), ...extra]; return all.length ? all.reduce((a, b) => a + b, 0) / all.length : 0; };
  const spare = picks.flat().filter((x) => x.now.how === "original" && x.more.length).sort((a, b) => near(a.more[0].text, a.more[0].from) - near(b.more[0].text, b.more[0].from));
  for (const x of spare) {
    if (alike() <= ALIKE) break;
    x.now = x.more[0];
  }
  return picks.map((list) => list.map((x) => x.now));
}

const EMPTY = /\b(?:proactiv\w+|dinamic\w+|dynamic|apasionad\w+|passionate|busco|buscando|en busca de|seeking|looking for|oportunidad|opportunity|salir adelante|ganas de|me caracterizo)\b/;

/**
 * El perfil que la persona ya escribió, entero y en su orden, con sus años de primero. Nadie la presenta con más verdad.
 * Vacío si no escribió uno, o si lo que hay no la presenta.
 */
export function ownProfile(about: { id: number; text: string }[], isTrait: (t: string) => boolean): { text: string; src: number[] }[] {
  const said = about.map((l) => ({ id: l.id, text: l.text.replace(/^\s*(?:perfil(?: profesional)?|resumen|summary|profile|about me|sobre m[ií])\s*:\s*/iu, "").trim() })).filter((l) => l.text && !HEADING.test(norm(l.text)));
  const parts: { text: string; src: number[] }[] = [];
  for (const l of said) {
    const last = parts[parts.length - 1];
    // «…puntual» / «honesta»: pedazos de una misma frase.
    if (last && /^\p{Ll}/u.test(l.text) && !/[.!?]$/.test(last.text)) { last.text = `${last.text.replace(/,$/, "")}, ${l.text}`; last.src.push(l.id); }
    else parts.push({ text: l.text.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), src: [l.id] });
  }
  for (const p of parts) p.text = p.text.split(/(?<=\p{L}{3}[.!?]) (?=\p{Lu})/u).filter((t) => withoutPlace(t) === t).join(" ");
  const tells = parts.filter((p) => !(EMPTY.test(norm(p.text)) && !/\d/.test(p.text)) && !(isTrait(p.text) && contentWords(p.text).length < 6 && !/\d/.test(p.text)) && contentWords(p.text).length >= 2);
  const years = tells.findIndex((p) => /\b\d{1,2}\+? (?:anos|years)\b/.test(norm(p.text)));
  if (years > 0) tells.unshift(...tells.splice(years, 1));
  while (tells.length > 1 && tells.reduce((n, p) => n + p.text.length, 0) > 480) tells.pop();
  return tells.reduce((n, p) => n + p.text.length, 0) >= 40 ? tells : [];
}
