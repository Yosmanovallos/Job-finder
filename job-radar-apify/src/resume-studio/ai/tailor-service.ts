import { emptyResumeFacts, newFactId, resumeFactsSchema, type ResumeFacts } from "../../lib/resume-studio.js";
import { buildQueue, rephraseProblem, rephraseSource, tidyUserBullet, type Card } from "../../lib/resume-tailor/cards.js";
import { textSimilarity } from "../../lib/resume-tailor/ats-check.js";
import { computeEvidence, factTexts, verifyCitations, type Citation, type FactText, type RequirementEvidence } from "../../lib/resume-tailor/evidence.js";
import { newClaims, vacancyEcho, validateProposal, type Claim } from "../../lib/resume-tailor/factuality.js";
import { acceptModelRequirements, analyzeJob, type JobAnalysis } from "../../lib/resume-tailor/requirements.js";
import { compatibilityScore, qualityScore } from "../../lib/resume-tailor/score.js";
import { bulletsInRange, contentTerms, findQuote, normalizeText, sectionEnd, sliceBetween } from "../../lib/resume-tailor/text.js";
import { MAX_CHAT_TURNS } from "../../lib/resume-tailor/cards.js";
import type { CallContext, GatewayFailure, ResumeAiGateway } from "./gateway.js";
import { CARD_CHAT, CARD_DRAFT, CARD_HEADLINE, CARD_REWRITE, CARD_SUMMARY, CV_EXTRACT, EVIDENCE_MAP, JOB_REQUIREMENTS } from "./prompts.js";
import { minimizeCvText } from "./sensitive.js";
import { cvLanguage, detectLanguage, languageMismatch, type CvLanguage } from "../../lib/resume-tailor/language.js";
import type { PromptSpec } from "./prompts.js";

// AI Resume Studio R3 — the state machine's server steps (doc 11 §5.2):
// S1 requirements → S2 evidence → S3 score → S4 queue at start, then one
// call per card (S5) with the factuality validator on every proposal. The
// adaptation itself lives in the browser; this module is stateless.

const MONTH = /^(19|20)\d{2}-(0[1-9]|1[0-2])$/;
const month = (v: string) => (MONTH.test(v) ? v : "");

// R4c: CVs write «Jan 2023», «enero de 2023», «01/2023» — almost never
// «2023-01». A model date «AAAA-MM» is kept only if the CV shows that same
// year with that same month (name, abbreviation or number) next to it;
// otherwise it stays empty (never guessed). This is what lets «~X años»
// be computed from the CV's own dates.
const MONTH_NAMES: string[][] = [
  ["enero", "ene", "january", "jan"],
  ["febrero", "feb", "february"],
  ["marzo", "mar", "march"],
  ["abril", "abr", "april", "apr"],
  ["mayo", "may"],
  ["junio", "jun", "june"],
  ["julio", "jul", "july"],
  ["agosto", "ago", "august", "aug"],
  ["septiembre", "setiembre", "sep", "sept", "september"],
  ["octubre", "oct", "october"],
  ["noviembre", "nov", "november"],
  ["diciembre", "dic", "december", "dec"]
];
export function sourcedMonth(original: string, value: string): string {
  if (!MONTH.test(value)) return "";
  if (original.includes(value)) return value;
  const [year, mm] = value.split("-");
  const m = Number(mm);
  const text = original.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();
  const names = MONTH_NAMES[m - 1].join("|");
  const nums = `0?${m}`;
  const patterns = [
    new RegExp(`\\b(${names})\\.?\\s*(de\\s+|del\\s+|,\\s*)?${year}\\b`),
    new RegExp(`\\b${nums}\\s*[/.-]\\s*${year}\\b`),
    new RegExp(`\\b${year}\\s*[/.-]\\s*${nums}\\b`)
  ];
  return patterns.some((re) => re.test(text)) ? value : "";
}

// ---------- R4d: bullets the model merged or skipped -----------------------
//
// A real CV (bullets marked «●», wrapped over two lines) came back with ONE
// bullet per job: the model gave one pair of anchors per job (first bullet's
// start, last bullet's end) and the literal copy never crosses into the next
// bullet, so 30 bullets became 7. The code now also splits each job's own
// region of the CV text by its bullet marks; when that finds MORE bullets
// than the model, those are used. Literal by construction: nothing is
// written, only copied. Each region starts at the line of that job's role or
// company (searched in CV order, so two jobs with the same role don't mix)
// and ends at the next job or the next section heading.

