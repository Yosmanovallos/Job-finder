import { mentions } from "./checks.js";
import { HEADING } from "./headings.js";
import { sameWord } from "./evidence.js";
import { monthsIn, type Term, type Trace } from "./pipeline.js";
import type { Entry, Job, Lang, Structure, TailoredCv } from "./schema.js";
import type { CvSource, SourceLine } from "./source.js";
import { calm, contentWords, norm } from "./text.js";

// La parte del CV que arma el código, sin modelo: encabezado, tiempo de
// experiencia, habilidades, idiomas y fechas. Aquí no se puede inventar.

export interface Heads {
  title: string;
  titleSrc: number[];
  jobs: { role: string }[];
  education: Entry[];
  credentials: Entry[];
}

export const listed = (items: string[], lang: Lang) => {
  if (items.length < 2) return items.join("");
  const last = items[items.length - 1];
  const and = lang === "en" ? "and" : /^h?i(?![ae])/i.test(norm(last)) ? "e" : "y";
  return `${items.slice(0, -1).join(", ")} ${and} ${last}`;
};

const relevant = (s: Structure, terms: Term[]) => s.jobs.map((job, index) => ({ job, index, hits: terms.filter((t) => t.src.some((id) => [...job.head, ...job.body].includes(id))).length })).filter((x) => x.job.kind === "job");

const alike = (a: string, b: string) => contentWords(a).some((w) => contentWords(b).some((x) => sameWord(w, x)));
/** Términos ciertos que no dicen nada en un encabezado. */
/** «Track deliveries» es una orden, no un tema que se pueda poner en un titular. */
export const ENGLISH_VERB = /^(?:track|manage|handle|drive|create|analy[sz]e|negotiate|develop|perform|maintain|integrate|write|build|run|use|prepare|review|coordinate)\s/i;
export const WEAK = /^(vehiculos?|conocimientos?|manejo|experiencia|apoyo|labores|actividades|normas?|rutas?|transportadoras?|escalamientos?|renta|iva|ica|retencion|presupuestos?|pruebas|neveras?|planos|bachiller|linkedin|excel|word|office|knowledge|experience|cursos?|diplomados?|licencias?|certificad\w+|courses?|sector|empresas?)\b|\b(compan(y|ies)|industry|sector)$/;

/** Solas no dicen nada: «Experiencia en presupuesto, renta y pruebas». */
export const VAGUE = /^(?:renta|iva|ica|retefuente|almacenamiento|recepcion|presupuestos?|costos?|pruebas|recibo|despacho|higiene|planos|ventas|clientes|informes|inventarios?|escalamientos?|csat|fcr|tmo|nps|otif|copy|reports?|testing|sales)$/;

/** Un curso va en su sección; «SaaS company» no es una habilidad. */
export const COURSE = /^(cursos?|diplomados?|licencias?|certificad\w+|courses?|sector|empresas?)\b|\b(compan(y|ies)|industry|sector)$/;

/** Programas de todos los días: no distinguen a nadie. */
export const WEAK_TOOL = /^(?:word|office|linkedin|whatsapp|waze|internet|correo|windows)\b/;
export const INTERN = /\b(?:practicante|pasante|aprendiz|intern|internship|trainee)\b/;
const DEGREE = /^(?:t\.? ?s\.? ?u\b|bachiller\b|estudiante\b)/;
/** Su oficio real y hasta tres cosas comprobadas que pide la vacante. */
/** El título de quien ya se graduó y solo ha trabajado como practicante, si él mismo lo escribió. */
const graduateOf = (heads: Heads, worked: string): string =>
  INTERN.test(norm(worked)) && heads.title && !INTERN.test(norm(heads.title)) && heads.education.some((e) => /\b(?:19|20)\d\d\b/.test(`${e.date} ${e.detail}`) && (alike(heads.title, e.name) || contentWords(e.name).some((w) => w.length > 7 && norm(heads.title).includes(w.slice(0, 8))))) ? heads.title.replace(/\s+recién graduad[oa]$/i, "") : "";

