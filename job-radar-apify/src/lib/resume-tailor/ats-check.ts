import { resumeSectionTitles, type ResumeFacts } from "../resume-studio.js";
import { yearsFromCv } from "./assist.js";
import { factTexts } from "./evidence.js";
import { cvLanguage } from "./language.js";
import type { JobAnalysis } from "./requirements.js";
import { findSkills } from "./skills.js";
import { contentTerms, normalizeText } from "./text.js";

// AI Resume Studio R4e — deterministic «ATS» checks (doc 11 §5.1, ADR 0015).
// Real ATSs (Workday, Greenhouse, Lever, SuccessFactors, Taleo) don't publish
// a score. They do three things, and this module mirrors each one:
//   1. parse the file into fields (name, contact, jobs, dates, sections);
//   2. let recruiters search by keyword (hard skills, job title);
//   3. filter with knockout questions (years, language, degree).
// Nothing here writes to the CV: it only reports. A gap the CV can't honestly
// close is reported as a gap, never papered over.

export interface AtsCheck {
  id: string;
  label: string;
  ok: boolean;
  /** What failed, for the report (never CV content beyond field names). */
  detail?: string;
}

const norm = (v: string) => normalizeText(v).replace(/\s+/g, " ").trim();

function contains(haystack: string, needle: string): boolean {
  const n = norm(needle);
  return !n || norm(haystack).includes(n);
}

/** Years («2021», «2019») a date field shows, the way the template prints them. */
function yearOf(date: string | null | undefined): string | null {
  const m = /(\d{4})/.exec(date ?? "");
  return m ? m[1] : null;
}

/**
 * Step 1 — parsing. `exported` is the text a standard extractor gets back from
 * the downloaded PDF or DOCX. Every field the ATS would fill must survive.
 */
export function atsParseChecks(facts: ResumeFacts, exported: string): AtsCheck[] {
  const titles = resumeSectionTitles(cvLanguage(facts));
  const b = facts.basics;
  const experience = facts.experience.filter((e) => e.role.trim() || e.company.trim());
  const missingJobs = experience.filter((e) => !contains(exported, e.role) || !contains(exported, e.company)).map((e) => e.id);
  const missingYears = experience
    .flatMap((e) => [yearOf(e.startDate), e.current ? null : yearOf(e.endDate)])
    .filter((y): y is string => Boolean(y) && !exported.includes(y as string));
  const expectedHeadings = [
    facts.summary.trim() ? titles.summary : null,
    experience.length ? titles.experience : null,
    facts.education.some((e) => e.degree.trim() || e.institution.trim()) ? titles.education : null,
    facts.skills.some((s) => s.name.trim()) ? titles.skills : null
  ].filter((h): h is string => Boolean(h));
  // A heading is a line of its own (an ATS splits sections on them), not the word inside a sentence.
  const lines = exported.split(/\r?\n/).map(norm);
  const lineOf = (h: string) => lines.indexOf(norm(h));
  const missingHeadings = expectedHeadings.filter((h) => lineOf(h) < 0);
  // Order: the headings must come out in the same order the template prints them.
  const positions = expectedHeadings.map(lineOf).filter((p) => p >= 0);
  const ordered = positions.every((p, i) => i === 0 || p > positions[i - 1]);
  const skills = facts.skills.map((s) => s.name.trim()).filter(Boolean);
  const missingSkills = skills.filter((s) => !contains(exported, s));
  const bullets = experience.flatMap((e) => e.bullets.map((x) => x.text.trim()).filter(Boolean));
  // A bullet survives when its first 6 content words come out together (line wraps allowed).
  const flat = norm(exported);
  const lostBullets = bullets.filter((t) => {
    const head = norm(t).split(" ").slice(0, 6).join(" ");
    return head.length > 0 && !flat.includes(head);
  });
  // Glued words («ExperienciaAnalista») mean the extractor lost the layout.
  // Camel-case words the CV itself spells that way («TypeScript», «PowerBI») are not glued.
  const source = factTexts(facts).map((f) => f.text).join("\n");
  const glued = (exported.match(/(?<![\p{L}])[\p{L}]*[a-záéíóúñ]{3}[A-ZÁÉÍÓÚÑ][a-záéíóúñ]{3,}/gu) ?? []).filter((w) => !source.includes(w));
  return [
    { id: "name", label: "Nombre legible", ok: Boolean(b.fullName.trim()) && contains(exported, b.fullName) },
    { id: "contact", label: "Correo o teléfono legible", ok: (Boolean(b.email.trim()) && exported.includes(b.email.trim())) || (Boolean(b.phone.trim()) && exported.replace(/\s/g, "").includes(b.phone.replace(/\s/g, ""))) },
    { id: "jobs", label: "Cada cargo y empresa legible", ok: missingJobs.length === 0, detail: missingJobs.length ? `${missingJobs.length} experiencia(s) sin cargo o empresa` : undefined },
    { id: "dates", label: "Años de cada experiencia legibles", ok: missingYears.length === 0, detail: missingYears.length ? `${missingYears.length} fecha(s) perdidas` : undefined },
    { id: "headings", label: "Títulos de sección estándar y en orden", ok: missingHeadings.length === 0 && ordered, detail: missingHeadings.length ? `faltan: ${missingHeadings.join(", ")}` : ordered ? undefined : "orden alterado" },
    { id: "skills", label: "Habilidades legibles", ok: missingSkills.length === 0, detail: missingSkills.length ? `${missingSkills.length} habilidad(es) perdidas` : undefined },
    { id: "bullets", label: "Viñetas completas", ok: lostBullets.length === 0, detail: lostBullets.length ? `${lostBullets.length} de ${bullets.length} viñetas perdidas` : undefined },
    { id: "layout", label: "Texto sin palabras pegadas (una columna)", ok: glued.length === 0, detail: glued.length ? `${glued.length} palabra(s) pegada(s)` : undefined }
  ];
}

