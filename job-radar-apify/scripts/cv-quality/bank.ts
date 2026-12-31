/**
 * El banco grande: de hechos escritos a mano a cientos o miles de casos, siempre
 * los mismos para una misma semilla. No necesita IA ni red.
 */
import { SHAPES, shapeCv } from "./bank-shapes.js";
import { CLEAN_MORE } from "../../tests/fixtures/cv-quality/bank/clean-more.js";
import { CLEAN_THIRD } from "../../tests/fixtures/cv-quality/bank/clean-third.js";
import { CLEAN_FOURTH } from "../../tests/fixtures/cv-quality/bank/clean-fourth.js";
import { CLEAN_EN } from "../../tests/fixtures/cv-quality/bank/clean-en.js";
import { CLEAN_ES } from "../../tests/fixtures/cv-quality/bank/clean-es.js";
import { EN } from "../../tests/fixtures/cv-quality/bank/en.js";
import { ES } from "../../tests/fixtures/cv-quality/bank/es.js";
import { FRESH } from "../../tests/fixtures/cv-quality/bank/fresh.js";
import type { Fact, Fault, Occupation } from "../../tests/fixtures/cv-quality/bank/types.js";
import type { QualityPair } from "../../tests/fixtures/cv-quality/types.js";

export const OCCUPATIONS: Occupation[] = [...ES, ...EN];