export function recoverBullets(original: string, facts: ResumeFacts, modelCounts: number[] = []): void {
  let cursor = 0;
  const starts = facts.experience.map((e) => {
    for (const probe of [e.company, e.role].filter((p) => p.trim().length >= 2)) {
      const q = findQuote(original.slice(cursor), probe);
      if (q) {
        const at = cursor + q.start;
        cursor = cursor + q.end;
        return original.lastIndexOf("\n", at) + 1;
      }
    }
    return -1;
  });
  const found: number[] = [];
  facts.experience.forEach((exp, i) => {
    const from = starts[i];
    if (from < 0) return found.push(-1);
    const nextStart = starts.slice(i + 1).find((s) => s > from);
    const to = Math.min(nextStart ?? original.length, sectionEnd(original, from));
    const split = bulletsInRange(original, from, to);
    found.push(split.length);
    if (split.length > exp.bullets.length) {
      exp.bullets = split.slice(0, 8).map((b) => ({ id: newFactId("b"), source: "file" as const, sourceSpan: b.span, text: b.text }));
    }
  });
  // Content-free diagnostic: bullets per job from the model vs found in the text.
  console.info("[resume-ai] extract-bullets", JSON.stringify({ model: modelCounts, text: found, kept: facts.experience.map((e) => e.bullets.length) }));
}

// ---------- CV extraction (doc 05 §2) ----------------------------------

export interface ExtractResult {
  facts: ResumeFacts;
  /** Fields whose quote wasn't found in the CV: dropped and asked to the user. */
  dropped: string[];
  /** Sensitive data found and left out (T-SENS). */
  removed: string[];
  /** R4d: the CV's language, detected by code (null = couldn't tell). */
  language: CvLanguage | null;
}

