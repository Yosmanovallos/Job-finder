import { z } from "zod";

// Tolerante con la forma (claves de más, null, números sueltos), nunca con el
// contenido: todo texto pasa después por evidence.ts y por el verificador.

/** Lo que no cabe se corta entre palabras: «pruebas híbrid» se lee como un error. */
export const shortened = (t: string, max: number): string => (t.length <= max ? t : t.slice(0, max + 1).replace(/\s+\S*$/, "").replace(/(?:[\s,;]+(?:de|del|la|el|los|las|y|e|o|en|con|para|por|a|the|of|and|to|in|with|for))+$/i, "").slice(0, max));
const text = (max: number) =>
  z.preprocess((v) => (v === null || v === undefined ? "" : typeof v === "number" ? String(v) : v), z.string()).transform((v) => v.replace(/\s+/g, " ").trim()).transform((v) => shortened(v, max));

const src = z
  .preprocess((v) => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]), z.array(z.unknown()))
  .transform((ids) => [...new Set(ids.map((x) => Number(String(x).replace(/\D/g, ""))).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 60));

function list<T extends z.ZodTypeAny>(item: T, max: number) {
  return z
    .preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.unknown()))
    .transform((items) =>
      items
        .flatMap((x) => {
          const r = item.safeParse(x);
          return r.success ? [r.data as z.output<T>] : [];
        })
        .slice(0, max)
    );
}

const yes = z.preprocess((v) => v === true || v === "true" || v === "si" || v === "sí" || v === "yes", z.boolean());

/** Lo que pide la vacante. Sale solo de la vacante: quien lo lee no ve el CV. */
export const KINDS = ["tarea", "herramienta", "conocimiento", "estudio", "licencia", "idioma", "anos", "condicion", "personal"] as const;
export type Kind = (typeof KINDS)[number];
/** Hasta 24. Si la vacante pide más, sobra primero lo personal y luego lo deseable del final: lo obligatorio no se pierde por venir de último. */
function mostAsked<T extends { kind: Kind; must: boolean }>(all: T[], max = 24): T[] {
  const spare = [...all.filter((r) => r.kind === "personal").reverse(), ...all.filter((r) => r.kind !== "personal" && !r.must).reverse(), ...all.filter((r) => r.kind !== "personal" && r.must).reverse()];
  const out = new Set(spare.slice(0, Math.max(0, all.length - max)));
  return all.filter((r) => !out.has(r));
}
export const requirementsSchema = z.object({
  title: text(120),
  company: text(120),
  requirements: list(
    z.object({ term: text(90), ask: text(160), kind: z.enum(KINDS).catch("conocimiento"), must: yes, years: z.coerce.number().min(0).max(40).catch(0) }).refine((r) => r.term.length > 1),
    40
  ).transform((all) => mostAsked(all))
});
type Asked = z.output<typeof requirementsSchema>;
/** `skipped`: lo leyó el código en la lista de la vacante porque el modelo se lo saltó; si nadie lo compara con el CV, no se cuenta. */
export type JobNeeds = Omit<Asked, "requirements"> & { requirements: (Asked["requirements"][number] & { skipped?: boolean })[] };

/** Qué línea del CV es qué. Los valores se comprueban contra esas líneas. */
const entry = z.object({ name: text(170), place: text(120), date: text(48), detail: text(200), src }).refine((e) => e.name.length > 0);
export const structureSchema = z.object({
  title: z.object({ text: text(110), src }).catch({ text: "", src: [] }),
  jobs: list(
    z
      .object({ kind: z.enum(["job", "project"]).catch("job"), role: text(120), company: text(120), city: text(60), start: text(10), end: text(10), head: src, body: src })
      .refine((e) => (e.role.length > 0 || e.company.length > 0) && e.head.length + e.body.length > 0),
    16
  ),
  education: list(entry, 12),
  credentials: list(entry, 24),
  skills: src,
  tools: list(z.object({ name: text(70), src }).refine((t) => t.name.length > 1), 20),
  languages: list(z.object({ name: text(30), level: text(40), src }).refine((l) => l.name.length > 0), 6),
  about: src
});
type Read = z.output<typeof structureSchema>;
/** `practice`: los meses de una práctica dentro del mismo empleo, que no cuentan como años del oficio. */
export type Job = Read["jobs"][number] & { practice?: { start: string; end: string } };
export type Structure = Omit<Read, "jobs"> & { jobs: Job[] };
export type Entry = Structure["education"][number];

