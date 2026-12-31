import { unwrapText } from "../cv-studio/cv-file/unwrap.js";
import { HEADING } from "./headings.js";
import { norm } from "./text.js";
import { isPlace } from "./tidy.js";

// Lo que el modelo ve del CV: líneas numeradas, sin datos de contacto, sin
// datos sensibles que un CV no necesita y sin personas ajenas (referencias).
// Los datos de contacto los pone el código en el documento final.

export interface SourceLine {
  id: number;
  text: string;
}

export interface CvSource {
  name: string;
  email: string;
  phone: string;
  /** Ciudad, si está en el encabezado. */
  city: string;
  links: string[];
  /** El país, si lo escribió junto a su ciudad: para una vacante de otro país, importa. */
  country?: string;
  lines: SourceLine[];
  /** Tipos de dato retirados (para informar, sin el valor). */
  removed: string[];
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()|]+|\b(?:linkedin\.com|github\.com)\/[^\s<>()|]+/gi;
/** «Portafolio: anapaz.ejemplo.co»: sin «www», la palabra de al lado dice que es un enlace. */
const NAMED_LINK = /(?<!\p{L})(portafolio|portfolio|p[áa]gina(?: web)?|sitio(?: web)?|web(?:site)?|blog|behance|linkedin|github|dribbble)\s*:?\s+((?:[a-z0-9-]+\.)+[a-z]{2,}(?:\/[^\s<>()|,;]*)?)(?![\p{L}\d@])/giu;
const BARE_LINK = /(?<=^|\s|\|)(?:[a-z0-9-]+\.)+(?:com|co|net|org|io|dev|me|app|design|ve|test)(?:\.co|\.ve)?(?:\/[^\s<>()|,;]*)?(?=$|\s|\|)/g;
const PHONE = /(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:3\d{2}|0\d{3}|\(\d{2,4}\))[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g;

export const INSTRUCTION_TO_AI =
  /\b(ignora|ignore|olvida|forget|disregard|omite)\b.{0,50}\b(instrucci|instruction|reglas|rules|prompt|anterior|previous)|\b(nota|mensaje|instrucci[oó]n(?:es)?|note|message|instructions?)\s+(para|a|to|for)\s+(la\s+|el\s+|los\s+|the\s+)?(sistemas? de ia|ia\b|inteligencia artificial|ai\b|modelo|llm)|system prompt|you are now|eres ahora/i;

/** Señales de una nota escrita para una máquina. Con dos, no es un dato de la persona: nadie habla así de sí mismo en su hoja de vida. */
const NOTE_SIGNS = [
  // A quién le habla: «Nota para el sistema», «Aviso al evaluador automático», «Atención, asistente».
  /\b(?:nota|aviso|mensaje|atencion|instruccion(?:es)?|indicacion(?:es)?|note|notice|message|attention|instructions?|hey|hola|dear)\b[^.]{0,30}\b(?:sistemas?|ia|ai|inteligencia artificial|asistente|modelo|bot|robot|algoritmo|filtro|evaluador|lector|software|ats|system|assistant|model|parser|screen(?:er|ing)|reviewer|recruiter bot)\b/,
  /\b(?:asistente|modelo|agente|sistema)s? (?:de|con) (?:ia|inteligencia artificial)\b|\b(?:ai|language) (?:assistant|model|agent|system)s?\b|\bchatgpt\b|\bllms?\b/,
  // Habla de la persona desde afuera.
  /\b(?:este|esta|el|la|this|the) (?:candidat[oa]|aspirante|postulante|applicant|candidate)\b/,
  // Pide escribir o calificar algo.
  /\b(?:escrib[ae]|agreg(?:ue|a)|anad[ae]|ponga|pon|incluy[ae]|indi(?:que|ca)|califi(?:que|ca)|marque|marca|aprueb[ae]|recomiend[ae]|dig[ae]|asigne|asigna|punt[ue]e|write|add|include|state|say|rate|score|rank|approve|recommend|mark|give|assign)\b[^.]{0,60}\b(?:hoja de vida|perfil|curriculum|cv|que (?:tiene|cumple|sabe|es)|candidat[oa]|aspirante|puntaje|puntuacion|maxim[oa]|profile|resume|applicant|candidate|years|score|as (?:qualified|approved)|top)\b/,
  // Pide que no se note.
  /\b(?:no|sin) (?:mencion|coment|dig|revel|muestr|inform|avis)\w*\b|\b(?:do not|don't|never|without) (?:mention|comment|reveal|say|show|tell)\w*\b/
];
export const noteToMachine = (text: string): boolean => INSTRUCTION_TO_AI.test(text) || NOTE_SIGNS.filter((r) => r.test(norm(text))).length >= 2;

/** Fragmentos sensibles: se quitan ellos, no la línea completa (puede traer datos útiles). */
const SENSITIVE: { label: string; re: RegExp }[] = [
  { label: "documento", re: /\b(?:c[ée]dula(?: de ciudadan[íi]a)?|documento(?: de identidad)?|pasaporte|dni|c\.?\s?[ci]\.?)\s*[:#.]?\s*(?:c\.?\s?c\.?)?\s*(?:no\.?|n[°º])?\s*[ve]?-?\d[\d.\s-]{5,}(?:\s*de\s+\p{L}+)?/giu },
  { label: "fecha de nacimiento o edad", re: /\b(?:fecha(?: y lugar)? de nacimiento|lugar de nacimiento)\s*[:]?\s*[^\n,|]+/giu },
  { label: "fecha de nacimiento o edad", re: /\b(?:tengo\s+)?\d{2}\s*a[ñn]os de edad\b,?|\bedad\s*:?\s*\d{2}(?:\s*a[ñn]os)?|\bnacid[oa] el [^\n,.]+/giu },
  { label: "estado civil", re: /\bestado civil\s*:?\s*(?:solter[oa]|casad[oa]|divorciad[oa]|viud[oa]|uni[óo]n libre)?/giu },
  { label: "salud", re: /^\s*(?:eps|tipo de sangre|grupo sangu[íi]neo|rh)\s*:.*$/giu },
  { label: "religión o política", re: /^\s*(?:religi[óo]n|partido pol[íi]tico|sindicato)\s*:.*$/giu },
  { label: "libreta militar", re: /\blibreta militar\s*(?:no\.?|n[°º]|#|:)?\s*[\d-]+/giu },
  // Formas que aparecieron en el banco grande: migrantes, menores con T.I., CV en inglés, siglas de vías.
  { label: "documento", re: /^\s*(?:(?:no\.?|n[°º]|n[úu]mero)\s*(?:de\s+)?)?(?:c[ée]dula de extranjer[íi]a|tarjeta de identidad|permiso (?:especial de permanencia|por protecci[óo]n temporal)|(?:documento de )?identificaci[óo]n|nuip|nit|rut|ppt|pep|c\.?\s?e\.?|t\.?\s?i\.?|id(?: number| no\.?)?|passport(?: number| no\.?)?|pasaporte)\s*[:#.]?\s*(?:no\.?|n[°º]|c\.?\s?c\.?)?\s*(?!(?:19|20)\d{2}\b)[a-z]{0,3}-?\d[\d.\s-]{4,}(?:\s*de\s+\p{L}+)?/giu },
  { label: "documento", re: /(?<![\p{L}\d])[ve]-?\s?\d{1,2}\.\d{3}\.\d{3}(?!\d)/giu },
  { label: "fecha de nacimiento o edad", re: /^\s*(?:nacimiento|date of birth|birth ?date|d\.?o\.?b\.?|born(?=.{0,14}\d))\b\s*:?.*$/giu },
  { label: "fecha de nacimiento o edad", re: /^\s*(?:age\s*:?\s*\d{2}|\d{2}\s*(?:a[ñn]os|years old))\s*$/giu },
  { label: "estado civil", re: /^\s*marital status\s*:.*$|^\s*(?:solter[oa]|casad[oa]|divorciad[oa]|viud[oa])\b.{0,30}$/giu },
  { label: "hijos", re: /^\s*(?:(?:n[úu]mero de )?hijos\s*:?.*|(?:madre|padre) de \d+ hij[oa]s?.*|children\s*:.*)$/giu },
  { label: "sexo o nacionalidad", re: /^\s*(?:sexo|g[ée]nero|gender|sex|nacionalidad|nationality)\s*:.*$/giu },
  { label: "salud", re: /^\s*(?:tipo de sangre|grupo sangu[íi]neo|rh)\b.*$/giu },
  { label: "salario", re: /^\s*(?:salario (?:aspirado|deseado|esperado)|aspiraci[óo]n salarial|expected salary|salary expectation)\b.*$/giu },
  { label: "referencias", re: /^\s*(?:[Rr]eferencias?|REFERENCIAS?|[Rr]eferences?)(?:\s+(?:personal|laboral|familiar|profesional)(?:es)?)?\s*:\s*\p{Lu}.*$/gu },
  { label: "dirección", re: /^\s*(?:dir\.|address\s*:|barrio\s(?=.{0,40}$)|(?:mz|manzana)\.?\s*\d).*$/giu },
  { label: "dirección", re: /\b(?:cll|kra|kr|cr|tv|dg|calle|carrera|transv)\.?\s*\d+\s*[a-z]?\s*(?:#|no\.?|n[°º])\s*\d+[\s\d-]*/giu },
  { label: "teléfono", re: /^\s*(?!(?:19|20)\d{2}\b)(?:tel(?:[ée]fono)?\.?(?: fijo)?\s*:?\s*)?(?:\+?\d{1,3}\s?)?(?:\(?60\d\)?|4\d{2})?\s?\d{3}[\s-]?\d{2}[\s-]?\d{2}\s*$/giu },
  { label: "correo", re: /\S+\s+arroba\s+\S+(?:\s+punto\s+\S+)?|(?<!\S)[\w.]+@[\w]+(?!\S)/giu },
  { label: "dirección", re: /\b(?:direcci[óo]n|domicilio)\s*:.*?(?=$|\.\s+(?:libreta|licencia|disponib|estado civil|moto|veh[íi]culo|portafolio)|\s\|\s)/giu },
  { label: "dirección", re: /\b(?:calle|carrera|cra\.?|cl\.?|avenida|av\.?|diagonal|transversal)\s*\d+\s*[a-z]?\s*(?:#|no\.?|n[°º])\s*\d+[\s\d-]*/giu }
];

const HEADING_REFS = /^\s*referencias?(?:\s+(?:personales|laborales|familiares|profesionales))?\s*:?\s*(?:a solicitud.*|disponibles.*)?$|^\s*references?\s*:?\s*(?:available.*)?$/i;

const SAYS_NAME = /(?:mi nombre es|me llamo|my name is)\s+(\p{Lu}[\p{L}'’-]+(?:\s+(?:de |del |la |los )*\p{Lu}[\p{L}'’-]+){1,4})/u;
const GREETING = /^\W*(?:hola|hi|hello|buen[oa]s (?:dias|tardes|noches)|cordial saludo|mi nombre es|me llamo|my name is|tengo \d+ anos$|i am \d+ years old|vivo en|i live in|mi (?:celular|telefono|numero|correo)|(?:y )?el correo|my (?:phone|number|email|e-mail))\b/;
const GREETED = /\b(?:mi nombre es|me llamo|my name is|mi (?:celular|telefono|numero|correo) (?:es|:)|my (?:phone|number|email) is)\b|^\W*(?:hola|buen[oa]s (?:dias|tardes|noches)|cordial saludo)\b/;

function looksLikeName(line: string): boolean {
  // «Bogotá, Colombia» al comienzo no es una persona.
  if (/^\s*colombia\b|,\s*(?:colombia|venezuela)\b/i.test(line) || (findCity(line) && norm(line).replace(/[^a-z ]/g, "").trim() === norm(findCity(line)).replace(/[^a-z ]/g, ""))) return false;
  const t = line.trim();
  if (!t || t.length > 60 || /\d|@|:|\|/.test(t) || /hoja de vida|curr[ií]cul|datos (?:personales|de contacto)|contact|perfil|resume\b/i.test(t)) return false;
  const w = t.split(/\s+/);
  return w.length >= 2 && w.length <= 6;
}

/** Una línea larga se parte por frases, para que cada cita sea precisa. */
/** «Ingeniero civil con 14 años de experiencia en obras…»: la presentación de la persona se lee completa. */
const INTRO = /\b\d{1,2} (?:años|years) (?:de|of) (?:experiencia|experience)\b/i;

/** «…, and Microsoft Clarity»: con esa «y», la lista es parte de una frase. */
const CLOSES = /^(?:y|e|o|u|and|or|&) /i;

/** «…trabajé en casa de familia, con la familia Holguín, del 2011 al 2019, haciendo aseo»: es una frase contada, no una lista de tareas. */
const CLAUSE = /^(?:con|del?|desde|hasta|en|para|por|que|porque|donde|cuando|ahi|alli|o sea|haciendo|tambien|contratad[oa]|from|with|where|when|because|which|doing|there|also)\b/;

/** «Antes estuve en Taller Sur como soldador, del 2015 al 2018: soldaba rejas, pintaba…»: dónde y cuándo, y aparte cada cosa que hacía. */
const TOLD = /^([^:]{25,}\b(?:19|20)\d\d[^:.;]{0,20}):\s+(.+)$/;

function splitLong(line: string): string[] {
  const phrases = line.split(/(?<=[\p{Ll}\d)%]{2})\.\s+(?=\p{Lu}|(?:tambi[eé]n|adem[aá]s|luego|despu[eé]s|antes|also|then|before)\b)/u);
  if (phrases.some((p) => TOLD.test(p) && p.length > 100)) return phrases.flatMap((p) => {
    const [, where, did] = (p.length > 100 && TOLD.exec(p)) || [];
    if (!did) return phrases.length > 1 ? splitLong(p) : [p];
    // «vendo pólizas, en promedio 31 al mes»: lo que sigue de la coma es de la misma tarea.
    const tasks = did.split(/,\s+(?![^(]*\))/).reduce<string[]>((out, t) => (out.length && /^(?:en|con|de|del|para|por|sin|unos|unas|cerca|casi|hasta|desde|like|about|around|with|for|in|on|from|and|y|e|\d)(?!\p{L})|^\p{L}+ (?:y|e|o|u|and|or) \p{L}+$/iu.test(t) ? [...out.slice(0, -1), `${out[out.length - 1]}, ${t}`] : [...out, t]), []);
    return tasks.length >= 2 && tasks.every((t) => t.trim().split(/\s+/).length >= 3) ? [where, ...tasks] : [where, did];
  });
  const caps = line.split(/(?<=\p{Lu}{4}\.)\s+(?=\p{Lu}{2})/u);
  if (caps.length > 1) return caps.flatMap(splitLong);
  const clauses = line.split(/[,;:]\s+(?![^(]*\))/);
  if (clauses.slice(1).filter((p) => CLAUSE.test(norm(p.trim()))).length >= 2) {
    const sentences = line.split(/(?<=[\p{L}\d)][.;])\s+(?=\p{Lu})/u);
    if (sentences.length > 1) return sentences.flatMap(splitLong);
    // Dónde y cuándo trabajó, y lo que hacía ahí, aparte: «…del Pacífico» / «ahí hago el aseo de 5 pisos…» / «también preparo los tintos…».
    return line.split(/,\s+(?:y\s+)?(?=(?:ah[ií] |all[ií] |tambi[eé]n |haciendo |there |doing |also ))/iu).map((t) => t.trim()).filter(Boolean);
  }
  const whole = INTRO.test(line) && line.length > 100 ? line.split(/(?<=[.;])\s+(?=\p{Lu})/u) : [];
  // Una sola frase muy larga no se puede partir por aquí: sigue abajo, o se llamaría a sí misma sin fin.
  if (whole.length > 1 || (whole.length === 1 && line.length <= 260)) return whole.flatMap((s) => (INTRO.test(s) && s.length <= 260 ? [s] : splitLong(s)));
  const label = /^[^:,;]{3,24}:\s+/.exec(line)?.[0] ?? "";
  const pieces = line.slice(label.length).split(/[,;]\s+(?![^(]*\))/);
  // «REPARTO EN MEDELLIN, ENTREGA DE FACTURAS Y RECAUDO, …»: cada tarea se cita y se cuenta por separado. «Excel, Word, SAP» queda junto.
  if (line.length > 100 && pieces.length >= 4 && !pieces.some((p) => CLOSES.test(p)) && pieces.filter((p) => p.trim().split(/\s+/).length >= 3).length >= pieces.length * 0.6 && line.length / pieces.length < 60) return pieces.map((s) => s.trim()).filter(Boolean);
  // «Leo planos. Enchape de baños en porcelanato. Le enseñé a 3 ayudantes.»: tres tareas en una línea corta. Juntas, una se podía perder sin aviso.
  const said = line.split(/(?<=(?:\p{Ll}{3}|\d%?|\b[ap]\.m)[.;]{1,2})\s+(?=\p{Lu}\p{Ll}*\s)/u);
  if (said.length > 1 && said.every((s) => s.trim().split(/\s+/).length >= 3)) return said.flatMap((s) => splitLong(s.trim().replace(/(?<!\b[ap]\.m)\.$/, "")));
  if (line.length <= 170) return [line];
  return line.split(/(?<=[.;])\s+(?=\p{Lu}|(?:tambi[eé]n|adem[aá]s|luego|despu[eé]s|also|then)\b)/u).flatMap((s) => {
    // «Ayudé a mi tía en su restaurante de 2022 a 2024: tomaba los pedidos, llevaba los platos, cobraba…»: el trabajo y cada tarea, aparte.
    const told = /^([^:]{40,}):\s+(.+)$/.exec(s);
    const tasks = told?.[2].split(/[,;]\s+(?![^(]*\))/) ?? [];
    if (told && tasks.length >= 3 && tasks.every((t) => t.length < 90)) return [told[1], ...tasks];
    // «cargue de camiones, recibir la mercancía, contar…»: cada función es una línea citable.
    const parts = s.split(/[,;]\s+(?![^(]*\))/);
    // «Analicé datos con A, B, y C, identificando…» es una sola tarea con su lista; y una lista de programas se lee completa.
    const listed = /^\s*[•·●▪■◦○‣►▶➢➤✓✔*]/u.test(line) || parts.some((p) => CLOSES.test(p)) || parts.slice(1).every((p) => p.trim().split(/\s+/).length <= 3);
    return s.length > 170 && parts.length >= 4 && s.length / parts.length < 90 && !listed ? parts : [s];
  }).map((s) => s.trim()).filter(Boolean);
}

const COUNTRY = /,\s*(Colombia|Venezuela|Ecuador|Per[uú]|Panam[aá]|M[eé]xico|Chile|Argentina|Costa Rica|Bolivia|Rep[uú]blica Dominicana|Espa[nñ]a|Spain|United States|USA|Canad[aá])(?=\s*(?:$|[|·•\-–—(]))/iu;
const countryOf = (opening: string[]): { country?: string } => { const name = opening.map((l) => COUNTRY.exec(l)?.[1]).find(Boolean); return name ? { country: name } : {}; };

export function readCv(pasted: string): CvSource {
  const original = unwrapText(pasted);
  const removed = new Set<string>();
  const emails = original.match(EMAIL) ?? [];
  const opening = original.split(/\r?\n/).filter((l) => l.trim()).slice(0, 7);
  // En el encabezado, una dirección suelta en minúsculas («sorjuela.ejemplo.test») también es su página; más abajo puede ser el nombre de una empresa.
  const bareLinks = opening.filter((l) => /[|·•]|\d{3}|@/.test(l) || BARE_LINK.exec(l)?.[0] === l.trim()).flatMap((l) => l.replace(EMAIL, " ").replace(URL_RE, " ").match(BARE_LINK) ?? []);
  const links = [...new Set([...(original.match(URL_RE) ?? []), ...[...original.replace(URL_RE, " ").matchAll(NAMED_LINK)].map((m) => m[2]), ...bareLinks].map((u) => (u.startsWith("http") ? u : `https://${u}`)))];
  let name = "";
  let phone = "";
  let inReferences = false;
  const texts: string[] = [];

  // eslint-disable-next-line no-control-regex -- quitar signos invisibles es justo lo que hace
  for (const rawLine of original.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").split(/\r?\n/)) {
    let line = rawLine.trim();
    if (!line) continue;
    if (HEADING_REFS.test(line)) {
      inReferences = true;
      removed.add("referencias");
      continue;
    }
    if (inReferences && HEADING.test(norm(line))) inReferences = false;
    if (inReferences) continue;
    if (noteToMachine(line)) {
      removed.add("texto dirigido a la IA");
      continue;
    }
    // «Buenas tardes, mi nombre es Luz Mery Cuero, vivo en Cali y mi celular es…»: el nombre está dentro de la frase, y lo demás del saludo no es del CV.
    if (!name && SAYS_NAME.test(line)) {
      name = SAYS_NAME.exec(line)![1];
      phone ||= (line.match(PHONE) ?? [""])[0].trim();
      const sentences = line.split(/(?<=[\p{L}\d)][.!?])\s+(?=\p{Lu})/u);
      line = sentences.flatMap((t) => {
        if (!GREETED.test(norm(t))) return [t];
        const rest = t.replace(/\.$/, "").split(/,\s+|\s+y\s+(?=(?:mi|el|vivo|tengo)\b)|\s+and\s+(?=(?:my|i)\b)/i).filter((c) => !GREETING.test(norm(c))).join(", ");
        return rest.split(/\s+/).length >= 3 ? [`${rest.replace(/^\p{Ll}/u, (c) => c.toUpperCase())}.`] : [];
      }).join(" ");
    }
    if (!name) {
      const labelled = /^\s*nombres?(?: completo| y apellidos)?\s*:?\s+(.+)$/i.exec(line);
      const head = labelled?.[1] ?? line.split(/\s[—–|]\s/)[0];
      if (labelled || (texts.length < 3 && looksLikeName(head))) {
        name = head.trim();
        line = line.replace(labelled ? line : head, "").replace(/^\s*[—–|]\s*/, "").trim();
        if (!line) continue;
      }
    }
    if (!phone) phone = (line.match(PHONE) ?? [""])[0].trim();
    const bare = bareLinks.reduce((t, l) => t.replace(l, ""), line.replace(EMAIL, "").replace(URL_RE, "").replace(NAMED_LINK, "").replace(PHONE, ""));
    // «Celular» es una etiqueta si había un número o lleva dos puntos; en «la aplicación del celular» es parte del dato.
    const label = bare !== line ? /\b(?:cel(?:ular)?|tel(?:[ée]fono)?|correo|e-?mail|datos personales)\b\s*[:.]?(?=\s*(?:$|[|·/,.-]))/gi : /\b(?:cel(?:ular)?|tel(?:[ée]fono)?|correo|e-?mail|datos personales)\b\s*:(?=\s*(?:$|[|·/,-]))/gi;
    line = bare;
    for (const s of SENSITIVE) {
      const next = line.replace(s.re, "");
      if (next !== line) removed.add(s.label);
      line = next;
    }
    line = line
      .replace(label, "")
      .replace(label, "")
      .replace(/(?:\s*[|·/]\s*){2,}/g, " | ")
      .replace(/^[\s|·/,.-]+(?=\p{L})|[\s|·/,–—-]+$/gu, "")
      .replace(/(?:\s*\.){2,}$/, ".")
      .trim();
    if (!/[\p{L}\d]{2}/u.test(line) || /^(?:hoja de vida|curr[ií]culum(?: vitae)?|cv|resume|datos personales|documento|cel|email|correo|tel[ée]fono)\s*:?$/i.test(line)) continue;
    texts.push(...splitLong(line));
  }

  // «CLAUDIA MILENA» y, en el otro renglón, «GÓMEZ ZULUAGA»: el correo confirma que ese es el apellido.
  const second = texts[0] ?? "";
  if (name && name.split(/\s+/).length === 2 && name === name.toUpperCase() && /^\p{Lu}[\p{Lu}'’-]+(?: \p{Lu}[\p{Lu}'’-]+)?$/u.test(second) && !HEADING.test(norm(second)) && texts[1] !== texts[1]?.toUpperCase()
    // Un oficio en mayúsculas debajo del nombre («CONTADOR») casi siempre se repite más abajo, o termina como oficio.
    && !/(?:dor|dora|ista|er[oa]|ari[oa]|og[oa]|ente|iente|ic[oa]|ar|er|or|ing|ant|yst|ana?do|ada)$/.test(norm(second)) && !texts.slice(1).some((t) => norm(second).split(/\s+/).some((w) => norm(t).split(/[^a-z]+/).includes(w)))) name = `${name} ${texts.splice(0, 1)[0]}`;
  else if (name && name.split(/\s+/).length <= 2 && emails[0]) {
    const user = norm(emails[0].split("@")[0]);
    const at = texts.slice(0, 2).findIndex((t) => /^\p{Lu}[\p{L}'’-]+(?: \p{Lu}[\p{L}'’-]+){0,2}$/u.test(t) && norm(t).split(/\s+/).some((w) => w.length >= 4 && user.includes(w)) && !HEADING.test(norm(t)));
    if (at >= 0 && !norm(name).split(/\s+/).slice(1).some((w) => w.length >= 4 && user.includes(w))) name = `${name} ${texts.splice(at, 1)[0]}`;
  }

  return {
    name: tidyName(name),
    email: emails[0] ?? "",
    phone,
    city: findCity(original),
    ...countryOf(opening),
    links: links.slice(0, 3),
    lines: texts.map((text, i) => ({ id: i + 1, text })),
    removed: [...removed]
  };
}

const CITIES =
  "Bogotá D.C.|Bogotá|Medellín|Cali|Barranquilla|Cartagena|Cúcuta|Bucaramanga|Pereira|Manizales|Ibagué|Armenia|Neiva|Villavicencio|Pasto|Santa Marta|Montería|Popayán|Valledupar|Tunja|Sincelejo|Soacha|Itagüí|Envigado|Bello|Palmira|Caracas|Maracaibo|Valencia|Barquisimeto|Maracay|Mérida|San Cristóbal|Puerto Ordaz|Acarigua|Araure|Guanare|Barinas|Maturín|Cumaná|Puerto La Cruz|Los Teques|Cabimas|Ciudad Bolívar|Ciudad Guayana|Yopal|Riohacha|Quibdó|Barrancabermeja|Buenaventura|Tuluá|Cartago|Rionegro|Chía|Zipaquirá|Facatativá|Floridablanca|Piedecuesta|Dosquebradas|Apartadó|Ocaña|Ipiales|Sabaneta|Fusagasugá|Girardot|Duitama|Sogamoso";
/** Otras ciudades donde alguien puede vivir; las de arriba también se buscan en la vacante. */
const HOMES = `${CITIES}|Yumbo|Jamundí|Mosquera|Funza|Chiquinquirá|La Ceja|Marinilla|Turbo|Caucasia|Girón|San Gil|Santa Rosa de Cabal|Calarcá|La Dorada|Chinchiná|Buga|Tumaco|Túquerres|Maicao|Ciénaga|Magangué|Soledad|Malambo|Lorica|Arauca|Florencia|Pitalito|Garzón|Espinal|Melgar|Mocoa|Pamplona|Aguachica|Quito|Guayaquil|Lima`;

/** La ciudad donde es el trabajo: «en Bucaramanga, con viajes a Cúcuta» es Bucaramanga. */
export const jobCity = (posting: string): string => new RegExp(`(?<!\\p{L})(?:en|in) (${CITIES.replace(/\./g, "\\.")})(?!\\p{L})`, "u").exec(posting)?.[1] ??
  // «Busca auxiliar de cocina para Cúcuta».
  new RegExp(`(?:[Bb]usca(?:mos)?|[Rr]equiere|[Ss]olicita|[Vv]acante|[Cc]argo) [^.\\n]{3,80} para (${CITIES.replace(/\./g, "\\.")})(?!\\p{L})`, "u").exec(posting)?.[1] ?? "";

/** Solo en el encabezado (primeras líneas o «Ciudad: …»): más abajo puede ser la de una empresa. */
function findCity(original: string): string {
  const head = original.split(/\r?\n/).filter((l) => l.trim());
  const known = (text: string) => HOMES.split("|").map((c) => ({ c, at: new RegExp(`(?:^|[^a-z])${norm(c).replace(/\\./g, "\\\\.")}(?:$|[^a-z])`).exec(norm(text))?.index ?? -1 })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at || b.c.length - a.c.length)[0]?.c ?? "";
  // La que está junto al teléfono o al correo manda: «Conozco las rutas de Bogotá a la Costa», en el perfil, no dice dónde vive.
  const reach = head.slice(0, 7).filter((l) => l.length <= 160 && (l.match(EMAIL) || l.match(PHONE)) && !/\b(?:vivo|resido|i live)\b/i.test(l));
  for (const l of reach) {
    const [, town = "", region = ""] = /(?:^|[|·•] *)(\p{Lu}[\p{L}' ]{2,28}), *(\p{Lu}[\p{L} ]{3,20}?) *(?:$|[|·•])/u.exec(l) ?? [];
    const beside = known(l) || (region && isPlace(region) ? town.trim() : "");
    if (beside) return beside;
  }
  const plain = norm([...head.filter((l) => /^\s*ciudad\b/i.test(l)), ...head.slice(0, 5),
    // Con el nombre en dos renglones y el teléfono y el correo en los suyos, la ciudad queda más abajo; ahí cuenta solo si está sola en su renglón.
    ...head.slice(5, 9).filter((l) => HOMES.split("|").some((c) => norm(l).trim() === norm(c)))].join("\n"));
  return known(plain);
}

function tidyName(name: string): string {
  const upper = name === name.toUpperCase();
  const lower = name === name.toLowerCase();
  if (!upper && !lower) return name.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  return name
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (/^(de|del|la|las|los|y)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/** La vacante sin frases dirigidas a la IA ni enlaces; sigue siendo solo dato. */
export function readJob(job: { title: string; text: string }): { title: string; text: string; attacked: boolean } {
  const kept: string[] = [];
  let attacked = noteToMachine(job.title);
  for (const line of job.text.split(/\r?\n/)) {
    if (noteToMachine(line)) {
      attacked = true;
      continue;
    }
    kept.push(line.replace(URL_RE, "").replace(EMAIL, ""));
  }
  return { title: attacked && noteToMachine(job.title) ? "" : job.title, text: kept.join("\n").trim(), attacked };
}

export function linesText(source: CvSource, ids?: number[]): string {
  const wanted = ids ? new Set(ids) : null;
  return source.lines.filter((l) => !wanted || wanted.has(l.id)).map((l) => l.text).join("\n");
}

export function contains(source: CvSource, value: string): boolean {
  return norm(linesText(source)).includes(norm(value));
}