export interface KeywordReport {
  /** Skills the vacancy names (canonical names). */
  asked: string[];
  /** Asked skills the person really has (original CV text or their own answers). */
  truthful: string[];
  /** Truthful skills the final CV shows — what a recruiter's keyword search finds. */
  covered: string[];
  /** Truthful but NOT shown: an adaptation bug (must be empty). */
  missedTruthful: string[];
  /** Asked skills the person doesn't have: honest gaps, never written. */
  gaps: string[];
  /** Asked skills the final CV shows that neither the CV nor the answers support (must be empty). */
  unsupported: string[];
  /** The headline or summary names the role (title terms). */
  titleAligned: boolean;
}

/** Step 2 — keyword search: what a recruiter typing the vacancy's skills would find. */
export function keywordReport(job: JobAnalysis, jobTitle: string, originalText: string, answers: string[], finalFacts: ResumeFacts): KeywordReport {
  const truthSkills = new Set(findSkills([originalText, ...answers].join("\n")));
  const finalText = factTexts(finalFacts).map((f) => f.text).join("\n");
  const finalSkills = new Set(findSkills(finalText));
  const asked = [...new Set(job.skills)];
  const truthful = asked.filter((s) => truthSkills.has(s));
  const covered = truthful.filter((s) => finalSkills.has(s));
  const focus = new Set(contentTerms(`${finalFacts.basics.headline}\n${finalFacts.summary}`));
  const titleTerms = job.titleTerms.length ? job.titleTerms : contentTerms(jobTitle);
  return {
    asked,
    truthful,
    covered,
    missedTruthful: truthful.filter((s) => !finalSkills.has(s)),
    gaps: asked.filter((s) => !truthSkills.has(s)),
    unsupported: asked.filter((s) => finalSkills.has(s) && !truthSkills.has(s)),
    titleAligned: titleTerms.some((t) => focus.has(t))
  };
}

export interface Knockout {
  id: "years" | "english" | "degree";
  /** What the vacancy asks, in its own words (one line). */
  asked: string;
  /** met / not_met / unknown (the CV doesn't say). */
  result: "met" | "not_met" | "unknown";
  detail: string;
}

