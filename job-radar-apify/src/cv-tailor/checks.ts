import type { CvDraft, Lang, Plan, Requirement } from "./schema.js";
import { linesText, type CvSource } from "./source.js";
import { contentWords, detectLanguage, norm, numbersIn, similarity } from "./text.js";

// Controles deterministas. Cada problema dice QUÉ falla y CÓMO arreglarlo:
// se repara, no se descarta. «fact» = hecho sin respaldo (nunca sale);
// «quality» = se intenta mejorar, pero no bloquea.
//
// La regla de fondo: un hecho nuevo está prohibido; un hecho real del CV
// dicho con el término de la vacante es justo lo que se busca. Por eso aquí
// NO se castiga usar palabras de la vacante: solo cifras, nombres propios,
// niveles y resultados que el CV no respalda.

export interface Issue {
  id: string;
  kind: "fact" | "quality";
  code: string;
  message: string;
}

/**
 * Siglas y términos que nombran algo que el CV dice con otras palabras. La
 * derecha es lo que el CV debe tener para poder usarlos. Lista corta y
 * auditable a propósito: lo que no esté aquí ni en el CV se trata como nuevo.
 */
const EQUIVALENT: Record<string, RegExp> = {
  api: /\bapis?\b|servicios? rest|rest services?/,
  apis: /\bapis?\b|servicios? rest|rest services?/,
  "ci/cd": /ci\/cd|jenkins|github actions|gitlab ci|integracion continua|pipeline|despliegue continuo/,
  qa: /\bqa\b|pruebas de software|analista de pruebas|software testing|aseguramiento de calidad/,
  uat: /\buat\b|pruebas de aceptacion|acceptance/,
  crm: /\bcrm\b|salesforce|hubspot/,
  bpo: /\bbpo\b|call center|contact center|centros? de contacto/,
  bi: /power bi|tableau|looker/,
  sst: /\bsst\b|seguridad y salud en el trabajo/,
  hr: /\bhr\b|recursos humanos|gestion humana|human resources/,
  rrhh: /recursos humanos|gestion humana/,
  peps: /\bpeps\b|fecha de vencimiento/,
  fifo: /\bfifo\b|fecha de vencimiento/,
  tsu: /t\.?\s?s\.?\s?u/,
  sql: /\bsql\b|postgresql|mysql|oracle/,
  aws: /\baws\b/,
  b2b: /\bb2b\b|business.to.business/,
  smb: /small.business/,
  ios: /\bios\b/,
  vat: /\biva\b/,
  ifrs: /\bniif\b/,
  dian: /\bdian\b/,
  cop: /pesos/,
  cpa: /contador[a]? public/,
  llm: /openai|\bgpt|\bclaude\b|gemini|langchain|modelos? de lenguaje|language models?/,
  llms: /openai|\bgpt|\bclaude\b|gemini|langchain|modelos? de lenguaje|language models?/,
  rag: /embeddings?|pgvector|vector (store|database)|base vectorial/,
  kpi: /\bkpis?\b|indicador|metrics?\b|metricas?/,
  kpis: /\bkpis?\b|indicador|metrics?\b|metricas?/,
  fefo: /\bfefo\b|fecha de vencimiento/,
  sla: /\bslas?\b|\bans\b|tiempos? de respuesta/,
  ans: /\bslas?\b|\bans\b|tiempos? de respuesta/,
  us: /estados unidos|ee\.? ?uu|\busa?\b/,
  usa: /estados unidos|ee\.? ?uu|\busa?\b/,
  ee: /estados unidos|\busa?\b/,
  uu: /estados unidos|\busa?\b/
};

