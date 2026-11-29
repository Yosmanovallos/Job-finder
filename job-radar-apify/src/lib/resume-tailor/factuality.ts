import { findSkills, textMentionsSkill } from "./skills.js";
import { contentTerms, normalizeText } from "./text.js";

// AI Resume Studio R3 — factuality validator (doc 05 §5, ADR 0017 §2,
// AGENTS.md rule 5). A proposal may only use what the cited facts or the
// user's own answer say. Code, not the model, decides: numbers, percentages,
// years and months, tools/skills, proper nouns and seniority/title words in
// the proposed text must all appear in the sources. Anything new:
//   - only tools, figures, dates or results → the card becomes a QUESTION;
//   - anything else      → the proposal is DISCARDED.
// An unknown supporting fact id also discards it.

export type ClaimKind = "number" | "month" | "skill" | "proper_noun" | "title" | "achievement" | "new_word" | "link";

export interface Claim {
  kind: ClaimKind;
  value: string;
}

const ASKABLE = new Set<ClaimKind>(["skill", "number", "month", "achievement"]);

export interface FactualityResult {
  verdict: "accept" | "question" | "discard";
  newClaims: Claim[];
  reason: "ok" | "new_data" | "unknown_fact" | "empty";
}

const NUMBER_WORDS: Record<string, string> = {
  dos: "2", tres: "3", cuatro: "4", cinco: "5", seis: "6", siete: "7", ocho: "8", nueve: "9", diez: "10", once: "11", doce: "12",
  quince: "15", veinte: "20", treinta: "30", cuarenta: "40", cincuenta: "50", cien: "100", ciento: "100", mil: "1000", millon: "1000000", millones: "1000000",
  two: "2", three: "3", four: "4", five: "5", six: "6", seven: "7", eight: "8", nine: "9", ten: "10", twenty: "20", hundred: "100", thousand: "1000"
};

const MONTHS = new Set("enero febrero marzo abril mayo junio julio agosto septiembre setiembre octubre noviembre diciembre ene feb mar abr jun jul ago sep sept oct nov dic january february march april june july august september october november december".split(" "));

// Words that claim a level, a title or a credential.
const TITLE_WORDS = new Set(
  (
    "senior semisenior semi-senior junior experto experta especialista jefe jefa gerente director directora lider lideresa coordinador coordinadora supervisor supervisora " +
    "manager head lead principal certificado certificada certificacion magister maestria doctor doctora phd ingeniero ingeniera abogado abogada contador contadora " +
    "profesional tecnologo tecnologa tecnico tecnica bilingue nativo nativa fluido fluida avanzado avanzada premio premiada galardonado"
  ).split(" ")
);

// Words that claim a result, a scope or leadership («duplicando», «lideré»,
// «a nivel nacional», «amplia experiencia», «exitosas»). Prefix stems (≥ 5
// chars) and exact words; supported only when a source word has the same stem.
const ACHIEVEMENT_STEMS = [
  "duplic", "tripli", "cuadrupl", "aument", "increment", "reduj", "reduc", "ahorr", "optimi", "maximi", "lider", "dirig", "dirij",
  "encabe", "nacional", "internacional", "multinacional", "exitos", "extens", "premi", "galardon", "reconocim", "destaca", "sobresal",
  "millon", "mejor"
];
const ACHIEVEMENT_WORDS = new Set(["amplia", "amplio", "solida", "solido", "global", "record", "top", "miles", "cientos", "exito"]);

function achievementKey(word: string): string | null {
  if (ACHIEVEMENT_WORDS.has(word)) return word;
  return ACHIEVEMENT_STEMS.find((stem) => word.startsWith(stem)) ?? null;
}

function numbersIn(n: string): string[] {
  const out: string[] = [];
  for (const m of n.matchAll(/(?<![a-z0-9])\d+(?:[.,]\d+)?%?(?![a-z])/g)) out.push(m[0].replace(",", "."));
  for (const w of n.split(/[^a-z]+/)) if (NUMBER_WORDS[w]) out.push(NUMBER_WORDS[w]);
  return out;
}

