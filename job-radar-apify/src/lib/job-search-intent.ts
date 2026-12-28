import { TRANSLATION_MAP } from "../ai-role-agent.js";
import { COUNTRIES } from "../countries/index.js";
import { isFillerWord } from "./job-search-query.js";
import { ROLE_FUNCTIONS, SEARCH_FAMILIES, SENIORITY_WORDS } from "./job-search-families.js";

// Turns a free-text dashboard search into a "search plan" that both the
// in-memory filter (job-filters.ts applyJobFilters) and the SQL filter
// (job-repository.ts buildJobWhere) consume, so the two can't drift apart.
//
// A query naming a job family ("AI Engineer", "QA", "recursos humanos",
// "enfermera") is matched against the job TITLE only, on word boundaries,
// with the whole family's vocabulary, then ranked: the exact role first,
// the family next, related families last. An area ("TI", "salud") covers all
// of its families. A role word alone ("gerente") matches its own forms.
//
// Every other word (company names, cities, "Senior") is matched against
// title, company and location as a WORD, accent-insensitive, never as
// letters inside another one: until 2026-12-23 "TI" returned 15,082 jobs
// ("gesTIón"), "arte" returned "cARTEra" and "guia" missed "guía".
//
// Matching is LIKE over a normalized title, not regex: on a 60k-row corpus
// one Postgres regex alternation of a family's vocabulary took 2-5 s, while
// a cheap LIKE prefilter on the raw title plus LIKE ANY over the
// normalized title of the surviving rows costs about what the old literal
// search did (~0.3 s for the broadest family, "AI").

// ---- Title normalization (identical in JS and SQL) ----

const ACCENTS: Array<[string, string]> = [["á", "a"], ["é", "e"], ["í", "i"], ["ó", "o"], ["ú", "u"], ["ü", "u"], ["ñ", "n"]];

function stripAccents(lower: string): string {
  let out = lower;
  for (const [from, to] of ACCENTS) out = out.split(from).join(to);
  return out;
}

/** " ingeniero a de sistemas lider tic ": lowercase, accent-free, one space between words, padded. */
export function searchTitleText(text: string | null | undefined): string {
  return ` ${stripAccents((text || "").toLowerCase()).replace(/[^a-z0-9+#]+/g, " ")} `;
}

export function sqlSearchTitle(column: string): string {
  const lower = ACCENTS.reduce((expr, [from, to]) => `REPLACE(${expr}, '${from}', '${to}')`, `LOWER(COALESCE(${column}, ''))`);
  return `(' ' || REGEXP_REPLACE(${lower}, '[^a-z0-9+#]+', ' ', 'g') || ' ')`;
}

export function sqlLowerText(column: string): string {
  return `LOWER(COALESCE(${column}, ''))`;
}

/** What the prefilter's stems read: lowercase and accent-free, punctuation untouched. */
export function prefilterText(text: string | null | undefined): string {
  return stripAccents((text || "").toLowerCase());
}

export function sqlPrefilterText(column: string): string {
  return ACCENTS.reduce((expr, [from, to]) => `REPLACE(${expr}, '${from}', '${to}')`, sqlLowerText(column));
}

