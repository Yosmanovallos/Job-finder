import { standing } from "./checks.js";
import { sameWord } from "./evidence.js";
import { levelNote } from "./said.js";
import type { SourceLine } from "./source.js";
import { contentWords, detectLanguage, norm } from "./text.js";
import { sound } from "./tidy.js";

// Lo que se le dice a la persona sobre su propio CV también tiene que ser cierto. En la prueba final del 2026-12-28,
// 9 de 30 informes decían «no lo vi» o «no lo dice así» de algo que su CV decía, a veces con otra ortografía,
// y 9 vacantes pedían cosas que no salían en ninguna lista.

const NEUTRAL_NOTE = "Tu CV habla de esto. Mira si es justo lo que piden.";
const FILLER = /^(?:experiencia|experience|manej\w*|conocimient\w*|knowledge|dominio|uso|cont\w{2,5}|ten\w{2,5}|disponibilidad|minim\w*|deseable|preferible\w*|valora|atender|atencion|realizar|cumplir|contar|demostrable|certificad[oa]|strong|solid|foundation|least|years?|anos?|role|cargo|rol|similar\w*|proficien\w*|familiar\w*|vigente)$/;
const same = (a: string, b: string) => sameWord(a, b) || (a.length > 3 && sound(a) === sound(b));
const wordsOf = (t: string) => norm(t).match(/[a-z0-9+#%]+/g) ?? [];

/** «Excel avanzado» con «excel avansado», «PPT vigente» con «Permiso (PPT) vigente»: la cita ya dice todo lo que piden. */
export function proves(near: { term: string; quote: string; note?: string }, lines: SourceLine[]): boolean {
  if (!near.quote || /venció/.test(near.note ?? "") || levelNote(near, lines) || standing(near.quote, near.term) !== "has") return false;
  if (/^[^a-z0-9]*(?:le )?(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(norm(near.quote))) return false;
  const asked = contentWords(near.term.replace(/\((?:deseable|obligatori[oa])\)/giu, "")).filter((w) => !FILLER.test(w));
  const said = contentWords(near.quote);
  // «Manejar caja» con «cuadré la caja»: una sola palabra en común no lo prueba, salvo que sea un nombre propio o una sigla.
const named = /(?<=.)\p{Lu}/u.test(near.term) || /^(?:excel|word|canva|figma|photoshop|autocad)$/.test(asked[0] ?? "");
  if (!asked.length || (asked.length === 1 && !named)) return false;
  if (!asked.every((w) => said.some((x) => same(w, x)))) return false;
  const figures = norm(near.term).match(/\d+/g) ?? [];
  const mine: string[] = norm(near.quote).match(/\d+/g) ?? [];
  if (!figures.every((n) => mine.includes(n))) return false;
  // Que esté vigente o el nivel también lo tiene que decir la cita.
  const terms = wordsOf(near.term);
  return ["vigente", "avanzado", "intermedio", "advanced", "intermediate"].filter((w) => terms.some((t) => sound(t) === sound(w))).every((w) => wordsOf(near.quote).some((t) => sound(t) === sound(w)));
}

const MONTH = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
const ENGLISH = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
/** «Vigente hasta noviembre de 2026» leído en diciembre de 2026: ya venció, aunque diga «vigente». Devuelve la fecha como la escribió la persona. */
export function lapsed(text: string, now: Date): string {
  const m = /(?:\b(?:hasta|vence|vencio|until|through|expires?|expired|valid thru)(?: el| en| on| in| de)*:? )(?:\d{1,2} (?:de )?)?(?:([a-z]{3,10})\.? (?:de |del )?|(\d{1,2})[/-])?((?:19|20)\d\d)\b/.exec(norm(text));
  if (!m) return "";
  const at = m[1] ? Math.max(MONTH.indexOf(m[1].slice(0, 3)), ENGLISH.indexOf(m[1].slice(0, 3))) : m[2] ? Number(m[2]) - 1 : 11;
  if (at < 0 || at > 11 || Number(m[3]) * 12 + at >= now.getFullYear() * 12 + now.getMonth()) return "";
  return m[1] ? `${m[1]} de ${m[3]}` : m[2] ? `${m[2]}/${m[3]}` : m[3];
}

/** La nota, si es cierta; si no, una que no afirma nada de más. */
export function trueNote(note: string, near: { term: string; quote: string }, lines: SourceLine[], translated: boolean, year: number): string {
  if (!note || /venció/.test(note)) return note;
  const all = lines.map((l) => l.text).join("\n");
  if (/sigue vigente/.test(note)) {
    const cited = lines.filter((l) => near.quote && norm(l.text).includes(norm(near.quote).slice(0, 25))).map((l) => l.text).join("\n") || near.quote;
    const until = [...norm(cited).matchAll(/\b20\d\d\b/g)].map((m) => Number(m[0]));
    return wordsOf(cited).some((w) => sound(w) === sound("vigente")) || until.some((y) => y > year) ? "Tu CV dice que está vigente. Ten a la mano el documento." : note;
  }
  const missed = [...note.matchAll(/«([^»]+)»/g)].map((m) => m[1]);
  if (/^No vi /.test(note) && missed.length) {
    const own = contentWords(all);
    const names = (t: string) => /^\p{Lu}[\p{Lu}\d]|\p{Ll}\p{Lu}/u.test(t);
    // En otro idioma, no ver la palabra no dice nada, salvo que sea una sigla o un programa.
    const gone = missed.filter((t) => (translated ? names(t) : true) && !/^(?:seg[uú]n|garantizando|cuando|mediante|para|strong.*)$/iu.test(t)
      && !contentWords(t).every((w) => own.some((x) => same(w, x) || (w.length > 2 && w.length < 6 && x.endsWith(w)))));
    return gone.length === missed.length ? note : gone.length ? `No vi ${gone.map((t) => `«${t}»`).join(" ni ")} en tu CV.` : NEUTRAL_NOTE;
  }
  if (/no cuenta un ejemplo claro/.test(note)) return /\d/.test(near.quote) || contentWords(near.quote).length > 5 ? NEUTRAL_NOTE : note;
  if (/no lo dice así/.test(note)) {
    const asked = contentWords(near.term).filter((w) => !FILLER.test(w));
    const said = contentWords(near.quote);
    return asked.length && asked.filter((w) => said.some((x) => same(w, x))).length >= asked.length / 2 ? NEUTRAL_NOTE : note;
  }
  return note;
}

const STARTS = /^(?:what we(?:.{0,3}re looking| look) for|(?:the|your) (?:role|job)|what you.{0,3}ll do|you.{0,3}ll\b|tareas|actividades|lo que haras|que haras|requisit|requerimient|requirement|qualification|perfil|buscamos|que buscamos|lo que buscamos|funciones|responsabilidad|responsibilit|what you|who you|about you|you (?:have|will|bring)|must|nice to have|bonus|deseable|preferred|formacion|experiencia|competencias|habilidades|skills|conocimientos)/;
const STOPS = /^(?:ofrecemos|se ofrece|what you.{0,3}(?:ll )?get|our process|the process|hiring process|presentarse|proceso de seleccion|que ofrecemos|beneficios|condiciones|salario|benefits|what we offer|we offer|perks|horario|lugar|ubicacion|contrato|sobre (?:la empresa|nosotros)|about us|about the company|como aplicar|how to apply|interesad|envi[ae]|postul|compensation|salary)/;
/**
 * Los renglones de la vacante que piden algo y que ninguna lista del informe recoge. Se muestran con las palabras de la vacante.
 * `own` es lo que la persona ya cumple sin que haya nada que comparar, como la ciudad donde vive.
 */
export function unheard(posting: string, listed: string[], own: string[] = []): string[] {
  // Con la lista en otro idioma no se puede saber qué renglón ya está.
  if (listed.length && !sameTongue(posting, listed.join("\n"))) return [];
  const known = contentWords(listed.join("\n"));
  const out: string[] = [];
  let asking = false;
  for (const raw of posting.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line) continue;
    const plain = norm(line).replace(/^[^a-z0-9¿]+/, "");
    const heading = line.length <= 60 && (/:$/.test(line) || !/[.;,]/.test(line)) && !/^[-•*·–]/.test(line);
    if (heading && (STARTS.test(plain) || STOPS.test(plain))) { asking = STARTS.test(plain); continue; }
    if (STOPS.test(plain)) { asking = false; continue; }
    if (!asking) continue;
    // «1 año de experiencia en máquina plana»: que la lista nombre la máquina no dice nada de los años.
    const years = /^[-•*·–\s]*((?:m[ií]nimo |al menos |at least )?\d{1,2}\+? (?:a[nñ]os?|years?) (?:de |of |en |in |como |as )[^.;]{4,110})/iu.exec(line)?.[1];
    if (years && !listed.some((t) => /\b(?:anos?|years?|meses|months)\b/.test(norm(t)))) { out.push(years.trim()); continue; }
    for (const part of line.replace(/^[-•*·–\d.)\s]+/, "").split(/(?<=\p{L}{3}[.;]) (?=\p{L})/u)) {
      const words = contentWords(part.replace(/^[^:]{3,30}: /, "")).filter((w) => !FILLER.test(w));
      if (words.length < 2 || part.length > 170 || STOPS.test(norm(part)) || own.some((o) => o && norm(part).includes(norm(o)))) continue;
      const told = words.filter((w) => known.some((x) => same(w, x))).length;
      if (told / words.length < 0.4) out.push(part.replace(/[.;]$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase()));
    }
  }
  return out;
}

/** Palabras que están en casi cualquier trabajo: compartirlas no dice nada. */
const COMMONPLACE = /^(?:client|equip|servici|product|personal|person|proces|inform|dat[oa]s?$|sistem|trabaj|gestion|area|empres|control|calidad|activid|sector|cargo|team|custom|servic|project|proyect|report|data$|manag|work|busines|compan|qualit|system|atencion|apoy|nivel|activ|plan|resultad|materi|registr|segui|question|pregunt)/;
/**
 * «Supervisar equipos de 20 a 30 asesores» y el CV dice «Coordino a 26 asesores»: decirle «tu CV no lo dice» es falso.
 * Si lo que piden nombra algo que la persona contó en un trabajo o en su resumen, se le muestra esa línea para que compare.
 */
export function alsoSaid(term: string, lines: SourceLine[]): (SourceLine & { whole: boolean }) | undefined {
  const things = contentWords(term).filter((w) => w.length >= 4 && !/\d/.test(w) && !FILLER.test(w) && !COMMONPLACE.test(w) && !/(?:ar|er|ir)$/.test(w) && !/^(?:lead|drive|build|support|identify|supervis|coordin|opportunit)/.test(w));
  if (!things.length) return undefined;
  // «Interferencias» no es «interventorías»: tienen que compartir casi toda la palabra.
  const leads = /\b(?:coordin|supervis|lider|dirig|lead|manag|jef[ea]|a cargo|encargad|capitan)/;
  if (/^(?:coordinar|supervisar|liderar|dirigir|lead|manage|supervise|coordinate) /.test(norm(term)) && /\b(?:equipo|personal|personas|team|staff|auxiliares|asesores|operarios)\b/.test(norm(term))) lines = lines.filter((l) => leads.test(norm(l.text)));
  const alike = (a: string, b: string) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return same(a, b) && i >= Math.min(a.length, b.length) * 0.7; };
  const hits = (l: SourceLine) => things.filter((w) => contentWords(l.text).some((x) => alike(w, x))).length;
  const best = [...lines].sort((a, b) => hits(b) - hits(a))[0];
  // «Plan ambiental de la obra» con «camino la obra»: la obra no es lo que piden. Tiene que estar lo primero que nombran.
  // «Mercancías peligrosas» con «entregaba mercancía» no es lo mismo; «catas y eventos» con las catas sí es una parte.
  const share = best ? hits(best) / things.length : 0;
  return best && (/ (?:y|e|o|and|or) |, /.test(term) ? share >= 0.5 : share > 0.5) && contentWords(best.text).some((x) => alike(things[0], x)) ? { ...best, whole: share === 1 } : undefined;
}