export function chooseHeadline(heads: Heads, terms: Term[], s: Structure, more: { bilingual?: number; lang?: Lang; studies?: Term[]; closest?: number; posting?: string } = {}): { text: string; role: string; src: number[]; terms: string[] } {
  const jobs = relevant(s, terms);
  // El trabajo más reciente que sirve; si ninguno sirve, el más reciente.
  const best = jobs.find((j) => j.hits > 0 && j.job.end === "actual" && heads.jobs[j.index].role) ?? jobs.find((j) => j.hits >= 2 && heads.jobs[j.index].role) ?? jobs.find((j) => j.hits > 0 && heads.jobs[j.index].role) ?? jobs.find((j) => heads.jobs[j.index].role);
  // «Auxiliar de gestión humana» y hoy «Analista de gestión humana»: el mismo oficio se presenta con el cargo de hoy.
  const today = jobs.find((j) => j.job.end === "actual" && j.job.kind === "job" && heads.jobs[j.index].role);
  const trades = (at: number) => contentWords(heads.jobs[at].role).slice(1);
  const main = best && today && best !== today && best.job.kind === "job" && trades(best.index).length > 0 && trades(best.index).every((w) => trades(today.index).some((x) => sameWord(w, x))) ? today : best;
  const worked = main ? heads.jobs[main.index].role : "";
  // Como la persona se presenta, si eso es lo que hizo; un título de estudio no reemplaza el cargo.
  // «T.S.U. en Administración» es un estudio: quien ya tuvo un cargo de eso abre con el cargo.
  const degree = worked !== "" && Boolean(main?.hits) && !INTERN.test(norm(worked)) && DEGREE.test(norm(heads.title));
  const own = heads.title && !degree && heads.title.length <= 60 && (!worked || !main?.hits || alike(heads.title, worked)) ? heads.title : "";
  const { bilingual, lang = "es", studies = [] } = more;
  // Un graduado no se presenta como practicante: su título, si él mismo lo escribió, va primero.
  const graduate = graduateOf(heads, worked);
  const usual = graduate || own || worked || heads.education[0]?.name || heads.title;
  const picked: Term[] = bilingual ? [{ term: lang === "es" ? "Bilingüe" : "Bilingual", kind: "idioma", must: true, src: [bilingual], quote: "" }] : [];
  const near = more.closest === undefined ? "" : heads.jobs[more.closest]?.role ?? "";
  const other = near && near.length <= 40 && s.jobs[more.closest!].kind === "job" && !INTERN.test(norm(near)) && !alike(usual, near) ? near : "";
  // La vacante pide «surtidor» y la persona lo fue: ese cargo abre, y el último va después.
  const asked = (name: string) => Boolean(more.posting) && contentWords(name).length > 0 && contentWords(name).every((w) => contentWords(more.posting!).some((x) => sameWord(w, x)));
  const first = !graduate && !own && other !== "" && asked(other) && !asked(usual);
  const role = first ? other : usual;
  // «Psicóloga» cuando la vacante pide psicóloga: su profesión va junto al cargo.
  const trade = heads.title && role !== heads.title && heads.title.length <= 45 && studies.some((t) => (t.kind === "estudio" || t.kind === "licencia") && alike(heads.title, `${t.term} ${t.quote}`)) ? heads.title
    // Y al revés: quien se presenta como ingeniero y hoy es director de obra dice las dos cosas.
    : own && worked && !alike(own, worked) && main?.job.end === "actual" ? worked
    // Otro cargo suyo que se parece más a la vacante que el último: «Auxiliar de bodega | Surtidor».
    : first ? usual : other;
  // «Excel básico» no se anuncia como «Excel» en la primera línea.
  for (const t of terms.filter((x) => !x.modest).map((x) => ({ ...x, term: x.term.replace(/\s*\([^)]*\)/g, "") }))) {
    if (picked.length === 3 || t.term.length > 42 || VAGUE.test(norm(t.term)) || /^\p{L}{3,}(?:ar|er|ir)\s/iu.test(t.term) || ENGLISH_VERB.test(t.term) || WEAK.test(norm(t.term)) || alike(role, t.term) || picked.some((p) => mentions(p.term, t.term) || mentions(t.term, p.term))) continue;
    if ([role, trade, ...picked.map((p) => p.term), t.term].join("   ").length > 100) continue;
    picked.push(t);
  }
  // Sin nada más que anunciar, el programa suyo que la vacante nombra.
  if (!picked.length && !trade) {
    const tool = s.tools.find((t) => more.posting && t.name.length <= 24 && !WEAK_TOOL.test(norm(t.name)) && !/^excel/i.test(t.name) && mentions(more.posting, t.name));
    if (tool) picked.push({ term: tool.name, kind: "herramienta", must: false, src: tool.src, quote: tool.name });
  }
  const text = [capital(latest(role)), trade && latest(trade), picked.map((p) => capital(p.term)).join(", ")].filter(Boolean).join(" | ");
  return { text, role, terms: picked.map((p) => p.term), src: [...new Set([...(own || trade ? heads.titleSrc : (main?.job.head ?? [])), ...picked.map((p) => p.src[0])])] };
}

/** «Auxiliar y promovida a cajera»: arriba va el último cargo que tuvo; la historia completa está en su trabajo. */
export const latest = (role: string): string => /(?:promovid[oa]|ascendid[oa]|ascenso|promoted) (?:a|to) (\p{L}.+)$/iu.exec(role)?.[1] ?? role;

