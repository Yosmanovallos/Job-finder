import { claimIssues, documentIssues, draftGaps, durations, itemsOf, mentions, settleRequirements, supportedDate, type Issue } from "./checks.js";
import { ModelClient, type CallRecord } from "./model.js";
import { planPrompt, repairPrompt, singlePrompt, verifyPrompt, writePrompt } from "./prompts.js";
import type { CvDraft, Lang, Plan, Requirement, TailoredCv } from "./schema.js";
import { linesText, readCv, readJob, type CvSource } from "./source.js";
import { contentWords, detectLanguage, norm, numbersIn } from "./text.js";

// CV + vacante → CV adaptado. Pasos fijos, sin bucles abiertos:
//   leer → planear → escribir TODO el CV → comprobar (código + verificador)
//   → reparar lo que falla (máx. 2 rondas) → respaldo con el texto original.
// Un hecho sin respaldo nunca sale: se repara o se cae al texto del CV.

export interface TailorOptions {
  /** «split»: plan y escritura por separado. «single»: una sola llamada. */
  mode: "split" | "single";
  writer: string;
  /** Modelo que verifica; null = solo controles de código. */
  verifier: string | null;
  maxRepairs: number;
  lang?: Lang;
  now?: Date;
}

export interface TailorResult {
  cv: TailoredCv;
  fit: Plan["fit"];
  fitReason: string;
  covered: string[];
  /** Lo que la vacante pide y el CV no respalda: se informa, nunca se escribe. */
  missing: { term: string; must: boolean }[];
  /** Textos que no se pudieron reparar y qué se hizo. */
  fallbacks: { id: string; action: "original" | "removed"; reason: string }[];
  /** Avisos de calidad que quedaron sin resolver. */
  pending: Issue[];
  removedFromCv: string[];
  repairRounds: number;
  calls: CallRecord[];
}

/** El idioma de la vacante (propuesta; lo confirma el dueño). */
export function targetLanguage(jobText: string, cvText: string): Lang {
  return detectLanguage(jobText) ?? detectLanguage(cvText) ?? "es";
}

export async function tailorCv(input: { cv: string; job: { title: string; text: string } }, client: ModelClient, options: TailorOptions): Promise<TailorResult> {
  const source = readCv(input.cv);
  const job = readJob(input.job);
  const lang = options.lang ?? targetLanguage(job.text, linesText(source));

  let plan: Plan;
  let draft: CvDraft;
  let requirements: Requirement[];
  if (options.mode === "split") {
    plan = await client.complete(planPrompt(source, job), options.writer);
    requirements = await verifiedPlan(settleRequirements(plan, source), source, client, options.verifier);
    draft = await client.complete(writePrompt(source, job, plan, requirements, lang), options.writer, (d) => draftGaps(d, source));
  } else {
    const both = await client.complete(singlePrompt(source, job, lang), options.writer, (d) => draftGaps(d.cv, source));
    plan = both.plan;
    draft = both.cv;
    requirements = settleRequirements(plan, source);
  }
  draft = lockFacts(withAllJobs(draft, plan), source);

  // Lo que el verificador ya aprobó no se vuelve a preguntar: el veredicto no cambia entre rondas.
  const approved = new Set<string>();
  const check = () => review(draft, source, requirements, lang, plan.fit, client, options, approved);
  let issues = await check();
  let rounds = 0;
  // La primera ronda también mejora la calidad; las demás solo corrigen hechos.
  while (rounds < options.maxRepairs && issues.some((i) => i.id !== "doc" && (rounds === 0 || i.kind === "fact"))) {
    rounds++;
    const byId = new Map<string, string[]>();
    for (const i of issues) if (i.id !== "add" && i.id !== "doc") byId.set(i.id, [...(byId.get(i.id) ?? []), i.message]);
    const items = itemsOf(draft);
    const targets = items.filter((i) => byId.has(i.id)).map((i) => ({ id: i.id, text: i.text, src: i.src, problems: byId.get(i.id)! }));
    const last = rounds === options.maxRepairs && rounds > 1;
    const additions = rounds > 1 ? [] : issues.filter((i) => i.id === "add").map((i) => i.message);
    const jobs = draft.experience.map((e) => `${e.role}, ${e.company} [${e.src.map((n) => `L${n}`).join(", ")}]\n${e.bullets.map((b, j) => `   b${draft.experience.indexOf(e)}.${j}: ${b.text}`).join("\n")}`);
    const fix = await client.complete(repairPrompt(source, targets, additions, jobs, last, requirements, lang), options.writer);
    draft = lockFacts(applyRepair(draft, fix), source);
    issues = await check();
  }

  const settled = fallback(draft, source, issues, lang);
  return {
    cv: assemble(settled.draft, source, lang),
    fit: plan.fit,
    fitReason: plan.fitReason,
    covered: requirements.filter((r) => r.supported).map((r) => r.term),
    missing: requirements.filter((r) => !r.supported).map((r) => ({ term: r.term, must: r.must })),
    fallbacks: settled.actions,
    pending: issues.filter((i) => i.kind === "quality"),
    removedFromCv: source.removed,
    repairRounds: rounds,
    calls: client.calls
  };
}