// LIKE semantics in JS, so the in-memory filter matches exactly what
// Postgres matches.
const likeCache = new Map<string, RegExp>();
export function likeMatches(text: string, pattern: string): boolean {
  let re = likeCache.get(pattern);
  if (!re) {
    const source = Array.from(pattern)
      .map((ch) => (ch === "%" ? "[\\s\\S]*" : ch === "_" ? "[\\s\\S]" : ch.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")))
      .join("");
    re = new RegExp(`^${source}$`, "u");
    if (likeCache.size > 5000) likeCache.clear();
    likeCache.set(pattern, re);
  }
  return re.test(text);
}

export function likeAny(text: string, patterns: string[]): boolean {
  return patterns.some((pattern) => likeMatches(text, pattern));
}

// ---- Phrases ----

// Connector words are ignored in queries, and a phrase written with them
// ("analista de datos") also matches the title without them.
const CONNECTOR_SET = new Set(["de", "del", "la", "las", "el", "los", "en", "y", "e", "a", "o", "para", "con", "al", "of", "the", "and", "in", "for"]);

interface PhraseWord {
  text: string;
  prefix: boolean;
}

function parseWords(text: string): PhraseWord[] {
  return text
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => (word.endsWith("*") ? { text: word.slice(0, -1), prefix: true } : { text: word, prefix: false }));
}

function parsePhrase(phrase: string): { all: PhraseWord[]; words: PhraseWord[]; queryOnly: boolean } {
  const queryOnly = phrase.startsWith("~");
  const all = parseWords(queryOnly ? phrase.slice(1) : phrase);
  return { all, words: all.filter((word) => !CONNECTOR_SET.has(word.text)), queryOnly };
}

/** The word and its plurals: "arte(s)", "vendedor(s|es)", "ventas". */
function pluralForms(word: string): string[] {
  // Acronyms have none ("TI", "IA"): "ias" is SAP IAS, not AI.
  if (word.endsWith("s") || word.length <= SHORT_STEM_MAX_LENGTH) return [word];
  return /[aeiou]$/.test(word) ? [word, `${word}s`] : [word, `${word}s`, `${word}es`];
}

// "% ingenier% de sistemas %": whole words between spaces of the normalized
// title, "*" words as prefixes, the last word also in plural.
function likePatterns(words: PhraseWord[]): string[] {
  if (words.length === 0) return [];
  const head = words.slice(0, -1).map((word) => (word.prefix ? `${word.text}%` : word.text));
  const last = words[words.length - 1];
  const tails = last.prefix ? [`${last.text}%`] : pluralForms(last.text).map((form) => `${form} `);
  return tails.map((tail) => `% ${[...head, tail].join(" ")}${last.prefix ? "" : "%"}`);
}

// Cheap prefilter: the distinctive word of each phrase as a plain substring
// of the accent-free title (prefilterText). Words of 3 letters or fewer
// ("ai", "ia", "ux") sit inside too many unrelated words for that
// ("gerencia", "auxiliar"), so they get one small whole-word regex over the
// plain lowercase title instead (they carry no accents).
const SHORT_STEM_MAX_LENGTH = 3;

const ROLE_WORDS = ROLE_FUNCTIONS.flatMap((fn) => fn.forms.map((form) => parseWords(form)[0]));
function isRoleWord(text: string): boolean {
  return ROLE_WORDS.some((word) => wordMatches(text, word));
}

function stemPattern(text: string): string {
  return `%${text}%`;
}

export interface TitlePattern {
  like: string[];
  stems: string[];
  shortWords: string | null;
  // The same prefilter for a large vocabulary: whole words, tested against a
  // hash of the title's words, and prefixes ("% ingenier%"). ~125 stems and
  // the regex cost 2.5 s over 50k titles; this costs ~0.5 s.
  keyWords: string[];
  keyPrefixes: string[];
}

/** For ranking only: the row already matched, so there is nothing to prefilter. */
function matchOnly(like: string[]): TitlePattern {
  return { like: pruneLikePatterns(like), stems: [], shortWords: null, keyWords: [], keyPrefixes: [] };
}

function shortWordsRegex(words: string[]): string | null {
  if (words.length === 0) return null;
  const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return `(^|[^a-z0-9])(${escaped.join("|")})([^a-z0-9]|$)`;
}

/**
 * Drops the patterns another one already covers: a title matching
 * "% desarrollo de software %" always matches "% software %". Same matches,
 * fewer patterns to test in an area such as "TI" (~470).
 */
export function pruneLikePatterns(patterns: Iterable<string>): string[] {
  const unique = Array.from(new Set(patterns)).sort((a, b) => a.length - b.length);
  const kept: Array<{ pattern: string; needle: string | null }> = [];
  for (const pattern of unique) {
    const segments = pattern.split("%");
    if (kept.some(({ needle }) => needle !== null && segments.some((segment) => segment.includes(needle)))) continue;
    // Only "%text%" covers others; "_" never appears in the vocabulary.
    const single = /^%([^%_]+)%$/.exec(pattern);
    kept.push({ pattern, needle: single ? single[1] : null });
  }
  return kept.map(({ pattern }) => pattern);
}

function compileTitlePattern(phrases: string[]): TitlePattern | null {
  const like = new Set<string>();
  const stems = new Set<string>();
  const shortWords = new Set<string>();
  const keyWords = new Set<string>();
  const keyPrefixes = new Set<string>();
  for (const phrase of phrases) {
    const parsed = parsePhrase(phrase);
    if (parsed.queryOnly || parsed.words.length === 0) continue;
    for (const pattern of likePatterns(parsed.all)) like.add(pattern);
    // "para ti" without its connector would be "ti", every IT title.
    if (parsed.words.length > 1 || parsed.all.length === 1) {
      for (const pattern of likePatterns(parsed.words)) like.add(pattern);
    }
    // The last word that isn't a role word is the distinctive one
    // ("auxiliar de SISTEMAS", "inteligencia ARTIFICIAL", "ML engineer").
    const key = [...parsed.words].reverse().find((word) => !isRoleWord(word.text)) ?? parsed.words[parsed.words.length - 1];
    if (key.prefix) keyPrefixes.add(`% ${key.text}%`);
    else for (const form of pluralForms(key.text)) keyWords.add(form);
    if (!key.prefix && key.text.length <= SHORT_STEM_MAX_LENGTH) shortWords.add(key.text);
    else stems.add(stemPattern(key.text));
  }
  if (like.size === 0) return null;
  return {
    like: pruneLikePatterns(like),
    stems: pruneLikePatterns(stems),
    shortWords: shortWordsRegex(Array.from(shortWords)),
    keyWords: Array.from(keyWords),
    keyPrefixes: pruneLikePatterns(keyPrefixes)
  };
}

// ---- Vocabulary index ----

function wordMatches(queryWord: string, word: PhraseWord): boolean {
  if (word.prefix) return queryWord.startsWith(word.text);
  return queryWord === word.text || queryWord === `${word.text}s` || queryWord === `${word.text}es`;
}

interface Trigger {
  family: number;
  group: number;
  words: PhraseWord[];
}

const TRIGGERS: Trigger[] = [];
SEARCH_FAMILIES.forEach((family, f) => {
  family.groups.forEach((group, g) => {
    for (const phrase of group) {
      const { words } = parsePhrase(phrase);
      if (words.length > 0) TRIGGERS.push({ family: f, group: g, words });
    }
  });
});

const FUNCTION_WORDS = ROLE_FUNCTIONS.map((fn) => ({ id: fn.id, words: fn.forms.map((form) => parseWords(form)[0]) }));
const FUNCTIONS_BY_ID = new Map(ROLE_FUNCTIONS.map((fn) => [fn.id, fn]));

interface CompiledFamily {
  core: TitlePattern | null;
  all: TitlePattern | null;
  exclude: TitlePattern | null;
  groups: Array<TitlePattern | null>;
  demote: TitlePattern | null;
}

const FAMILY_INDEX = new Map(SEARCH_FAMILIES.map((family, index) => [family.id, index]));

const COMPILED_FAMILIES: CompiledFamily[] = SEARCH_FAMILIES.map((family) => {
  const included = (family.includes || []).flatMap((id) => {
    const index = FAMILY_INDEX.get(id);
    if (index === undefined) throw new Error(`Unknown search family "${id}" in ${family.id}`);
    return [...SEARCH_FAMILIES[index].groups.flat(), ...(SEARCH_FAMILIES[index].extra || [])];
  });
  const corePhrases = [...family.groups.flat(), ...(family.extra || []), ...included];
  return {
    core: compileTitlePattern(corePhrases),
    all: compileTitlePattern([...corePhrases, ...(family.related || [])]),
    exclude: family.exclude ? compileTitlePattern(family.exclude) : null,
    groups: family.groups.map((group) => compileTitlePattern(group)),
    demote: family.demote ? compileTitlePattern(family.demote) : null
  };
});

// ---- Plan ----

export interface SearchPlan {
  // Each family named in the query: the title must match `match` (family
  // plus related vocabulary) and must not match `exclude`.
  families: Array<{ id: string; match: TitlePattern; exclude: TitlePattern | null; matchCompany: boolean }>;
  // Rank 0: every one of these (the exact names the query used, plus its
  // role-type word if it had one).
  exact: TitlePattern[];
  // Rank 1: every one of these (each family's own vocabulary, plus a close
  // role-type word if the query had one). Anything else matching
  // `families` is rank 2.
  core: TitlePattern[];
  // The names a "Rol buscado" checkbox accepts: `exact` without the role-type
  // word ("QA Engineer" also takes "Analista QA"), except for assistants,
  // where that word is the level of the job ("Auxiliar administrativo").
  roleNames: TitlePattern[];
  // Titles of another trade that only mention the family: rank 2 at best.
  demote: TitlePattern | null;
  // Leftover words ("medellín", "bancolombia"): each must appear in the
  // title, company or location (residualWord).
  residual: ResidualWord[];
  // A query with leftover words may be an employer name that contains a
  // family word ("Tiendas Ara", "Torre.ai"): postings at an employer whose
  // name contains the whole query rank first. Not for pure family queries,
  // where it would put a "Consultora de Recursos Humanos" developer posting
  // above every HR job for "recursos humanos".
  // LIKE pattern over searchTitleText(company), on word boundaries.
  companyPhrase: string | null;
}

// ---- Leftover words ----

export interface ResidualWord {
  // LIKE patterns over prefilterText (a cheap superset) and searchTitleText.
  stems: string[];
  like: string[];
  // A city says where, not what: it never ranks a title above another.
  isCity: boolean;
}

// From this length a word also matches the words it starts ("enferm" while
// typing, "entrenador" -> "entrenadora"); shorter ones match whole
// ("Tiendas Ara" must not take "ara" from "Barranquilla", "arte" from "arteria").
const PREFIX_MIN_LENGTH = 5;

const CITY_WORDS = new Set(
  Object.values(COUNTRIES).flatMap((country) =>
    country.cities.flatMap((city) => searchTitleText(city).trim().split(" ")).filter((word) => word.length > 2)
  )
);

function residualForms(word: string): string[] {
  if (CITY_WORDS.has(word)) return [`${word} `];
  if (word.length < PREFIX_MIN_LENGTH) return word.length < 3 ? [`${word} `] : [`${word} `, `${word}s `, `${word}es `];
  // Plural typed, singular in the title ("repartos" -> "reparto").
  const base = /[rlndj]es$/.test(word) && word.length > 6 ? word.slice(0, -2) : /[aeo]s$/.test(word) ? word.slice(0, -1) : word;
  const forms = [base];
  // The other gender ("ortodoncista" is covered by the prefix, "médico"/"médica" not).
  const gender = /^(.{4,})([oa])$/.exec(base);
  if (gender) {
    const other = `${gender[1]}${gender[2] === "o" ? "a" : "o"}`;
    forms.push(`${other} `, `${other}s `);
  }
  return forms;
}

function residualWord(original: string): ResidualWord {
  const word = stripAccents(original);
  const like = new Set<string>();
  const stems = new Set<string>();
  const synonyms = TRANSLATION_MAP[original] || TRANSLATION_MAP[word] || [];
  for (const [index, spelling] of [original, ...synonyms].entries()) {
    const words = searchTitleText(spelling).trim().split(" ").filter(Boolean);
    if (words.length === 0) continue;
    const head = words.slice(0, -1);
    const last = words[words.length - 1];
    // Only what was typed may be the start of a longer word.
    for (const form of index === 0 ? residualForms(last) : [`${last} `, `${last}s `]) {
      like.add(`% ${[...head, form].join(" ")}%`);
      stems.add(stemPattern(form.trim()));
    }
  }
  return { stems: Array.from(stems), like: Array.from(like), isCity: CITY_WORDS.has(word) };
}

export function textContainsResidual(text: string | null | undefined, word: ResidualWord): boolean {
  return likeAny(prefilterText(text), word.stems) && likeAny(searchTitleText(text), word.like);
}

// The last word may be the start of a longer one, as in residualForms().
function companyPattern(words: string[]): string {
  return `% ${words.join(" ")}${words[words.length - 1].length < PREFIX_MIN_LENGTH ? " " : ""}%`;
}

export function companyMatchesPhrase(company: string | null | undefined, phrase: string): boolean {
  return likeMatches(searchTitleText(company), phrase);
}

// ---- Word index (schema.sql idx_jobs_search_words) ----

/**
 * The words of title, company and location as a tsvector. The index only
 * proposes candidates: every rule above still runs on them, so it can never
 * change a result. LEFT keeps each word under the 2 KB lexeme limit.
 *
 * A function with a declared COST, not a bare expression: Postgres priced the
 * expression as nearly free and, for "TI", chose to build it for every row
 * (16 s) over reading the index (0.1 s). A much higher COST (2000) made it add
 * parallel workers and JIT instead (4 s); not PARALLEL SAFE for the same reason.
 */
export const SEARCH_WORDS_SQL = "jobs_search_words(title, company, location)";

// fastupdate stays on (its default): writing each row straight into the index
// made the scrapers' updates write up to 60 % more to disk, against 1-6 % this
// way. The small pending list bounds what a search reads before it is merged.
/** schema.sql's `search-words` block; kept identical by test:unit. */
export function searchWordsSchemaSql(): string {
  const text = "LEFT(COALESCE(title, '') || ' ' || COALESCE(company, '') || ' ' || COALESCE(location, ''), 2000)";
  return [
    "CREATE OR REPLACE FUNCTION jobs_search_words(title text, company text, location text) RETURNS tsvector",
    "LANGUAGE plpgsql IMMUTABLE COST 50 SET search_path = pg_catalog AS $fn$",
    "BEGIN",
    `  RETURN array_to_tsvector(array_remove(string_to_array(${sqlSearchTitle(text)}, ' '), ''));`,
    "END",
    "$fn$;",
    `CREATE INDEX IF NOT EXISTS idx_jobs_search_words ON jobs USING GIN (${SEARCH_WORDS_SQL}) WITH (fastupdate = on, gin_pending_list_limit = 512);`
  ].join("\n");
}

// "% ingenier% de sistemas %" -> 'ingenier':* & 'de' & 'sistemas'. The words
// of our patterns are only [a-z0-9+#], so quoting them is enough.
function likeToTsquery(pattern: string): string {
  const words = pattern.replace(/^%/, "").replace(/ %$/, " ").split(" ").filter(Boolean);
  return words.map((word) => (word.endsWith("%") ? `'${word.slice(0, -1)}':*` : `'${word}'`)).join(" & ");
}

/** OR of LIKE patterns as one tsquery. */
export const anyOf = (patterns: string[]) => `(${patterns.map(likeToTsquery).join(" | ")})`;

// An area has hundreds of phrases, and the index tests the whole expression on
// every candidate (1 s for "TI"): there, the distinctive word of each phrase,
// in small queries that Postgres joins with a BitmapOr.
const INDEX_MAX_PHRASES = 60;
const INDEX_QUERY_WORDS = 25;

/** Candidates satisfy every group; a group is satisfied by any of its tsqueries. */
export type IndexQuery = string[][];

function patternQueries(pattern: TitlePattern): string[] {
  if (pattern.like.length <= INDEX_MAX_PHRASES) return [anyOf(pattern.like)];
  const words = pruneLikePatterns([...pattern.keyPrefixes, ...pattern.keyWords.map((word) => `% ${word} %`)]);
  const queries: string[] = [];
  for (let i = 0; i < words.length; i += INDEX_QUERY_WORDS) queries.push(anyOf(words.slice(i, i + INDEX_QUERY_WORDS)));
  return queries;
}

/** Every job the plan accepts satisfies this; empty when the plan names no word. */
export function planIndexQuery(plan: SearchPlan): IndexQuery {
  const groups = [...plan.families.map((family) => patternQueries(family.match)), ...plan.residual.map((word) => [anyOf(word.like)])];
  // An employer named by the whole query is accepted on its own.
  return plan.companyPhrase ? groups.map((group) => [...group, anyOf([plan.companyPhrase!])]) : groups;
}

/** Same for the "Rol buscado" checkboxes; empty when one has no vocabulary. */
export function roleTitlesIndexQuery(roles: string[]): IndexQuery {
  const any: string[] = [];
  for (const role of roles) {
    const filter = roleTitleFilter(role);
    if (!filter) return [];
    // The first pattern holds the role's own names, the narrowest one.
    any.push(...patternQueries(filter.match[0]));
  }
  return any.length > 0 ? [any] : [];
}

const planCache = new Map<string, SearchPlan | null>();

/** Null only when the query has no searchable word ("de la", "???"). */
export function buildSearchPlan(rawQuery: string | null | undefined): SearchPlan | null {
  const query = (rawQuery || "").trim();
  if (!query) return null;
  const cached = planCache.get(query);
  if (cached !== undefined) return cached;
  const plan = computeSearchPlan(query);
  if (planCache.size > 500) planCache.clear();
  planCache.set(query, plan);
  return plan;
}

function computeSearchPlan(query: string): SearchPlan | null {
  const original = query
    .toLowerCase()
    .split(/[^\p{L}\p{N}+#]+/u)
    .filter((token) => token && !CONNECTOR_SET.has(stripAccents(token)));
  const tokens = original.map(stripAccents);

  const hits = new Map<number, Set<number>>();
  const functions = new Set<string>();
  const functionForms = new Map<string, string[]>();
  const residual: string[] = [];
  const seniority: string[] = [];

  for (let i = 0; i < tokens.length; ) {
    let best: Trigger | null = null;
    for (const trigger of TRIGGERS) {
      if (best && trigger.words.length <= best.words.length) continue;
      if (i + trigger.words.length > tokens.length) continue;
      if (trigger.words.every((word, k) => wordMatches(tokens[i + k], word))) best = trigger;
    }
    if (best) {
      if (!hits.has(best.family)) hits.set(best.family, new Set());
      hits.get(best.family)!.add(best.group);
      i += best.words.length;
      continue;
    }
    const fn = FUNCTION_WORDS.find((candidate) => candidate.words.some((word) => wordMatches(tokens[i], word)));
    if (fn) {
      functions.add(fn.id);
      functionForms.set(fn.id, FUNCTIONS_BY_ID.get(fn.id)!.forms.filter((form) => wordMatches(tokens[i], parseWords(form)[0])));
    } else if (SENIORITY_WORDS.has(tokens[i])) seniority.push(original[i]);
    else if (!isFillerWord(tokens[i])) residual.push(original[i]);
    i += 1;
  }

  // Only role words named the job: "desarrollador react" already hit the
  // technology, but "desarrollador" alone means its default family.
  const roleOnly: string[] = [];
  if (hits.size === 0) {
    for (const id of functions) {
      const family = FUNCTIONS_BY_ID.get(id)!.family;
      const index = family === undefined ? undefined : FAMILY_INDEX.get(family);
      if (index === undefined) roleOnly.push(id);
      else hits.set(index, new Set());
    }
  }
  // "Senior" says nothing once a job is named; alone it is the search.
  if (hits.size === 0 && roleOnly.length === 0) residual.push(...seniority);
  if (hits.size === 0 && roleOnly.length === 0 && residual.length === 0) return null;

  const strict = compileTitlePattern(Array.from(functions).flatMap((id) => FUNCTIONS_BY_ID.get(id)!.forms));
  const near = compileTitlePattern(
    Array.from(functions).flatMap((id) =>
      [id, ...(FUNCTIONS_BY_ID.get(id)!.near || [])].flatMap((nearId) => FUNCTIONS_BY_ID.get(nearId)?.forms || [])
    )
  );

  const families: SearchPlan["families"] = [];
  const exact: TitlePattern[] = [];
  const core: TitlePattern[] = [];
  for (const [f, groups] of hits) {
    const compiled = COMPILED_FAMILIES[f];
    if (!compiled.all || !compiled.core) continue;
    const separate = SEARCH_FAMILIES[f].separateGroups;
    const onlyNamedGroups = groups.size > 0 && (separate === "all" || (separate === "after-first" && !groups.has(0)));
    const named = onlyNamedGroups
      ? compileTitlePattern(Array.from(groups).flatMap((g) => SEARCH_FAMILIES[f].groups[g]))
      : null;
    families.push({
      id: SEARCH_FAMILIES[f].id,
      match: named ?? compiled.all,
      exclude: compiled.exclude,
      matchCompany: SEARCH_FAMILIES[f].matchCompany === true
    });
    // Rank 1 needs no test when everything the family matches is its own
    // vocabulary (no related terms, no employer match).
    if (!named && ((SEARCH_FAMILIES[f].related || []).length > 0 || SEARCH_FAMILIES[f].matchCompany)) core.push(compiled.core);
    // Two names of the same family in one query ("cuidadora adultos
    // mayores") rank first when the title has either of them.
    const groupPatterns = Array.from(groups)
      .map((g) => compiled.groups[g])
      .filter((pattern): pattern is TitlePattern => pattern !== null);
    exact.push(
      groupPatterns.length > 0
        ? matchOnly(groupPatterns.flatMap((p) => p.like))
        : compiled.core
    );
  }
  for (const id of roleOnly) {
    const match = compileTitlePattern(FUNCTIONS_BY_ID.get(id)!.forms)!;
    families.push({ id: `role:${id}`, match, exclude: null, matchCompany: false });
    exact.push(compileTitlePattern(functionForms.get(id)!) ?? match);
  }
  const roleNames = [...exact];
  if (strict && functions.has("assistant")) roleNames.push(strict);
  if (hits.size > 0) {
    if (strict) exact.push(strict);
    if (near) core.push(near);
  }

  const words = residual.map(residualWord);
  if (families.length === 0) {
    // Nothing but leftover words: titles that say all of them rank first,
    // then the ones where the employer or the place does.
    const inTitle = words.filter((word) => !word.isCity);
    exact.push(...inTitle.map((word) => matchOnly(word.like)));
  }
  const demote = hits.size === 1 ? COMPILED_FAMILIES[Array.from(hits.keys())[0]].demote : null;
  // One leftover word alone is matched as a word like any other; the phrase
  // only adds something when the employer's name spans several.
  const phraseWords = searchTitleText(query).trim().split(" ").filter((word) => word && !isFillerWord(word));
  const companyPhrase = residual.length > 0 && phraseWords.length > 1 ? companyPattern(phraseWords) : null;
  return { families, exact, core, roleNames, demote, residual: words, companyPhrase };
}

// ---- "Rol buscado" filter ----

// The dashboard's role checkboxes. jobMatchesRole() (job-filters.ts) trusts
// any word no other tracked role uses, so "Especialista en Marketing Digital"
// also took every "especialista" and every "digital". This keeps the exact
// names of the role; the SEO role pages stay on jobMatchesRole().
export interface RoleTitleFilter {
  match: TitlePattern[];
  exclude: TitlePattern[];
}

const roleFilterCache = new Map<string, RoleTitleFilter | null>();

/** Null when the role names no job family (the caller keeps its own matcher). */
export function roleTitleFilter(role: string): RoleTitleFilter | null {
  const cached = roleFilterCache.get(role);
  if (cached !== undefined) return cached;
  const plan = buildSearchPlan(role);
  let filter: RoleTitleFilter | null = null;
  if (plan && plan.families.length > 0 && plan.residual.length === 0) {
    filter = {
      match: [...plan.roleNames, ...plan.families.map((family) => family.match)],
      exclude: [...plan.families.flatMap((family) => family.exclude ?? []), ...(plan.demote ? [plan.demote] : [])]
    };
  }
  if (roleFilterCache.size > 500) roleFilterCache.clear();
  roleFilterCache.set(role, filter);
  return filter;
}

export function titleMatchesRoleFilter(filter: RoleTitleFilter, title: string | null | undefined): boolean {
  const normalized = searchTitleText(title);
  return (
    filter.match.every((pattern) => likeAny(normalized, pattern.like)) &&
    !filter.exclude.some((pattern) => likeAny(normalized, pattern.like))
  );
}

// ---- Evaluation (JS side; job-repository.ts emits the same in SQL) ----

const regexCache = new Map<string, RegExp>();
function regexMatches(text: string, pattern: string): boolean {
  let re = regexCache.get(pattern);
  if (!re) {
    re = new RegExp(pattern);
    if (regexCache.size > 1000) regexCache.clear();
    regexCache.set(pattern, re);
  }
  return re.test(text);
}

/** The prefilter: a superset of the titles the LIKE patterns can match. */
export function titlePassesPrefilter(title: string | null | undefined, pattern: TitlePattern): boolean {
  return (
    likeAny(prefilterText(title), pattern.stems) ||
    (pattern.shortWords !== null && regexMatches((title || "").toLowerCase(), pattern.shortWords))
  );
}

function textMatchesFamily(text: string | null | undefined, family: SearchPlan["families"][number]): boolean {
  if (!titlePassesPrefilter(text, family.match)) return false;
  const normalized = searchTitleText(text);
  return likeAny(normalized, family.match.like) && !(family.exclude && likeAny(normalized, family.exclude.like));
}

/**
 * Whether a posting satisfies the plan's family part (residual words are
 * checked by the caller): its title, or for industry families its employer.
 */
export function titleMatchesFamilies(
  plan: SearchPlan,
  title: string | null | undefined,
  company?: string | null
): boolean {
  return plan.families.every(
    (family) => textMatchesFamily(title, family) || (family.matchCompany && textMatchesFamily(company, family))
  );
}

/** 0 exact role, 1 same family, 2 related family. Only meaningful for titles that match the families. */
export function familyRank(plan: SearchPlan, title: string | null | undefined): 0 | 1 | 2 {
  const normalized = searchTitleText(title);
  if (plan.demote && likeAny(normalized, plan.demote.like)) return 2;
  if (plan.exact.every((pattern) => likeAny(normalized, pattern.like))) return 0;
  if (plan.core.every((pattern) => likeAny(normalized, pattern.like))) return 1;
  return 2;
}