export async function extractCvFacts(gateway: ResumeAiGateway, ctx: CallContext, original: string): Promise<{ ok: true; result: ExtractResult } | { ok: false; code: GatewayFailure }> {
  const minimized = minimizeCvText(original);
  const call = await gateway.complete(CV_EXTRACT, { cvText: minimized.text }, ctx);
  if (!call.ok) return call;
  const out = call.data;
  const dropped: string[] = [];
  const facts = emptyResumeFacts();
  facts.basics.fullName = (minimized.name ?? "").slice(0, 80);
  facts.basics.email = minimized.emails[0]?.slice(0, 120) ?? "";
  facts.basics.phone = (minimized.phones[0] ?? "").replace(/[^0-9+()\-\s]/g, "").slice(0, 30);
  facts.basics.links = minimized.links.filter((l) => l.length <= 200).slice(0, 5);

  // cv_extract@3: every kept value is a fragment of the ORIGINAL text. Short
  // fields must be in it as they are (ignoring case, accents and spaces);
  // long texts are COPIED from it between two anchors, so the model can
  // locate text but never write it (doc 05 §2 step 3).
  const literal = (value: string) => {
    const s = value ? findQuote(original, value) : null;
    return s ? { text: original.slice(s.start, s.end).replace(/\s+/g, " ").trim(), span: s } : null;
  };
  const sliced = (label: string, anchors: { start: string; end: string }, maxChars: number) => {
    const r = sliceBetween(original, anchors.start, anchors.end, maxChars);
    if (!r) dropped.push(label);
    return r;
  };
  // A heading-like field (role, degree…) that isn't in the CV is reported, never kept.
  const short = (label: string, value: string) => {
    const v = literal(value);
    if (!v && value) dropped.push(label);
    return v;
  };

  if (out.headline) {
    const v = short("Título del perfil", out.headline.text);
    if (v) facts.basics.headline = v.text.slice(0, 120);
  }
  if (out.summary) {
    const v = sliced("Perfil", out.summary, 1200);
    if (v) facts.summary = v.text;
  }
  for (const e of out.experience) {
    const role = literal(e.role);
    const company = literal(e.company);
    const head = role ?? company;
    if (!head) {
      if (e.role || e.company) dropped.push(`Experiencia «${e.role || e.company}»`);
      continue;
    }
    const bullets = e.bullets
      .map((b) => {
        const bv = sliced(`Viñeta de «${role?.text ?? company?.text}»`, b, 300);
        return bv ? { id: newFactId("b"), source: "file" as const, sourceSpan: bv.span, text: bv.text } : null;
      })
      .filter((b): b is NonNullable<typeof b> => b !== null);
    facts.experience.push({
      id: newFactId("exp"),
      source: "file",
      sourceSpan: head.span,
      role: (role?.text ?? "").slice(0, 120),
      company: (company?.text ?? "").slice(0, 120),
      city: (literal(e.city)?.text ?? "").slice(0, 80),
      // Dates must be literally in the CV; unreadable → empty, asked later.
      startDate: sourcedMonth(original, e.startDate),
      endDate: sourcedMonth(original, e.endDate),
      current: e.current,
      bullets: bullets.slice(0, 8)
    });
    if (facts.experience.length >= 15) break;
  }
  recoverBullets(original, facts, out.experience.map((e) => e.bullets.length));
  for (const ed of out.education) {
    const degree = short(`Formación «${ed.degree}»`, ed.degree);
    const institution = literal(ed.institution);
    const head = degree ?? institution;
    if (!head) continue;
    facts.education.push({
      id: newFactId("edu"),
      source: "file",
      sourceSpan: head.span,
      degree: (degree?.text ?? institution?.text ?? "").slice(0, 120),
      institution: degree ? (institution?.text ?? "").slice(0, 120) : "",
      city: "",
      startDate: sourcedMonth(original, ed.startDate),
      endDate: sourcedMonth(original, ed.endDate)
    });
    if (facts.education.length >= 10) break;
  }
  for (const c of out.certifications) {
    const v = short(`Certificación «${c.name}»`, c.name);
    if (v) facts.certifications.push({ id: newFactId("cert"), source: "file", sourceSpan: v.span, name: v.text.slice(0, 120), issuer: (literal(c.issuer)?.text ?? "").slice(0, 120), date: sourcedMonth(original, c.date) });
    if (facts.certifications.length >= 15) break;
  }
  const seenSkills = new Set<string>();
  for (const s of out.skills) {
    const v = short(`Habilidad «${s}»`, s);
    if (v && !seenSkills.has(v.text.toLowerCase())) {
      seenSkills.add(v.text.toLowerCase());
      facts.skills.push({ id: newFactId("skill"), source: "file", sourceSpan: v.span, name: v.text.slice(0, 60) });
    }
    if (facts.skills.length >= 40) break;
  }
  for (const l of out.languages) {
    const v = short(`Idioma «${l.name}»`, l.name);
    if (v) facts.languages.push({ id: newFactId("lang"), source: "file", sourceSpan: v.span, name: v.text.slice(0, 40), level: (literal(l.level)?.text ?? "").slice(0, 40) });
    if (facts.languages.length >= 8) break;
  }
  const parsed = resumeFactsSchema.safeParse(facts);
  const kept = parsed.success ? parsed.data : emptyResumeFacts();
  // R4d: decided on the CV's own text (the original, or the kept prose if that's undecidable).
  const language = detectLanguage(original) ?? cvLanguage(kept);
  return { ok: true, result: { facts: kept, dropped: dropped.slice(0, 30), removed: minimized.removed, language } };
}

// ---------- start: S1–S4 --------------------------------------------------

export interface TailorStart {
  job: JobAnalysis;
  citations: Record<string, Citation[]>;
  evidence: RequirementEvidence[];
  queue: Card[];
  scores: { compatibility: ReturnType<typeof compatibilityScore>; quality: ReturnType<typeof qualityScore> };
  aiAvailable: boolean;
  /** Why the AI isn't helping (off, budget), if so. */
  aiNotice: GatewayFailure | null;
  /** R4d: every change is written in the CV's language; the vacancy's is shown for context. */
  language: { cv: CvLanguage | null; job: CvLanguage | null };
}