/** Ayudar los fines de semana en el negocio de la familia no son «2 años de experiencia» como cargo. */
/** Ayudar los fines de semana no es un cargo; un turno de disponibilidad en un empleo fijo sí es parte de él. */
export const CASUAL = /^(?!.*\b(?:turnos?|disponib\w*|guardias?|on.?call|shifts?)\b).*\b(?:fin(?:es)? de semana|medio tiempo|por horas|por dias|ocasional\w*|en vacaciones|weekends?|part.?time|mi (?:tia|tio|mama|papa|madre|padre|familia|hermano|hermana|abuela|abuelo)|negocio familiar|family business)\b/;
/** «Migré el correo en siete fines de semana» es una tarea contada; ayudar los fines de semana es cómo trabajó. Lo primero no dice nada del cargo. */
const COUNTED = /\b(?:\d+|un|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|varios|algunos|one|two|three|four|five|six|seven|eight|nine|ten|several) (?:fin(?:es)? de semana|weekends?)\b/g;
/** ¿El trabajo entero fue de ratos? Lo dice su encabezado, o la única cosa que contó de él. */
export const casualJob = (job: { head: number[]; body: number[] }, lines: { id: number; text: string }[]): boolean => {
  const tasks = job.body.filter((id) => !job.head.includes(id));
  return lines.some((l) => (job.head.includes(l.id) || (tasks.length <= 2 ? tasks.includes(l.id) : l.id === tasks[0])) && CASUAL.test(norm(l.text).replace(COUNTED, " ")));
};
const PADDED = /\b(?:proactiv\w+|dinamic\w+|dynamic|apasionad\w+|passionate|excelente|excellent|busco|buscando|seeking|looking for|oportunidad|opportunity|amplia|solida|responsable|comprometid\w+|orientad\w+ a|me caracterizo|me gusta|i like)\b/;

