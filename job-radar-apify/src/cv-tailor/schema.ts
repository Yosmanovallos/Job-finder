import { z } from "zod";

// Tolerante con la forma (claves de más, null, números sueltos), nunca con el
// contenido: todo texto pasa después por checks.ts y por el verificador.

const text = (max: number) =>
  z.preprocess((v) => (v === null || v === undefined ? "" : typeof v === "number" ? String(v) : v), z.string()).transform((v) => v.replace(/\s+/g, " ").trim().slice(0, max));

const src = z
  .preprocess((v) => (Array.isArray(v) ? v : v === null || v === undefined ? [] : [v]), z.array(z.unknown()))
  .transform((ids) => [...new Set(ids.map((x) => Number(String(x).replace(/\D/g, ""))).filter((n) => Number.isInteger(n) && n > 0))].slice(0, 12));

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

// A veces el modelo devuelve la frase suelta, sin cita: se conserva y el código le asigna las líneas de su trabajo.
const sourced = z.preprocess((v) => (typeof v === "string" ? { text: v, src: [] } : v), z.object({ text: text(400), src }).refine((o) => o.text.length > 0));
export type Sourced = z.output<typeof sourced>;

export const planSchema = z.object({
  fit: z.enum(["yes", "partial", "no"]),
  fitReason: text(300),
  jobs: list(z.object({ role: text(120), company: text(120), src }), 15),
  requirements: list(
    z.object({ term: text(90), must: z.boolean().catch(false), supported: z.boolean().catch(false), src, wording: text(160) }).refine((r) => r.term.length > 1),
    20
  )
});
export type Plan = z.output<typeof planSchema>;
export type Requirement = Plan["requirements"][number];

export const cvSchema = z.object({
  headline: sourced,
  summary: list(sourced, 4),
  experience: list(
    z
      .object({ kind: z.enum(["job", "project"]).catch("job"), role: text(120), company: text(120), city: text(60), start: text(10), end: text(10), src, bullets: list(sourced, 9) })
      .refine((e) => e.role.length > 0 || e.company.length > 0),
    15
  ),
  education: list(z.object({ name: text(160), place: text(120), date: text(20), detail: text(200), src }).refine((e) => e.name.length > 0), 12),
  credentials: list(z.object({ name: text(160), place: text(120), date: text(20), src }).refine((e) => e.name.length > 0), 20),
  skills: list(sourced, 24),
  languages: list(z.object({ name: text(30), level: text(40), src }).refine((l) => l.name.length > 0), 6),
  omitted: list(z.object({ src, reason: text(160) }), 30)
});
export type CvDraft = z.output<typeof cvSchema>;

export const singleSchema = z.object({ plan: planSchema, cv: cvSchema });

export const verdictSchema = z.object({
  checked: z.coerce.number().int().catch(0),
  // «detail» es un matiz: el verificador lo puede anotar, pero no bloquea.
  bad: list(z.object({ id: text(20), fragment: text(160), problem: text(240), kind: z.enum(["new", "more", "detail"]).catch("new") }).refine((b) => b.id !== "" && b.fragment !== "" && b.problem !== ""), 60)
});
export type Verdicts = z.output<typeof verdictSchema>;

export const repairSchema = z.object({
  items: list(z.object({ id: text(20), text: text(400), src }).refine((i) => i.id.length > 0), 60),
  add: list(z.object({ job: z.coerce.number().int().catch(0), text: text(400), src }).refine((a) => a.text.length > 0), 10)
});
export type Repair = z.output<typeof repairSchema>;

export type Lang = "es" | "en";

/** El resultado final, listo para exportar. */
export interface TailoredCv {
  lang: Lang;
  name: string;
  contact: string[];
  headline: string;
  summary: string;
  experience: { kind?: "job" | "project"; role: string; company: string; city: string; dates: string; bullets: string[] }[];
  education: { name: string; place: string; date: string; detail?: string }[];
  credentials: { name: string; place: string; date: string }[];
  skills: string[];
  languages: string[];
}
