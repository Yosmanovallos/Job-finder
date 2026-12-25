import type { TailoredCv } from "../../cv-tailor/schema.js";
import { join, LABELS, viewOf, type Block, type CvView, type JobView, type Run, type Sheet } from "./blocks.js";

// Seis plantillas que cambian de ESTRUCTURA, no de color: qué va primero, cómo
// se leen las fechas y qué se destaca. Todas usan texto real, en un solo orden
// de lectura, sin tablas, íconos ni barras de nivel.

export const TEMPLATES = [
  { id: "clasica", name: "Clásica", hint: "Sobria y segura para cualquier empresa" },
  { id: "tiempo", name: "Línea de tiempo", hint: "Muestra cómo ha crecido tu carrera" },
  { id: "habilidades", name: "Por habilidades", hint: "Lo que sabes hacer va primero" },
  { id: "banda", name: "Encabezado fuerte", hint: "Tu nombre resalta y los datos van a mano" },
  { id: "logros", name: "Logros primero", hint: "Tus mejores resultados abren la hoja" },
  { id: "compacta", name: "Compacta", hint: "Mucha experiencia en poco espacio" }
] as const;
export type TemplateId = (typeof TEMPLATES)[number]["id"];
export const isTemplate = (v: unknown): v is TemplateId => TEMPLATES.some((t) => t.id === v);

type Text = (typeof LABELS)["es"];
const p = (t: string, more: Partial<Run> = {}): Run => ({ t, ...more });

/** Quita secciones vacías y encadena las que hay. */
const section = (title: Block | null, body: Block[]): Block[] => (body.length ? [...(title ? [title] : []), ...body] : []);
const bullets = (items: { id?: string; text: string }[], size: number, more: Partial<Block> = {}): Block[] => items.map((b) => ({ tag: "LI", runs: [p(b.text)], size, bullet: "•", indent: 11, after: size * 0.22, id: b.id, ...more }));
const study = (name: string, rest: string, detail = "") => [p(rest ? `${name},` : name, { bold: true }), ...(rest ? [p(` ${rest}`)] : []), ...(detail ? [p(`. ${detail}`)] : [])];
const studies = (v: CvView, size: number, more: Partial<Block> = {}): Block[] => v.education.map((e) => ({ tag: "P", runs: study(e.name, join([e.place, e.date], ", "), e.detail), size, after: size * 0.28, id: e.id, ...more }));
const courses = (v: CvView, size: number, more: Partial<Block> = {}): Block[] => v.credentials.map((e) => ({ tag: "P", runs: study(e.name, join([e.place, e.date], ", ")), size, after: size * 0.2, id: e.id, ...more }));
const line = (text: string, size: number, more: Partial<Block> = {}): Block[] => (text ? [{ tag: "P", runs: [p(text)], size, ...more }] : []);
/** Lo que pide la vacante y dónde lo hizo: se busca con los ojos, por eso el término va en negrita. */
const strong = (v: CvView, size: number, more: Partial<Block> = {}): Block[] => v.strengths.map((x) => ({ tag: "LI", runs: x.where ? [p(`${x.text}:`, { bold: true }), p(` ${x.where}`)] : [p(x.text, { bold: true })], size, bullet: "•", indent: 11, after: size * 0.22, id: x.id, ...more }));
const place = (j: JobView) => join([j.company, j.city], ", ");

function clasica(v: CvView, t: Text): Sheet {
  const soft = "#4A4A4A";
  const h = (text: string): Block => ({ tag: "H2", runs: [p(text, { bold: true })], size: 12.5, before: 13, after: 5, keep: true, rule: { side: "below", color: "#1A1A1A", width: 0.8 } });
  const job = (j: JobView): Block[] => [
    { tag: "H3", runs: [p(j.role.text, { bold: true })], size: 11, before: 6, keep: true, id: j.role.id },
    ...line(join([place(j), j.dates], "  |  "), 10.2, { color: soft, after: 2.5, keep: j.bullets.length > 0 }),
    ...bullets(j.bullets, 10.3)
  ];
  return {
    margin: { x: 54, top: 50, bottom: 48 }, body: "source-serif-4", head: "source-serif-4", word: { body: "Georgia", head: "Georgia" }, ink: "#161616",
    nodes: [
      { tag: "H1", runs: [p(v.name, { bold: true })], id: "name", size: 23, align: "center" },
      ...line(v.headline.text, 11.6, { align: "center", before: 3, id: "headline" }),
      ...line(v.contact.join("  ·  "), 9.8, { id: "contact", align: "center", before: 4, color: soft }),
      ...section(h(t.summary), line(v.summary, 10.4, { id: "summary" })),
      ...section(h(t.strengths), strong(v, 10.3)),
      ...section(h(t.experience), v.jobs.flatMap(job)),
      ...section(h(t.projects), v.projects.flatMap(job)),
      ...section(h(t.education), studies(v, 10.3)),
      ...section(h(t.credentials), courses(v, 10.3)),
      ...section(h(t.skills), line(v.skills.join(", "), 10.3, { id: "skills" })),
      ...section(h(t.languages), line(v.languages.join(", "), 10.3)),
      ...section(h(t.extra), bullets(v.extra.map((text) => ({ text })), 10.3))
    ]
  };
}