/** La frase con que la persona ya se presentó, si cuenta sus años y no es relleno: nadie la dice mejor ni con más verdad. */
export function ownOpening(about: { id: number; text: string }[], title: string, lang: Lang): Trace | null {
  for (const l of about) {
    for (const part of l.text.split(/(?<=[.!?])\s+/)) {
      const text = part.trim().replace(/\.$/, "").replace(/^(?:soy|i am|i'm)\s+(?:una?\s+|an?\s+)?/i, "");
      if (!/\b\d{1,2} (?:años|years?)\b(?! de edad)/i.test(text) || PADDED.test(norm(text)) || text.length > 230) continue;
      // «10 años vendiendo en la calle» necesita decir quién.
      if (/^\d/.test(text)) {
        if (!title) continue;
        return { id: "s0", text: `${capital(title)} ${lang === "es" ? "con" : "with"} ${text}`, from: [{ line: l.id, text: "" }], terms: [], how: "computed" };
      }
      // «Persona responsable con 8 años de experiencia» no dice qué hace: se dice su cargo con esos años.
      if (contentWords(text).length < 5 || /^(?:persona|(?:\w+ )?person|individu[oa]l?)\b/.test(norm(text))) continue;
      return { id: "s0", text: capital(text), from: [{ line: l.id, text: "" }], terms: [], how: "computed" };
    }
  }
  return null;
}

/** «Más de 5 años», contado con las fechas de esos trabajos. */
export function spanOf(dated: Job[], now: Date, lang: Lang, all: Job[] = []): { months: number; time: string } {
  // «Practicante de enero a junio de 2021» dentro del mismo empleo: esos meses no son de auxiliar.
  const practice = all.filter((x) => !dated.includes(x) && INTERN.test(norm(x.role)) && x.start.length > 4 && x.end.length > 4 && dated.some((j) => norm(j.company) === norm(x.company) && !INTERN.test(norm(j.role))));
  const own = dated.flatMap((j) => (j.practice ? [{ ...j, ...j.practice }] : []));
  practice.push(...own);
  const months = practice.length ? monthsIn([...dated, ...practice], now) - monthsIn(practice, now) : monthsIn(dated, now);
  // «Enero 2015 – enero 2019» son 4 años justos: si la cifra redonda depende de contar enteros el primer y el último mes, se dice la anterior.
  const strict = months - dated.filter((j) => j.end !== "actual" && j.end.length > 4).length;
  const tight = months >= 24 && Math.floor(strict / 12) < Math.floor(months / 12);
  const years = Math.floor((tight ? strict : months) / 12);
  // «3 años» con 3 y medio le resta: se dice con las fechas en la mano, sin redondear hacia arriba.
  const over = years && (tight || months % 12 >= 3) ? (lang === "es" ? "más de " : "over ") : "";
  return { months, time: over + (lang === "es" ? (years ? `${years} ${years === 1 ? "año" : "años"}` : `${months} meses`) : years ? `${years} ${years === 1 ? "year" : "years"}` : `${months} months`) };
}

/** «Auxiliar de bodega con 5 años de experiencia en A y B.»: oficio, tiempo y empresas, todo calculado con las fechas del CV. */
export function openingSentence(heads: Heads, s: Structure, terms: Term[], now: Date, lang: Lang, own: { id: number; text: string }[] = [], shownAs = ""): Trace | null {
  const jobs = relevant(s, terms).filter((j) => heads.jobs[j.index].role);
  const useful = jobs.filter((j) => j.hits > 0);
  // El titular ya dice con qué cargo se presenta: los años son de ese, si lo tuvo.
  const main = jobs.find((j) => shownAs !== "" && norm(heads.jobs[j.index].role) === norm(shownAs)) ?? useful[0] ?? jobs[0];
  if (!main) return null;
  // Los años de un cargo son solo los de los trabajos con ese cargo.
  const role = heads.jobs[main.index].role;
  // «Aseo con 6 años de experiencia»: aseo es una labor, no una persona.
  if (/^(?:aseo|limpieza|cocina|ventas|vigilancia|construccion|mensajeria|bodega|costura|oficios|labores|servicios?|cuidado|cleaning|sales|cooking|housekeeping)\b/.test(norm(role)) && !/\b(?:associate|assistant|manager|agent|representative|rep|clerk|supervisor|coordinator|lead|executive|specialist|analyst|engineer)\b/.test(norm(role))) return null;
  // Si la persona escribió sus años totales y las fechas los respaldan, valen sus palabras.
  const claimed = own.flatMap((l) => {
    const n = Number(/\b(\d{1,2}) (?:anos|years)\b(?! de edad)/.exec(norm(l.text))?.[1] ?? 0);
    return n > 0 ? [{ n, line: l.id }] : [];
  })[0];
  const total = Math.floor(monthsIn(jobs.map((j) => j.job), now) / 12);
  if (claimed && claimed.n <= total + 1 && claimed.n >= total - 1) {
    // Sus años totales van con el oficio que ella misma escribió, no con su último cargo («Coordinadora» no lo fue 14 años).
    const said = own.find((l) => l.id === claimed.line)!.text;
    const covers = (name: string) => contentWords(name).length > 0 && contentWords(name).every((w) => contentWords(said).some((x) => sameWord(w, x)));
    const who = heads.title && (heads.titleSrc.includes(claimed.line) || covers(heads.title)) ? heads.title : role;
    const same = who === heads.title || covers(role);
    // «Laboral» cuando los años son de toda su vida de trabajo y no de este cargo.
    const label = lang === "es" ? `${capital(latest(who))}${same ? "" : ","} con ${claimed.n} ${claimed.n === 1 ? "año" : "años"} de experiencia${same ? "" : " laboral en total"}` : `${capital(latest(who))}${same ? "" : ","} with ${claimed.n} ${claimed.n === 1 ? "year" : "years"} of ${same ? "" : "total work "}experience`;
    return { id: "s0", text: label, from: [...new Set([claimed.line, ...main.job.head])].map((line) => ({ line, text: "" })), terms: [], how: "computed" };
  }
  // Solo cargos que dicen lo mismo o más: ser «analista contable» no suma años de «coordinadora contable».
  // «Cajera y promovida a supervisora» no fue cajera todo ese tiempo: esos años no se suman.
  const chosen = jobs.filter((j) => j === main || !/\b(?:promovid[oa]|ascendid[oa]|promoted|luego|despues|then)\b/.test(norm(heads.jobs[j.index].role)) && contentWords(role).every((w) => contentWords(heads.jobs[j.index].role).some((x) => sameWord(w, x)))).map((x) => x.job);
  const dated = chosen.filter((j) => j.start && j.end);
  const { months, time } = spanOf(dated, now, lang, s.jobs);
  const names = dated.map((j) => calm(j.company, true)).filter(Boolean);
  if (chosen.some((j) => casualJob(j, own))) return null;
  if (months < 3 || names.length !== dated.length || !names.length) return null;
  const unique = [...new Set(names)];
  const where = unique.length <= 3 ? listed(unique, lang) : lang === "es" ? `${unique.length} empresas` : `${unique.length} companies`;
  // Un graduado se presenta con su profesión y dice que su experiencia fue de práctica.
  const who = graduateOf(heads, role);
  const text = lang === "es" ? `${who ? `${capital(who)} con ${time} de experiencia como ${role.toLowerCase()}` : `${capital(role)} con ${time} de experiencia`} en ${where}` : `${who ? `${capital(who)} with ${time} of experience as ${/^[aeiou]/i.test(role) ? "an" : "a"} ${role.toLowerCase()}` : `${capital(role)} with ${time} of experience`} at ${where}`;
  const src = [...new Set(dated.flatMap((j: Job) => j.head))];
  return { id: "s0", text, from: src.map((line) => ({ line, text: "" })), terms: [], how: "computed" };
}

/** «Curso trabajo en alturas» → «Curso de trabajo en alturas». */
export const courseOf = (t: string) => t.replace(/^(?:auxiliar|t[eé]cnic[oa]|enfermer[oa]|tecn[oó]log[oa]) .{3,40}? con (?=(?:registro|matr[ií]cula|tarjeta) )/iu, "").replace(/^(curso) (?=(?:trabajo|transporte|manipulaci[oó]n|manejo|ventas|excel|primeros|atenci[oó]n|servicio|seguridad|cocina|ingl[eé]s|soldadura|contabilidad)(?!\p{L}))/iu, "$1 de ");

export const capital = (t: string) => t.replace(/^\p{Ll}/u, (c) => c.toUpperCase());

const TRAIT = /\b(responsab\w+|honest\w+|puntual\w*|proactiv\w+|(?<!tablas? )dinamic\w+|trabajo en equipo|trabajo bajo presion|liderazgo|comunicacion( asertiva| efectiva)?|adapta\w+|compromis\w+|comprometid\w+|empatia|creativ\w+|organizad\w+|actitud|iniciativa|resolucion de (problemas|conflictos)|teamwork|leadership|proactive|punctual|responsible|hard ?working|ganas de|aprendizaje rapido|tolerancia|amable\w*|amabilidad|rapid[oa]\w* con|carismatic\w+|buena presentacion|buen trato)\b/;
const LANGUAGE_WORD = /^(espanol|spanish|ingles|english|frances|french|portugues|portuguese|italiano|italian|aleman|german)\b/;

/** «Herramienta propia y disponibilidad para viajar»: lo que la persona ofrece, no lo que sabe hacer. */
export const OFFERED = /^(?:(?:herramientas?|moto|motocicleta|vehiculo|carro|transporte|computador) propi[oa]s?|disponibilidad|disponible|available|availability|own (?:car|tools|vehicle))\b/;
export const SKILL_PHRASE = /^(\w{3,}o (?:el|la|los|las|un|una|lo|mis?)\b|conozco|se|tengo|cuento con|soy|i know|i have)\b/;
/** «También manejo…»: así entra una lista contada de corrido. */
export const ALSO = /^(?:tambi[eé]n|adem[aá]s) (?:s[eé] )?(?:manej(?:o|ar)|us(?:o|ar)|utilizo|conozco)\s+|^(?:i )?also (?:i )?(?:use|know|handle)\s+/iu;
const VERB_LED = /^(manejo(?! de)|domino|uso(?! de))\s+/i;

/** Las habilidades que la persona escribió, una por una y sin cualidades. */
export function splitSkills(lines: string[]): string[] {
  const out: string[] = [];
  for (const line of lines) {
    // «También manejo datáfono, bandeja»: así se cuenta de corrido; la habilidad es «datáfono».
    const body = line.replace(/^[^:,;]{0,45}:\s*/, "").replace(ALSO, "");
    for (const part of body.split(/[,;|·•]\s*(?![^(]*\))|\.\s+/)) {
      const cut = part.replace(/^[\s*–—-]+|[\s.]+$/g, "").replace(/^(?:and|y|e) (?=\S)/iu, "").trim();
      const whole = cut.includes("(") && !cut.includes(")") ? `${cut})` : cut;
      if ((SKILL_PHRASE.test(norm(whole)) && contentWords(whole).length > 2) || OFFERED.test(norm(whole))) continue;
      // «Manejo waze y planillas» son dos: Waze y planillas.
      const short = whole.replace(VERB_LED, "");
      for (const item of short !== whole && contentWords(short).length <= 3 ? short.split(/\s+y\s+|\s+and\s+/) : [whole]) {
        const n = norm(item);
        if ((item.length < 2 && !/^[RC]$/.test(item)) || !/\p{L}/u.test(item) || item.length > 60 || contentWords(item).length > 7 || TRAIT.test(n) || LANGUAGE_WORD.test(n) || /^(?!herramientas de desarroll)(habilidades|skills|herramientas|conocimientos|sistemas|tools)\b.{0,20}$/.test(n)) continue;
        if (!out.some((x) => norm(x) === n)) out.push(capital(item));
      }
    }
  }
  return out;
}

const NAMES = [["espanol", "spanish"], ["ingles", "english"], ["frances", "french"], ["portugues", "portuguese"], ["italiano", "italian"], ["aleman", "german"], ["mandarin", "mandarin"]];
const LABELS: Record<Lang, string[]> = { es: ["Español", "Inglés", "Francés", "Portugués", "Italiano", "Alemán", "Mandarín"], en: ["Spanish", "English", "French", "Portuguese", "Italian", "German", "Mandarin"] };
const LEVELS: [RegExp, string, string][] = [[/nativ/, "nativo", "native"], [/basic/, "básico", "basic"], [/intermed/, "intermedio", "intermediate"], [/avanzad|advanced/, "avanzado", "advanced"], [/fluid|fluent/, "fluido", "fluent"], [/bilingu/, "bilingüe", "bilingual"], [/lectura|reading/, "lectura", "reading"], [/conversac|conversat/, "conversación", "conversational"]];

/** Un idioma y su nivel solo si el CV los escribe juntos en alguna línea. */
export function languageLabel<T extends { name: string; level: string }>(l: T, whole: string): T[] {
  const names = NAMES.find((x) => x.some((n) => norm(l.name).slice(0, 5) === n.slice(0, 5)));
  const own = norm(l.level);
  const code = /\b[abc][12]\b/.exec(own)?.[0];
  // «Calls in Spanish and English» también nombra el idioma: manda la línea que trae el nivel.
  const lines = whole.split("\n").map(norm).filter((t) => names?.some((n) => t.includes(n)));
  const line = lines.find((t) => code && t.includes(code)) ?? lines.find((t) => LEVELS.some(([re]) => re.test(own) && re.test(t))) ?? lines[0];
  if (!names || !line) return [];
  const near = line.slice(line.search(new RegExp(names.join("|"))));
  const words = LEVELS.filter(([re]) => re.test(own) && re.test(near)).map(([re]) => re.source);
  return [{ ...l, name: names[0], level: code && near.includes(code) ? (new RegExp(`(?:[abc][12]\\s*[/–-]\\s*${code}|${code}\\s*[/–-]\\s*[abc][12])`).exec(near)?.[0].replace(/\s*[/–-]\s*/, "/") ?? code) : words.join("+") }];
}

const MONTHS = {
  es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
};

export function formatDate(value: string, lang: Lang): string {
  if (value === "actual") return lang === "es" ? "actualidad" : "Present";
  const [y, m] = value.split("-");
  return m ? `${MONTHS[lang][Number(m) - 1]} ${y}` : y;
}

/** El título bajo el que la persona puso ese trabajo. */
export const titleOver = (job: { kind: string; head: number[] }, lines: SourceLine[]) => {
  const at = lines.findIndex((l) => l.id === Math.min(...job.head));
  const title = job.kind === "job" && at > 0 ? lines.slice(0, at + 1).reverse().find((l) => HEADING.test(norm(l.text))) : undefined;
  return norm(title?.text ?? "").replace(/[^a-z ]/g, "").trim();
};
/** Lo que estaba bajo «Voluntariado» se dice voluntariado: quien contrata no debe creer que fue un empleo. */
const unpaid = (job: { kind: string; role: string; company: string; head: number[] }, lines: SourceLine[], lang: Lang) =>
  /^(?:voluntariados?|volunteer(?:ing| work| experience)?)$/.test(titleOver(job, lines)) && !/voluntari|volunteer/.test(norm(`${job.role} ${job.company}`)) ? (lang === "es" ? " (voluntariado)" : " (volunteer)") : "";
/** «Por mi cuenta: hago reparaciones los domingos» no se muestra como un segundo empleo de tiempo completo. */
const ownAccount = (job: { kind: string; company: string; head: number[]; body: number[] }, lines: SourceLine[], lang: Lang) => {
  if (job.company || !/^(?:(?:trabajos? )?por mi cuenta|(?:trabajos? )?independientes?|freelance(?: work)?|self ?employed)$/.test(titleOver(job, lines))) return "";
  const own = lines.filter((l) => job.head.includes(l.id) || job.body.includes(l.id)).map((l) => norm(l.text)).join(" ");
  const day = /\b(?:los (domingos|sabados|fines de semana)|on (sundays|saturdays|weekends))\b/.exec(own);
  const when = day ? ({ domingos: ["los domingos", "Sundays"], sabados: ["los sábados", "Saturdays"], "fines de semana": ["los fines de semana", "weekends"], sundays: ["los domingos", "Sundays"], saturdays: ["los sábados", "Saturdays"], weekends: ["los fines de semana", "weekends"] } as Record<string, string[]>)[day[1] ?? day[2]][lang === "es" ? 0 : 1] : "";
  return [lang === "es" ? "Por mi cuenta" : "Self-employed", when].filter(Boolean).join(", ");
};
/** «Reviso carros los sábados» no lo vuelve «revisor de vehículos»: si ese cargo no lo escribió la persona, se dice que es por su cuenta. */
const ownTitle = (job: Job, role: string, lines: SourceLine[], lang: Lang): { role: string; plain?: true } => {
  const mine = ownAccount(job, lines, lang);
  const said = lines.filter((l) => job.head.includes(l.id) || job.body.includes(l.id)).flatMap((l) => contentWords(l.text));
  return mine && !contentWords(job.role).every((w) => said.some((x) => x === w)) ? { role: mine, plain: true } : { role: capital(role) + unpaid(job, lines, lang) };
};


export const sameDegree = (text: string, studies: { name: string; place: string; date: string }[]): boolean =>
  studies.some((e) => Boolean(e.place && e.date) && norm(text).includes(norm(e.place)) && text.includes(e.date) && contentWords(e.name).filter((w) => contentWords(text).some((x) => sameWord(w, x))).length >= 2);
export function assemble(input: { source: CvSource; structure: Structure; heads: Heads; headline: string; summary: Trace[]; bullets: Trace[][]; terms: Term[]; skills: string[]; lang: Lang; extra: string[] }): TailoredCv {
  const { source, structure, heads, headline, summary, bullets, terms, lang } = input;
  // «TOOLS: Intercom, Notion» que quedó suelta es la lista de habilidades, no un dato aparte.
  const loose = input.extra.filter((x) => /^(?:tools|software|skills|stack|herramientas|sistemas|programas|habilidades)(?:\s*\([^)]*\)| (?:and|y|&) \p{L}+)?\s*:/iu.test(x));
  const skills = [...input.skills, ...splitSkills(loose)];
  const studied = [...heads.education, ...heads.credentials].map((e) => [e.name, e.place, e.date, e.detail].join(" "));
  const extra = input.extra.filter((x) => !loose.includes(x) && !/\b(?:looking for|seeking|en busca de|busco|buscando)\b/i.test(x)).flatMap((x) => {
    // «Administración de Empresas, Universidad…, 2024. Promedio 4.3»: el estudio ya está; queda solo lo que no se ha dicho.
    const known = (part: string) => studied.some((e) => { const w = contentWords(part); return w.length > 0 && w.filter((a) => contentWords(e).some((b) => sameWord(a, b))).length >= w.length * 0.7; });
    // El mismo título traducido de dos maneras: misma institución, mismo año y la misma carrera.
    if (sameDegree(x, heads.education)) return [];
    if (!known(x)) return [x];
    const rest = x.split(/[,.;] /).filter((part) => /\d/.test(part) && !known(part)).join(". ");
    return rest ? [rest] : [];
  });
  const range = (a: string, b: string) => [a, a === b ? "" : b].filter(Boolean).map((d) => formatDate(d, lang)).join(" – ");
  // Una frase larga de tarea se cuenta en su trabajo, no en la lista de habilidades.
  const wanted = terms.filter((t) => !t.modest && !/^(?:adultos? mayor(?:es)?|ninos|ninas|primera infancia|pacientes?|personas?)\b/.test(norm(t.term)) && !VAGUE.test(norm(t.term)) && t.term.length <= 45 && !COURSE.test(norm(t.term)) && !(contentWords(t.term).length > 3 && /^\p{L}+(ar|er|ir)\s/iu.test(t.term))).map((t) => capital(t.term));
  const all: string[] = [];
  // «Scrum» sobra si ya está «Agile/Scrum»: queda la forma que más dice.
  const tokens = (t: string) => norm(t).split(/[^a-z0-9+#.]+/).filter(Boolean).map((w) => (/^[a-z]{5,}s$/.test(w) ? w.replace(/s$/, "") : w));
  const within = (a: string, b: string) => tokens(a).every((w) => tokens(b).includes(w));
  for (const s of [...wanted, ...skills].map((x) => (lang === "en" ? x.replace(/^(\S+) (basic|intermediate|advanced)$/i, (_, name: string, level: string) => `${name} (${level.toLowerCase()})`) : x))) {
    // El registro obligatorio ya está entre los certificados.
    if (/^(?:rethus|copnia|conte)$/.test(norm(s)) && heads.credentials.some((c) => mentions(c.name, s))) continue;
    // «Licencia en SST, 2023»: ya está entre los cursos.
    if (/^licencia\b|\b(?:19|20)\d\d$/.test(norm(s)) && heads.credentials.some((c) => mentions(s, c.name) || mentions(c.name, s))) continue;
    if (all.some((x) => within(s, x))) continue;
    const poorer = all.findIndex((x) => within(x, s));
    if (poorer >= 0) all[poorer] = s;
    else all.push(s);
  }
  // «WAZE, PLANILLAS» de un CV escrito todo en mayúsculas; «RETIE» en una línea normal es una sigla y no se toca.
  const shouted = (x: string) => x.length > 3 && x === x.toUpperCase() && /[AEIOU]/.test(x) && source.lines.some((l) => l.text === l.text.toUpperCase() && l.text.includes(x)) && !source.lines.some((l) => l.text !== l.text.toUpperCase() && l.text.includes(x));
  all.forEach((x, i) => { if (shouted(x)) all[i] = capital(x.toLowerCase()); });
  const listed = all.join(" ");
  const more = extra.filter((x) => !contentWords(x.replace(/^[^:]{0,30}:/, "").replace(ALSO, "")).every((w) => contentWords(listed).some((y) => sameWord(w, y))));
  return {
    lang,
    name: source.name,
    contact: [source.city && [capital(source.city), !mentions(source.city, source.country ?? "") && source.country].filter(Boolean).join(", "), source.phone, source.email, ...source.links].filter(Boolean),
    headline,
    summary: summary.map((s) => (/[.!?]$/.test(s.text) ? s.text : `${s.text}.`)).join(" "),
    experience: structure.jobs.map((e, i) => ({ kind: e.kind, role: ownTitle(e, heads.jobs[i].role, input.source.lines, lang).role, company: ownTitle(e, heads.jobs[i].role, input.source.lines, lang).plain ? "" : ownAccount(e, input.source.lines, lang) || (e.company && /^\W*(?:voluntari|volunteer)/.test(norm(e.role)) && mentions(heads.jobs[i].role, e.company) ? "" : calm(e.company, true)), city: e.city, dates: range(e.start, e.end), bullets: bullets[i].map((b) => b.text) })),
    education: heads.education.map(({ name, place, date, detail }) => ({ name: capital(name.replace(/,\s*(?:licenciatura|bachelor(?:'s)?(?: degree)?)$/i, "")) + (/^(?:en curso|in progress|incomplet[oa]|sin terminar|aplazad[oa])$/i.test((detail ?? "").trim()) ? ` (${detail.trim().toLowerCase()})` : ""), place, date, detail: /^(?:en curso|in progress|incomplet[oa]|sin terminar|aplazad[oa])$/i.test((detail ?? "").trim()) ? "" : detail })),
    credentials: heads.credentials.map(({ name, place, date, detail }) => (date && /^\W*(?:venci|vence|expir|vigente|valid|hasta|until)/.test(norm(detail ?? "")) && !mentions(name, detail ?? "")
      // «CKA, 2022 (venció en 2025)», no «CKA (venció en 2025), 2022».
      ? { name: `${capital(courseOf(capital(name)))}, ${date} (${detail})`, place, date: "" } : { name: capital(courseOf(capital(detail && !mentions(name, detail) ? `${name} (${detail})` : name))), place, date })),
    // «Transportadoras» suelto no dice qué sabe hacer: se ve copiado de la vacante.
    skills: all.filter((x) => !/^(?:transportadoras?|entidades|contratistas|clientes|proveedores)$/i.test(x) || input.source.lines.some((l) => input.structure.skills.includes(l.id) && l.text.toLowerCase().includes(x.toLowerCase()))).slice(0, 40),
    languages: structure.languages.map((l) => {
      const i = NAMES.findIndex((x) => x[0] === l.name);
      const words = LEVELS.filter(([re]) => l.level.split("+").includes(re.source)).map((x) => x[lang === "es" ? 1 : 2]);
      const code = /^[abc][12](?:\/[abc][12])?$/.test(l.level) ? l.level.toUpperCase() : "";
      // «B2+ (certificado 2025)»: el más y el certificado también son suyos.
      const near = code ? input.source.lines.map((x) => new RegExp(`${NAMES[i].map((n) => n.slice(0, 4)).join("|")}`).test(norm(x.text)) ? new RegExp(`${code}\\+?(?:\\W{1,3}(?:certificad[oa]|certified)(?:\\W{1,3}(?:en |in )?(?:19|20)\\d\\d)?)?`, "iu").exec(x.text)?.[0] ?? "" : "").sort((a, b) => b.length - a.length)[0] ?? "" : "";
      const paper = /certif/i.test(near) ? `, ${lang === "es" ? "certificado" : "certified"}${/(?:19|20)\d\d/.exec(near) ? ` ${/(?:19|20)\d\d/.exec(near)![0]}` : ""}` : "";
      const level = code ? `${code}${near.includes("+") ? "+" : ""}${paper}` : words.join(", ");
      return level ? `${LABELS[lang][i]} (${level})` : LABELS[lang][i];
    }),
    ...(more.length ? { extra: more } : {})
  };
}