export async function startTailor(gateway: ResumeAiGateway, ctx: Omit<CallContext, "purpose">, input: { facts: ResumeFacts; title: string; description: string }): Promise<TailorStart> {
  let job = analyzeJob({ title: input.title, description: input.description });
  let aiNotice: GatewayFailure | null = gateway.enabled ? null : "ai_off";

  if (!job.requirements.length && gateway.enabled) {
    const r = await gateway.complete(JOB_REQUIREMENTS, { title: input.title, description: input.description }, { ...ctx, purpose: "job_requirements" });
    if (r.ok) {
      const accepted = acceptModelRequirements(input.description, r.data.requirements);
      if (accepted.length) job = { ...job, requirements: accepted, source: "model" };
    } else aiNotice = r.code;
  }

  const citations: Record<string, Citation[]> = {};
  if (job.requirements.length && gateway.enabled && aiNotice === null) {
    const r = await gateway.complete(
      EVIDENCE_MAP,
      { requirements: job.requirements.map((q) => ({ id: q.id, text: q.text })), facts: citableFacts(input.facts) },
      { ...ctx, purpose: "evidence_map" }
    );
    if (r.ok) {
      const known = new Set(job.requirements.map((q) => q.id));
      for (const item of r.data.items) {
        if (!known.has(item.requirementId)) continue;
        const ok = verifyCitations(input.facts, item.citations);
        if (ok.length) citations[item.requirementId] = ok;
      }
    } else aiNotice = r.code;
  }

  const evidence = computeEvidence(job.requirements, input.facts, citations);
  const aiAvailable = gateway.enabled && (aiNotice === null || aiNotice === "invalid_output" || aiNotice === "provider_error");
  return {
    job,
    citations,
    evidence,
    queue: buildQueue({ job, evidence, facts: input.facts, aiEnabled: aiAvailable }),
    scores: { compatibility: compatibilityScore(job, evidence, input.facts), quality: qualityScore(input.facts) },
    aiAvailable,
    aiNotice,
    language: { cv: cvLanguage(input.facts), job: detectLanguage(input.description) }
  };
}

/** What the model may see about the CV: no contact, no headline/summary duplication issues. */
export function citableFacts(facts: ResumeFacts): FactText[] {
  return factTexts(facts);
}

// ---------- S5: one card -------------------------------------------------

export type CardRequest =
  | { card: "headline"; jobTitle: string; facts: ResumeFacts }
  | { card: "summary"; jobTitle: string; tasks: string[]; facts: ResumeFacts; /** R4e: the vacancy's requirement lines, so the profile never loses its focus score. */ requirements?: string[]; /** R4f: automatic mode — write, don't ask (nobody is there to answer). */ noAsk?: boolean }
  | { card: "rewrite"; requirement: string; facts: ResumeFacts; experienceId: string | null; answer: string }
  // R4c «Que la IA lo redacte»: no answer; only that experience's facts.
  | { card: "draft"; requirement: string; facts: ResumeFacts; experienceId: string }
  | { card: "chat"; cardType: "headline" | "summary" | "rewrite"; current: string; instruction: string; facts: ResumeFacts; experienceId: string | null; answer: string };

export type CardResult =
  | { status: "proposal"; text: string; why: string; supportingFactIds: string[]; byAi: boolean; reply?: string; ask?: string }
  | { status: "question"; claims: Claim[]; question: string; discardedText: string }
  | { status: "discarded"; claims: Claim[]; reason: "new_data" | "unknown_fact" | "empty" | "language" | "unchanged" | "weaker"; language?: CvLanguage | null }
  | { status: "unavailable"; code: GatewayFailure };

/** The texts a card may draw from (doc 05 §5): cited facts and the user's own answer. */
export function cardSources(request: CardRequest): { sources: string[]; knownFactIds: string[] } {
  const all = factTexts(request.facts);
  const knownFactIds = all.map((f) => f.factId);
  if (request.card === "rewrite" || request.card === "draft" || (request.card === "chat" && request.cardType === "rewrite")) {
    const scoped = request.experienceId ? all.filter((f) => f.factId === request.experienceId || f.parentId === request.experienceId) : [];
    const answer = request.card === "draft" ? [] : [request.answer];
    return { sources: [...answer, ...scoped.map((f) => f.text)], knownFactIds };
  }
  // R4c: a chat on the headline/summary may use a fact the USER confirmed
  // (e.g. «~4 años», computed from the CV's dates and approved by them).
  const confirmed = request.card === "chat" && request.answer.trim() ? [request.answer] : [];
  return { sources: [...confirmed, ...all.map((f) => f.text)], knownFactIds };
}