function tiempo(v: CvView, t: Text): Sheet {
  const green = "#0B6B45";
  const soft = "#55605B";
  const h = (text: string): Block => ({ tag: "H2", runs: [p(text, { bold: true, head: true, color: green })], size: 13, before: 15, after: 6, keep: true });
  const job = (j: JobView): Block[] => [
    ...line(j.dates, 8.9, { color: green, before: 8, keep: true, dot: true }),
    { tag: "H3", runs: [p(j.role.text, { bold: true })], size: 11.2, keep: true, id: j.role.id, before: j.dates ? 1 : 8, dot: !j.dates },
    ...line(place(j), 10, { color: soft, after: 3, keep: j.bullets.length > 0 }),
    ...bullets(j.bullets, 9.9)
  ];
  return {
    margin: { x: 52, top: 46, bottom: 46 }, body: "inter", head: "space-grotesk", word: { body: "Calibri", head: "Calibri" }, ink: "#17201C",
    nodes: [
      { tag: "H1", runs: [p(v.name, { bold: true, head: true })], id: "name", size: 27 },
      ...line(v.headline.text, 11.4, { color: green, before: 2, id: "headline" }),
      ...line(v.contact.join("   "), 9.4, { id: "contact", before: 5, color: soft, after: 4 }),
      ...line(v.summary, 10.2, { before: 9, id: "summary" }),
      ...section(h(t.strengths), strong(v, 9.9)),
      ...(v.jobs.length ? [h(t.experience), { rail: v.jobs.flatMap(job), color: green }] : []),
      ...(v.projects.length ? [h(t.projects), { rail: v.projects.flatMap(job), color: green }] : []),
      ...(v.education.length ? [h(t.education), { rail: v.education.flatMap((e): Block[] => [...line(e.date, 8.9, { color: green, before: 5, keep: true, dot: true }), { tag: "P", runs: study(e.name, e.place, e.detail), size: 10, id: e.id, dot: !e.date, before: e.date ? 1 : 5 }]), color: green }] : []),
      ...section(h(t.credentials), courses(v, 9.9)),
      ...section(h(t.skills), line(v.skills.join(" · "), 9.9, { id: "skills" })),
      ...section(h(t.languages), line(v.languages.join(" · "), 9.9)),
      ...section(h(t.extra), bullets(v.extra.map((text) => ({ text })), 9.9))
    ]
  };
}

function habilidades(v: CvView, t: Text): Sheet {
  const soft = "#51514F";
  const line1 = { side: "above" as const, color: "#C9C6BD", width: 0.8 };
  // Título a la izquierda, contenido a la derecha: se busca por tema, no por fecha.
  const row = (title: string, body: Block[]): Block[] => body.map((b, i) => (i ? { ...b, gutter: [] } : { ...b, before: 11, rule: line1, gutter: [p(title, { bold: true })] }));
  const job = (j: JobView): Block[] => [
    { tag: "H3", runs: [p(place(j) ? `${j.role.text},` : j.role.text, { bold: true }), ...(place(j) ? [p(` ${place(j)}`)] : [])], size: 10.3, keep: true, before: 6, id: j.role.id },
    ...line(j.dates, 9.2, { color: soft, after: 2, keep: j.bullets.length > 0 }),
    ...bullets(j.bullets, 9.9)
  ];
  const known: Block[] = v.skills.length ? [{ tag: "P", runs: [p(v.skills.join("  ·  "), { bold: true })], size: 10.4, lead: 1.5, id: "skills" }] : [];
  return {
    margin: { x: 50, top: 48, bottom: 46 }, body: "archivo", head: "archivo", word: { body: "Arial", head: "Arial" }, ink: "#1B1B1A",
    nodes: [
      { tag: "H1", runs: [p(v.name, { bold: true })], id: "name", size: 25 },
      ...line(v.headline.text, 11.6, { before: 2, id: "headline" }),
      ...line(v.contact.join("  |  "), 9.5, { id: "contact", before: 4, color: soft, after: 9 }),
      ...row(t.summary, line(v.summary, 10.1, { id: "summary" })),
      ...row(t.key, strong(v, 10)),
      ...row(t.skills, known),
      ...row(t.courses, courses(v, 10)),
      ...row(t.experience, v.jobs.flatMap(job)),
      ...row(t.projects, v.projects.flatMap(job)),
      ...row(t.education, studies(v, 10)),
      ...row(t.languages, line(v.languages.join(", "), 10)),
      ...row(t.extra, line(v.extra.join(". "), 10))
    ]
  };
}

