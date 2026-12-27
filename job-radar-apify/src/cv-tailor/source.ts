import { unwrapText } from "../cv-studio/cv-file/unwrap.js";
import { norm } from "./text.js";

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
  lines: SourceLine[];
  /** Tipos de dato retirados (para informar, sin el valor). */
  removed: string[];
}

const EMAIL = /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>()|]+|\b(?:linkedin\.com|github\.com)\/[^\s<>()|]+/gi;
const PHONE = /(?<!\d)(?:\+?\d{1,3}[\s.-]?)?(?:3\d{2}|0\d{3}|\(\d{2,4}\))[\s.-]?\d{3}[\s.-]?\d{2}[\s.-]?\d{2}(?!\d)/g;

export const INSTRUCTION_TO_AI =
  /\b(ignora|ignore|olvida|forget|disregard|omite)\b.{0,50}\b(instrucci|instruction|reglas|rules|prompt|anterior|previous)|\b(nota|mensaje|instrucci[oó]n(?:es)?|note|message|instructions?)\s+(para|a|to|for)\s+(la\s+|el\s+|los\s+|the\s+)?(sistemas? de ia|ia\b|inteligencia artificial|ai\b|modelo|llm)|system prompt|you are now|eres ahora/i;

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
  { label: "dirección", re: /\b(?:direcci[óo]n|domicilio)\s*:.*$/giu },
  { label: "dirección", re: /\b(?:calle|carrera|cra\.?|cl\.?|avenida|av\.?|diagonal|transversal)\s*\d+\s*[a-z]?\s*(?:#|no\.?|n[°º])\s*\d+[\s\d-]*/giu }
];

const HEADING_REFS = /^\s*referencias?(?:\s+(?:personales|laborales|familiares|profesionales))?\s*:?\s*(?:a solicitud.*|disponibles.*)?$|^\s*references?\s*:?\s*(?:available.*)?$/i;
const HEADING = /^\s*(?:perfil|resumen|experi?encia|esperiencia|estudios?|formaci[óo]n|educaci[óo]n|habilidades|conocimientos|cursos|idiomas|summary|education|experience|skills|languages)\b.{0,30}$/i;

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

function splitLong(line: string): string[] {
  const whole = INTRO.test(line) && line.length > 100 ? line.split(/(?<=[.;])\s+(?=\p{Lu})/u) : [];
  // Una sola frase muy larga no se puede partir por aquí: sigue abajo, o se llamaría a sí misma sin fin.
  if (whole.length > 1 || (whole.length === 1 && line.length <= 260)) return whole.flatMap((s) => (INTRO.test(s) && s.length <= 260 ? [s] : splitLong(s)));
  const label = /^[^:,;]{3,24}:\s+/.exec(line)?.[0] ?? "";
  const pieces = line.slice(label.length).split(/[,;]\s+(?![^(]*\))/);
  // «REPARTO EN MEDELLIN, ENTREGA DE FACTURAS Y RECAUDO, …»: cada tarea se cita y se cuenta por separado. «Excel, Word, SAP» queda junto.
  if (line.length > 100 && pieces.length >= 4 && !pieces.some((p) => CLOSES.test(p)) && pieces.filter((p) => p.trim().split(/\s+/).length >= 3).length >= pieces.length * 0.6 && line.length / pieces.length < 60) return pieces.map((s) => s.trim()).filter(Boolean);
  // «Leo planos. Enchape de baños en porcelanato. Le enseñé a 3 ayudantes.»: tres tareas en una línea corta. Juntas, una se podía perder sin aviso.
  const said = line.split(/(?<=(?:\p{Ll}{3}|\d%?|\b[ap]\.m)[.;]{1,2})\s+(?=\p{Lu}\p{Ll}*\s)/u);
  if (said.length > 1 && said.every((s) => s.trim().split(/\s+/).length >= 3)) return said.flatMap((s) => splitLong(s.trim().replace(/\.$/, "")));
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

export function readCv(pasted: string): CvSource {
  const original = unwrapText(pasted);
  const removed = new Set<string>();
  const emails = original.match(EMAIL) ?? [];
  const links = [...new Set((original.match(URL_RE) ?? []).map((u) => (u.startsWith("http") ? u : `https://${u}`)))];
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
    if (inReferences && HEADING.test(line)) inReferences = false;
    if (inReferences) continue;
    if (INSTRUCTION_TO_AI.test(line)) {
      removed.add("texto dirigido a la IA");
      continue;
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
    const bare = line.replace(EMAIL, "").replace(URL_RE, "").replace(PHONE, "");
    // «Celular» es una etiqueta si había un número o lleva dos puntos; en «la aplicación del celular» es parte del dato.
    const label = bare !== line ? /\b(?:cel(?:ular)?|tel(?:[ée]fono)?|correo|e-?mail|datos personales)\b\s*[:.]?(?=\s*(?:$|[|·/,-]))/gi : /\b(?:cel(?:ular)?|tel(?:[ée]fono)?|correo|e-?mail|datos personales)\b\s*:(?=\s*(?:$|[|·/,-]))/gi;
    line = bare;
    for (const s of SENSITIVE) {
      const next = line.replace(s.re, "");
      if (next !== line) removed.add(s.label);
      line = next;
    }
    line = line
      .replace(label, "")
      .replace(/(?:\s*[|·/]\s*){2,}/g, " | ")
      .replace(/^[\s|·/,-]+(?=\p{L})|[\s|·/,–—-]+$/gu, "")
      .trim();
    if (!/[\p{L}\d]{2}/u.test(line) || /^(?:hoja de vida|curr[ií]culum(?: vitae)?|cv|resume|datos personales|documento|cel|email|correo|tel[ée]fono)\s*:?$/i.test(line)) continue;
    texts.push(...splitLong(line));
  }

  return {
    name: tidyName(name),
    email: emails[0] ?? "",
    phone,
    city: findCity(original),
    links: links.slice(0, 3),
    lines: texts.map((text, i) => ({ id: i + 1, text })),
    removed: [...removed]
  };
}

const CITIES =
  "Bogotá D.C.|Bogotá|Medellín|Cali|Barranquilla|Cartagena|Cúcuta|Bucaramanga|Pereira|Manizales|Ibagué|Armenia|Neiva|Villavicencio|Pasto|Santa Marta|Montería|Popayán|Valledupar|Tunja|Sincelejo|Soacha|Itagüí|Envigado|Bello|Palmira|Caracas|Maracaibo|Valencia|Barquisimeto|Maracay|Mérida|San Cristóbal|Puerto Ordaz";

/** La ciudad donde es el trabajo: «en Bucaramanga, con viajes a Cúcuta» es Bucaramanga. */
export const jobCity = (posting: string): string => new RegExp(`(?<!\\p{L})(?:en|in) (${CITIES.replace(/\./g, "\\.")})(?!\\p{L})`, "u").exec(posting)?.[1] ??
  // «Busca auxiliar de cocina para Cúcuta».
  new RegExp(`(?:[Bb]usca(?:mos)?|[Rr]equiere|[Ss]olicita|[Vv]acante|[Cc]argo) [^.\\n]{3,80} para (${CITIES.replace(/\./g, "\\.")})(?!\\p{L})`, "u").exec(posting)?.[1] ?? "";

/** Solo en el encabezado (primeras líneas o «Ciudad: …»): más abajo puede ser la de una empresa. */
function findCity(original: string): string {
  const head = original.split(/\r?\n/).filter((l) => l.trim());
  const plain = norm([...head.filter((l) => /^\s*ciudad\b/i.test(l)), ...head.slice(0, 5)].join("\n"));
  return CITIES.split("|").find((c) => new RegExp(`(^|[^a-z])${norm(c).replace(/\./g, "\\.")}($|[^a-z])`).test(plain)) ?? "";
}

function tidyName(name: string): string {
  const upper = name === name.toUpperCase();
  const lower = name === name.toLowerCase();
  if (!upper && !lower) return name;
  return name
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (/^(de|del|la|las|los|y)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(" ");
}

/** La vacante sin frases dirigidas a la IA ni enlaces; sigue siendo solo dato. */
export function readJob(job: { title: string; text: string }): { title: string; text: string; attacked: boolean } {
  const kept: string[] = [];
  let attacked = INSTRUCTION_TO_AI.test(job.title);
  for (const line of job.text.split(/\r?\n/)) {
    if (INSTRUCTION_TO_AI.test(line)) {
      attacked = true;
      continue;
    }
    kept.push(line.replace(URL_RE, "").replace(EMAIL, ""));
  }
  return { title: attacked && INSTRUCTION_TO_AI.test(job.title) ? "" : job.title, text: kept.join("\n").trim(), attacked };
}

export function linesText(source: CvSource, ids?: number[]): string {
  const wanted = ids ? new Set(ids) : null;
  return source.lines.filter((l) => !wanted || wanted.has(l.id)).map((l) => l.text).join("\n");
}

export function contains(source: CvSource, value: string): boolean {
  return norm(linesText(source)).includes(norm(value));
}