/**
 * R4d: the ids a proposal cites. «[b-x1]» is read as «b-x1». On the title and
 * profile cards the sources are the WHOLE CV whatever the model cites (the
 * ids only pick the CV line shown as evidence), so an id that doesn't exist
 * is dropped instead of discarding the profile — the real run cited one in
 * every profile. Every word of the text is still checked by the validator.
 * Bullet cards keep the strict rule: an unknown id discards the proposal.
 */
export function citedIds(ids: string[], request: CardRequest, known: string[]): { ids: string[]; dropped: number } {
  const clean = ids.map((id) => id.trim().replace(/^\[+|\]+$/g, "").trim()).filter(Boolean);
  const wholeCv = request.card === "headline" || request.card === "summary" || (request.card === "chat" && request.cardType !== "rewrite");
  if (!wholeCv) return { ids: clean, dropped: 0 };
  const set = new Set(known);
  const kept = clean.filter((id) => set.has(id));
  return { ids: kept, dropped: clean.length - kept.length };
}

function judge(text: string, why: string, rawFactIds: string[], request: CardRequest, byAi: boolean, reply?: string, modelQuestion = ""): CardResult {
  const { sources, knownFactIds } = cardSources(request);
  const cited = citedIds(rawFactIds, request, knownFactIds);
  // Content-free diagnostic: how many cited ids didn't exist (never the ids or the text).
  if (cited.dropped) console.info("[resume-ai] cited", JSON.stringify({ card: request.card, unknownIdsDropped: cited.dropped }));
  const supportingFactIds = cited.ids;
  // R4d: a text clearly in the other language never reaches the CV (tool names don't count).
  const lang = cvLanguage(request.facts);
  // With the AI off it is the user's own text: same answer, they rewrite it in the CV's language.
  if (text.trim() && languageMismatch(text, lang)) return { status: "discarded", claims: [], reason: "language", language: lang };
  // The model's own question is shown as a question, never applied. A question
  // with a link/HTML or other new data is replaced by a neutral one.
  // R4c: a question that leaks the prompt's own words («hechos», «instrucción»,
  // «[experience]», JSON…) is replaced by a plain one for the person.
  const internal = /\b(hechos?|instrucci[oó]n(es)?|prompt|json|formato|supportingFactIds)\b|\[[a-z_]+\]/i;
  const ask =
    modelQuestion && newClaims(modelQuestion, []).every((c) => c.kind !== "link")
      ? internal.test(modelQuestion)
        ? "¿Trabajaste con eso en algún empleo?"
        : modelQuestion
      : "";
  if (!text.trim()) {
    return { status: "question", claims: [], question: ask || "Falta un dato para esta tarjeta. Escríbelo con tus palabras o sáltala.", discardedText: "" };
  }
  const headline = request.card === "headline" || (request.card === "chat" && request.cardType === "headline");
  const verdict = validateProposal({ after: text, sources, supportingFactIds, knownFactIds, strictWords: headline });
  if (verdict.verdict === "accept") return { status: "proposal", text, why, supportingFactIds, byAi, ...(reply ? { reply } : {}), ...(ask ? { ask } : {}) };
  if (verdict.verdict === "question") {
    const names = verdict.newClaims.map((c) => `«${c.value}»`);
    return {
      status: "question",
      claims: verdict.newClaims,
      question:
        `La propuesta incluía ${names.join(", ")}, que no está en tu hoja de vida ni en lo que nos contaste. ` +
        `Si es real, escríbelo tú con tus palabras (Editar); si no, omite esta tarjeta.${ask ? ` ${ask}` : ""}`,
      discardedText: text
    };
  }
  return { status: "discarded", claims: verdict.newClaims, reason: verdict.reason === "ok" ? "new_data" : verdict.reason };
}

/**
 * R4d: one writing call in the CV's language. If the text comes back clearly
 * in the other language, ONE retry with a stronger line (a different input,
 * so the cache can't return the same answer; its own purpose, so it doesn't
 * use up the user's chat turns). `judge` then rejects it if it's still wrong.
 */
async function writeInCvLanguage<I extends object, O extends { text: string }>(
  gateway: ResumeAiGateway,
  spec: PromptSpec<I & { language: { lang: CvLanguage | null; retry?: boolean } }, O>,
  input: I,
  lang: CvLanguage | null,
  ctx: CallContext
) {
  const first = await gateway.complete(spec, { ...input, language: { lang } }, ctx);
  if (!first.ok || !first.data.text.trim() || !languageMismatch(first.data.text, lang)) return first;
  const again = await gateway.complete(spec, { ...input, language: { lang, retry: true } }, { ...ctx, purpose: `${ctx.purpose}_lang`, maxTurns: undefined });
  return again.ok ? again : first;
}

