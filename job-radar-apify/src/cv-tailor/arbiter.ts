import type { Job } from "./schema.js";
import type { SourceLine } from "./source.js";
import { sameWord } from "./evidence.js";
import { contentWords, detectLanguage, norm } from "./text.js";

// La última palabra del informe. Un requisito que quedó en duda, o que se dio por
// cumplido con una sola lectura, se compara una vez más con el CV entero. El
// modelo dice qué línea lo prueba o qué palabras faltan; el código solo le cree
// lo que puede comprobar (la línea existe, los meses suman, el programa está).

export interface Doubt {
  id: string;
  term: string;
  kind?: string;
  /** Cómo quedó antes de esta lectura. */
  was: "covered" | "near" | "missing";
  /** Dos lecturas ya lo dieron por cumplido: solo se quita si se puede decir qué falta. */
  sure?: boolean;
}
export interface Ruling {
  id: string;
  state: "cumple" | "parte" | "falta";
  lines: number[];
  lacks: string;
}
export interface Settled {
  state: "covered" | "near" | "missing";
  lines: number[];
  note: string;
}

const HELPED = /^[^a-z0-9]*(?:apoy|ayud|colabor|asist[io]|observ|helped|assisted|supported|shadowed)/;
const STEPS: [RegExp, number][] = [[/\b(?:a1|a2|basic[oa]?|beginner)\b/, 1], [/\b(?:b1|intermedi[oa]|intermediate)\b/, 2], [/\b(?:b2)\b/, 3], [/\b(?:c1|c2|avanzad[oa]|advanced|fluid[oa]|fluent|nativ[oa]|native|bilingu\w+|expert[oa]?)\b/, 4]];
const step = (t: string) => Math.max(0, ...STEPS.filter(([re]) => re.test(norm(t))).map(([, n]) => n));
/** Siglas que otra palabra del CV ya prueba: tener PostgreSQL es tener SQL. */
const PROVES: Record<string, RegExp> = {
  sql: /\b(?:postgres\w*|mysql|mariadb|sql server|oracle)\b/, crm: /\b(?:salesforce|hubspot|zoho crm|pipedrive)\b/, llm: /\b(?:openai|gpt|claude|gemini|llama|mistral)\b/, kpi: /\bindicador\w*|\bmetric\w*/,
  ci: /\b(?:jenkins|github actions|gitlab ci)\b/, cd: /\b(?:jenkins|github actions|gitlab ci)\b/, api: /\bapis?\b|\brest\b/, bi: /\b(?:power bi|tableau|looker\w*)\b/
};

/** Las siglas y los programas que pide el punto y que el CV no nombra de ninguna forma. */
export function namesAbsent(term: string, lines: SourceLine[]): string[] {
  if (/ (?:o|u|or) |\/|similar/.test(norm(term))) return [];
  const all = norm(lines.map((l) => l.text).join("\n"));
  const names = term.match(/(?<![\p{L}\d])(?:\p{Lu}{2,6}s?|\p{Lu}\p{Ll}+\p{Lu}[\p{L}\d]*|\p{Lu}\p{Ll}+\.js|PL\/SQL)(?![\p{L}\d])/gu) ?? [];
  return [...new Set(names)].filter((n) => {
    const key = norm(n).replace(/s$/, "");
    return !new RegExp(`(?<![a-z0-9])${key.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}s?(?![a-z0-9])`).test(all) && !PROVES[key]?.test(all);
  });
}

/** Lo que separa un cargo de otro. «Virtual Assistant» no prueba «asistente ejecutivo». */
const POSTS: RegExp[] = [/\bejecutiv|\bexecutive/, /\bsupervis/, /\bcoordinad|\bcoordinator/, /\b(?:jef[ea]|gerent|manager|head)\b/, /\bdirector|\brector/, /\blider\b|\blead\b/, /\bresidente/, /\bsenior\b/, /\bchef\b/, /\bkey account/];
/**
 * El título del cargo prueba ese cargo, y nada más: ni otro cargo («Virtual Assistant» no es «executive assistant»)
 * ni una tarea que el título no nombra («técnico de mantenimiento» no es «mantenimiento preventivo»).
 */
