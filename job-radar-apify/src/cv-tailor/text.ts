/** Sin tildes, en minúscula y con espacios simples. */
export function norm(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

const STOP = new Set(
  ("de del la las el los y e o u a al en por para con sin un una unos unas que se su sus como mas es fue ser lo le les mi mis tu entre sobre desde hasta " +
    "the of and or to in for with on as by an is are was were at from that this my our their be been into using through across")
    .split(" ")
);

export function words(text: string): string[] {
  return norm(text).split(/[^a-z0-9+#%./-]+/).map((w) => w.replace(/^[./-]+|[./-]+$/g, "")).filter(Boolean);
}

export function contentWords(text: string): string[] {
  return words(text).filter((w) => w.length > 2 && !STOP.has(w));
}

export const NUMBER_WORDS: Record<string, string> = {
  dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10", once: "11", doce: "12", quince: "15", veinte: "20",
  treinta: "30", cuarenta: "40", cincuenta: "50", cien: "100", mil: "1000", cero: "0",
  two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", eleven: "11", twelve: "12", fifteen: "15", twenty: "20",
  thirty: "30", forty: "40", fifty: "50", hundred: "100", thousand: "1000", zero: "0"
};

/** Cifras de un texto, con miles y decimales unificados («1.300» = «1,300» = 1300; «1,2» = 1.2). */
export function numbersIn(text: string): string[] {
  const n = norm(text);
  const out: string[] = [];
  for (const m of n.matchAll(/(?<![a-z0-9.,])\d+(?:[.,]\d+)*/g)) {
    let v = m[0];
    // La unidad pegada («30k») multiplica; «225kva» o «s7» no.
    const thousands = /^k(?![a-z])/.test(n.slice(m.index + v.length));
    if (/^\d{1,3}([.,]\d{3})+$/.test(v)) v = v.replace(/[.,]/g, "");
    else v = v.replace(/,/g, ".");
    if (thousands) v = String(Number(v) * 1000);
    out.push(v.replace(/^0+(?=\d)/, ""));
  }
  for (const w of n.split(/[^a-z]+/)) if (NUMBER_WORDS[w]) out.push(NUMBER_WORDS[w]);
  return out;
}

/** Parecido de dos textos por palabras de contenido, sin importar el orden (0 a 1). */
export function similarity(a: string, b: string): number {
  const x = new Set(contentWords(a));
  const y = new Set(contentWords(b));
  if (!x.size && !y.size) return 1;
  let same = 0;
  for (const w of x) if (y.has(w)) same++;
  return same / (x.size + y.size - same || 1);
}

const ES = new Set("de del la las el los que y en por para con una uno su sus al como mas entre sobre desde hasta durante".split(" "));
const EN = new Set("the of and to in for with on as by an is are was were at from that this using through across within over".split(" "));

/** «es», «en» o null si el texto es muy corto o mezclado. */
export function detectLanguage(text: string, least = 3): "es" | "en" | null {
  let es = 0;
  let en = 0;
  for (const w of norm(text).split(/[^a-z]+/)) {
    if (ES.has(w)) es++;
    else if (EN.has(w)) en++;
  }
  if (es + en < least) return null;
  if (es >= 2 * en) return "es";
  if (en >= 2 * es) return "en";
  return null;
}

/** ¿La línea está en otro idioma? Basta una palabra propia de ese idioma y ninguna del pedido. */
const EN_WORDS = /\b(the|and|with|for|from|to|of|team|customers?|daily|weekly|monthly|calls?|tickets? per|during|below|above|response|handled?|managed|built|led|developed|wrote|sales|years?|months?|experience|skills|bilingual|support for|orders|warehouse)\b/;
const ES_WORDS = /\b(el|la|los|las|de|del|y|con|para|por|en|al|clientes?|equipo|diari\w+|mensual\w*|semanal\w*|manejo|atencion|ventas|anos|meses|experiencia|durante|apoyo|control)\b/;
export function foreignLine(text: string, lang: "es" | "en"): boolean {
  const n = norm(text);
  const [en, es] = [EN_WORDS.test(n), ES_WORDS.test(n)];
  return lang === "es" ? en && !es : es && !en;
}

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return space > max * 0.8 ? cut.slice(0, space) : cut;
}

const KEEP_UPPER = /^(sena|sas|s\.a\.s\.?|s\.a\.?|ltda|eps|ips|dian|soat|runt|erp|crm|wms|sap|iso|bpm|sql|qa|ti|it|rrhh|sst|niif|pos|glp|gps|epp|c[123]|b[123]|a[12])$/i;
const SMALL = /^(de|del|la|las|los|el|y|e|o|en|para|con|por|a|al|my|the|of|in|on|to|and|for|by|at|with|an|is|as|or|from|que|se|le|les|un|una|mi|su)$/i;

export const shouting = (text: string) => {
  const letters = text.replace(/[^\p{L}]/gu, "");
  return letters.length > 9 && /\s/.test(text.trim()) && letters.replace(/[^\p{Lu}]/gu, "").length > letters.length * 0.85;
};

export const PLACES = new Set("bogota medellin cali barranquilla cartagena cucuta bucaramanga pereira manizales ibague villavicencio monteria popayan valledupar itagui envigado caracas maracaibo colombia venezuela antioquia tolima".split(" "));
/** «CONOZCO LAS RUTAS» → «Conozco las rutas»; con `title`, como un nombre: «Transportes La Montañera». Las siglas quedan igual. */
export function calm(text: string, title = false): string {
  if (!shouting(text)) return text;
  return text
    .split(/(\s+)/)
    .map((w, i, all) => {
      // «Pruebas A/B»; y en un nombre, «Compañía La Ceiba Azul», pero «Jefe de la tienda».
      if (/^\W*\p{Lu}\/\p{Lu}\W*$/u.test(w)) return w;
      // «AFTER I COMPRESSED THE IMAGES»: en inglés, «I» siempre va en mayúscula.
      if (w === "I" && /\b(?:THE|MY|AND|AFTER|WHEN|WITH)\b/.test(text)) return w;
      if (title && i > 0 && /^(?:LA|EL|LOS|LAS)$/.test(w) && !SMALL.test(all[i - 2] ?? "de")) return w.charAt(0) + w.slice(1).toLowerCase();
      // «WHEN THEY NEED IT»: ahí «it» es la palabra inglesa. La sigla va al comienzo, tras «in», «the» o «de», o antes de su área.
      if (/^IT\W*$/.test(w) && i > 0 && !/^(?:IN|OF|THE|FOR|AND|DE|DEL|EN|Y|AN)$/.test(all[i - 2] ?? "") && !/^(?:SUPPORT|DEPARTMENT|TEAM|MANAGER|SPECIALIST|TECHNICIAN|ANALYST|SERVICES?|SYSTEMS?|SECURITY|INFRASTRUCTURE|EQUIPMENT|ASSETS|PROJECTS?|STAFF|HELP|ENGINEER|CONSULTANT|DIRECTOR)\b/.test(all[i + 2] ?? "") && !title) return w.toLowerCase();
      if (KEEP_UPPER.test(w.replace(/[^\p{L}\d.]/gu, "")) || (!/[aeiouáéíóú]/i.test(w) && !SMALL.test(w))) return w;
      const low = w.toLowerCase();
      return i === 0 || (title && !SMALL.test(w)) || PLACES.has(norm(w).replace(/[^a-z]/g, "")) ? low.replace(/\p{Ll}/u, (c) => c.toUpperCase()) : low;
    })
    .join("");
}

/** Copia las tildes de `reference` a las palabras iguales de `text` («academico» → «académico»). */
export function withAccents(text: string, reference: string): string {
  const marks = (w: string) => w.normalize("NFD").replace(/[^\u0301\u0303\u0308]/g, "").length;
  const best = new Map<string, string>();
  for (const w of reference.match(/\p{L}{4,}/gu) ?? []) if (marks(w) > marks(best.get(norm(w)) ?? "")) best.set(norm(w), w);
  return text.replace(/\p{L}{4,}/gu, (w) => {
    const good = best.get(norm(w));
    if (!good || marks(good) <= marks(w)) return w;
    return /^\p{Lu}/u.test(w) ? good.charAt(0).toUpperCase() + good.slice(1) : good;
  });
}