/**
 * R4e: the «Resumen enfocado en el cargo» part of the compatibility score
 * (score.ts), for one profile text: it names the role area, and it touches ≥ 2
 * of the vacancy's tasks/requirements. `targets` = tasks + requirement lines.
 */
export function summaryFocus(summary: string, headline: string, jobTitle: string, targets: string[]): number {
  const focus = new Set(contentTerms(`${headline}\n${summary}`));
  const names = contentTerms(jobTitle).some((t) => focus.has(t));
  const own = new Set(contentTerms(summary));
  const hits = targets.filter((target) => contentTerms(target).some((t) => own.has(t))).length;
  return (names ? 0.5 : 0) + (hits >= 2 ? 0.5 : 0);
}

/**
 * R4e: what a proposed profile must not lose. `weaker` = it scores less focus
 * than the current one (the live eval had 47 → 42 from exactly this); `keep` =
 * the vacancy's words the current profile has and the proposal dropped.
 */
export function profileLoss(current: string, proposed: string, headline: string, jobTitle: string, targets: string[]): { weaker: boolean; keep: string[] } {
  const asked = new Set(contentTerms(`${jobTitle}\n${targets.join("\n")}`));
  const now = new Set(contentTerms(proposed));
  const keep = [...new Set(contentTerms(current))].filter((t) => asked.has(t) && !now.has(t)).slice(0, 10);
  return { weaker: summaryFocus(proposed, headline, jobTitle, targets) < summaryFocus(current, headline, jobTitle, targets), keep };
}

/** R4e: how many content words two texts share. */
function sharedTerms(a: string, b: string): number {
  const A = new Set(contentTerms(a));
  return [...new Set(contentTerms(b))].filter((t) => A.has(t)).length;
}

// Words too general to prove a requirement on their own («workflows» made an RPA
// bullet answer «AI tooling» in the live eval).
const GENERIC_ROOTS = new Set(
  "workf proce exper years strong abili skill knowl famil proven hands under team busin work task resul quali manag suppo respo envir solut proje compa custo servi".split(" ")
);
const root = (t: string) => (t.length > 5 ? t.slice(0, 5) : t.replace(/s$/, ""));

/** R4e: requirement words (by root, generic ones out) the bullet also has. */
export function realRelation(requirement: string, text: string): number {
  const req = new Set(contentTerms(requirement).map(root).filter((r) => !GENERIC_ROOTS.has(r)));
  return new Set(contentTerms(text).map(root).filter((r) => req.has(r))).size;
}

/** R4e: a «proposal» identical (or ≥ 90 % the same words) to what the CV already says is not a change: not shown as one. */
function unchangedOr(current: string, result: CardResult): CardResult {
  const same = (v: string) => normalizeText(v).replace(/[^a-z0-9]+/g, " ").trim();
  if (result.status === "proposal" && current.trim() && (same(result.text) === same(current) || textSimilarity(result.text, current) >= 0.9)) return { status: "discarded", claims: [], reason: "unchanged" };
  return result;
}

