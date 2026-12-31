import { claimIssues, movedNumbers, type Issue } from "./checks.js";
import { limitIssues } from "./limits.js";
import { contentWords, norm, NUMBER_WORDS, numbersIn } from "./text.js";

// La prueba palabra por palabra. Cada palabra con contenido que sale en el CV
// nuevo tiene que venir de las líneas que cita o de un término ya comprobado.
// Lo demás es «palabra nueva»: el verificador debe copiar las palabras exactas
// del CV que la respaldan y el código comprueba que esa copia existe. Sin
// prueba, la palabra no sale. La duda siempre juega contra el texto nuevo.

/** Verbos y conectores que no afirman nada por sí solos. */
const NEUTRAL = new Set(
  (
    "realic realiz hice hago hacer efectu trabaj labor durant ademas tambien cada diari incluy inclui mediant segun acuerd relaci tareas activid funcio respon proces general nuevo nueva nuevos nuevas propio propia mismo misma varios varias difere distin parte " +
    "experi anos meses aplic utilic utiliz emple usand usado usada usar uso empres area areas cargo puesto person " +
    "perfor carried work worked working during also including include using used use task tasks duties each across within various several multip role year years month experi handle handled compan team based both per " +
    "actual presen ejecut elabor efectu manten mantuv logr alcanz asi ademas mientra while via atend brind alist emit complet through " +
    // Hacer algo con las manos o el teclado. Si la línea no lo dice, el juez lo ve igual.
    "built build creat create made make wrote write devel redac escrib"
  ).split(" ").map((w) => w.slice(0, 5))
);

