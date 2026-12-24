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

const NUMBER_WORDS: Record<string, string> = {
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

export function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max);
  const space = cut.lastIndexOf(" ");
  return space > max * 0.8 ? cut.slice(0, space) : cut;
}