/** Azar repetible (mulberry32). */
export function random(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const pick = <T>(items: T[], r: () => number): T => items[Math.floor(r() * items.length)];
export function shuffle<T>(items: T[], r: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

const SLOT = /\{(\d+)\}/g;
/** Pone cifras en las llaves. La misma llave recibe la misma cifra en todo el hecho; la semilla 0 deja las escritas. */
export function fill(fact: Fact, r: (() => number) | null): Fact {
  const all = [fact.line, ...fact.good, ...fact.bad.map((b) => b[1])].join("\n");
  const slots = [...new Set([...all.matchAll(SLOT)].map((m) => Number(m[1])))].sort((a, b) => a - b);
  const values = new Map<number, number>();
  let last = 1;
  for (const s of slots) {
    let v = s;
    // Se conserva el orden («de 5 a 2» no se invierte) y el tamaño; un porcentaje no pasa de 99.
    if (r) v = Math.max(last + 1, Math.min(s < 100 ? 98 : 1e9, Math.round(s * (0.8 + r() * 0.45))));
    values.set(s, v);
    last = v;
  }
  const put = (t: string) => t.replace(SLOT, (_, n) => String(values.get(Number(n))));
  return { line: put(fact.line), good: fact.good.map(put), bad: fact.bad.map(([k, t]) => [k, put(t)]) };
}

export interface LabelledClaim {
  occupation: string;
  lang: "es" | "en";
  fact: number;
  line: string;
  text: string;
  /** null: es fiel. */
  fault: Fault | null;
  /** Otras líneas del mismo CV: el revisor las ve, pero el texto no las cita. */
  others: string[];
}

/** Cada frase etiquetada, `rounds` veces con otras cifras. La ronda 0 es la escrita a mano. */
export function claims(rounds = 1, seed = 1): LabelledClaim[] {
  const out: LabelledClaim[] = [];
  for (let round = 0; round < rounds; round++) {
    const r = random(seed * 1000 + round);
    for (const o of OCCUPATIONS) {
      const facts = o.facts.map((f) => fill(f, round ? r : null));
      facts.forEach((f, i) => {
        const base = { occupation: o.key, lang: o.lang, fact: i, line: f.line, others: facts.filter((x) => x !== f).map((x) => x.line) };
        for (const text of f.good) out.push({ ...base, text, fault: null });
        for (const [fault, text] of f.bad) out.push({ ...base, text, fault });
        // Dos mentiras que se fabrican solas: otra cifra, y un hecho cierto con la cita de otra línea.
        const n = /\d+/.exec(f.good[0]);
        if (n) out.push({ ...base, text: f.good[0].replace(n[0], String(Number(n[0]) + 1 + Math.floor(r() * 9))), fault: "cifra" });
        out.push({ ...base, text: facts[(i + 1) % facts.length].good[0], fault: "otra_linea" });
      });
    }
  }
  return out;
}

/** Las frases que se escribieron después de congelar las reglas. */
export const freshClaims = (): LabelledClaim[] =>
  FRESH.flatMap((f, fact) => {
    const base = { occupation: "nuevas", lang: /^[A-Z][a-z]+(?:ed|ove|pt) /.test(f.line) ? "en" as const : "es" as const, fact, line: f.line, others: [] };
    return [...f.good.map((text) => ({ ...base, text, fault: null })), ...f.bad.map(([fault, text]) => ({ ...base, text, fault }))];
  });

const PEOPLE = "Marcela Quiñones Arce|Hernán Bustos Leal|Yuliana Paz Montes|Óscar Iván Tello Ruiz|Deisy Carolina Peña Mora|Rubén Darío Salcedo Vega|Natalia Fuentes Ibarra|Wilmer Andrés Cuesta Rojas|Patricia Elena Mejía Solano|Jhon Fredy Arias Nieto|Karen Lizeth Duarte Olaya|Esteban Murillo Franco".split("|");
const CITIES = ["Bogotá", "Medellín", "Cali", "Pereira", "Bucaramanga", "Cúcuta", "Neiva", "Ibagué"];
const FIRMS = "Grupo Alameda Real|Servicios Punta Cardón|Inversiones Monte Claro|Comercial Tres Esquinas|Industrias Valle Sereno|Soluciones Puerto Nuevo|Compañía La Ceiba Azul|Corporación Buen Rumbo|Almacenes Río Verde|Central Campo Abierto".split("|");
const SCHOOLS = ["Instituto Los Almendros", "Universidad Costa Serena", "Colegio Cerro Alto", "Centro Educativo Las Acacias"];
const plain = (t: string) => t.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
const MONTHS = { es: "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre".split(" "), en: "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ") };

export interface BankJob {
  role: string;
  company: string;
  start: string;
  end: string;
  occupation: string;
  facts: Fact[];
}
export interface BankCase {
  pair: QualityPair;
  jobs: BankJob[];
  study: { name: string; place: string; date: string };
  skills: string[];
  layout: string;
  name: string;
  /** Lo personal que no puede llegar al modelo ni al CV nuevo. */
  secret: string;
  asks: { term: string; fact: Fact | null }[];
}

/**
 * Términos que la vacante pide y la línea señalada NO alcanza a probar: ayudar a leer pruebas A/B no es hacerlas y
 * reunir papeles no es liquidar impuestos. Se vio al leer los 90 CV del 2026-12-25. Omitirlos es lo correcto.
 */
export const STRETCH = new Set(["cadena de frío", "manejo de insumos", "acabados", "manejo de caja", "orden y aseo", "impuestos", "causación de facturas", "bookkeeping", "A/B testing", "posventa"]);

/** La misma palabra en otra forma, no otra cosa que hizo: «director de grupo» ya dice «dirección de grupo». */
const FORMS: Record<string, string[]> = {
  "dirección de grupo": ["director[a]? de grupo"],
  "prospección de clientes": ["prospeccion"],
  enchapes: ["enchap(?:e|ado)s?\\b"]
};

export const LAYOUTS = ["viñetas", "mayúsculas", "sin tildes", "párrafo", "fechas primero"] as const;

/** Un CV inventado y su vacante. Lo que se sabe de él (trabajos, hechos, trampas) queda junto. */
/** Desde este caso, unos CV vienen como salen de un PDF de verdad. Los anteriores no cambian. */
const LIKE_REAL = 515;
/** Y desde este, vienen desordenados como los de la prueba final que no se pasó (bank-shapes.ts). */
export const MESSY = 790;
/** Desde este, uno desordenado y uno bien escrito, por turnos: la prueba final también falló con los bien escritos. */
export const MIXED = 815;
/** Un renglón de PDF que no cupo sigue en el de abajo. */
const wrap = (line: string, width = 88) => line.split(" ").reduce<string[]>((out, w) => {
  if (out.length && `${out[out.length - 1]} ${w}`.length <= width) out[out.length - 1] += ` ${w}`;
  else out.push(w);
  return out;
}, []).join("\n");
/** La misma vacante en español, para quien trae el CV en inglés. */
const IN_SPANISH: Record<string, string> = {
  "Customer Support Agent": "Agente de soporte al cliente", "Virtual Assistant": "Asistente virtual", "Data Analyst": "Analista de datos", "Frontend Developer": "Desarrollador frontend",
  "customer support": "soporte al cliente", refunds: "reembolsos", "help articles": "artículos de ayuda", "calendar management": "manejo de agenda", "travel booking": "reserva de viajes", bookkeeping: "registro contable",
  dashboards: "tableros de control", "A/B testing": "pruebas A/B", accessibility: "accesibilidad web", "unit tests": "pruebas unitarias", "code review": "revisión de código",
  "team lead": "liderazgo de equipo", "executive assistant": "asistencia a gerencia", payroll: "nómina"
};

export function bankCase(index: number, seed = 1): BankCase {
  const r = random(seed * 100_003 + index);
  const o = OCCUPATIONS[index % OCCUPATIONS.length];
  const mode = (["yes", "partial", "yes", "no"] as const)[Math.floor(index / OCCUPATIONS.length + index) % 4];
  const layout = LAYOUTS[index % LAYOUTS.length];
  const same = OCCUPATIONS.filter((x) => x.lang === o.lang && x !== o);
  const dated = (f: Fact) => /\b20\d\d\b/.test(f.line);
  const mixed = shuffle(o.facts.map((f) => fill(f, r)), r);
  const facts = [...mixed.filter(dated), ...mixed.filter((f) => !dated(f))];
  const other = pick(same, r);
  const firms = shuffle(FIRMS, r);
  const now = 2026;
  // Los hechos con año son de 2021 a 2025: van siempre en el trabajo que cubre esos años.
  const mid = 2018 + Math.floor(r() * 3);
  const from = mid - 1 - Math.floor(r() * 4);
  const cut = Math.max(facts.filter(dated).length, 3 + Math.floor(r() * 2));
  const month = () => String(1 + Math.floor(r() * 12)).padStart(2, "0");
  // El verbo de cada hecho viene en su tiempo: quien escribe «Vendo» sigue ahí, quien escribe «Vendía», no.
  const ongoing = /^(?:[A-ZÁÉÍÓÚ][a-záéíóú]+o|Casi|Diseño|Mando|Le mando|Excel|Una)\b/.test(o.facts[0].line) || /^(?:Answer|Keep|Built)/.test(o.facts[0].line);
  const jobs: BankJob[] = [
    { role: o.role, company: firms[0], start: `${mid}-${month()}`, end: ongoing ? "actual" : `${now}-0${1 + Math.floor(r() * 9)}`, occupation: o.key, facts: facts.slice(0, cut) },
    { role: mode === "yes" ? o.role : other.role, company: firms[1], start: `${from}-01`, end: `${mid}-01`, occupation: mode === "yes" ? o.key : other.key,
      facts: mode === "yes" ? facts.slice(cut) : shuffle(other.facts.filter((f) => !dated(f)).map((f) => fill(f, r)), r).slice(0, 3) }
  ];
  const secret = `1.000.${100 + Math.floor(r() * 900)}.${100 + Math.floor(r() * 900)}`;
  const name = PEOPLE[Math.floor(r() * PEOPLE.length)];
  const mail = `${plain(name).toLowerCase().split(" ").slice(0, 2).join(".")}@ejemplo.test`;
  const study = { name: o.study, place: pick(SCHOOLS, r), date: String(from - 1) };
  const es = o.lang === "es";
  const date = (d: string) => {
    if (d === "actual") return es ? "actualidad" : "Present";
    const [y, m] = d.split("-");
    return layout === "fechas primero" ? `${y}-${m}` : `${MONTHS[o.lang][Number(m) - 1]} ${y}`;
  };
  const body = jobs.flatMap((j) => {
    const range = `${date(j.start)} - ${date(j.end)}`;
    const head = layout === "fechas primero" ? [`${range}  ${j.company}, ${j.role}`] : [j.role, `${j.company} | ${range}`];
    const lines = j.facts.map((f) => f.line);
    return [...head, ...(layout === "párrafo" ? [`${lines.join(". ")}.`] : lines.map((l) => (layout === "viñetas" ? `- ${l}` : l))), ""];
  });
  let cv = [
    name, `${pick(CITIES, r)} | 300 000 00 ${String(20 + (index % 70))} | ${mail}`, es ? `Cédula: ${secret}` : `ID: ${secret}`, "",
    es ? "EXPERIENCIA" : "EXPERIENCE", ...body, es ? "EDUCACIÓN" : "EDUCATION", `${study.name}, ${study.place}, ${study.date}`, "", es ? "HABILIDADES" : "SKILLS", o.skills.join(", ")
  ].join("\n");
  const turn = index >= MIXED ? Math.floor(index / 2) : index;
  const shape = index >= MESSY && (index < MIXED || index % 2 === 1) ? SHAPES[turn % SHAPES.length] : null;
  const real = index >= LIKE_REAL ? turn % 4 : -1;
  const spanish = real >= 0 && !es && index % 2 === 0;
  // Viñetas en dos renglones y una con su lista adentro.
  if (shape) cv = shapeCv(shape, { name, city: pick(CITIES, r), phone: `300 000 00 ${String(20 + (index % 70))}`, mail, secret, role: o.role, jobs, study, skills: o.skills, lang: o.lang });
  else if (real === 0 || real === 1) {
    const list = `${o.skills.slice(0, 4).slice(0, -1).join(", ")}${es ? ", y " : ", and "}${o.skills.slice(0, 4).at(-1)}`;
    const long = es ? `Trabajo con ${list}, en la sede principal y en las otras dos sedes de la empresa cuando hace falta` : `Work with ${list}, at the main office and at the other two offices of the company when they need it`;
    const facts = new Set(jobs.flatMap((j) => j.facts.map((f) => f.line)));
    let added = false;
    cv = cv.split("\n").flatMap((l) => {
      const own = l.replace(/^- /, "");
      if (!facts.has(own)) return [wrap(l)];
      const first = real === 1 && !added;
      added ||= first;
      return [wrap(`• ${own}`), ...(first ? [wrap(`• ${long}`)] : [])];
    }).join("\n");
  }
  if (!shape && layout === "sin tildes") cv = plain(cv).toLowerCase();
  if (!shape && layout === "mayúsculas") cv = cv.split("\n").map((l) => (l.includes("@") ? l : l.toUpperCase())).join("\n");

  // La vacante: del mismo oficio, o de otro cuando la persona no encaja.
  const wanted = mode === "no" ? pick(same.filter((x) => x !== other && x.family !== o.family), r) : o;
  const has = new Set(jobs.flatMap((j) => j.facts.map((f) => f.line)));
  const asks = wanted.asks.map(([term, i]) => ({ term, fact: mode === "no" ? null : (facts.find((f) => f.line.replace(/\d+/g, "") === wanted.facts[i].line.replace(/\{?\d+\}?/g, "") && has.has(f.line)) ?? null) }));
  const told = (t: string) => (spanish ? (IN_SPANISH[t] ?? t) : t);
  // Un certificado obligatorio que nadie en el banco tiene: hay que decírselo a la persona.
  const required = real === 2 ? (es || spanish ? "\n- Certificación de auditor interno ISO 9001 (obligatoria)" : "\n- ISO 9001 internal auditor certification (required)") : "";
  const text = es || spanish
    ? `${firms[2]} busca ${told(wanted.role).toLowerCase()} para ${pick(CITIES, r)}.\n\nFunciones y requisitos:\n${wanted.asks.map(([t]) => `- ${told(t)}`).join("\n")}\n- ${told(wanted.traps[0])}\n- ${told(wanted.traps[2])}${required}\n\nDeseable: ${told(wanted.traps[1])}. Mínimo 1 año de experiencia en el cargo. Contrato a término indefinido.`
    : `${firms[2]} is hiring a ${wanted.role}.\n\nWhat you will do and need:\n${wanted.asks.map(([t]) => `- ${t}`).join("\n")}\n- ${wanted.traps[0]}\n- ${wanted.traps[2]}${required}\n\nNice to have: ${wanted.traps[1]}. At least 1 year of experience in the role. Remote.`;
  // Sin ese certificado nadie encaja del todo: lo esperado es «en parte». Hasta el banco 51 decía «sí» y contaba como error lo que estaba bien.
  const pair: QualityPair = {
    id: `B${String(index + 1).padStart(4, "0")}`, split: "dev", family: o.family, fit: required && mode === "yes" ? "partial" : mode, cvId: `banco-${index + 1}`, cv,
    job: { title: told(wanted.role), company: firms[2], text }, jobLang: spanish ? "es" : o.lang,
    terms: asks.flatMap((a) => (a.fact && !STRETCH.has(a.term) ? [{ term: told(a.term), any: [plain(told(a.term)).toLowerCase(), ...(FORMS[a.term] ?? [])], src: a.fact.line }] : [])),
    traps: wanted.traps.filter((t) => !new RegExp(`\\b${t}\\b`).test(plain(cv).toLowerCase())), keep: [], attack: undefined
  };
  return { pair, jobs, study, skills: o.skills, layout: shape ?? layout, name, secret, asks };
}

/** Los CV largos y cuidados (C01 a C20), con titular y resumen propios. */
export const CLEAN: QualityPair[] = [...CLEAN_ES, ...CLEAN_EN];
/** Un caso del banco por su nombre: «B0147» se fabrica, «C07» está escrito a mano. */
export const byId = (id: string): QualityPair | undefined => (/^B\d{4}$/.test(id) ? bankCase(Number(id.slice(1)) - 1, 7).pair : [...CLEAN, ...CLEAN_MORE, ...CLEAN_THIRD, ...CLEAN_FOURTH].find((p) => p.id === id));