/** El plan también se verifica: un término mal respaldado aquí contaminaría todo el CV. */
async function verifiedPlan(requirements: Requirement[], source: CvSource, client: ModelClient, verifier: string | null): Promise<Requirement[]> {
  const items = requirements.flatMap((r, i) => (r.supported ? [{ id: `t${i}`, text: r.wording && mentions(r.wording, r.term) ? r.wording : `${r.term}: ${r.wording}`, src: r.src }] : []));
  if (!verifier || !items.length) return requirements;
  const wrong = new Set((await client.complete(verifyPrompt(source, items), verifier)).bad.filter((b) => b.kind !== "detail").map((b) => b.id));
  return requirements.map((r, i) => (wrong.has(`t${i}`) ? { ...r, supported: false } : r));
}

/** Un trabajo que el redactor dejó por fuera vuelve con su cargo y su empresa del CV. */
function withAllJobs(draft: CvDraft, plan: Plan): CvDraft {
  const cited = new Set(draft.experience.flatMap((e) => [...e.src, ...e.bullets.flatMap((b) => b.src)]));
  const lost = plan.jobs.filter((j) => j.src.length && (j.role || j.company) && !j.src.some((id) => cited.has(id)));
  return { ...draft, experience: [...draft.experience, ...lost.map((j) => ({ kind: "job" as const, role: j.role, company: j.company, city: "", start: "", end: "", src: j.src, bullets: [] }))] };
}

async function review(draft: CvDraft, source: CvSource, requirements: Requirement[], lang: Lang, fit: Plan["fit"], client: ModelClient, options: TailorOptions, approved: Set<string>): Promise<Issue[]> {
  const now = options.now ?? new Date();
  const issues = documentIssues(draft, source, requirements, lang, fit, now);
  if (!options.verifier) return issues;
  const key = (i: { text: string; src: number[] }) => `${i.text}|${i.src.join()}`;
  const failed = new Set(issues.filter((i) => i.kind === "fact").map((i) => i.id));
  const whole = norm(linesText(source));
  // Lo que ya falló o es copia literal del CV no necesita al verificador.
  const items = itemsOf(draft).filter((i) => !failed.has(i.id) && !approved.has(key(i)) && !whole.includes(norm(i.text)));
  if (!items.length) return issues;
  const verdicts = await client.complete(verifyPrompt(source, items.map((i) => ({ id: i.id, text: i.text, src: i.src, scope: i.scope })), durations(draft, now)), options.verifier);
  const known = new Map(items.map((i) => [i.id, i]));
  const rejected = verdicts.bad.filter((b) => b.kind !== "detail" && known.has(b.id));
  for (const i of items) if (!rejected.some((b) => b.id === i.id)) approved.add(key(i));
  for (const bad of rejected) {
    issues.push({ id: bad.id, kind: "fact", code: "verifier", message: `«${bad.fragment}»: ${bad.problem}` });
  }
  return issues;
}