export const stem = (word: string) => word.replace(/[^a-z0-9+#%]/g, "").slice(0, 5);

function distance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 9;
  let row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const next = [i];
    for (let j = 1; j <= b.length; j++) next[j] = Math.min(row[j] + 1, next[j - 1] + 1, row[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    row = next;
  }
  return row[b.length];
}

const VERB = /(ar|er|ir|ando|iendo|ante|aba|aban|amos|ado|ada|ido|ida|ing|ed|es)$/;

/** Verbos irregulares del inglés: «wrote» y «written» son el mismo hecho. */
const ENGLISH = "write wrote written writing|run ran running|keep kept keeping|build built building|lead led leading|teach taught teaching|make made making|take took taken taking|sell sold selling|hold held holding|send sent sending|give gave given giving|find found finding|drive drove driven driving|grow grew grown growing|speak spoke spoken speaking|buy bought buying|bring brought bringing|win won winning|cut cutting|feed fed feeding|see saw seen seeing|go went gone going|do did done doing|get got getting|meet met meeting|pay paid paying|begin began begun|choose chose chosen choosing|know knew known"
  .split("|").reduce((all, set, i) => { for (const w of set.split(" ")) all.set(w, i); return all; }, new Map<string, number>());
/** «joining» y «joined», «files» y «filing»: la raíz sin la terminación regular. */
const regular = (w: string) => /^[a-z]{3,}(?:ed|ing|es|s)$/.exec(w) ? w.replace(/(?:ed|ing|es|s)$/, "").replace(/e$/, "").replace(/([bdglmnprt])\1$/, "$1") : w.replace(/e$/, "");

/** ¿La misma palabra, contando plural, conjugación, abreviatura y error de escritura? */
/** Se escriben parecido y no son lo mismo: sacar el pedido y empacarlo, un furgón y una furgoneta. */
const APART = [/^pick/, /^pack/, /^furgon(?:es)?$/, /^furgoneta/];
const distinctWords = (a: string, b: string) => {
  const [x, y] = [a, b].map((w) => APART.findIndex((re) => re.test(w)));
  return x >= 0 && y >= 0 && x !== y;
};
export function sameWord(a: string, b: string): boolean {
  if (a === b) return true;
  if (distinctWords(a, b)) return false;
  if (ENGLISH.has(a) && ENGLISH.get(a) === ENGLISH.get(b)) return true;
  if (/(?:ed|ing)$/.test(a) && regular(a).length >= (/(?:ed|ing)$/.test(b) ? 3 : 4) && regular(a) === regular(b)) return true;
  if (/(?:ed|ing)$/.test(b) && regular(b).length >= 4 && regular(a) === regular(b)) return true;
  const [short, long] = a.length <= b.length ? [a, b] : [b, a];
  // «aux» → «auxiliar», «bach» → «bachiller»: abreviatura de 3 o más letras.
  if (short.length >= 3 && short.length <= 4 && long.startsWith(short) && /^[a-z]+$/.test(short)) return true;
  if (short.length >= 5 && stem(a) === stem(b)) return true;
  // «saqué» y «sacar», «cargué» y «cargar», «alcancé» y «alcanzar»: cambia la letra, no el verbo.
  const root = (w: string) => w.replace(/que$/, "c").replace(/gue$/, "g").replace(/ce$/, "z").replace(/([cgz])(?:ar|o|a|aba|amos|ando)$/, "$1");
  if (short.length >= 5 && /[cgz]$/.test(root(a)) && root(a) === root(b)) return true;
  if (short.length === 4 && long.length <= 6 && long.startsWith(short)) return true;
  // «roté» y «rotar», «ayudé» y «ayudante»: conjugaciones de un verbo corto.
  if (short.length >= 4 && short.length <= 6 && VERB.test(long) && /[aeo]$/.test(short) && long.startsWith(short.slice(0, -1)) && long.length - short.length <= 4) return true;
  if (/\d/.test(a + b)) return false;
  // «Director» no es «rector» con dos letras de más.
  if (long.length - short.length === 2 && long.endsWith(short)) return false;
  return long.length >= 8 ? distance(a, b) <= 2 : long.length >= 6 && distance(a, b) <= 1;
}

/** Palabras del texto que no están en la prueba. */
export function newWords(text: string, evidence: string): string[] {
  const known = [...new Set(contentWords(evidence))];
  const out: string[] = [];
  for (const w of new Set(contentWords(text))) {
    // Las cifras se comprueban aparte, con lo que cuentan al lado.
    if (/^[\d.,%/+-]+$/.test(w) || w.length < 3) continue;
    // «tres técnicos» por «3 técnicos»: la cifra ya se comprobó.
    if (NUMBER_WORDS[w]) continue;
    if (NEUTRAL.has(stem(w)) || NEUTRAL.has(w)) continue;
    if (known.some((k) => sameWord(w, k))) continue;
    // «cargue/descargue», «on-line»: se mira por partes.
    const parts = w.split(/[./-]/).filter((p) => p.length > 2);
    if (parts.length > 1 && parts.every((p) => known.some((k) => sameWord(p, k)))) continue;
    out.push(w);
  }
  return out;
}

/** «diarios», «al día», «cada mes»… en una sola escala. */
const FREQUENCY: [string, RegExp][] = [
  ["hora", /\b(por hora|cada hora|hourly|per hour|an hour)\b/],
  ["día", /\b(diari\w+|al dia|por dia|cada dia|todos los dias|daily|per day|a day|every day|each day|por turno|per shift|turnos? de \d+ (?!h(?:ora|r)?s?\b)[a-z]+)\b/],
  ["semana", /\b(semanal\w*|a la semana|por semana|cada semana|cada \d+ dias|weekly|per week|a week|every week)\b/],
  ["quincena", /\b(quincenal\w*|cada quincena|biweekly)\b/],
  ["mes", /\b(mensual\w*|al mes|por mes|cada mes|monthly|per month|a month|every month|each month)\b/],
  ["trimestre", /\b(trimestral\w*|quarterly|per quarter)\b/],
  ["año", /\b(anual\w*|al ano|por ano|cada ano|annual\w*|yearly|per year|a year)\b/]
];

export function newFrequencies(text: string, evidence: string): string[] {
  const [t, e] = [norm(text), norm(evidence)];
  return FREQUENCY.filter(([, re]) => re.test(t) && !re.test(e)).map(([name]) => name);
}

/** «45 tiendas al día en una ruta de 260 clientes» no es «recorro a diario una ruta de 260»: el tiempo va con su cifra. */
export function movedFrequency(text: string, evidence: string): string | null {
  const near = (t: string, re: RegExp) => {
    const at = re.exec(t);
    if (!at) return null;
    const found = [...t.matchAll(/(?<![\d.,])\d[\d.,]*/g)].map((m) => ({ n: m[0].replace(/[.,]$/, ""), far: m.index! < at.index ? at.index - m.index! : m.index! - at.index - at[0].length })).filter((x) => !/^(19|20)\d\d$/.test(x.n));
    return found.sort((a, b) => a.far - b.far)[0]?.n ?? null;
  };
  const [t, e] = [norm(text), norm(evidence.split("\n")[0])];
  for (const [name, re] of FREQUENCY) {
    const [a, b] = [near(t, re), near(e, re)];
    if (a && b && a !== b && t.includes(b)) return name;
  }
  return null;
}

/** La frecuencia que traía la línea y el texto dejó caer: «programación diaria de 22 vehículos» no es «programé 22 vehículos». */
export function lostFrequencies(text: string, line: string): string[] {
  const [t, e] = [norm(text), norm(line)];
  const average = /\b(en promedio|promedio de|promedio|on average|average)\b/;
  // «En 2022 llevé productos refrigerados»: sin el año, parece que lo hizo siempre.
  const years = [...e.matchAll(/\b(?:en|durante|in|during) ((?:19|20)\d\d)\b(?! (?:a|y|to|and) (?:19|20)?\d)/g)].filter((m) => !t.includes(m[1])).map((m) => m[0]);
  return [...FREQUENCY.map(([, re]) => re), average].filter((re) => re.test(e) && !re.test(t)).map((re) => re.exec(e)![0]).concat(years);
}

export interface Claim {
  id: string;
  text: string;
  src: number[];
}

/**
 * Lo que el código puede decidir solo. `lines`: las líneas citadas (original y
 * versión corregida). `terms`: términos comprobados para esas líneas.
 */
export function checkClaim(claim: Claim, lines: string, terms: string[], whole: string): { facts: Issue[]; words: string[] } {
  // Un término comprobado cuenta como prueba de sus propias palabras, no de otras.
  const evidence = [lines, ...terms].join("\n");
  const facts = claimIssues(claim.id, claim.text, evidence, `${whole}\n${terms.join("\n")}`).filter((i) => i.kind === "fact");
  if (!claim.src.length) facts.push({ id: claim.id, kind: "fact", code: "no_source", message: "No cita ninguna línea." });
  for (const moved of movedNumbers(claim.text, lines)) facts.push({ id: claim.id, kind: "fact", code: "moved_number", message: `«${moved}»: el CV pone esa cifra con otra palabra. Usa la misma.` });
  // «En 2022 y 2024» son dos años sueltos; «2022-2024» diría tres seguidos.
  for (const [all, a, b] of norm(claim.text).matchAll(/\b((?:19|20)\d\d) ?(?:-|–|—| a | al | to |hasta) ?((?:19|20)\d\d)\b/g)) if (new RegExp(`\\b${a}(?:,| y| e| and) ?${b}\\b`).test(norm(lines))) facts.push({ id: claim.id, kind: "fact", code: "number", message: `«${all}»: la línea nombra dos años sueltos, no un período. Escríbelos igual.` });
  // «Coordiné 34 personas, implementando el WMS»: con dos líneas, el gerundio inventa que una cosa fue parte de la otra.
  const tied = new Set(claim.src).size > 1 ? /\s(while|mientras|para (?:el|la|los|las)|mediante|through)\s/i.exec(claim.text)?.[1] ?? /,\s+(\p{L}{3,}(?:ando|iendo|yendo|ing))\b/u.exec(claim.text)?.[1] : undefined;
  if (tied && !norm(lines).includes(norm(tied))) facts.push({ id: claim.id, kind: "fact", code: "joined", message: `«${tied}» une dos hechos que el CV cuenta aparte. Júntalos con «y» o deja uno.` });
  for (const f of newFrequencies(claim.text, lines)) facts.push({ id: claim.id, kind: "fact", code: "frequency", message: `La línea no dice que sea por ${f}. Quítalo.` });
  const shifted = movedFrequency(claim.text, lines);
  if (shifted && claim.src.length === 1) facts.push({ id: claim.id, kind: "fact", code: "moved_frequency", message: `El CV dice «por ${shifted}» de otra cifra. Déjalo junto a la misma.` });
  const owner = movedOwner(claim.text, lines);
  if (owner) facts.push({ id: claim.id, kind: "fact", code: "moved_owner", message: `El CV no dice «${owner}». Deja cada cosa con la suya.` });
  if (claim.src.length === 1) facts.push(...limitIssues(claim.id, claim.text, lines));
  return { facts, words: newWords(claim.text, evidence) };
}

/** Palabras que el verificador no pudo respaldar con una copia real del CV. */
export function unproven(words: string[], proofs: { word: string; quote: string }[], lines: string): string[] {
  const said = norm(lines).replace(/[^a-z0-9%+#]+/g, " ");
  return words.filter((w) => {
    const quote = proofs.find((p) => contentWords(p.word).some((x) => sameWord(x, w)))?.quote ?? "";
    const q = norm(quote).replace(/[^a-z0-9%+#]+/g, " ").trim();
    return q.length < 3 || !said.includes(q);
  });
}

/** Cifras de unas líneas que el texto final ya no dice. */
export function lostNumbers(text: string, line: string): string[] {
  const kept = new Set(numbersIn(text));
  return [...new Set(numbersIn(line))].filter((n) => !kept.has(n) && !/^(19|20)\d{2}$/.test(n));
}

/**
 * «Alisté pedidos con lista de clientes» cuando el CV dice «los pedidos de los clientes con la lista»:
 * todas las palabras están y el dato cambió. Si el CV dice «A de B» y el texto le pone ese B a otra cosa, se devuelve.
 */
export function movedOwner(text: string, evidence: string): string | null {
  const link = /([a-z]{4,}) (?:de|del) (?:(?:la|las|los|el|sus?|unos|unas) )?([a-z]{4,})/g;
  const pairs = (t: string) => { const out: [string, string][] = []; const n = norm(t); link.lastIndex = 0; for (let m = link.exec(n); m; m = link.exec(n)) { out.push([m[1], m[2]]); link.lastIndex = m.index + m[1].length; } return out; };
  const said = pairs(evidence);
  const words = contentWords(evidence);
  for (const [a, b] of pairs(text)) {
    const owners = said.filter(([, y]) => sameWord(y, b));
    if (!owners.length || owners.some(([x]) => sameWord(x, a))) continue;
    // La otra cosa también está en la línea: se cambió de dueño, no es un sinónimo.
    if (words.some((w) => sameWord(w, a)) && !new RegExp(`${a.slice(0, 5)}[a-z]*(?: [a-z]+){0,2} ${b.slice(0, 5)}`).test(norm(evidence))) return `${a} de ${b}`;
  }
  return null;
}