/** Cada línea del CV, bien escrita y en el idioma pedido, sin cambiar lo que dice. */
/** Si el modelo copia «L2:» dentro del texto, ese es el número bueno: a veces cuenta de nuevo desde 1. */
const labelled = (l: { id: number; text: string }) => {
  const label = /^L(\d{1,3}):\s*/.exec(l.text);
  return label ? { id: Number(label[1]), text: l.text.slice(label[0].length) } : l;
};
export const cleanSchema = z.object({ lines: list(z.object({ id: z.coerce.number().int(), text: text(500) }).transform(labelled).refine((l) => l.text.length > 0), 160) });

export const matchSchema = z.object({
  trade: z.enum(["mismo", "cercano", "otro"]).catch("cercano"),
  matches: list(z.object({ id: text(6), status: z.enum(["si", "cerca", "no"]).catch("no"), src, quote: text(240) }), 20)
});

/** Lo que se le cuenta a la persona de cada punto de la vacante. */
export const reportSchema = z.object({ points: list(z.object({ id: text(6), state: z.enum(["cumple", "parte", "falta", "pregunta"]).catch("pregunta"), quote: text(260), note: text(140) }), 20) });
/** La última lectura del informe: qué líneas lo prueban o qué palabras de la vacante faltan. */
export const arbiterSchema = z.object({ results: list(z.object({ id: text(6), state: z.enum(["cumple", "parte", "falta"]).catch("parte"), lines: src, lacks: text(80) }), 30) });
/** Qué mira primero un reclutador: solo números de línea y de requisito. */
export const focusSchema = z.object({ lines: src, cards: z.preprocess((v) => (Array.isArray(v) ? v : []), z.array(z.unknown())).transform((v) => v.map(String).filter((x) => /^r\d{1,2}$/.test(x)).slice(0, 10)) });
export type Focus = z.output<typeof focusSchema>;
export type Match = z.output<typeof matchSchema>;

export const termCheckSchema = z.object({ results: list(z.object({ id: text(6), ok: z.preprocess((v) => (v === true ? "si" : v === false ? "no" : v), z.enum(["si", "cerca", "no"])).catch("no"), why: text(200), part: text(90) }), 24) });

const sourced = z.object({ text: text(420), src }).refine((o) => o.text.length > 0);
export type Sourced = z.output<typeof sourced>;
export const bulletsSchema = z.object({ bullets: list(sourced, 10) });
export const versionsSchema = z.object({ bullets: list(sourced, 24) });
export const summarySchema = z.object({ sentences: list(sourced, 4) });

export const verdictSchema = z.object({
  words: list(z.object({ id: text(8), word: text(60), quote: text(200) }), 80),
  bad: list(z.object({ id: text(8), fragment: text(200), problem: text(240) }).refine((b) => b.id !== "" && b.problem !== ""), 40)
});
export type Verdict = z.output<typeof verdictSchema>;

/** El CV pensado entero para una vacante: qué prueba cada necesidad, cómo se presenta la persona y cómo se cuenta cada trabajo. */
export const composeSchema = z.object({
  headline: list(sourced, 4),
  profile: list(sourced, 3),
  bullets: list(z.object({ label: text(60), text: text(420), src }).refine((o) => o.text.length > 0), 40)
});
export type Composed = z.output<typeof composeSchema>;

export const adjustSchema = z.object({ items: list(z.object({ id: text(12), text: text(420) }).refine((i) => i.id.length > 0), 12), reply: text(300) });

export type Lang = "es" | "en";

/** El resultado final, listo para exportar. */
export interface TailoredCv {
  lang: Lang;
  name: string;
  contact: string[];
  headline: string;
  summary: string;
  /** Lo que pide la vacante y la persona ya hizo, con el lugar donde lo hizo. */
  experience: { kind?: "job" | "project"; role: string; company: string; city: string; dates: string; bullets: string[] }[];
  education: { name: string; place: string; date: string; detail?: string }[];
  credentials: { name: string; place: string; date: string }[];
  skills: string[];
  languages: string[];
  /** Datos ciertos que no caben en otra sección («Moto propia»). */
  extra?: string[];
}