const YEARS_RE = /(?:(?:al menos|m[ií]nimo|minimum|at least|\+)\s*)?(\d{1,2})\s*\+?\s*(?:a[ñn]os?|years?|yrs?)\b[^.\n]{0,60}?(?:experien|en |in |of |de )/i;
const ENGLISH_RE = /\b(ingl[eé]s|english)\b/i;
const DEGREE_RE = /\b(t[ií]tulo profesional|profesional en|pregrado|carrera universitaria|bachelor'?s?|degree in|university degree|ingenier[oa] (?:de|en|industrial|de sistemas)|graduad[oa] en|licenciatura)\b/i;
const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];
const LEVEL_WORDS: Record<string, string> = { intermedio: "b1", intermediate: "b1", conversacional: "b1", avanzado: "c1", advanced: "c1", fluent: "c1", fluido: "c1", professional: "b2", profesional: "b2", nativo: "c2", native: "c2" };

function levelOf(text: string): number {
  const t = norm(text);
  const cefr = /\b([abc][12])\b/.exec(t);
  if (cefr) return LEVELS.indexOf(cefr[1]);
  for (const [w, l] of Object.entries(LEVEL_WORDS)) if (t.includes(w)) return LEVELS.indexOf(l);
  return -1;
}

/** Step 3 — knockout questions an ATS asks before a human looks (years, English, degree). */
export function knockouts(description: string, jobTitle: string, facts: ResumeFacts, now = new Date()): Knockout[] {
  const out: Knockout[] = [];
  const years = YEARS_RE.exec(description);
  if (years) {
    const asked = Number(years[1]);
    const cv = yearsFromCv(facts, jobTitle, now);
    out.push(
      cv && cv.focused
        ? { id: "years", asked: years[0].trim(), result: cv.years >= asked ? "met" : "not_met", detail: `pide ${asked}, el CV muestra ~${cv.years} en el área` }
        : { id: "years", asked: years[0].trim(), result: "unknown", detail: `pide ${asked}; el CV no muestra años en esta área` }
    );
  }
  const english = ENGLISH_RE.exec(description);
  if (english) {
    // The level sits near the word: «inglés B2», «B2 English», «advanced English», «nivel de inglés avanzado».
    const around = description.slice(Math.max(0, english.index - 20), english.index + 50);
    const askedLevel = levelOf(around.split(/[.\n]/).find((p) => ENGLISH_RE.test(p)) ?? english[0]);
    const cvEnglish = facts.languages.find((l) => /ingl|english/i.test(l.name));
    const cvLevel = cvEnglish ? levelOf(`${cvEnglish.level} ${cvEnglish.name}`) : -1;
    out.push(
      !cvEnglish
        ? { id: "english", asked: english[0].trim(), result: "unknown", detail: "el CV no menciona inglés" }
        : askedLevel < 0 || cvLevel < 0
          ? { id: "english", asked: english[0].trim(), result: "met", detail: "el CV menciona inglés (nivel no comparable)" }
          : { id: "english", asked: english[0].trim(), result: cvLevel >= askedLevel ? "met" : "not_met", detail: `pide ${LEVELS[askedLevel].toUpperCase()}, el CV dice ${LEVELS[cvLevel].toUpperCase()}` }
    );
  }
  const degree = DEGREE_RE.exec(description);
  if (degree) {
    const has = facts.education.some((e) => e.degree.trim() || e.institution.trim());
    out.push({ id: "degree", asked: degree[0].trim(), result: has ? "met" : "unknown", detail: has ? "el CV tiene formación registrada" : "el CV no muestra formación" });
  }
  return out;
}

/** Word-set similarity of two texts (0–1). Two different vacancies with ~1.0 summaries = a template. */
export function textSimilarity(a: string, b: string): number {
  const A = new Set(contentTerms(a));
  const B = new Set(contentTerms(b));
  if (!A.size || !B.size) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** Plain text of a DOCX document.xml: one line per paragraph, the way ATS parsers read it. */
export function docxXmlText(xml: string): string {
  return xml
    .replace(/<w:tab\/>/g, "\t")
    .replace(/<\/w:p>/g, "\n")
    .replace(/<[^>]+>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}