/** Empresas, instituciones, fechas e idiomas no los decide el modelo: deben estar en el CV. */
export function lockFacts(cv: CvDraft, source: CvSource): CvDraft {
  const whole = norm(linesText(source));
  const valid = new Set(source.lines.map((l) => l.id));
  const src = (ids: number[]) => ids.filter((id) => valid.has(id));
  const studies = new Set([...cv.education, ...cv.credentials].flatMap((e) => e.src));
  const inCv = (value: string) => value !== "" && norm(value).split(/[^a-z0-9]+/).filter((w) => w.length > 2).every((w) => whole.includes(w));
  const dateText = (value: string, ids: number[]) => (norm(linesText(source, ids)).includes(norm(value)) ? value : (/(19|20)\d{2}/.exec(value)?.[0] ?? ""));
  const year = (value: string, ids: number[]) => {
    const d = dateText(value, ids);
    return /^\d{4}$/.test(d) && !norm(linesText(source, ids)).includes(d) ? "" : d;
  };
  // Las líneas de un trabajo van desde la primera que cita hasta donde empieza la siguiente entrada.
  const starts = [...cv.experience, ...cv.education, ...cv.credentials].flatMap((e) => (src(e.src).length ? [Math.min(...src(e.src))] : []));
  const blockOf = (ids: number[]) => {
    if (!ids.length) return ids;
    const from = Math.min(...ids);
    const to = Math.min(...starts.filter((s) => s > from), Infinity);
    return [...new Set([...ids, ...source.lines.map((l) => l.id).filter((id) => id >= from && id < to)])];
  };
  return {
    ...cv,
    headline: { ...cv.headline, src: src(cv.headline.src) },
    summary: cv.summary.map((s) => ({ ...s, src: src(s.src) })),
    experience: cv.experience
      .filter((e) => !e.company || inCv(e.company) || src(e.src).length > 0)
      .map((e) => {
        const ids = src(e.src);
        const evidence = linesText(source, ids);
        return {
          ...e,
          src: ids,
          company: inCv(e.company) ? e.company : "",
          city: e.city && norm(evidence).includes(norm(e.city)) ? e.city : "",
          start: supportedDate(e.start, evidence),
          end: supportedDate(e.end, evidence),
          // Una viñeta sin cita propia responde por las líneas de su trabajo.
          // Un título o un curso no es una viñeta de trabajo.
          bullets: e.bullets.map((b) => ({ ...b, src: src(b.src).length ? src(b.src) : blockOf(ids) })).filter((b) => b.src.some((id) => ids.includes(id) || !studies.has(id)))
        };
      }),
    education: cv.education.map((e) => ({ ...e, src: src(e.src), place: inCv(e.place) ? e.place : "", date: year(e.date, src(e.src)) })),
    credentials: cv.credentials.map((e) => ({ ...e, src: src(e.src), place: inCv(e.place) ? e.place : "", date: year(e.date, src(e.src)) })),
    skills: cv.skills.map((s) => ({ ...s, src: src(s.src) })),
    languages: cv.languages.flatMap((l) => {
      const root = norm(l.name).slice(0, 4);
      const found = LANGUAGE_NAMES.find((x) => x.some((n) => n.startsWith(root)));
      if (!found?.some((n) => whole.includes(n))) return [];
      return [{ ...l, src: src(l.src), level: LEVEL_PAIRS.some((p) => p.some((x) => norm(l.level).includes(x)) && p.some((x) => whole.includes(x))) ? l.level : "" }];
    })
  };
}