export function onlyTitle(term: string, kind: string | undefined, cited: SourceLine[], heads: Set<number>, sameTongue: boolean): boolean {
  if (!cited.length || !cited.every((l) => heads.has(l.id)) || ["anos", "estudio", "licencia", "idioma", "condicion"].includes(kind ?? "")) return false;
  const own = norm(cited.map((l) => l.text).join("\n"));
  const asked = norm(term).replace(/\([^)]*\)/g, " ");
  if (POSTS.some((re) => re.test(asked) && !re.test(own))) return true;
  const words = contentWords(asked).filter((w) => !/^(?:realiza\w*|hacer|ejecuta\w*|gestion\w*|manej\w*|experiencia|experience|conocimientos?|labores|trabaj\w*|cargo|deseables?|nice|have)$/.test(w));
  return sameTongue && words.some((w) => !contentWords(own).some((x) => sameWord(w, x)));
}

/** Piden haber tenido un cargo («experiencia como asistente ejecutivo») y ningún cargo de la persona lo dice. */
export function otherPost(term: string, kind: string | undefined, titles: SourceLine[]): boolean {
  if (["anos", "estudio", "licencia", "idioma", "condicion"].includes(kind ?? "")) return false;
  const asked = norm(term).replace(/\([^)]*\)/g, " ").trim();
  // «Relación con gerentes» no es un cargo: tiene que ser lo que piden haber sido.
  const post = /^(?:deseable:? )?(?:(?:tener )?experiencia (?:como|de) |experience as |haber sido |ser )?(.+)$/.exec(asked)?.[1] ?? "";
  if (contentWords(post).length > 4 || !POSTS.some((re) => re.test(post)) || (post === asked && !POSTS.some((re) => re.test(post.split(/\s+/).slice(0, 2).join(" "))))) return false;
  const own = norm(titles.map((l) => l.text).join("\n"));
  return POSTS.some((re) => re.test(post) && !re.test(own));
}

/** Palabras que califican, no que nombran algo. */
const GRADES = /^\W*(?:buen[oa]?|excelente|solid[oa]s?|amplios?|good|strong|solid|excellent)\W*$/;