export async function proposeCard(gateway: ResumeAiGateway, ctx: Omit<CallContext, "purpose" | "maxTurns">, request: CardRequest): Promise<CardResult> {
  const lang = cvLanguage(request.facts);
  if (request.card === "draft") {
    if (!gateway.enabled) return { status: "unavailable", code: "ai_off" };
    const experience = factTexts(request.facts).filter((f) => f.factId === request.experienceId || f.parentId === request.experienceId);
    // An experience with nothing written under it can't support a draft: ask, don't call.
    if (experience.length < 2) {
      return { status: "question", claims: [], question: "Esa experiencia no tiene viñetas en tu hoja de vida. Cuéntanos con tus palabras qué hiciste ahí.", discardedText: "" };
    }
    const r = await writeInCvLanguage(gateway, CARD_DRAFT, { requirement: request.requirement, experience }, lang, { ...ctx, purpose: "card_draft" });
    if (!r.ok) return { status: "unavailable", code: r.code };
    // The model found nothing and didn't ask: ask the person (never an error card).
    if (!r.data.text.trim() && !r.data.question.trim()) {
      return { status: "question", claims: [], question: "¿Hiciste algo de esto en esa experiencia? Cuéntalo con tus palabras y lo redactamos.", discardedText: "" };
    }
    const judged = judge(r.data.text, r.data.why, r.data.supportingFactIds, request, true, undefined, r.data.question);
    // R4e: a rewrite that drops or adds a tool/number of the bullet it rephrases
    // is not shown as is: the original bullet (true by definition) goes up instead.
    if (judged.status === "proposal") {
      const source = rephraseSource(request.facts, request.experienceId, judged.text);
      // R4e: words copied from the requirement that the CV never says are not a rewrite, they are a claim.
      const echo = vacancyEcho(judged.text, factTexts(request.facts).map((f) => f.text), request.requirement);
      if (source && (rephraseProblem(source.text, judged.text) || echo.length)) {
        return { ...judged, text: source.text, why: "Esta viñeta de tu hoja de vida ya lo muestra: la subimos al primer lugar, sin cambiarle nada." };
      }
      if (echo.length) return { status: "question", claims: echo.map((value) => ({ kind: "new_word" as const, value })), question: "¿Hiciste algo de esto en esa experiencia? Cuéntalo con tus palabras y lo redactamos.", discardedText: judged.text };
      // R4e: a REAL relation, not one shared word («workflows» made an RPA bullet answer
      // «AI tooling» in the live eval). Same language only: an English requirement and a
      // Spanish CV share no words by nature.
      if (detectLanguage(request.requirement) === lang && realRelation(request.requirement, judged.text) < 1) {
        return { status: "question", claims: [], question: "No encontramos en esta experiencia algo que muestre este requisito. ¿Lo hiciste aquí o en otro empleo? Cuéntalo con tus palabras.", discardedText: judged.text };
      }
    }
    return judged;
  }
  if (request.card === "rewrite") {
    if (!gateway.enabled) {
      // AI off: the user's own words, tidied mechanically (still validated).
      return judge(tidyUserBullet(request.answer), "Tus palabras, con mayúscula inicial y punto final.", [], request, false);
    }
    const experience = request.experienceId ? factTexts(request.facts).filter((f) => f.factId === request.experienceId || f.parentId === request.experienceId) : [];
    const r = await writeInCvLanguage(gateway, CARD_REWRITE, { requirement: request.requirement, experience, answer: request.answer }, lang, { ...ctx, purpose: "card_rewrite" });
    if (!r.ok) return { status: "unavailable", code: r.code };
    return judge(r.data.text, r.data.why, r.data.supportingFactIds, request, true, undefined, r.data.question);
  }
  if (!gateway.enabled) return { status: "unavailable", code: "ai_off" };
  if (request.card === "headline") {
    const r = await writeInCvLanguage(gateway, CARD_HEADLINE, { jobTitle: request.jobTitle, facts: citableFacts(request.facts) }, lang, { ...ctx, purpose: "card_headline" });
    if (!r.ok) return { status: "unavailable", code: r.code };
    const headline = unchangedOr(request.facts.basics.headline, judge(r.data.text, r.data.why, r.data.supportingFactIds, request, true, undefined, r.data.question));
    // R4e: the current title, only trimmed, that still doesn't name the role is not a
    // change for THIS vacancy (the judge flagged 12 «QA Engineer» titles for sales, HR, legal…).
    if (headline.status === "proposal" && request.facts.basics.headline.trim()) {
      const current = new Set(contentTerms(request.facts.basics.headline));
      const onlyTrimmed = contentTerms(headline.text).every((t) => current.has(t));
      if (onlyTrimmed && sharedTerms(request.jobTitle, headline.text) === 0) return { status: "discarded", claims: [], reason: "unchanged" };
    }
    return headline;
  }
  if (request.card === "summary") {
    const input = { jobTitle: request.jobTitle, tasks: request.tasks, requirements: request.requirements, noAsk: request.noAsk, facts: citableFacts(request.facts) };
    let r = await writeInCvLanguage(gateway, CARD_SUMMARY, input, lang, { ...ctx, purpose: "card_summary" });
    // R4e: an answer cut off or malformed gets ONE more try (own purpose) before «sin IA».
    if (!r.ok && r.code === "invalid_output") r = await writeInCvLanguage(gateway, CARD_SUMMARY, input, lang, { ...ctx, purpose: "card_summary_retry" });
    if (!r.ok) return { status: "unavailable", code: r.code };
    let result = unchangedOr(request.facts.summary, judge(r.data.text, r.data.why, r.data.supportingFactIds, request, true, undefined, r.data.question));
    // R4e: words copied from the vacancy that the CV never says: one retry told to
    // avoid them; if they are still there, nothing is offered.
    const cvTexts = factTexts(request.facts).map((f) => f.text);
    const vacancyText = [request.jobTitle, ...request.tasks, ...(request.requirements ?? [])].join("\n");
    const echoOf = (res: CardResult) => (res.status === "proposal" ? vacancyEcho(res.text, cvTexts, vacancyText) : []);
    const echo = echoOf(result);
    if (echo.length) {
      const again = await writeInCvLanguage(gateway, CARD_SUMMARY, { ...input, avoid: echo }, lang, { ...ctx, purpose: "card_summary_avoid" });
      // The retry failed: the first text copied the vacancy, so it is not offered either.
      if (!again.ok) return { status: "discarded", claims: echo.map((value) => ({ kind: "new_word" as const, value })), reason: "new_data" };
      result = unchangedOr(request.facts.summary, judge(again.data.text, again.data.why, again.data.supportingFactIds, request, true, undefined, again.data.question));
      const still = echoOf(result);
      if (still.length) return { status: "discarded", claims: still.map((value) => ({ kind: "new_word" as const, value })), reason: "new_data" };
    }
    // R4e: the vacancy's words the current profile already has must survive (the
    // live eval had a summary that dropped them and LOWERED the score). One retry
    // naming them; if they still go missing, the proposal is not offered.
    const targets = [...request.tasks, ...(request.requirements ?? [])];
    const summaryNow = request.facts.summary;
    const headlineNow = request.facts.basics.headline;
    const titleNow = request.jobTitle;
    const loss = (text: string) => profileLoss(request.facts.summary, text, request.facts.basics.headline, request.jobTitle, targets);
    const first = result.status === "proposal" ? loss(result.text) : null;
    if (first && (first.weaker || first.keep.length)) {
      const again = await writeInCvLanguage(gateway, CARD_SUMMARY, { ...input, keep: first.keep }, lang, { ...ctx, purpose: "card_summary_keep" });
      if (!again.ok) return first.weaker ? { status: "discarded", claims: [], reason: "weaker" } : noGain(result);
      const retried = unchangedOr(request.facts.summary, judge(again.data.text, again.data.why, again.data.supportingFactIds, request, true, undefined, again.data.question));
      // Keep the better of the two; never offer one that lowers the focus or copies the vacancy.
      if (retried.status === "proposal" && !loss(retried.text).weaker && !echoOf(retried).length) return noGain(retried);
      if (first.weaker) return { status: "discarded", claims: [], reason: "weaker" };
    }
    return noGain(result);

    /**
     * R4e: the current profile with sentences only cut or reordered (every word
     * already in it) and no better focus is not a change for THIS vacancy: the
     * live eval offered the same trimmed profile for data, sales and legal.
     */
    function noGain(res: CardResult): CardResult {
      if (res.status !== "proposal" || !summaryNow.trim()) return res;
      const current = new Set(contentTerms(summaryNow));
      const terms = [...new Set(contentTerms(res.text))];
      const fromCurrent = terms.length ? terms.filter((t) => current.has(t)).length / terms.length : 1;
      const gain = summaryFocus(res.text, headlineNow, titleNow, targets) > summaryFocus(summaryNow, headlineNow, titleNow, targets);
      return fromCurrent >= 0.95 && !gain ? { status: "discarded", claims: [], reason: "unchanged" } : res;
    }
  }
  const { sources } = cardSources(request);
  const r = await writeInCvLanguage(
    gateway,
    CARD_CHAT,
    { cardType: request.cardType, current: request.current, instruction: request.instruction, facts: citableFacts(request.facts).filter((f) => sources.includes(f.text)) },
    lang,
    { ...ctx, purpose: "card_chat", maxTurns: MAX_CHAT_TURNS }
  );
  if (!r.ok) return { status: "unavailable", code: r.code };
  return r.data.text.trim() ? judge(r.data.text, "", r.data.supportingFactIds, request, true, r.data.reply) : judge("", "", [], request, true, undefined, r.data.reply);
}