const LANGUAGE_NAMES = [["espanol", "spanish"], ["ingles", "english"], ["frances", "french"], ["portugues", "portuguese"], ["italiano", "italian"], ["aleman", "german"]];
const LANGUAGE_LABELS: Record<Lang, string[]> = { es: ["Español", "Inglés", "Francés", "Portugués", "Italiano", "Alemán"], en: ["Spanish", "English", "French", "Portuguese", "Italian", "German"] };
const LEVEL_PAIRS = [["a1"], ["a2"], ["b1"], ["b2"], ["c1"], ["c2"], ["nativ"], ["basic"], ["intermed"], ["avanzad", "advanced"], ["fluid", "fluent"], ["lectura", "reading"], ["conversac", "conversat"]];

export function applyRepair(cv: CvDraft, fix: { items: { id: string; text: string; src: number[] }[]; add: { job: number; text: string; src: number[] }[] }): CvDraft {
  const next = structuredClone(cv);
  const byId = new Map(fix.items.map((i) => [i.id, i]));
  const patch = <T extends { text: string; src: number[] }>(item: T, id: string): T => {
    const f = byId.get(id);
    return f ? { ...item, text: f.text, src: f.src.length ? f.src : item.src } : item;
  };
  if (byId.get("headline")?.text) next.headline = patch(next.headline, "headline");
  next.summary = next.summary.map((s, i) => patch(s, `s${i}`)).filter((s) => s.text);
  next.experience = next.experience.map((e, i) => ({
    ...e,
    role: byId.get(`r${i}`)?.text || e.role,
    bullets: e.bullets.map((b, j) => patch(b, `b${i}.${j}`)).filter((b) => b.text)
  }));
  next.education = next.education.map((e, i) => ({ ...e, name: byId.get(`e${i}`)?.text || e.name, detail: byId.get(`d${i}`)?.text ?? e.detail }));
  next.credentials = next.credentials.map((e, i) => ({ ...e, name: byId.get(`c${i}`)?.text || e.name }));
  next.skills = next.skills.map((s, i) => patch(s, `k${i}`)).filter((s) => s.text);
  // Una viñeta nueva solo entra si trae una línea o una cifra que el CV todavía no usa; si no, repite.
  for (const a of fix.add) {
    const cited = new Set(itemsOf(next).filter((i) => !/^k/.test(i.id)).flatMap((i) => (/^r/.test(i.id) ? [] : i.src)));
    const used = new Set(numbersIn(itemsOf(next).map((i) => i.text).join("\n")));
    if (a.src.some((id) => !cited.has(id)) || numbersIn(a.text).some((n) => !used.has(n))) next.experience[a.job]?.bullets.push({ text: a.text, src: a.src });
  }
  return next;
}

/** Lo que siguió fallando: el texto original si está en el mismo idioma; si no, fuera. Siempre queda anotado. */
function fallback(cv: CvDraft, source: CvSource, issues: Issue[], lang: Lang): { draft: CvDraft; actions: TailorResult["fallbacks"] } {
  const facts = new Map<string, string>();
  for (const i of issues) if (i.kind === "fact" && !facts.has(i.id)) facts.set(i.id, i.message);
  const actions: TailorResult["fallbacks"] = [];
  const sameLang = (detectLanguage(linesText(source)) ?? lang) === lang;
  const own = (ids: number[]) => (ids.length === 1 && sameLang ? (source.lines.find((l) => l.id === ids[0])?.text ?? "").replace(/^[\s•·*-]+/, "") : "");
  const settle = (id: string, ids: number[]): string => {
    const text = own(ids).replace(/^(funciones|responsabilidades|logros|functions|duties)\s*:\s*/i, "").replace(/^\p{Ll}/u, (c) => c.toUpperCase());
    actions.push({ id, action: text ? "original" : "removed", reason: facts.get(id)! });
    return text;
  };
  const fixed = <T extends { text: string; src: number[] }>(items: T[], id: (i: number) => string, useSource: boolean): T[] =>
    items.map((x, i) => (facts.has(id(i)) ? { ...x, text: settle(id(i), useSource ? x.src : []) } : x)).filter((x) => x.text);

  const draft: CvDraft = {
    ...cv,
    summary: fixed(cv.summary, (i) => `s${i}`, false),
    skills: fixed(cv.skills, (i) => `k${i}`, false),
    experience: cv.experience.map((e, i) => ({
      ...e,
      role: facts.has(`r${i}`) ? settle(`r${i}`, []) : e.role,
      bullets: fixed(e.bullets, (j) => `b${i}.${j}`, true)
    })),
    education: cv.education.map((e, i) => (facts.has(`d${i}`) ? { ...e, detail: settle(`d${i}`, []) } : e)).map((e, i) => (facts.has(`e${i}`) ? { ...e, name: settle(`e${i}`, e.src) } : e)).filter((e) => e.name),
    credentials: cv.credentials.map((e, i) => (facts.has(`c${i}`) ? { ...e, name: settle(`c${i}`, e.src) } : e)).filter((e) => e.name)
  };
  if (facts.has("headline")) {
    // El encabezado más seguro es el último cargo que la persona tuvo.
    actions.push({ id: "headline", action: "original", reason: facts.get("headline")! });
    // Le siguen las habilidades que sí pasaron la comprobación.
    draft.headline = { ...cv.headline, text: [draft.experience[0]?.role, draft.skills.slice(0, 3).map((s) => s.text).join(", ")].filter(Boolean).join(" | ").slice(0, 110) };
  }
  return { draft, actions };
}

