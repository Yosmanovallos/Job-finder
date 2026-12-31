import { sameWord } from "./evidence.js";
import { VERBS } from "./first-person.js";
import { contentWords, norm, PLACES } from "./text.js";

// Lo pequeño que en la prueba final del 2026-12-28 hacía ver descuidado un CV bien contado:
// un departamento entre las habilidades, el SOAT anunciado como destreza, la ciudad repetida al final.

const REGIONS = new Set(("amazonas|antioquia|arauca|atlantico|bolivar|boyaca|caldas|caqueta|casanare|cauca|cesar|choco|cordoba|cundinamarca|guainia|guajira|la guajira|guaviare|huila|magdalena|meta|narino|norte de santander|putumayo|quindio|risaralda|san andres|santander|sucre|tolima|valle|valle del cauca|vaupes|vichada" +
  "|colombia|venezuela|ecuador|peru|panama|mexico|chile|argentina|espana" +
  "|anzoategui|apure|aragua|barinas|carabobo|cojedes|delta amacuro|falcon|guarico|lara|merida|miranda|monagas|nueva esparta|portuguesa|tachira|trujillo|vargas|yaracuy|zulia|distrito capital").split("|"));
const place = (t: string) => norm(t).replace(/\b(?:estado|state|departamento(?: de)?|island|isla(?: de)?)\b/g, " ").replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
/** «Nariño», «Pasto», «estado Lara»: un lugar, no algo que se sabe hacer. `city` es la ciudad que ya se leyó. */
export const isPlace = (text: string, city = ""): boolean => { const t = place(text); return REGIONS.has(t) || PLACES.has(t) || (city !== "" && t === place(city)); };