function words(n: string): Set<string> {
  return new Set(n.split(/[^a-z0-9+#./-]+/).map((w) => w.replace(/^[./-]+|[./-]+$/g, "")).filter(Boolean));
}

/** Capitalized words not at a sentence start, acronyms and camel-case names (TikTok). */
function properNouns(text: string): string[] {
  const out: string[] = [];
  const tokens = text.split(/\s+/);
  let sentenceStart = true;
  for (const raw of tokens) {
    const token = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, "");
    if (token) {
      const capital = /^\p{Lu}/u.test(token);
      const acronym = /^\p{Lu}{2,}$/u.test(token);
      const inner = /\p{Ll}\p{Lu}/u.test(token);
      // «B2», «ISO9001», «GA4»: letters and digits together name something specific.
      const mixed = /\d/.test(token) && /\p{L}/u.test(token);
      if (acronym || inner || mixed || (capital && !sentenceStart)) out.push(token);
      sentenceStart = false;
    }
    // Only a real sentence end resets: after «·», «|» or «-» a capital still names something.
    if (/[.!?:;]["»)]*$/.test(raw)) sentenceStart = true;
  }
  return out;
}

/** The claims of `text` that its sources don't support. */
export function newClaims(text: string, sources: string[], options: { strictWords?: boolean } = {}): Claim[] {
  const source = sources.join("\n");
  const ns = normalizeText(source);
  const nt = normalizeText(text);
  const sourceNumbers = new Set(numbersIn(ns));
  const sourceWords = words(ns);
  const claims: Claim[] = [];
  const push = (kind: ClaimKind, value: string) => {
    if (!claims.some((c) => c.kind === kind && normalizeText(c.value) === normalizeText(value))) claims.push({ kind, value });
  };

  // Links, e-mails, HTML or Markdown never come from the model (doc 08 §3 «exfiltración»).
  for (const m of text.matchAll(/https?:\/\/\S+|www\.\S+|\S+@\S+\.\w+|<\/?[a-z][^>]*>|\]\(\S+\)/gi)) push("link", m[0]);
  for (const num of numbersIn(nt)) {
    const bare = num.replace("%", "");
    const supported = num.endsWith("%")
      ? sourceNumbers.has(num) || (sourceNumbers.has(bare) && new RegExp(`\\b${bare.replace(".", "\\.")} por ciento`).test(ns))
      : sourceNumbers.has(num) || sourceNumbers.has(`${num}%`);
    if (!supported) push("number", num);
  }
  for (const w of words(nt)) {
    if (MONTHS.has(w) && !sourceWords.has(w)) push("month", w);
    if (TITLE_WORDS.has(w) && !sourceWords.has(w)) push("title", w);
    const key = achievementKey(w);
    if (key && ![...sourceWords].some((sw) => achievementKey(sw) === key)) push("achievement", w);
  }
  for (const skill of findSkills(text)) {
    if (!textMentionsSkill(source, skill)) push("skill", skill);
  }
  const skillsHere = new Set(findSkills(text).map((s) => normalizeText(s)));
  for (const noun of properNouns(text)) {
    const n = normalizeText(noun);
    if (sourceWords.has(n) || ns.includes(n)) continue;
    // Already reported as a skill (e.g. «Salesforce»).
    if ([...skillsHere].some((s) => s.split(" ").includes(n))) continue;
    push("proper_noun", noun);
  }
  // Headlines may only reuse words that are already in the CV (doc 11 prototype).
  if (options.strictWords) {
    const known = new Set(contentTerms(source));
    for (const term of contentTerms(text)) if (!known.has(term)) push("new_word", term);
  }
  return claims;
}

const YEARS_CLAIM = /(\d{1,2})\s*\+?\s*(?:years?|a[ñn]os)\b([^.;\n]{0,100})/gi;

/**
 * R4e: years of experience attached to the WRONG area. «4 years» is in the CV
 * («4 years of experience in manual and automated testing»), so the number
 * passes; «4 years … in technical support» moves it to the vacancy's area,
 * which the CV never says (live eval 2026-11-29). The words after the figure
 * must come from a source sentence that has the same figure.
 */
export function yearsScopeClaims(text: string, sources: string[]): Claim[] {
  const out: Claim[] = [];
  const sourceSentences = sources.flatMap((s) => s.split(/(?<=[.;!?])\s+|\n+/));
  for (const m of text.matchAll(YEARS_CLAIM)) {
    const n = m[1];
    const same = sourceSentences.filter((s) => new RegExp(`(^|\\D)${n}\\s*\\+?\\s*(?:years?|a[ñn]os)\\b`, "i").test(s));
    if (!same.length) continue; // the figure itself is new: newClaims already reports it
    const allowed = new Set(same.flatMap((s) => contentTerms(s)));
    // The area: the clause after the figure, up to the next comma-joined verb phrase.
    const clause = m[2].split(/,|\band\b|\by\b|\bwith\b|\bcon\b/i)[0] ?? "";
    const extra = contentTerms(clause).filter((t) => !allowed.has(t));
    if (extra.length) out.push({ kind: "achievement", value: `${n} ${/a[ñn]os/i.test(m[0]) ? "años" : "years"}${clause.replace(/\s+/g, " ").trimEnd()}`.slice(0, 120) });
  }
  return out;
}

/**
 * R4e: words the proposal took from the VACANCY that the CV (and the user's own
 * answers) never say — «extracting actionable insights», «high-quality bar for
 * service excellence», «fast-paced environment» (live eval 2026-11-29). They are
 * not tools or figures, so newClaims lets them through; they are still claims a
 * recruiter would ask about. Empty = clean.
 */
// Neutral words that describe nobody in particular («Bilingual professional»): not claims.
const NEUTRAL = new Set(contentTerms("professional profesional persona person candidate candidato"));

export function vacancyEcho(text: string, sources: string[], vacancy: string): string[] {
  const own = new Set(contentTerms(sources.join("\n")));
  const asked = new Set(contentTerms(vacancy));
  return [...new Set(contentTerms(text))].filter((t) => asked.has(t) && !own.has(t) && !NEUTRAL.has(t));
}

export function validateProposal(input: {
  after: string;
  sources: string[];
  supportingFactIds?: string[];
  knownFactIds?: Iterable<string>;
  /** Every content word must already be in the sources (headline). */
  strictWords?: boolean;
}): FactualityResult {
  if (!input.after.trim()) return { verdict: "discard", newClaims: [], reason: "empty" };
  if (input.supportingFactIds && input.knownFactIds) {
    const known = new Set(input.knownFactIds);
    if (input.supportingFactIds.some((id) => !known.has(id))) return { verdict: "discard", newClaims: [], reason: "unknown_fact" };
  }
  const claims = [...newClaims(input.after, input.sources, { strictWords: input.strictWords }), ...yearsScopeClaims(input.after, input.sources)];
  if (!claims.length) return { verdict: "accept", newClaims: [], reason: "ok" };
  // Facts only the user can confirm (a tool, a figure, a date, a result) turn
  // the card into a QUESTION: nothing is applied and the user writes it in
  // their own words. Names, titles, links and new headline words are discarded.
  const askable = claims.every((c) => ASKABLE.has(c.kind));
  return { verdict: askable ? "question" : "discard", newClaims: claims, reason: "new_data" };
}