const MONTH_NAMES = {
  es: ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."],
  en: ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]
};

export function formatDate(value: string, lang: Lang): string {
  if (value === "actual") return lang === "es" ? "actualidad" : "Present";
  const [y, m] = value.split("-");
  return m ? `${MONTH_NAMES[lang][Number(m) - 1]} ${y}` : y;
}

/** Quita la viñeta cuyo contenido ya está dicho, con sus cifras, en otra del mismo trabajo. */
export function distinct(bullets: string[]): string[] {
  const stems = (t: string) => new Set(contentWords(t).map((w) => w.slice(0, 5)));
  const inside = (a: string, b: string) => {
    const [x, y] = [stems(a), stems(b)];
    const nums = new Set(numbersIn(b));
    return numbersIn(a).every((n) => nums.has(n)) && [...x].filter((w) => y.has(w)).length >= 0.85 * x.size;
  };
  const kept: string[] = [];
  for (const b of bullets) {
    if (kept.some((k) => inside(b, k))) continue;
    const wider = kept.findIndex((k) => inside(k, b));
    if (wider >= 0) kept[wider] = b;
    else kept.push(b);
  }
  return kept;
}

export function assemble(cv: CvDraft, source: CvSource, lang: Lang): TailoredCv {
  const range = (a: string, b: string) => [a, a === b ? "" : b].filter(Boolean).map((d) => formatDate(d, lang)).join(" – ");
  const once = (items: string[]) => items.filter((s, i) => items.findIndex((x) => norm(x) === norm(s)) === i);
  return {
    lang,
    name: source.name,
    contact: [source.city, source.phone, source.email, ...source.links].filter(Boolean),
    headline: cv.headline.text.replace(/\.$/, ""),
    summary: cv.summary.map((s) => (/[.!?]$/.test(s.text) ? s.text : `${s.text}.`)).join(" "),
    experience: cv.experience.map((e) => ({ kind: e.kind, role: e.role, company: e.company, city: e.city, dates: range(e.start, e.end), bullets: distinct(e.bullets.map((b) => b.text)) })),
    education: cv.education.map(({ name, place, date, detail }) => ({ name, place, date, detail })),
    credentials: cv.credentials.map(({ name, place, date }) => ({ name, place, date })),
    skills: once(cv.skills.map((s) => s.text)),
    languages: cv.languages.map((l) => {
      const names = LANGUAGE_NAMES.find((x) => x.some((n) => n.startsWith(norm(l.name).slice(0, 4))));
      const name = (names && LANGUAGE_LABELS[lang][LANGUAGE_NAMES.indexOf(names)]) || l.name;
      return l.level ? `${name} (${l.level.toLowerCase().replace(/\b[abc][12]\b/g, (x) => x.toUpperCase())})` : name;
    })
  };
}

export { claimIssues };