/** «Montería, Córdoba — disponible para trasladarme» → «Disponible para trasladarme»; «Bogotá, Colombia (UTC-5)» → vacío. Sin un lugar al comienzo, igual. */
export function withoutPlace(text: string, city = ""): string {
  const parts = text.split(/\s*(?:,|—|–|\||·|•|;| - |(?=\())\s*/u).filter(Boolean);
  if (parts.length < 2) return isPlace(text, city) ? "" : text;
  let at = 0;
  while (at < parts.length && isPlace(parts[at], city)) at++;
  // «Barquisimeto, estado Lara»: con el departamento al lado, lo primero también es un lugar.
  if (at === 0 && parts.every((p) => /^\(?\p{Lu}/u.test(p) && contentWords(p).length <= 3) && parts.some((p) => isPlace(p, city))) return "";
  if (at === 0 && isPlace(parts[1], city) && /^\p{Lu}/u.test(parts[0]) && contentWords(parts[0]).length <= 3) for (at = 2; at < parts.length && isPlace(parts[at], city);) at++;
  if (!at) return text;
  const rest = parts.slice(at).filter((p) => !/^\(?(?:utc|gmt)\b/i.test(p) && !/^\((?:vengo|vine) de\b/i.test(p)).join(", ").replace(/^\((.*)\)$/u, "$1");
  return rest && rest.replace(/^\p{Ll}/u, (c) => c.toUpperCase());
}

const PAPER = /^(?:soat|libreta militar.*|licencias? .*|licencia|driver'?s license.*|rut|arl|eps|pase .*|carne .*|cedula.*|pasaporte.*|tarjeta profesional.*|antecedentes.*|certificados? .*|diplomado .*|curso .*)$/;
const PEOPLE = /^(?:auxiliares|asistentes|ayudantes|obreros|operarios|proveedores|clientes|transportadores|transportistas|estudiantes|pacientes|conductores|supervisores|vendedores|tecnicos|ingenieros|practicantes|pasantes|empleados|suppliers|customers|clients|students|patients|drivers|assistants|employees)(?: (?:contables|administrativos|de \p{L}+))?$/u;
/** «Remoto y global»: dónde o cómo trabaja, no lo que sabe hacer. */
const PLACED = /^(?:(?:remot[oa]|global|hibrid[oa]|presencial|remote|hybrid|on-?site)(?: (?:y|and|&|\/) )?)+$/;
/** «Learning Next.js in my free time»: todavía lo está aprendiendo. */
const LEARNING = /^(?:learning|aprendiendo|estudiando|studying) /;
const BARE = /^(?:ciencias|desperdicio|calidad|servicio|trabajo|produccion|materiales|equipos?|proyectos?|personal|office|quality|service|projects?|waste|science)$/;
/** Lo que no se anuncia como habilidad: un lugar, un papel, la gente con la que trabajó o una palabra que sola no dice nada. */
export function notASkill(text: string, city = ""): boolean {
  const t = norm(text).trim();
  return isPlace(text, city) || PAPER.test(t) || PEOPLE.test(t) || BARE.test(t) || PLACED.test(t) || LEARNING.test(t);
}

/** «Esperiencia» y «experiencia», «porselanato» y «porcelanato» suenan igual: es la misma palabra con otra ortografía. */
export const sound = (word: string): string => word.toLowerCase().replace(/ñ/g, "ñ").replace(/ñ/g, "1").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
  .replace(/ch/g, "2").replace(/h/g, "").replace(/ll/g, "y").replace(/g(?=[ei])/g, "j").replace(/gu(?=[ei])/g, "g").replace(/qu/g, "k").replace(/cc(?=[ei])/g, "c").replace(/c(?=[ei])/g, "s").replace(/c/g, "k").replace(/z/g, "s").replace(/x(?=\p{L})/gu, "s").replace(/v/g, "b").replace(/(.)\1+/g, "$1").replace(/m(?=[bp])/g, "n");

/** «Educar al paciente», «Liderar equipos»: es lo que manda la vacante, no el nombre de algo que la persona sabe. */
export const asTask = (text: string): boolean => /\s/.test(text.trim()) && (VERBS.has(norm(text).trim().split(/\s+/)[0]) || /^[a-z]{2,}(?:ar|er|ir) (?:al?|el|las?|los|un|una) /.test(norm(text).trim()));

/**
 * El titular lleva el oficio y pocas palabras que alguien buscaría. Cada término ya pasó sus revisiones; aquí se quita lo que suena a lista:
 * papeles, lugares y gente, una sigla que el CV no trae, y más de una palabra suelta que no sea un programa («Inyectores, Embrague»).
 */
export function announced(terms: string[], lines: string[], named: string[], city = "", met?: string[]): string[] {
  const plain = (t: string) => ` ${norm(t).replace(/[^a-z0-9+#.]+/g, " ").trim()} `;
  let loose = 0;
  return terms.filter((term) => {
    const words = contentWords(term);
    if (/\bm[aá]s de \d|\bover \d|\d\+? (?:a|to|-) \d/i.test(term)) return false;
    if (/,/.test(term) || asTask(term) || notASkill(term, city) || !words.length || words.length > 5) return false;
    if ((term.match(/\b\p{Lu}{3,}\b/gu) ?? []).some((x) => !lines.some((l) => plain(l).includes(plain(x))))) return false;
    // «Wine Pairing» de quien recomienda vinos: traducido, más de la mitad del término tiene que estar en una misma línea.
    if (met && !met.some((t) => norm(t).includes(norm(term))) && !lines.some((l) => { const own = contentWords(l); return words.filter((w) => own.some((x) => sameWord(w, x))).length > words.length / 2; })) return false;
    return words.length > 1 || named.some((n) => plain(n).includes(plain(term))) || ++loose <= 1;
  }).slice(0, 3);
}

/** Lo que un traductor confunde y cambia el hecho: depurar una base es limpiarla, y un regente de farmacia no es un supervisor. */
const FALSE_FRIENDS: [RegExp, RegExp, string][] = [
  [/\bdepur\w+ (?:de |la |una |las |el )*(?:bases?|datos|registros?|cartera)\b/, /\b(d)ebug(?:ged|ging)?(?= (?:an? |the )?(?:databases?|data|records?)\b)/i, "clean"],
  [/\bregentes?\b/, /\bsupervisors?\b/i, "pharmacy technologists"]
];
export function rightWord(text: string, own: string): string {
  let out = text.replace(/(?<=\b(?:and|including) |, )reported (?=generation|preparation|writing\b)/gi, "report ");
  for (const [said, wrong, right] of FALSE_FRIENDS) {
    if (!said.test(norm(own))) continue;
    out = out.replace(wrong, (w) => { const r = right === "clean" ? (/ged$/i.test(w) ? "cleaned" : /ging$/i.test(w) ? "cleaning" : "clean") : right; return /^\p{Lu}/u.test(w) ? r.replace(/^./, (c) => c.toUpperCase()) : r; });
  }
  return out;
}

/** «Proficient in» no es «experto en», ni «conocimiento de» es «extensive experience»: al traducir, el nivel no puede subir. */
const RAISED: [RegExp, RegExp, string][] = [
  [/^$/, /(?<!\p{L})proficiente (?=en(?!\p{L}))/giu, "competente "],
  [/\bexpert/, /(?<!\p{L})expert[oa]s? (?=en(?!\p{L}))/giu, "competente "],
  [/\bexpert/, /(?<!\p{L})experts? (?=(?:in|at)(?!\p{L}))/giu, "skilled "],
  [/\bexpert/, /(?<!\p{L})expertise (?=in(?!\p{L}))/giu, "experience "],
  [/\b(?:ampli|vast|extens|broad|wide|deep|profund|solid|strong|robust)/, /(?<!\p{L})(?:amplia|vasta|extensa|s[oó]lida) (?=experiencia)/giu, ""],
  [/\b(?:ampli|vast|extens|broad|wide|deep|profund|solid|strong|robust)/, /(?<!\p{L})(?:extensive|vast|broad|deep|strong|solid) (?=experience|knowledge|background)/giu, ""],
  [/\b(?:ampli|vast|extens|broad|wide|deep|profund|solid|strong|robust)/, /(?<=conocimientos?) (?:profundos?|s[oó]lidos?|amplios?|avanzados?)(?!\p{L})/giu, ""],
  [/\b(?:avanz|advanced|expert|domin|master)/, /(?<!\p{L})(?:con )?dominio avanzado (?=de)/giu, "manejo "],
  [/\b(?:especialis|especializ|speciali[sz])/, /(?<!\p{L})especialista (?=en(?!\p{L}))/giu, "con experiencia "],
  [/\b(?:especialis|especializ|speciali[sz])/, /(?<!\p{L})(?:specialist|specialized) (?=in(?!\p{L}))/giu, "experienced "]
];
export function trueLevel(text: string, own: string): string {
  const said = norm(own);
  let out = text;
  for (const [level, raised, plain] of RAISED) if (!level.test(said)) out = out.replace(raised, (w) => (/^\p{Lu}/u.test(w) ? plain.replace(/^./, (c) => c.toUpperCase()) : plain));
  return /^\p{Lu}/u.test(text) ? out.replace(/^\p{Ll}/u, (c) => c.toUpperCase()) : out;
}

/** «Ahí hago el aseo de 5 pisos», «Antes de eso trabajé en casa de familia»: una frase no es un cargo. Queda lo que hacía, con sus palabras; si no se sabe, vacío. */
export function tradeOf(role: string): string {
  if (!/^(?:ahi|alli|aqui|antes|despues|luego|desde|entonces|tambien|yo|me|he|soy|estoy|estuve|trabaj(?:e|o|aba)|hago|hice|hacia|i|then|before)\b/.test(norm(role))) return role;
  const up = (t: string) => t.replace(/[\s,.;]+$/, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
  const as = /\b(?:trabaj(?:é|e|o|aba)|soy|worked|estuve|estoy) (?:de|como|as an?) ([\p{L} ]{4,40})/iu.exec(role)?.[1];
  if (as) return up(as);
  const at = /\btrabaj(?:é|e|o|aba) en (casas? de familia)/iu.exec(role)?.[1];
  if (at) return `Trabajo en ${at.toLowerCase()}`;
  const does = /\b(?:hago|hice|hacía|hacia) (?:el |la |los |las )?((?:aseo|limpieza|domicilios?|mensajería|vigilancia|celaduría|jardinería|pintura|construcción|ventas|cocina|oficios varios))(?!\p{L})/iu.exec(role)?.[1];
  return does ? up(does) : "";
}