/** Palabras que afirman un nivel o un mando: deben tener respaldo del mismo grupo. */
const LEVELS: { name: string; re: RegExp; source: RegExp }[] = [
  { name: "liderazgo", re: /\b(lider\w*|lead(er|ing|s)?|led|dirig\w+|dirij\w+|encabec\w+|jef[ea]s?|gerentes?|managers?|head of)\b/, source: /\b(lider\w*|lead\w*|led|dirig\w+|dirij\w+|direccion|director\w*|jef[ea]s?|gerentes?|managers?|coordin\w+|encargad\w+|tenido a cargo|supervis\w+)\b/ },
  { name: "supervisión o coordinación", re: /\b(supervis\w+|coordin(o|e|ad\w+|ator|ated|ating|acion|ation|ar))\b/, source: /\b(supervis\w+|coordin\w+|lider\w*|dirig\w+|direccion|director\w*|jef[ea]s?|encargad\w+|a cargo)\b/ },
  { name: "senior", re: /\b(senior|sr\.?)\b/, source: /\b(senior|sr\.?)\b/ },
  { name: "experto o avanzado", re: /\b(expert[oa]?s?|especialista|specialist|avanzad[oa]s?|advanced|dominio|mastery|proficien\w+)\b/, source: /\b(expert[oa]?s?|especialista|specialist|especializa\w+|avanzad[oa]s?|advanced)\b/ },
  { name: "certificado", re: /\b(certificad[oa]s?|certified|licenciad[oa])\b/, source: /\b(certific\w+|certified|licenciad[oa]|licencia|istqb|curso|diplomado)\b/ },
  { name: "dominio de idioma", re: /\b(bilingue|bilingual|fluid[oa]|fluent|nativ[oa]|native)\b/, source: /\b(bilingue|bilingual|fluid[oa]|fluent|nativ[oa]|native|c1|c2)\b/ }
];

const RESULT = /\b(aument\w+|increment\w+|increas\w+|grew|crec\w+|reduj\w+|reduc\w+|cut(ting)?|disminu\w+|decreas\w+|ahorr\w+|sav(ed|ing)|mejor(e|o|ando|ar|amos)|improv\w+|optimi[zc]\w+|aceler\w+|boost\w+|duplic\w+|doubl\w+|maximi[zc]\w+)\b/;
/** «de 9 a 3», «pasó de», «antes tomaba»: el CV ya cuenta un cambio, así que decir «reduje» es fiel. */
const CHANGE = /\b(de|from) [\d.,%]+.{0,25}\b(a|to) [\d.,%]+|\bpaso de\b|\bantes\b|\bwent from\b|\bbaj[eo]\b|\bsubio\b/;

const FLUFF =
  /\b(proactiv[oa]|dinamic[oa]|dynamic|apasionad[oa]|passionate|orientad[oa] a (resultados|logros)|results?[- ](driven|oriented)|proven track record|amplia (experiencia|trayectoria)|solida (experiencia|trayectoria|formacion)|solidos? conocimientos|extensive experience|excelentes? (habilidades|actitud|comunicacion)|excellent (communication|skills)|team player|trabajo bajo presion|altamente (motivad|calificad)\w*|highly (motivated|skilled)|busco (una )?oportunidad|seeking (an? )?opportunit\w*|ganas de (trabajar|aprender)|comprometid[oa] con|detail[- ]oriented)\b/;

const OTHER_HEADING = /^(perfil|resumen|experiencia|trayectoria|estudios?|formacion|educacion|cursos|certificaciones|idiomas?|logros|proyectos?|referencias|summary|about|experience|work|education|courses|certifications|languages?|projects?|side project)\b.{0,30}$/;
const SKILL_LINE = /^(habilidades|conocimientos|sistemas|herramientas|stack|tecnologias|skills|tools|software|programas)\b/;
const PURPOSE = /(?:\b(?:para|to) (?:garantizar|asegurar|verificar|optimizar|mejorar|lograr|facilitar|apoyar|controlar|reducir|mantener|obtener|ensure|improve|support|verify|guarantee)|\b(?:asegurando|garantizando|optimizando|facilitando|ensuring|guaranteeing|improving|supporting)) ([^.;]+)/;

const UNSAFE = /https?:\/\/|www\.|\S+@\S+\.\w+|<\/?[a-z][^>]*>|\]\(\S+\)/i;