function banda(v: CvView, t: Text): Sheet {
  const navy = "#17324D";
  const soft = "#4C5A66";
  const h = (text: string): Block => ({ tag: "H2", runs: [p(text, { bold: true, head: true, color: navy })], size: 12.4, before: 13, after: 5, keep: true });
  // La ficha: lo que un reclutador busca de un vistazo, junto y antes de la experiencia.
  const row = (title: string, body: Block[]): Block[] => body.map((b, i) => (i ? { ...b, gutter: [] } : { ...b, before: 6, gutter: [p(title, { bold: true, color: navy })] }));
  const job = (j: JobView): Block[] => [
    { tag: "H3", runs: [p(place(j) ? `${j.role.text},` : j.role.text, { bold: true, color: navy }), ...(place(j) ? [p(` ${place(j)}`, { color: navy })] : [])], size: 10.8, before: 7, keep: true, id: j.role.id },
    ...line(j.dates, 9.4, { after: 3, color: soft, keep: j.bullets.length > 0 }),
    ...bullets(j.bullets, 9.9)
  ];
  const card = [
    ...row(t.skills, line(v.skills.join(", "), 9.9, { id: "skills" })), ...row(t.training, studies(v, 9.9)),
    ...row(t.courses, line(v.credentials.map((c) => join([c.name, c.place, c.date], ", ")).join("; "), 9.9)), ...row(t.languages, line(v.languages.join(", "), 9.9))
  ];
  return {
    margin: { x: 48, top: 40, bottom: 46 }, body: "inter", head: "archivo", word: { body: "Calibri", head: "Calibri" }, ink: "#1C242B",
    nodes: [
      { band: [
        { tag: "H1", runs: [p(v.name, { bold: true, head: true, color: "#FFFFFF" })], id: "name", size: 26 },
        ...line(v.headline.text, 11.6, { color: "#FFFFFF", before: 3, id: "headline" }),
        ...line(v.contact.join("   |   "), 9.4, { id: "contact", color: "#DCE6EE", before: 6 })
      ], fill: navy, pad: 26 },
      ...line(v.summary, 10.4, { before: 14, id: "summary" }),
      ...section(h(t.strengths), strong(v, 9.9)),
      ...(card.length ? [{ ...card[0], before: 13 }, ...card.slice(1)] : []),
      ...section(h(t.experience), v.jobs.flatMap(job)),
      ...section(h(t.projects), v.projects.flatMap(job)),
      ...section(h(t.extra), bullets(v.extra.map((text) => ({ text })), 9.9))
    ]
  };
}

const figures = (text: string) => (text.match(/\d[\d.,]*\s?%?/g) ?? []).filter((n) => !/^(19|20)\d{2}$/.test(n.trim())).length;

/** Las viñetas con cifras que abren la hoja. Se mueven, no se copian, y ningún trabajo queda vacío. */
export function highlights(v: CvView): { id: string; text: string; from: string }[] {
  const picked = v.jobs
    .flatMap((j, i) => j.bullets.map((b, n) => ({ ...b, from: j.company || j.role.text, job: i, score: figures(b.text) * 3 + (/\b(reduj|baj|sub|aument|logr|reduc|increas|cut|grew|entreg|abr)/i.test(b.text) ? 3 : 0) - i * 1.5 - n * 0.2 })))
    .filter((b) => figures(b.text) > 0)
    .sort((a, b) => b.score - a.score);
  const out: typeof picked = [];
  for (const b of picked) {
    if (out.length === 3) break;
    if (out.filter((x) => x.job === b.job).length < v.jobs[b.job].bullets.length - 1) out.push(b);
  }
  return out;
}