/** Las partes de un requisito («contratistas y temporales», «minutas y ciclos de menú») de las que el CV no dice ni una palabra. Vacío si no tiene partes o si no se ve ninguna. */
export function unsupported(term: string, cv: string): string[] {
  const own = contentWords(cv);
  const parts = term.replace(/\s*\([^)]*\)/g, "").replace(/\.$/, "").split(/, (?:y |e |and )?| y | e | and /).map((x) => x.trim()).filter(Boolean);
  const tells = (t: string) => contentWords(t).filter((w) => w.length > 3 && !/\d/.test(w) && !FILLER.test(w) && !/^(?:afin|area|otr|demas|general|cargo|empres|work|strong|similar|relat)/.test(w));
  const there = (t: string) => tells(t).some((w) => own.some((x) => same(w, x) || (w.length > 5 && x.slice(0, 5) === w.slice(0, 5))));
  // Un verbo suelto («tomar e interpretar») no es una parte.
  const absent = parts.filter((t) => !/^\p{L}+(?:ar|er|ir)$|^(?:design|build|manage|develop|maintain|write|lead|plan)$/iu.test(t) && tells(t).length > 0 && !there(t));
  return absent.length < parts.length && parts.some(there) ? absent : [];
}

/** Piden años dirigiendo gente y en ninguna parte del CV aparece que haya dirigido a alguien. */
export const leadsNobody = (term: string, cv: string) => /\b(?:coordinando|supervisando|liderando|dirigiendo|leading|managing|supervising) (?:a |un |el |de |a )*(?:personal|personas|equipos?|gente|auxiliares|operarios|teams?|people|staff)\b/.test(norm(term))
  && !/\b(?:coordin|supervis|lider|dirig|lead|manag|jef[ea]|a cargo|encargad|capitan|gerent|director|head of|mentor)/.test(norm(cv));

const LONG_NAMES: Record<string, string> = { bpm: "buenas practicas de manufactura", sst: "seguridad y salud en el trabajo", epp: "elementos de proteccion personal", bpa: "buenas practicas agricolas", gmp: "good manufacturing practices" };
/** El nombre largo de una sigla que piden sola: «BPM», «Conocimiento en BPM». */
export const longName = (term: string) => LONG_NAMES[norm(term).replace(/^(?:conocimientos?|manejo|normas?|cumplimiento) (?:en |de )?/, "").replace(/[^a-z]/g, "")] ?? "";

/** Un certificado o un idioma que piden sí o sí y no está: por mucho que coincida lo demás, encaja en parte. */
export function hardLacks(missing: { term: string; must: boolean }[], kindOf: (term: string) => string | undefined): boolean {
  return missing.some((x) => x.must && ["licencia", "idioma"].includes(kindOf(x.term) ?? "") && !/\b(?:deseable|plus|nice to have|preferib|valora)/.test(norm(x.term)));
}

/** ¿La vacante y el CV están en el mismo idioma? */
export const sameTongue = (a: string, b: string) => (detectLanguage(a) ?? "es") === (detectLanguage(b) ?? "es");