/** Siglas, nombres con mayúscula interna y códigos («WMS», «GitHub», «GA4»). */
function namedTokens(text: string): string[] {
  const out: string[] = [];
  for (const raw of text.split(/[\s,;:()«»"“”]+/)) {
    const t = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}+#]+$/gu, "");
    if (!t) continue;
    if (/^\p{Lu}[\p{Lu}./&-]+s?$/u.test(t) || /\p{Ll}\p{Lu}/u.test(t) || (/\d/.test(t) && /\p{Lu}/u.test(t))) out.push(t);
  }
  return out;
}

export function claimIssues(id: string, text: string, evidence: string, whole: string): Issue[] {
  const issues: Issue[] = [];
  const add = (kind: Issue["kind"], code: string, message: string) => issues.push({ id, kind, code, message });
  const e = norm(evidence);
  const w = norm(whole);
  const t = norm(text);

  if (UNSAFE.test(text)) add("fact", "unsafe", "Quita enlaces, correos y etiquetas.");
  const known = new Set(numbersIn(evidence));
  for (const n of new Set(numbersIn(text))) if (!known.has(n)) add("fact", "number", `La cifra «${n}» no está en las líneas citadas.`);
  for (const token of new Set(namedTokens(text))) {
    const n = norm(token);
    if (w.includes(n) || n.split("/").every((p) => p.length > 1 && w.includes(p))) continue;
    const licence = EQUIVALENT[n.replace(/\./g, "")];
    if (licence?.test(w)) continue;
    add("fact", "name", `«${token}» no aparece en el CV.`);
  }
  for (const l of LEVELS) {
    const hit = l.re.exec(t);
    if (hit && !l.source.test(e)) add("fact", "level", `«${hit[0]}» afirma ${l.name} y las líneas citadas no lo dicen.`);
  }
  const result = RESULT.exec(t);
  if (result && !RESULT.test(e) && !CHANGE.test(e)) add("fact", "result", `«${result[0]}» afirma un resultado que las líneas citadas no dicen. Di solo lo que hizo.`);
  // «…para garantizar la continuidad del cuidado»: un propósito que nadie escribió.
  const purpose = PURPOSE.exec(t);
  if (purpose && detectLanguage(whole) === detectLanguage(text)) {
    const said = contentWords(evidence).map((x) => x.slice(0, 5));
    const words = contentWords(purpose[1]).map((x) => x.slice(0, 5));
    if (words.length && !words.some((x) => said.includes(x))) add("fact", "purpose", `«${purpose[0].trim()}» agrega un propósito que las líneas citadas no dicen. Quítalo.`);
  }
  const fluff = FLUFF.exec(t);
  if (fluff) add("quality", "fluff", `«${fluff[0]}» es relleno. Cámbialo por un hecho o quítalo.`);
  return issues;
}

/** «80 unidades» cuando el CV dice «80 pedidos»: la cifra es cierta y el dato no. */
export function movedNumbers(text: string, evidence: string): string[] {
  const tokens = (t: string) => norm(t).split(/\s+/);
  const value = (t: string) => (/^[(~$]*\d/.test(t) && !/%/.test(t) ? numbersIn(t.replace(/^[(~$]+/, ""))[0] : undefined);
  const languages = [detectLanguage(text), detectLanguage(evidence)];
  if (languages[0] && languages[1] && languages[0] !== languages[1]) return [];
  // Solo dentro de la misma frase: «antes tomaba 12. Migré…» no une 12 con «migré».
  const phrase = (list: string[], from: number, span: number) => {
    const next = list.slice(from, from + 1 + span);
    const end = next.findIndex((w) => /[.;:]$/.test(w));
    return end < 0 ? next.slice(1) : next.slice(1, end + 1);
  };
  const following = (list: string[], from: number, span: number) =>
    phrase(list, from, span).map((w) => w.replace(/[^a-z0-9]/g, "")).filter((w) => w.length > 1 && !/^\d/.test(w) && (w.length === 2 ? !["de", "al", "en", "la", "el", "to", "of", "in", "by", "mi", "se", "un"].includes(w) : contentWords(w).length > 0)).map((w) => w.slice(0, 5));
  const said = tokens(evidence);
  const out: string[] = [];
  tokens(text).forEach((token, i, all) => {
    const n = value(token);
    if (!n || /^(19|20)\d{2}$/.test(n)) return;
    const [noun] = following(all, i, 4);
    const places = said.flatMap((w, j) => (value(w) === n ? [following(said, j, 6)] : []));
    if (noun && places.length && places.every((p) => p.length > 0 && !p.includes(noun))) out.push(`${token} ${all[i + 1] ?? ""}`.trim());
  });
  return out;
}

/** Herramientas que el CV solo nombra en una lista de habilidades («Docker», «manejo de datáfono»), no en los trabajos. */
function skillLines(source: CvSource, entries: Set<number>): Set<number> {
  const ids = new Set<number>();
  let inside = false;
  for (const l of source.lines) {
    if (SKILL_LINE.test(norm(l.text))) inside = true;
    else if (entries.has(l.id) || OTHER_HEADING.test(norm(l.text))) inside = false;
    if (inside) ids.add(l.id);
  }
  return ids;
}

function listedOnly(source: CvSource, skills: Set<number>, block: string): string[] {
  const list = source.lines.filter((l) => skills.has(l.id)).map((l) => norm(l.text).replace(/^[^:]{0,40}:/, "")).join(", ");
  const said = norm(block);
  return [...new Set(list.split(/[,;()|·•]+/).map((p) => p.trim().replace(/^(manejo|uso|dominio|conocimientos?) (de|en) /, "").replace(/ (basic[oa]?|intermedi[oa]|avanzad[oa]|intermediate|advanced)$/, "")))].filter((p) => /^[a-z][a-z0-9.+#-]{3,}$/.test(p) && !said.includes(p));
}

/** Líneas de una entrada: desde la primera que cita hasta donde empieza la siguiente. */
export function blockLines(cv: CvDraft, source: CvSource, ids: number[]): number[] {
  if (!ids.length) return ids;
  const from = Math.min(...ids);
  const starts = [...cv.experience, ...cv.education, ...cv.credentials].filter((e) => e.src.length).map((e) => Math.min(...e.src));
  const to = Math.min(...starts.filter((s) => s > from), Infinity);
  return [...new Set([...ids, ...source.lines.map((l) => l.id).filter((id) => id >= from && id < to)])];
}

/** ¿La expresión de la vacante aparece en el texto? (por palabras de contenido, con raíz de 5 letras) */
export function mentions(text: string, term: string): boolean {
  const hay = norm(text);
  if (hay.includes(norm(term))) return true;
  const stems = contentWords(term).map((w) => (w.length > 6 ? w.slice(0, 5) : w));
  if (!stems.length) return false;
  const words = hay.split(/[^a-z0-9+#]+/);
  return stems.every((s) => words.some((w) => w.startsWith(s)));
}

/** Un término con sigla, cifra o nombre propio que el CV no tiene no puede estar «respaldado», diga lo que diga el modelo. */
export function settleRequirements(plan: Plan, source: CvSource): Requirement[] {
  const whole = linesText(source);
  const valid = new Set(source.lines.map((l) => l.id));
  return plan.requirements.map((r) => {
    const src = r.src.filter((id) => valid.has(id));
    const invented = claimIssues("r", r.wording || r.term, linesText(source, src), whole).some((i) => i.kind === "fact" && i.code !== "number");
    return { ...r, src, supported: r.supported && src.length > 0 && !invented };
  });
}

export interface Item {
  id: string;
  text: string;
  src: number[];
  /** Encabezado y perfil resumen todo el CV; una viñeta solo su trabajo. */
  scope: "whole" | "lines";
}

/** Todos los textos escritos por el modelo, con un id estable para verificar y reparar. */
export function itemsOf(cv: CvDraft): Item[] {
  return [
    { id: "headline", text: cv.headline.text, src: cv.headline.src, scope: "whole" as const },
    ...cv.summary.map((s, i) => ({ id: `s${i}`, text: s.text, src: s.src, scope: "whole" as const })),
    ...cv.experience.flatMap((e, i) => [
      { id: `r${i}`, text: e.role, src: e.src, scope: "lines" as const },
      ...e.bullets.map((b, j) => ({ id: `b${i}.${j}`, text: b.text, src: b.src, scope: "lines" as const }))
    ]),
    ...cv.education.map((e, i) => ({ id: `e${i}`, text: e.name, src: e.src, scope: "lines" as const })),
    ...cv.education.map((e, i) => ({ id: `d${i}`, text: e.detail, src: e.src, scope: "whole" as const })),
    ...cv.credentials.map((e, i) => ({ id: `c${i}`, text: e.name, src: e.src, scope: "lines" as const })),
    ...cv.skills.map((s, i) => ({ id: `k${i}`, text: s.text, src: s.src, scope: "whole" as const }))
  ].filter((i) => i.text);
}

export function cvText(cv: CvDraft): string {
  return [
    ...itemsOf(cv).map((i) => i.text),
    ...cv.experience.map((e) => e.company),
    ...cv.education.map((e) => `${e.place} ${e.date}`),
    ...cv.credentials.map((e) => `${e.place} ${e.date}`),
    ...cv.languages.map((l) => `${l.name} ${l.level}`)
  ].join("\n");
}

/** Cuánto se parece cada viñeta a su línea de origen, sin mirar el orden. 1 = copia. */
export function sameness(cv: CvDraft, source: CvSource): number {
  const texts = [...cv.summary, ...cv.experience.flatMap((e) => e.bullets)];
  if (!texts.length) return 1;
  const scores = texts.map((t) => Math.max(0, ...source.lines.map((l) => similarity(t.text, l.text))));
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}

/** Años enteros en cada trabajo y en total, calculados con las fechas del CV (redondeo hacia abajo). */
export function durations(cv: CvDraft, now: Date): { label: string; years: number }[] {
  const at = (v: string) => (v === "actual" ? now.getFullYear() * 12 + now.getMonth() : Number(v.slice(0, 4)) * 12 + (v[5] ? Number(v.slice(5)) - 1 : 0));
  const worked = new Set<number>();
  const out = cv.experience.filter((e) => e.kind === "job" && e.start && e.end && at(e.end) >= at(e.start)).map((e) => {
    // Con mes en las dos puntas, el último mes cuenta; con solo el año, no se redondea a favor.
    const months = at(e.end) - at(e.start) + (e.start.length > 4 && e.end.length > 4 ? 1 : 0);
    for (let i = 0; i < months; i++) worked.add(at(e.start) + i);
    return { label: `${e.role}, ${e.company}`, years: Math.floor(months / 12) };
  });
  return [...out, { label: "total entre todos los trabajos", years: Math.floor(worked.size / 12) }].filter((d) => d.years > 0);
}

/** Partes que el CV trae y el borrador perdió enteras: el modelo a veces responde a medias. */
export function draftGaps(cv: CvDraft, source: CvSource): string[] {
  const gaps: string[] = [];
  const has = (re: RegExp) => source.lines.some((l) => re.test(norm(l.text)));
  if (!cv.summary.length) gaps.push("summary");
  if (!cv.education.length && !cv.credentials.length && has(/^(educacion|formacion|estudios?|education)\b|bachiller|universidad/)) gaps.push("education y credentials");
  if (!cv.skills.length) gaps.push("skills");
  if (!cv.languages.length && has(/^(idiomas?|languages?)\b|\b(ingles|english) (a1|a2|b1|b2|c1|c2)\b/)) gaps.push("languages");
  if (cv.experience.length && !cv.experience.some((e) => e.start) && has(/\b(19|20)\d{2}\b/)) gaps.push("start y end de los trabajos");
  if (cv.experience.length && !cv.experience.some((e) => e.bullets.length)) gaps.push("bullets de los trabajos");
  return gaps;
}

export function documentIssues(cv: CvDraft, source: CvSource, requirements: Requirement[], lang: Lang, fit: Plan["fit"], now = new Date()): Issue[] {
  const issues: Issue[] = [];
  const whole = linesText(source);
  const all = cvText(cv);
  const skills = skillLines(source, new Set([...cv.experience, ...cv.education, ...cv.credentials].flatMap((e) => e.src)));
  const years = new Set(durations(cv, now).map((d) => String(d.years)));

  for (const item of itemsOf(cv)) {
    if (item.scope === "lines" && !item.src.length && !norm(whole).includes(norm(item.text))) {
      issues.push({ id: item.id, kind: "fact", code: "no_source", message: "No cita ninguna línea del CV." });
      continue;
    }
    const claimed = item.scope === "whole" ? numbersIn((norm(item.text).match(/\w+\+?(?= (anos|years)\b)/g) ?? []).join(" ").replace(/\+/g, "")).filter((n) => years.has(n)) : [];
    const evidence = item.scope === "whole" ? `${whole}\n${claimed.join(" ")}` : linesText(source, item.src);
    issues.push(...claimIssues(item.id, item.text, evidence, whole));
    if (detectLanguage(whole) === lang)
      for (const moved of movedNumbers(item.text, evidence)) issues.push({ id: item.id, kind: "fact", code: "moved_number", message: `«${moved}»: el CV pone esa cifra con otra palabra. Usa la misma del CV.` });
    const job = /^b(\d+)/.exec(item.id);
    if (job) {
      const e = cv.experience[Number(job[1])];
      const block = linesText(source, [...blockLines(cv, source, e.src), ...e.bullets.flatMap((b) => b.src)].filter((id) => !skills.has(id)));
      for (const tool of listedOnly(source, skills, block))
        if (new RegExp(`(^|[^a-z0-9])${tool.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(norm(item.text)))
          issues.push({ id: item.id, kind: "fact", code: "borrowed_tool", message: `El CV nombra «${tool}» en habilidades, no en este trabajo. Quítalo de esta viñeta.` });
    }
    const found = item.text.length > 40 ? detectLanguage(item.text) : null;
    if (found && found !== lang) issues.push({ id: item.id, kind: "quality", code: "language", message: `Debe ir en ${lang === "es" ? "español" : "inglés"}.` });
    if (/^b/.test(item.id) && item.text.length > 260) issues.push({ id: item.id, kind: "quality", code: "long", message: "Acórtala a menos de 220 caracteres sin perder cifras." });
  }

  cv.experience.forEach((e, i) => {
    if (e.kind === "job" && !e.bullets.length && e.src.length) issues.push({ id: "add", kind: "quality", code: "empty_job", message: `El trabajo ${i} (${e.role}, ${e.company}) quedó sin viñetas: di lo que el CV cuenta de él.` });
  });
  if ((detectLanguage(whole) ?? lang) !== lang)
    cv.experience.forEach((e, i) => {
      if (e.role && norm(whole).includes(norm(e.role))) issues.push({ id: `r${i}`, kind: "quality", code: "language", message: `Traduce el cargo al ${lang === "es" ? "español" : "inglés"}, sin subirlo de nivel.` });
    });
  if (cv.headline.text.length > 110) issues.push({ id: "headline", kind: "quality", code: "long", message: "Acórtalo a menos de 90 caracteres: oficio y lo que más pide la vacante." });
  for (const r of requirements) {
    if (r.supported && !mentions(all, r.term) && !(r.wording && mentions(all, r.wording)))
      issues.push({ id: "add", kind: "quality", code: "missing_term", message: `La vacante pide «${r.term}» y el CV lo respalda en L${r.src.join(", L")}, pero no aparece. Reescribe la viñeta que ya cuenta ese hecho para decirlo con ese término.` });
  }
  // Lo que el plan marcó como no respaldado no puede salir escrito tal cual en ningún texto.
  const wholeNorm = norm(whole);
  for (const r of requirements) {
    const term = norm(r.term);
    if (r.supported || term.length < 3 || wholeNorm.includes(term)) continue;
    for (const item of itemsOf(cv))
      if (new RegExp(`(^|[^a-z0-9])${term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}($|[^a-z0-9])`).test(norm(item.text)))
        issues.push({ id: item.id, kind: "fact", code: "unsupported_term", message: `«${r.term}» lo pide la vacante, pero el CV no lo demuestra. Quítalo.` });
  }

  // Una cifra del CV que desaparece es información valiosa perdida.
  const kept = new Set(numbersIn(`${all}\n${cv.experience.map((e) => `${e.start} ${e.end}`).join("\n")}`));
  for (const line of source.lines) {
    const lost = [...new Set(numbersIn(line.text))].filter((n) => !kept.has(n) && !/^(19|20)\d{2}$/.test(n) && !(Number(n) <= 12 && /\d{1,2}[/-]\d{4}|\d{4}[/-]\d{1,2}|\d{1,2}\/\d{1,2}\//.test(line.text)) && !(Number(n) <= 31 && /\d{1,2}\/\d{1,2}\/\d{4}/.test(line.text)));
    if (lost.length) issues.push({ id: "add", kind: "quality", code: "lost_number", message: `Se perdió «${lost.join("», «")}» de L${line.id}: ${line.text.slice(0, 140)}` });
  }
  // Aunque el encaje sea bajo: si hay varias cosas que sirven, el CV tiene que mostrarlas.
  const helps = fit !== "no" || requirements.filter((r) => r.supported).length >= 3;
  // Una función o un logro de un trabajo que nadie cita también es información perdida.
  const cited = new Set(itemsOf(cv).filter((i) => !/^r/.test(i.id)).flatMap((i) => i.src));
  const heads = new Set([...cv.education, ...cv.credentials].flatMap((e) => e.src));
  // La línea del cargo, la empresa o las fechas se escribe en el encabezado del trabajo, no en una viñeta.
  const isHead = (text: string) => cv.experience.some((e) => (e.company && norm(text).includes(norm(e.company)))) || /^(empresa|cargo|tiempo|periodo)\b|\b(19|20)\d{2}\b.*\b((19|20)\d{2}|actual\w*|presente?|fecha)\b/.test(norm(text));
  for (const e of cv.experience) {
    const used = e.bullets.flatMap((b) => b.src);
    if (!used.length) continue;
    for (const line of source.lines) {
      if (line.id <= Math.min(...e.src, ...used) || line.id >= Math.max(...used) + 2 || cited.has(line.id) || heads.has(line.id) || isHead(line.text) || contentWords(line.text).length < 3) continue;
      if (!issues.some((i) => i.message.includes(`de L${line.id}:`))) issues.push({ id: "add", kind: "quality", code: "lost_line", message: `Nadie cuenta esto de L${line.id}: ${line.text.slice(0, 160)}` });
    }
  }
  if (helps && sameness(cv, source) > 0.75) {
    const useful = new Set(requirements.filter((r) => r.supported).flatMap((r) => r.src));
    for (const item of itemsOf(cv))
      if (/^b/.test(item.id) && item.src.some((id) => useful.has(id)) && source.lines.some((l) => similarity(l.text, item.text) >= 0.85))
        issues.push({ id: item.id, kind: "quality", code: "copied", message: "Quedó igual al original. Si el plan da un término de la vacante para esto, reescríbela con él y pon primero lo que más le sirve a la vacante; no agregues hechos." });
  }
  if (helps && sameness(cv, source) > 0.85) issues.push({ id: "doc", kind: "quality", code: "unchanged", message: "El CV quedó casi igual al original: reescribe las viñetas relevantes hacia la vacante." });
  return issues;
}

const MONTHS: Record<string, string[]> = {
  "01": ["ene", "jan"], "02": ["feb"], "03": ["mar"], "04": ["abr", "apr"], "05": ["may"], "06": ["jun"],
  "07": ["jul"], "08": ["ago", "aug"], "09": ["sep", "set"], "10": ["oct"], "11": ["nov"], "12": ["dic", "dec"]
};

/** La fecha solo conserva lo que está en las líneas citadas: sin mes respaldado, queda el año; sin año, nada. */
export function supportedDate(value: string, evidence: string): string {
  const v = norm(value);
  if (/^(actual\w*|present\w*|hoy|current|today)$/.test(v)) return "actual";
  const m = /^((?:19|20)\d{2})(?:-(\d{2}))?$/.exec(v);
  if (!m) return "";
  const e = norm(evidence);
  if (!e.includes(m[1])) return "";
  if (!m[2] || !MONTHS[m[2]]) return m[1];
  const byName = MONTHS[m[2]].some((p) => new RegExp(`\\b${p}`).test(e));
  const byNumber = new RegExp(`${m[1]}[-/]${m[2]}\\b|\\b0?${Number(m[2])}/${m[1]}`).test(e);
  return byName || byNumber ? `${m[1]}-${m[2]}` : m[1];
}