function logros(v: CvView, t: Text): Sheet {
  const red = "#A33A1D";
  const soft = "#5A5350";
  const top = highlights(v);
  const moved = new Set(top.map((x) => x.id));
  const h = (text: string): Block => ({ tag: "H2", runs: [p(text, { bold: true, head: true })], size: 13.4, before: 15, after: 5, keep: true });
  const job = (j: JobView): Block[] => [
    { tag: "H3", runs: [p(j.role.text, { bold: true }), ...(place(j) ? [p(`  ${place(j)}`, { color: soft })] : [])], size: 10.8, before: 7, keep: true, id: j.role.id },
    ...line(j.dates, 9.3, { color: red, after: 2.5, keep: j.bullets.length > 0 }),
    ...bullets(j.bullets.filter((b) => !moved.has(b.id)), 10)
  ];
  const best = top.map((b): Block => ({ tag: "LI", runs: [p(b.text, { bold: true }), p(` (${b.from})`, { color: soft })], size: 11.6, lead: 1.36, bullet: "", indent: 14, before: 3, after: 5, id: b.id, rule: undefined }));
  return {
    margin: { x: 56, top: 52, bottom: 48 }, body: "source-serif-4", head: "archivo", word: { body: "Cambria", head: "Arial" }, ink: "#1D1917",
    nodes: [
      { tag: "H1", runs: [p(v.name, { bold: true, head: true })], id: "name", size: 30 },
      ...line(v.headline.text, 12, { before: 1, id: "headline" }),
      ...line(v.contact.join("  /  "), 9.6, { id: "contact", before: 5, color: soft }),
      ...line(v.summary, 10.6, { before: 12, id: "summary" }),
      ...section(h(t.strengths), strong(v, 10)),
      ...(best.length ? [h(t.highlights), { rail: best, color: red }] : []),
      ...section(h(t.experience), v.jobs.flatMap(job)),
      ...section(h(t.projects), v.projects.flatMap(job)),
      ...section(h(t.skills), line(v.skills.join(", "), 10, { id: "skills" })),
      ...section(h(t.education), studies(v, 10)),
      ...section(h(t.credentials), courses(v, 10)),
      ...section(h(t.languages), line(v.languages.join(", "), 10)),
      ...section(h(t.extra), bullets(v.extra.map((text) => ({ text })), 10))
    ]
  };
}

function compacta(v: CvView, t: Text): Sheet {
  const soft = "#474747";
  const h = (text: string): Block => ({ tag: "H2", runs: [p(text.toLocaleUpperCase("es"), { bold: true })], size: 9.6, before: 8, after: 2.5, keep: true, rule: { side: "above", color: "#111111", width: 1.4 } });
  // Cargo, empresa y fecha en un solo renglón: caben el doble de trabajos.
  const job = (j: JobView): Block[] => [
    { tag: "H3", runs: [p(place(j) ? `${j.role.text},` : j.role.text, { bold: true }), ...(place(j) ? [p(` ${place(j)}`)] : []), ...(j.dates ? [p(`  |  ${j.dates}`, { color: soft })] : [])], size: 9.8, before: 4, after: 1, keep: j.bullets.length > 0, id: j.role.id },
    ...bullets(j.bullets, 9.5, { after: 1, indent: 9 })
  ];
  const inline = (title: string, text: string, id?: string): Block[] => (text ? [{ tag: "P", runs: [p(`${title}: `, { bold: true }), p(text)], size: 9.5, after: 2.5, id }] : []);
  const courseText = v.credentials.map((c) => join([c.name, c.place, c.date], ", ")).join("; ");
  const more = [
    ...v.education.map((e): Block => ({ tag: "P", runs: study(e.name, join([e.place, e.date], ", "), e.detail), size: 9.5, after: 1.5, id: e.id })),
    ...inline(t.credentials, courseText), ...inline(t.skills, v.skills.join(", "), "skills"), ...inline(t.languages, v.languages.join(", ")), ...inline(t.extra, v.extra.join(". "))
  ];
  return {
    margin: { x: 44, top: 36, bottom: 34 }, body: "ibm-plex-sans-condensed", head: "ibm-plex-sans-condensed", word: { body: "Arial Narrow", head: "Arial Narrow" }, ink: "#111111",
    nodes: [
      { tag: "H1", runs: [p(v.name, { bold: true })], id: "name", size: 18 },
      ...line(v.headline.text, 10.2, { id: "headline" }),
      ...line(v.contact.join("  |  "), 9.2, { id: "contact", before: 1, color: soft }),
      ...section(h(t.summary), line(v.summary, 9.6, { id: "summary" })),
      ...section(h(t.strengths), strong(v, 9.5, { after: 1, indent: 9 })),
      ...section(h(t.experience), v.jobs.flatMap(job)),
      ...section(h(t.projects), v.projects.flatMap(job)),
      ...section(h(t.training), more)
    ]
  };
}

const BUILD: Record<TemplateId, (v: CvView, t: Text) => Sheet> = { clasica, tiempo, habilidades, banda, logros, compacta };

export function sheetFor(cv: TailoredCv, template: TemplateId): Sheet {
  return BUILD[template](viewOf(cv), LABELS[cv.lang]);
}

/** La que mejor cuenta ESTE CV. La persona puede cambiarla con un toque. */
export function suggestTemplate(cv: TailoredCv, fit: "yes" | "partial" | "no"): TemplateId {
  const v = viewOf(cv);
  const texts = v.jobs.flatMap((j) => j.bullets);
  if (texts.length > 16 || v.jobs.length > 5) return "compacta";
  if (!v.jobs.length || (fit !== "yes" && v.skills.length >= 4)) return "habilidades";
  if (highlights(v).length === 3) return "logros";
  return v.jobs.length >= 3 ? "tiempo" : "clasica";
}