/** Lo que el modelo dice que falta solo se repite si de verdad la vacante lo dice y el CV no. */
export function trueLack(lacks: string, term: string, posting: string, lines: SourceLine[]): string {
  const said = lacks.trim().replace(/^[«"'“]+|[»"'”.]+$/g, "").replace(/^(?:de|del|en|con|para|of|in|with) /iu, "");
  const words = contentWords(said);
  if (!words.length || words.length > 5 || said.length > 50) return "";
  const from = contentWords(`${term}\n${posting}`);
  const own = contentWords(lines.map((l) => l.text).join("\n").replace(/(?<=\p{L})-(?=\p{L})/gu, " "));
  const sameTongue = (detectLanguage(posting) ?? "es") === (detectLanguage(lines.map((l) => l.text).join("\n")) ?? "es");
  // «No vi «gestionar» en tu CV» no le dice nada a nadie.
  if (GRADES.test(norm(said)) || /^(?:gestion(?:ar)?|manej(?:o|ar)|realizar|hacer|elaborar|brindar|prestar|apoyar|participar|garantizar|experiencia|conocimientos?|uso|usar|trabajos?|labores|actividades|tareas|funciones|procesos?)$/.test(norm(said))) return "";
  const absent = (w: string) => !own.some((x) => sameWord(w, x));
  if (!words.every((w) => from.some((x) => sameWord(w, x)))) return "";
  // «Informes»: que no diga «redes sociales» es otro renglón de la vacante, no lo que falta aquí.
  if (sameTongue && !words.some((w) => contentWords(term).some((x) => sameWord(w, x)))) return "";
  // En otro idioma, que la palabra no esté no dice nada, salvo que sea el nombre de un programa.
  return words.every(absent) && (sameTongue || /^\p{Lu}/u.test(said)) ? said : "";
}

/**
 * Una regla por dirección. Para dar algo por cumplido hace falta una línea que exista y que ninguna
 * comprobación dura lo niegue (años, nivel, ayudar, sigla ausente). Para ponerlo en duda, que la lectura
 * diga qué falta. Sin respuesta queda lo más prudente.
 */
export function rule(doubt: Doubt, said: Ruling | undefined, ctx: { lines: SourceLine[]; jobs: Job[]; posting: string; months: (jobs: Job[]) => number; study?: (term: string) => string }): Settled {
  const keep: Settled = { state: doubt.was === "covered" && !doubt.sure ? "near" : doubt.was, lines: [], note: "" };
  if (!said) return keep;
  const cited = said.lines.map((id) => ctx.lines.find((l) => l.id === id)).filter((l): l is SourceLine => l !== undefined);
  const lines = cited.map((l) => l.id);
  const lack = trueLack(said.lacks, doubt.term, ctx.posting, ctx.lines);
  const note = lack ? `No vi «${lack}» en tu CV.` : "";
  const asked = norm(doubt.term);
  // «Buen Excel» con Excel en el CV: «buen» no es algo que falte.
  const judged = said.state === "parte" && lines.length > 0 && GRADES.test(norm(said.lacks)) ? "cumple" : said.state;
  if (judged !== "cumple") {
    if (doubt.sure && (!lack || !lines.length)) return keep;
    if (said.state === "falta" && doubt.was !== "covered") return { state: doubt.was === "near" && lines.length ? "near" : "missing", lines, note };
    return { state: doubt.was === "missing" && !lines.length ? "missing" : "near", lines, note };
  }
  if (!cited.length || doubt.sure) return keep;
  const less = (why: string): Settled => ({ state: doubt.was === "missing" ? "missing" : "near", lines, note: why });
  const short = ctx.study?.(doubt.term);
  if (short) return less(short);
  const years = Number(/\b(\d{1,2})\s*\+?\s*(?:anos?|years?)\b/.exec(asked)?.[1] ?? 0);
  if (years) {
    const jobs = ctx.jobs.filter((j) => j.kind === "job" && [...j.head, ...j.body].some((id) => lines.includes(id)));
    const own = ctx.months(jobs);
    const claimed = cited.some((l) => [...norm(l.text).matchAll(/\b(\d{1,2}) (?:anos|years)\b(?! de edad)/g)].some((m) => Number(m[1]) >= years));
    if (!claimed && own + 2 < years * 12) return less(own ? `Tus trabajos en eso suman ${own >= 24 ? `${Math.floor(own / 12)} años` : `${own} meses`}.` : "");
  }
  if (step(asked) > Math.max(...cited.map((l) => step(l.text)))) return less("");
  if (/\b(?:vigente|al dia|up to date)\b/.test(asked) && !cited.some((l) => /\b(?:vigente|al dia|valid|current|up to date|rethus|tarjeta|matricula)\b/.test(norm(l.text)))) return less("No dice si sigue vigente.");
  if (cited.every((l) => HELPED.test(norm(l.text))) && !/\b(?:apoy|ayud|colabor|asist|support|assist|help)/.test(asked)) return less("Tu CV dice que ayudaste en eso; la vacante pide hacerlo.");
  const absent = namesAbsent(doubt.term, ctx.lines);
  if (absent.length) return less(`No vi ${absent.map((a) => `«${a}»`).join(" ni ")} en tu CV.`);
  return { state: "covered", lines, note: "" };
}

/** «La caja la cuadraba la administradora»: la caja la manejaba otra persona, así que esa línea no prueba «manejo de caja». */
export function byOther(term: string, lines: string[]): boolean {
  const words = contentWords(term);
  return lines.length > 0 && lines.every((l) => {
    const m = /\b(?:el|la|los|las) ([a-z]+) (?:l[oa]s? )[a-z]+(?:aba|ia|o|a) (?:el|la|mi|un|una) [a-z]+/.exec(norm(l));
    return Boolean(m) && words.some((w) => sameWord(w, m![1])) && !contentWords(norm(l).replace(m![0], " ")).some((x) => words.some((w) => sameWord(w, x)));
  });
}

/** Si en sus trabajos solo ayudó en eso, la lista de habilidades no lo vuelve una experiencia cumplida: se compara. */
export function onlyHelped(term: string, tasks: string[]): boolean {
  // «Manejo de tableros eléctricos»: lo que cuenta es «tableros eléctricos».
  const all = contentWords(term);
  const named = all.filter((w) => !/^(?:manej|realiz|gestion|ejecut|efectu|hac(?:er|e)|trabaj|conocimiento|experiencia|proceso|labor|actividad)/.test(w));
  const words = named.length ? named : all;
  const about = tasks.filter((l) => words.length > 0 && words.every((w) => contentWords(l).some((x) => sameWord(w, x))));
  return about.length > 0 && about.every((l) => /^[^a-z0-9]*(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(norm(l)));
}
