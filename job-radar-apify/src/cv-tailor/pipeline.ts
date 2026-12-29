import { keepLimit, withoutHalf } from "./limits.js";
import { carried, journey, type Trade } from "./portrait.js";
import { titleOver, ALSO, OFFERED, latest, sameDegree, casualJob, INTERN, COURSE, VAGUE, courseOf, listed, ownOpening, assemble, SKILL_PHRASE, capital, chooseHeadline, languageLabel, openingSentence, spanOf, splitSkills, type Heads, WEAK_TOOL } from "./assemble.js";
import { datesIn, mentions, supportedDate, standing, yearsInFigures } from "./checks.js";
import { checkClaim, lostFrequencies, lostNumbers, newWords, sameWord, unproven, type Claim } from "./evidence.js";
import { conjugate, firstAccent, presentAgain, habitNow, usedToDo, sameHabit, wasDoing, sameTense, asTold, unowned, verbal, englishNow, englishToday, englishPast, firstPerson, joinedVerbs, pastYear, plainer, plainVerbs, spell, isVerb, toNow, toPast, verbFor } from "./first-person.js";
import { type ModelClient, ModelFailure, type CallRecord } from "./model.js";
import { byOther, onlyHelped, onlyTitle, namesAbsent, rule, type Doubt, otherPost } from "./arbiter.js";
import { arbiterPrompt, bulletsPrompt, cleanPrompt, composePrompt, matchPrompt, focusPrompt, reportPrompt, repairPrompt, versionsPrompt, requirementsPrompt, structurePrompt, summaryPrompt, termCheckPrompt, termDoubtPrompt, verifyPrompt, type TermForJob } from "./prompts.js";
import type { Entry, Focus, Job, JobNeeds, Kind, Lang, Match, Sourced, Structure, TailoredCv } from "./schema.js";
import { shortened } from "./schema.js";
import { overclaims, unbacked, needsProof, namedIn, plainlySaid, whyNear, levelNote } from "./said.js";
import { HEADING } from "./headings.js";
import { alsoSaid, lapsed, leadsNobody, longName, unsupported, hardLacks, proves, sameTongue, trueNote, unheard } from "./honest.js";
import { announced, asTask, trueLevel, notASkill, rightWord, tradeOf, sound as heard, withoutPlace } from "./tidy.js";
import { chooseWording, goodProfile, lessMeddling, ownProfile, USED_TO, wellSaid } from "./own-words.js";
import { jobCity, readCv, readJob, type CvSource, type SourceLine } from "./source.js";
import { calm, contentWords, detectLanguage, norm, numbersIn, foreignLine, PLACES, similarity, withAccents } from "./text.js";

import { alternatives, isTrait, languageNeeds, phrasesOf, untold } from "./gaps.js";
import { halfMissing, lostActions, lostHelp, lostDetail, lostItems, misnamed, movedPace, rescaled, strangeVerb } from "./verbs.js";

// CV + vacante → CV adaptado, en pasos fijos y sin bucles abiertos:
//
//   leer la vacante ─┐
//   ordenar el CV ───┼→ comparar → comprobar términos → escribir cada trabajo
//   corregir líneas ─┘   (a la vez, cada uno aislado) → comprobar → corregir
//
// Por qué no inventa (ADR 0018): quien escribe un trabajo no ve los otros, ni
// la lista de habilidades, ni la vacante. Lo que la vacante aporta son solo
// términos ya comprobados contra una cita literal. Cargos, empresas, fechas,
// años, estudios, habilidades y encabezado los arma el código. Y cada palabra
// nueva necesita su prueba en el CV, o no sale.

export interface TailorOptions {
  /** Modelo que ordena, compara y escribe. */
  writer: string;
  /** Modelo que juzga si algo es cierto. */
  judge: string;
  /** Modelo que redacta viñetas y perfil; si falta, `writer`. */
  author?: string;
  /** Segundo juez, distinto: relee solo lo que va a salir. Lo que rechace vuelve al texto original. */
  second?: string;
  /** Otro modelo, que no escribió: repasa lo que se le dice a la persona contra su CV entero. */
  /** Tokens de razonamiento del juez; si falta, los que trae cada prompt. */
  think?: number;
  /** Rondas de corrección por texto (0 a 2). */
  maxRepairs?: number;
  /** Modelo que piensa el CV entero para la vacante (cv_compose); si falta, no se usa. */
  composer?: string;
  /** Hasta dónde llega: solo titular y perfil, también las tareas, o además un rótulo por tarea. */
  compose?: "profile" | "whole" | "labels";
  /** Milisegundos tras los que no se empieza otra ronda de arreglos. */
  softMs?: number;
  /** A partir de aquí no se espera a nadie: lo que falte por escribir o comprobar queda con las palabras de la persona. */
  hardMs?: number;
  /** La vacante, si ya se leyó mientras la persona buscaba su CV. */
  needs?: Promise<JobNeeds | null>;
  lang?: Lang;
  now?: Date;
  onEvent?: (event: TailorEvent) => void;
}

export interface Term {
  term: string;
  kind: Kind;
  must: boolean;
  src: number[];
  quote: string;
  /** La persona solo dijo tenerlo en un nivel básico: vale, pero no se anuncia. */
  modest?: boolean;
}

/** De dónde salió cada texto del CV nuevo: las líneas originales, tal cual. */
export interface Trace {
  id: string;
  text: string;
  from: { line: number; text: string }[];
  terms: string[];
  /** «original»: no se pudo mejorar sin arriesgar la verdad y quedó el texto de la persona. */
  how: "adapted" | "original" | "computed";
}

export type TailorEvent =
  | { type: "job"; title: string; company: string; needs: { term: string; must: boolean }[] }
  | { type: "cv"; name: string; lines: { id: number; text: string }[]; jobs: { role: string; company: string; lines: number[] }[]; education: number; removed: string[] }
  | { type: "match"; final?: boolean; fit: Fit; covered: { term: string; quote: string; line: number }[]; near: { term: string; quote: string; note?: string }[]; missing: string[]; confirm: string[] }
  | { type: "writing"; job: number; role: string; company: string }
  | { type: "caught"; text: string; problem: string }
  | { type: "bullets"; job: number; role: string; company: string; bullets: Trace[] }
  | { type: "summary"; headline: string; sentences: Trace[] }
  | { type: "checked"; texts: number; fixed: number; kept: number };

export type Fit = "yes" | "partial" | "no";

export interface TailorResult {
  cv: TailoredCv;
  fit: Fit;
  fitReason: string;
  covered: Term[];
  /** Tiene una parte o un nivel menor: se le explica a la persona, no se escribe. */
  near: { term: string; must: boolean; quote: string; note?: string }[];
  /** Lo que la vacante pide y no vimos en el CV. Nunca se escribe. */
  missing: { term: string; must: boolean }[];
  /** Horarios, ciudad, cualidades: solo la persona sabe si los cumple. */
  confirm: string[];
  trace: Trace[];
  /** Textos que el verificador frenó antes de salir. */
  caught: { text: string; problem: string }[];
  fallbacks: { id: string; action: "original" | "removed"; reason: string }[];
  /** Lo que la vacante pide y ninguna lectura comparó con el CV: se dice así, sin inventar una respuesta. */
  unread: string[];
  leftOut: string[];
  removedFromCv: string[];
  job: { title: string; company: string };
  calls: CallRecord[];
}

/** El idioma de la vacante. */
export function targetLanguage(jobText: string, cvText: string): Lang {
  return detectLanguage(jobText) ?? detectLanguage(cvText) ?? "es";
}

const UNREAD = "No alcanzó a comprobarse a tiempo.";
const CURRENT = /\b(actual\w*|presente?|hoy|a la fecha|la fecha|to date|till now|current\w*|today|now|vigente|sigo|en curso)\b/;

/** Una respuesta que no se deja leer no puede dejar a la persona sin su CV: esa parte sigue con lo que ya había. El tope de gasto o el proveedor caído sí paran. */
export const orElse = <T>(work: Promise<T>, otherwise: T): Promise<T> => work.catch((e: unknown) => {
  if (e instanceof ModelFailure && e.code === "invalid_output") return otherwise;
  throw e;
});

/** Lo que pide la vacante, tal como lo dice el modelo. No depende del CV: se puede pedir antes. */
export function askNeeds(raw: { title: string; text: string }, client: ModelClient, model: string): Promise<JobNeeds> {
  const job = readJob(raw);
  return client.complete(requirementsPrompt(job, detectLanguage(job.text) ?? "es"), model, (d) => (d.requirements.length ? [] : ["requirements"]));
}

export async function tailorCv(input: { cv: string; job: { title: string; text: string } }, client: ModelClient, options: TailorOptions): Promise<TailorResult> {
  const emit = options.onEvent ?? (() => undefined);
  const now = options.now ?? new Date();
  if (options.think !== undefined) client.judgeThink = options.think;
  const author = options.author ?? options.writer;
  const rounds = Math.min(options.maxRepairs ?? 2, 2);
  // La persona está esperando: pasado este tiempo no se empieza otra ronda de arreglos, se cierra con lo ya comprobado.
  const began = Date.now();
  /** Lo que tarde más de la cuenta se queda sin usar. Un texto sin comprobar nunca sale: vuelve la línea original. */
  const inTime = <T>(work: Promise<T>, otherwise: T, more = 0): Promise<T> => {
    work.catch(() => undefined);
    let timer: ReturnType<typeof setTimeout> | undefined;
    const limit = new Promise<T>((resolve) => { timer = setTimeout(() => resolve(otherwise), Math.max(0, (options.hardMs ?? 53_000) + more - (Date.now() - began))); });
    return Promise.race([orElse(work, otherwise), limit]).finally(() => clearTimeout(timer));
  };
  const late = (more = 0) => Date.now() - began > (options.softMs ?? (options.composer ? 26_000 : 32_000)) + more;
  const source = readCv(input.cv);
  const job = readJob(input.job);
  if (!source.lines.length) throw new ModelFailure("invalid_output", "cv_vacio");
  const cvLang = detectLanguage(source.lines.map((l) => l.text).join("\n")) ?? "es";
  const lang = options.lang ?? targetLanguage(job.text, source.lines.map((l) => l.text).join("\n"));
  const translate = cvLang !== lang || source.lines.some((l) => foreignLine(l.text, lang));

  // 1. Leer. Tres lecturas que no dependen una de otra.
  const cleaning = cleanLines(source.lines, lang, translate, client, options.writer, (options.hardMs ?? 53_000) / 2);
  cleaning.catch(() => undefined);
  const needing = (options.needs ?? Promise.resolve(null)).catch(() => null).then((n) => n ?? askNeeds(input.job, client, options.writer)).then((n) => {
      const settled = settleNeeds(n, job);
      emit({ type: "job", title: settled.title, company: settled.company, needs: pointsOf(settled).map((x) => ({ term: x.ask, must: x.must })) });
      return settled;
    });
  needing.catch(() => undefined);
  const structure = await readStructure(source, lang, client, options.writer).then((s) => {
      const settled = settleStructure(s, source);
      emit({
        type: "cv", name: source.name, lines: source.lines, education: settled.education.length + settled.credentials.length, removed: source.removed,
        jobs: settled.jobs.map((j) => ({ role: j.role, company: j.company, lines: [...j.head, ...j.body] }))
      });
      return settled;
    });
  const line = new Map(source.lines.map((l) => [l.id, l.text]));
  // Comparar no espera a la ortografía: las dos cosas van a la vez.
  let clean = new Map<number, string>();
  const both = (ids: number[]) => ids.map((id) => `${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`).join("\n");
  const shown = (ids: number[]) => ids.map((id) => ({ id, text: line.get(id) ?? "" }));
  const cite = (ids: number[]) => ids.map((id) => ({ line: id, text: line.get(id) ?? "" }));
  const tidy = (ids: number[]) => ids.map((id) => ({ id, text: clean.get(id) ?? line.get(id) ?? "" }));

  const posting = `${job.title}\n${job.text}`;
  // Sin esto el modelo suma mal: cada trabajo va con sus meses contados por el código.
  const timed = structure.jobs.map((j) => `- ${j.role}, ${j.company}: ${j.start && j.end ? `${monthsIn([j], now)} meses` : "sin fechas"} [${[...j.head, ...j.body].map((n) => `L${n}`).join(", ")}]`).join("\n");
  // «Usaba arnés, tengo el curso de alturas vencido»: el curso ya sale en su sección; en la tarea queda la tarea.
  const onlyTask = (tidied: Map<number, string>) => {
    const out = new Map(tidied);
    // «Learning Next.js in my free time» traducido como «Aprendí Next.js»: todavía lo está aprendiendo, y de aquí salen todas las formas de esa línea.
    if (lang === "es") for (const l of source.lines) if (/^[^\p{L}]*(?:learning|aprendiendo) /iu.test(l.text)) out.set(l.id, (out.get(l.id) ?? l.text).replace(/^([^\p{L}]*)(?:aprend[íi](?: a usar)?|aprendo) /iu, "$1Aprendiendo "));
    // «Type receipts» es digitarlos; «escribir recibos» suena a hacerlos.
    if (lang === "es") for (const l of source.lines) if (/^[^\p{L}]*typ(?:e|ed|ing) /iu.test(l.text)) out.set(l.id, (out.get(l.id) ?? l.text).replace(/^([^\p{L}]*)Escrib(ía|í|o) /iu, (_, a: string, end: string) => `${a}Digit${({ "í": "é", "o": "o", "ía": "aba" } as Record<string, string>)[end.toLowerCase()]} `));
    // En Colombia, quien terminó el colegio es bachiller: si no, «diploma de escuela secundaria» parece otro estudio.
    if (lang === "es") for (const l of source.lines) if (/\bhigh school diploma\b/.test(norm(l.text))) out.set(l.id, (out.get(l.id) ?? l.text).replace(/^([^\p{L}]*)(?:diploma|t[ií]tulo|certificado)(?: (?:de|en|del))?(?: la)?(?: escuela| educaci[óo]n)? (?:secundaria|preparatoria|bachillerato|media)(?=,|$)/iu, "$1Bachiller"));
    for (const c of structure.credentials) for (const id of c.src) {
      const task = /^(.{8,}?), (?:y )?(?:tengo|i have) (?:el |un |the |an? )?(?:curso|certific|course).*$/iu.exec(out.get(id) ?? line.get(id) ?? "")?.[1];
      if (task && structure.jobs.some((j) => j.body.includes(id))) out.set(id, task);
    }
    return out;
  };
  /** Los términos comprobados que se pueden escribir. Se saben después de comparar; el CV pensado entero no los espera. */
  let usable: Term[] = [];
  const caught: TailorResult["caught"] = [];
  const fallbacks: TailorResult["fallbacks"] = [];
  const stop = (text: string, problem: string) => {
    caught.push({ text, problem });
    emit({ type: "caught", text, problem });
  };
  const revoked = new Set<string>();
  /** Lo que suena mal en una traducción, salvo que su línea ya lo diga así: «de extremo a extremo», «pruebas funcionales y pruebas de carga». Rechazarla solo gasta el tiempo para volver a la misma línea. */
  const rude = (text: string, src: number[]): string => {
    const why = clumsy(text, lang);
    return why && cvLang !== lang && src.some((id) => { const own = clean.get(id); return own && !foreignLine(own, lang) && clumsy(trim(own), lang).slice(0, 12) === why.slice(0, 12); }) ? "" : why;
  };
  type Pending = Claim & { words: string[] };
  type Verdict = { words: { id: string; word: string; quote: string }[]; bad: { id: string; fragment: string; problem: string }[] };
  /** La segunda lectura, la que decide qué sale. Empieza apenas hay un texto que ya pasó el código: así no se espera por ella al final. */
  const readings = new Map<string, { id: string; answer: Promise<Verdict> }>();
  const unread = (id: string): Verdict => ({ words: [], bad: [{ id, fragment: "", problem: UNREAD }] });
  /** Líneas cuya traducción alguien objetó y no se pudo corregir: no van en el CV y la persona lo sabe. */
  const refused = new Set<number>();
  const strict = (list: Pending[], given: SourceLine[], header: string) => {
    const key = (c: Pending) => `${header}\n${c.src.join()}\n${c.text}`;
    const fresh = list.filter((c) => !readings.has(key(c)));
    for (let i = 0; i < fresh.length; i += 2) {
      const part = fresh.slice(i, i + 2);
      const answer = client.complete({ ...verifyPrompt(given, part, header), think: 400 }, options.second ?? options.judge);
      answer.catch(() => undefined);
      for (const c of part) readings.set(key(c), { id: c.id, answer });
    }
    return Promise.all(list.map(async (c) => {
      const { id, answer } = readings.get(key(c))!;
      const v = await inTime(answer, unread(id));
      return { words: v.words.filter((w) => w.id === id), bad: v.bad.filter((b) => b.id === id) };
    }));
  };

  /** Comprueba textos: primero el código, luego el verificador. Devuelve los que pasan y los que no. */
  const judge = async (claims: Claim[], evidence: (ids: number[]) => string, given: SourceLine[], terms: TermForJob[], header: string, last = false) => {
    const pass: Claim[] = [];
    const wrong: (Claim & { problems: string[] })[] = [];
    const pending: Pending[] = [];
    for (const c of claims) {
      const own = terms.filter((t) => t.src.some((id) => c.src.includes(id))).map((t) => t.term);
      const { facts, words } = checkClaim(c, evidence(c.src), own, evidence(given.map((l) => l.id)));
      const verb = translate ? null : strangeVerb(c.text, [evidence(c.src), ...own].join("\n"));
      const scale = rescaled(c.text, evidence(c.src));
      const pace = movedPace(c.text, evidence(c.src));
      const tie = translate ? "" : tied(c.text, evidence(c.src));
      if (tie) facts.push({ id: c.id, kind: "fact", code: "joined", message: `La línea nombra esas cosas en una lista, aparte: no dice «${tie}». Déjalas separadas con comas e «y».` });
      const other = misnamed(c.text, evidence(c.src));
      if (other) facts.push({ id: c.id, kind: "fact", code: "verb", message: `«${other}» es otra cosa. Usa el nombre que trae la línea.` });
      const aided = lostHelp(c.text, evidence(c.src).split("\n"));
      const other_ = c.src.map((id) => lostOther(c.text, evidence([id]))).find(Boolean);
      if (other_ && !translate && !/^v?s/.test(c.id)) facts.push({ id: c.id, kind: "fact", code: "verb", message: `Falta decir lo que hizo la otra persona («${other_}»). Sin eso parece que todo lo hizo quien escribe.` });
      if (aided) facts.push({ id: c.id, kind: "fact", code: "verb", message: `La línea dice que ayudó («${aided}»). Dilo así, sin quedarse con el trabajo del otro.` });
      if (pace) facts.push({ id: c.id, kind: "fact", code: "scale", message: pace });
      if (scale) facts.push({ id: c.id, kind: "fact", code: "scale", message: scale });
      if (verb) facts.push({ id: c.id, kind: "fact", code: "verb", message: `«${verb}» es otra acción. Usa el verbo de la línea o uno que diga exactamente lo mismo.` });
      if (!/^v?s/.test(c.id) && c.src.length > 1 && fused(c.text, c.src.map((id) => evidence([id])))) facts.push({ id: c.id, kind: "fact", code: "joined", message: "Une dos hechos distintos como si fueran uno. Cuéntalos por separado, o únelos con «y»." });
      if (facts.length) wrong.push({ ...c, problems: facts.map((f) => f.message) });
      // Copia fiel de su línea: no hay nada que juzgar.
      else if (!words.length && norm(evidence(c.src)).includes(norm(c.text).replace(/\.$/, ""))) pass.push(c);
      else pending.push({ ...c, words });
    }
    if (pending.length) {
      // La segunda lectura piensa antes de responder. Se pide ya, aunque se use al final; las otras formas de decir algo, solo si se eligen.
      const second = last || (options.second && !pending[0].id.startsWith("v")) ? strict(pending, given, header) : null;
      second?.catch(() => undefined);
      const verdicts = last ? await second! : await inTime(client.complete(verifyPrompt(given, pending, header), options.judge).then((v) => pending.map((c): Verdict => ({ words: v.words.filter((w) => w.id === c.id), bad: v.bad.filter((b) => b.id === c.id) }))), pending.map((c) => unread(c.id)));
      for (const [at, c] of pending.entries()) {
        const answers = [verdicts[at]];
        const own = terms.filter((t) => t.src.some((id) => c.src.includes(id)));
        const flagged = answers.flatMap((v) => v.bad);
        // Si un juez duda de un término en un texto, el término sale de todo el CV: no puede ser falso aquí y cierto allá.
        for (const t of own) if (!c.id.startsWith("v") && flagged.some((b) => b.fragment && contentWords(b.fragment).length <= contentWords(t.term).length + 3 && mentions(b.fragment, t.term))) revoked.add(t.term);
        const problems = [
          ...new Set([
            ...answers.flatMap((v) => unproven(last ? c.words.filter((w) => !norm(c.text).startsWith(w)) : c.words, v.words, evidence(c.src))).map((w) => `«${w}» no está en las líneas citadas.`),
            ...flagged.map((b) => (b.fragment ? `«${b.fragment}»: ${b.problem}` : b.problem))
          ])
        ];
        if (problems.length) wrong.push({ ...c, problems });
        else pass.push(c);
      }
    }
    for (const w of wrong) if (!w.id.startsWith("v")) stop(w.text, w.problems[0]);
    const order = new Map(claims.map((c, i) => [c.id, i]));
    return { pass: pass.sort((a, b) => order.get(a.id)! - order.get(b.id)!), wrong };
  };

  /** El tiempo verbal de cada tarea: lo que sigue haciendo va en presente y lo que ya terminó, en pasado. */
  const tense = (e: Job, src: number[], first: string): string => {
    /** Su línea está en presente («Coordino…») y no habla de un año pasado: lo sigue haciendo. */
    const ongoing = () => e.end === "actual" && src.length > 0 && src.every((id) => {
      const own = trim(clean.get(id) ?? line.get(id) ?? "");
      return (toPast(own) !== own || joinedVerbs(own)) && pastYear(own, now.getFullYear()) === own;
    });
    const lines = (list: number[]) => list.map((id) => norm(clean.get(id) ?? line.get(id) ?? "").replace(/^[^a-z0-9]+/, ""));
    /** «Control de la cadena de frío» en el trabajo de hoy: una tarea que sigue haciendo. */
    const habit = () => e.end === "actual" && src.length > 0 && lines(src).every((t) => /^(?:control|manejo|programacion|atencion|lectura|interpretacion|revision|inspeccion|organizacion|archivo|facturacion|administracion|actualizacion|monitoreo|alistamiento|coordinacion|elaboracion|preparacion|seguimiento|recepcion|liquidacion|causacion|conciliaci\w+|digitacion|registro|supervision|diagnostico|cobro|toma|pruebas|validacion|cierre|curaciones|notas|limpieza|aseo|mantenimiento)\b/.test(t) && !/\b(?:19|20)\d\d\b/.test(t));
    /** «Dirección de la torre» y, debajo, «Entrega 3 semanas antes»: esa obra ya se entregó. */
    const handed = () => e.end === "actual" && lines(src).some((t) => /^(?:direccion|construccion|diseno|coordinacion|implementacion) /.test(t)) && lines(e.body).some((t) => /^entrega\b.*\b(?:antes|a tiempo|plazo|dentro)\b/.test(t));
    const said = answered(handed() ? toPast(first) : habit() ? toNow(first) : first, lines(src).join("\n"));
    return Boolean(e.end) && e.end !== "actual" ? toPast(said) : ongoing() ? toNow(said) : said;
  };

  // Pensar el CV entero es la respuesta más larga. Solo necesita la vacante y el CV, así que se pide ya, sin esperar a la lista de requisitos ni a la comparación.
  const planning = options.composer
    ? cleaning.then(async (tidied) => {
        const own = (clean = onlyTask(tidied));
        const ask = (only?: "top" | { role: string; lines: number[] }) => client.complete(composePrompt({ posting, jobs: timed, lines: source.lines.map((l) => ({ ...l, text: own.get(l.id) ?? l.text })), lang, only }), options.composer!);
        // Arriba por un lado y cada trabajo por el suyo, todo a la vez. Si una parte falla o se demora, las demás sirven igual.
        const none = { headline: [], profile: [], bullets: [] };
        const piece = (p: ReturnType<typeof ask>) => inTime(p.catch(() => none), none);
        const works = structure.jobs.filter((j) => j.body.length).map((j) => piece(ask({ role: j.role, lines: j.body })).then((p) => p.bullets.filter((b) => b.src.every((id) => j.body.includes(id)))));
        return { top: piece(ask("top")), works };
      })
    : null;
  planning?.catch(() => undefined);
  /** El CV pensado entero desde lo que pide la vacante. Cada frase pasa por las mismas dos revisiones; lo que no pase se queda como lo escribió el paso de siempre. */
  const composing = (async () => {
    if (!planning) return null;
    const plan = await planning;
    if (!plan) return null;
    const inJobs = new Set(structure.jobs.flatMap((j) => j.body));
    const known = (src: number[]) => [...new Set(src)].filter((id) => line.has(id));
    const jobOf = (src: number[]) => structure.jobs.findIndex((j) => src.length > 0 && src.every((id) => j.body.includes(id)));
    const say = (whole: string, src: number[]) => whole.split(/(?<=[a-záéíóú)%\d]\.) (?=\p{Lu})/u).map((t) => sayOne(t, src)).join(" ");
    const sayOne = (t: string, src: number[]) => {
      const e = structure.jobs[jobOf(src.filter((id) => inJobs.has(id)))];
      const ended = Boolean(e?.end) && e.end !== "actual";
      const told = (x: string) => (e ? asTold(x, src.map((id) => clean.get(id) ?? line.get(id) ?? ""), ended, lang) : x);
      if (lang !== "es") return told(ended ? englishPast(plainVerbs(t)) : plainVerbs(t));
      const role = /^(?:director|directora|jurado|monitor|monitora|lider|representante|miembro) (?:de|del|en) /i.test(norm(t));
      const mine = role ? verbFor(t, !ended) : firstPerson(spell(t), e?.end === "actual");
      const own = src.length === 1 ? pastYear(mine, now.getFullYear()) : mine;
      // «Mejor vendedora en junio de 2024» no es «Soy la mejor vendedora».
      const then = src.some((id) => /\b(?:19|20)\d\d\b/.test(line.get(id) ?? "")) ? own.replace(/(?<=^|[.,] )(s)oy (?=(?:el|la) mejor )/iu, (_, s: string) => (s === "S" ? "Fui " : "fui ")) : own;
      return told(plainer(verbal(e ? tense(e, src.filter((id) => e.body.includes(id)), then) : then, !ended)));
    };
    /** Cada frase del perfil habla de un solo trabajo, el que sea: así se sabe dónde y cuándo pasó. */
    // Copiar la lista de habilidades («amable y rápida con las cuentas, Excel básico») no presenta a nadie; ya sale en su sección.
    const listed_ = (c: Claim) => c.src.every((id) => structure.skills.includes(id)) || /^[^.,;:]{3,40}: /.test(c.text) || /\b(?:19|20)\d\d ?[-–a] ?(?:19|20)\d\d\b/.test(c.text);
    // Con líneas de un trabajo, las de «Habilidades» no prueban que ahí usara ese programa.
    const grounded = (src: number[]) => { const own = known(src).filter((id) => inJobs.has(id)); return own.length ? own : known(src); };
    const twoJobs = (c: Claim) => c.src.some((id) => inJobs.has(id)) && jobOf(c.src.filter((id) => inJobs.has(id))) < 0;
    const homed = (list: Claim[]) => ({ one: list.filter((c) => !twoJobs(c)), two: list.filter(twoJobs).map((c) => ({ ...c, problems: ["Une hechos de dos trabajos distintos. Escribe una frase por trabajo, con las líneas de ese trabajo en src."] })) });
    const read = async (claims: Claim[]) => (claims.length ? judge(claims, both, shown(known(claims.flatMap((c) => c.src))), [], "", true) : { pass: [], wrong: [] });
    const profile = async () => {
      const claims = (await plan.top).profile.map((s, i): Claim => ({ id: `vs${i}`, text: say(s.text, known(s.src)), src: grounded(s.src) })).filter((c) => c.src.length && c.text.length <= 260 && !untidy(c.text, lang));
      const { one, two } = homed(claims.filter((c) => !foreignLine(c.text, lang) && !listed_(c)));
      // «En 2022 llevé productos refrigerados»: sin el año, parece que lo hizo siempre.
      const dateless = (c: Claim) => [...new Set(c.src.flatMap((id) => { const own = line.get(id) ?? ""; const words = contentWords(own); return words.filter((w) => contentWords(c.text).some((x) => sameWord(w, x))).length * 2 >= words.length ? lostFrequencies(c.text, own).filter((x) => /(?:19|20)\d\d/.test(x)) : []; }))];
      const { pass, wrong: failed } = await read(one.filter((c) => !dateless(c).length));
      const wrong = [...failed, ...two, ...one.filter((c) => dateless(c).length).map((c) => ({ ...c, problems: [`Se perdió «${dateless(c).join("», «")}»: dilo.`] }))];
      if (!wrong.length || late()) return pass;
      const fix = await inTime(client.complete(repairPrompt({ lines: shown(known(wrong.flatMap((w) => w.src))), wrong, missing: [], terms: [], lang, kind: "summary" }), options.composer!), { bullets: [] as Sourced[] }).catch(() => ({ bullets: [] as Sourced[] }));
      const again = await read(homed(fix.bullets.map((s, i): Claim => ({ id: `vs${i + 5}`, text: say(s.text, known(s.src)), src: grounded(s.src) })).filter((c) => c.src.length && !foreignLine(c.text, lang) && !listed_(c) && !untidy(c.text, lang))).one);
      return [...pass, ...again.pass];
    };
    const tasks = async () => {
      if (options.compose === "profile") return [];
      // Cada trabajo se revisa apenas llega, sin esperar a los otros.
      return (await Promise.all(plan.works.map(async (w, j) => tasksOf(await w, j * 100)))).flat();
    };
    const tasksOf = async (written: Awaited<(typeof plan.works)[number]>, from: number) => {
      const all = written.map((b, n) => [b, from + n] as const).map(([b, i]) => ({ claim: { id: `vb${i}`, text: say(cvLang !== lang && lang === "es" ? ungerund(capital(trim(b.text))) : capital(trim(b.text)), known(b.src)), src: known(b.src) } as Claim, label: b.label, job: jobOf(known(b.src)) })).filter((b) => b.job >= 0 && !rude(b.claim.text, b.claim.src));
      const passed = new Set((await Promise.all(structure.jobs.map((_, j) => read(all.filter((b) => b.job === j).map((b) => b.claim))))).flatMap((r) => r.pass.map((p) => p.id)));
      // Ni una cifra, una frecuencia, un nombre o una acción de menos: si algo se perdió, queda la versión de siempre.
      const whole = (c: Claim) => c.src.every((id) => { const own = clean.get(id) ?? line.get(id) ?? ""; return !lostNumbers(c.text, line.get(id) ?? "").length && !lostFrequencies(c.text, own).length && (translate || (!lostActions(c.text, own).length && !lostItems(c.text, own).length)); });
      return all.filter((b) => passed.has(b.claim.id) && whole(b.claim) && !twoTimes(b.claim.src.map((id) => clean.get(id) ?? line.get(id) ?? ""), lang) && !(b.claim.src.length > 1 && mixedTimes(b.claim.text, lang)));
    };
    /** Un tema suelto («Gestión de agenda») necesita la misma prueba que una habilidad. */
    const topic = async (text: string, src: number[], i: number) => {
      const from = known(src).slice(0, 3);
      if (!text || !from.length || text.length > 45) return "";
      const own = both(from);
      if (misnamed(text, own) || unbacked(text, shown(from)) || overclaims(text, shown(from))) return "";
      // «Control de inventario» de quien contaba lo que quedaba en la nevera, «Excel intermedio»: arriba prometen más de lo que hay, o no dicen un oficio.
      if (i < 10 && ((/^control de /.test(norm(text)) && !/\bcontrol/.test(norm(own))) || /\b(?:basic[oa]?|intermedi[oa]|intermediate|avanzad[oa]|advanced)$/.test(norm(text)))) return "";
      if (from.some((id) => HELPING.test(norm(line.get(id) ?? "")))) return "";
      // «Lean Construction» de quien solo dice Last Planner: el nombre propio de un método que el CV no nombra no va arriba.
      if (i < 10 && coined(text, posting) && !contentWords(text).some((w) => contentWords(own).some((x) => sameWord(w, x)))) return "";
      // «Parrilla» de quien la cubría cuando faltaba el compañero, «Cadena de frío» por un solo año: en el titular promete más de lo que hay.
      if (i < 10 && from.every((id) => OCCASIONAL.test(norm(line.get(id) ?? "")))) return "";
      if (contentWords(text).every((w) => contentWords(own).some((x) => sameWord(w, x)))) return text;
      // «Dashboards» de quien solo anota Looker Studio en su lista: arriba va lo que contó en un trabajo.
      if (i < 10 && !from.some((id) => structure.jobs.some((j) => j.body.includes(id)))) return "";
      const words = newWords(text, own);
      const [v] = await strict([{ id: `t9${i}`, text: capital(text), src: from, words }], shown(from), "Habilidades: ¿estas líneas muestran que la persona ya hace esto, completo y sin exagerar?");
      return v.bad.length || unproven(words, v.words, own).length ? "" : text;
    };
    const planned = Promise.all(plan.works).then((all) => all.flatMap((list, j) => list.map((b, n) => ({ ...b, at: j * 100 + n }))));
    const isCopied = (bullets: Awaited<typeof planned>) => bullets.length > 0 && bullets.reduce((sum, b) => sum + Math.max(0, ...known(b.src).map((id) => similarity(b.text, line.get(id) ?? ""))), 0) / bullets.length > 0.75;
    const [sentences, written, topics, labels] = await Promise.all([
      profile(), tasks(),
      plan.top.then((top) => Promise.all(top.headline.slice(0, 3).map((h, i) => topic(capital(trim(h.text).replace(/^(?:realizar|hacer|gestionar|elaborar|manejar|perform|manage) (?:(?:el|la|los|las|the) )?/i, "").replace(/^\p{Lu}\p{Ll}+ \p{Lu}\p{Ll}+$/u, (x) => (posting.includes(x.toLowerCase()) ? x.toLowerCase() : x))), h.src, i).then((text) => ({ text, src: known(h.src) }))))),
      // Si casi todo quedó con las palabras de la persona, cada tarea puede decir qué necesidad de la vacante prueba.
      planned.then((bullets) => Promise.all(bullets.map(async (b) => ({ ...b, named: options.compose === "labels" || isCopied(bullets) ? await topic(capital(trim(b.label)), b.src, 10 + b.at) : "" }))))
    ]);
    return { sentences, topics: topics.filter((t) => t.text), named: labels.flatMap((b) => (b.named ? [{ src: known(b.src), label: b.named }] : [])), written: written.map((w) => ({ ...w, label: labels.find((b) => b.at === Number(w.claim.id.slice(2)))?.named ?? "" })) };
  })().catch(() => null);

  const needs = await needing;

  // 2. Comparar y comprobar cada término contra su cita.
  const jobsText = structure.jobs.map((j) => `- ${j.role}, ${j.company} (${[j.start, j.end].filter(Boolean).join(" a ")}) [${[...j.head, ...j.body].map((n) => `L${n}`).join(", ")}]`).join("\n");
  const naming = translate ? translateNames(structure, lang, client, options.writer, cvLang === lang) : Promise.resolve(structure);
  const points = pointsOf(needs);
  // Lo que se le cuenta a la persona se lee aparte y en grupos pequeños, mientras se comprueban los términos.
  const all = needs.requirements.map((_, i) => i);
  const telling = Promise.all(groupsOf(points, 5).map((x) => client.complete(reportPrompt(x, posting, source.lines, timed), options.judge).catch(() => ({ points: [] })))).then((all) => all.flatMap((t) => t.points));
  telling.catch(() => undefined);
  // La tercera lectura tampoco espera a las otras dos: mira todos los puntos, y al final decide solo los que quedaron en duda.
  const asked = points.map((p, i) => ({ id: `q${i}`, ask: p.ask, kind: p.kind })).filter((p) => p.kind !== "condicion");
  const arbitrating = Promise.all(groupsOf(asked, 5).map((x) => client.complete(arbiterPrompt(x, posting, source.lines, timed), options.second ?? options.judge).then((r) => r.results, () => []))).then((all) => all.flat());
  const [match, focus, heads] = await Promise.all([
    // Con muchos requisitos, en partes y a la vez: es la respuesta más larga y todo lo demás la espera.
    Promise.all((all.length > 7 ? groupsOf(all, 7) : [all]).map((only) => client.complete(matchPrompt(needs, source.lines, jobsText, only), options.writer, (d) => (d.matches.length || !only.length ? [] : ["matches"])))).then((parts): Match => ({
      // El oficio lo dice la mayoría; si no se ponen de acuerdo, «cercano», salvo que el CV traiga ese mismo cargo.
      trade: parts.every((p) => p.trade === parts[0].trade) ? parts[0].trade : parts.some((p) => p.trade === "mismo") && structure.jobs.some((j) => contentWords(j.role).length > 0 && sameTradeAs(job.title, j.role) && sameTradeAs(j.role, job.title)) ? "mismo" : "cercano",
      matches: parts.flatMap((p) => p.matches)
    })),
    // Solo elige el orden: si falla, queda el de siempre.
    client.complete(focusPrompt(needs, posting, source.lines), options.writer).catch((): Focus => ({ lines: [], cards: [] })),
    Promise.all([naming, cleaning]).then(([named, tidied]) => {
      clean = onlyTask(tidied);
      return settleHeads(named, structure, source, tidied, client, options);
    })
  ]);
  const verdict = await settleMatch(needs, match, job.text, structure, source, client, options.judge, now);
  const report = settleReport(points, await telling, verdict, job.text, source, structure, now);
  // Lo que el CV ya dice con esas palabras coincide, opine lo que opine un modelo. Se repite al final: una revisión posterior no lo vuelve duda.
  // Las tareas de sus trabajos, para saber si en algo solo ayudó.
  const tasksOf = () => source.lines.filter((l) => structure.jobs.some((j) => j.body.includes(l.id))).map((l) => l.text);
  const honour = () => {
    for (const key of ["near", "missing"] as const) {
      const said = report[key].flatMap((x) => { const l = plainlySaid(x.term, source.lines); return l && !onlyHelped(x.term, tasksOf()) ? [{ x, l }] : []; });
      if (!said.length) continue;
      (report[key] as { term: string }[]) = (report[key] as { term: string }[]).filter((x) => !said.some((s) => s.x === x));
      for (const { x, l } of said) if (!report.covered.some((c) => norm(c.term) === norm(x.term))) report.covered.push({ term: x.term, kind: "conocimiento", must: x.must, src: [l.id], quote: shortened(bareLine(l.text), 160) });
    }
  };
  honour();
  // Lo que quedó en duda, y lo que solo una lectura dio por cumplido, se compara una vez más con el CV entero.
  const pointOf = (term: string) => points.findIndex((p) => norm(p.ask) === norm(term) || `${norm(p.ask)} vigente` === norm(term));
  const kindOf = (term: string) => points[pointOf(term)]?.kind;
  const doubts: Doubt[] = [
    ...report.covered.filter((c) => c.unsure || !["estudio", "licencia", "idioma", "anos"].includes(c.kind)).map((c) => ({ term: c.term, was: "covered" as const, sure: !c.unsure })), ...report.near.map((n) => ({ term: n.term, was: "near" as const })), ...report.missing.map((m) => ({ term: m.term, was: "missing" as const }))
  ].map((d, i) => ({ ...d, id: pointOf(d.term) < 0 ? `x${i}` : `q${pointOf(d.term)}`, kind: kindOf(d.term) }));
  const measure = (r: Report, readings: Report[] = [r, verdict]): Fit => {
    const own = source.lines.map((l) => l.text);
    // El cargo de la vacante, escrito igual en uno de sus empleos, es el mismo oficio: no hace falta que un modelo lo opine.
    const title = norm(needs.title || job.title).trim();
    const trade = structure.jobs.some((j) => j.kind === "job" && norm(j.role).trim() === title) ? "mismo" : match.trade;
    const fits = readings.map((x) => fitOf(trade, x, own));
    const least = (["no", "partial", "yes"] as const).find((f) => fits.includes(f))!;
    return least === "yes" && (leadsUnproven(r, own) || namesMissing(r, source.lines) || bindingLacks(r, points, job.text).length > 0 || hardLacks([...r.missing, ...r.near.filter((x) => levelNote(x, source.lines))], (t) => (levelNote({ term: t }, source.lines) ? "idioma" : kindOf(t)))) ? "partial" : least;
  };
  // Dos lecturas independientes, y vale la más prudente: decir que encaja a quien le falta lo central es engañarlo.
  let fit = measure(report);
  // Lo que se dedujo de una línea que no lo nombra: cuenta para el encaje, pero se muestra como algo por comparar.
  const inferred = new Set<string>();
  const shownReport = () => ({
    covered: report.covered.filter((c) => !inferred.has(c.term)),
    near: [...report.near, ...report.covered.filter((c) => inferred.has(c.term)).map((c): TailorResult["near"][number] => ({ term: c.term, must: c.must, quote: c.quote }))]
  });
  const tell = (final = false) => emit({
    type: "match", ...(final ? { final } : {}), fit, missing: report.missing.map((m) => m.term), confirm: report.confirm,
    covered: shownReport().covered.filter((c) => final || !c.unsure).map((c) => ({ term: c.term, quote: c.quote, line: c.src[0] ?? 0 })), near: shownReport().near.map(({ term, quote, note }) => ({ term, quote, ...(note ? { note } : {}) }))
  });
  tell();
  /** Lugar de una línea en lo que un reclutador miraría primero. */
  const seat = (ids: number[]) => Math.min(...ids.map((id) => focus.lines.indexOf(id)).map((i) => (i < 0 ? 50 : i)), 50);
  const card = (t: Term) => {
    const i = Math.min(...needs.requirements.flatMap((q, n) => (norm(q.term) === norm(t.term) || choices(q.term).some((o) => norm(o) === norm(t.term)) ? [focus.cards.indexOf(`r${n}`)] : [])).map((i) => (i < 0 ? 20 : i)), 20);
    return i;
  };

  // Un término en otro idioma que el del CV se le muestra a la persona, pero no se escribe.
  usable = verdict.covered.filter((t) => ["tarea", "herramienta", "conocimiento"].includes(t.kind) && !foreignLine(t.term, lang) && !unbacked(t.term, shown(t.src))).map((t, i) => ({ t, i })).sort((a, b) => card(a.t) - card(b.t) || a.i - b.i).map((x) => x.t);
  // «Pacientes crónicos y adulto mayor» y trabajó en un hogar con adultos mayores: con quién ha trabajado también se anuncia.
  const whom = sharedPeople(job.text, source.lines.filter((l) => structure.jobs.some((j) => j.body.includes(l.id))));
  if (whom && !focus.lines.slice(0, 3).includes(whom.line)) focus.lines = [...focus.lines.slice(0, 2), whom.line, ...focus.lines.slice(2).filter((id) => id !== whom.line)];
  if (whom && !translate && !usable.some((t) => mentions(t.term, whom.term))) usable.unshift({ term: whom.term, kind: "conocimiento", must: true, quote: whom.term, src: [whom.line] });
  // «Apoyé la facturación»: ayudar en algo es cierto, pero no se anuncia como si fuera suyo.
  for (const t of usable) if (t.src.length && t.src.every((id) => /^[^a-z0-9]*(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(norm(line.get(id) ?? "")))) t.modest = true;
  // «NIIF para pymes» no es toda la NIIF: el límite se queda en su tarea.
  // «Leo planos sencillos», «cubría la parrilla cuando faltaba el compañero»: es cierto, pero no para anunciarlo arriba.
  for (const t of usable) if (t.src.length && t.src.every((id) => { const own = norm(line.get(id) ?? ""); return /^[^a-z0-9]*(?:cubri|cubro|reemplac|reemplaz)/.test(own) || (!/sencill/.test(norm(t.term)) && /\bsencill[oa]s?\b/.test(own)); })) t.modest = true;
  for (const t of usable) if (t.src.length && !/pymes/.test(norm(t.term)) && t.src.every((id) => /\bniif para pymes\b/.test(norm(line.get(id) ?? ""))) && /\bniif\b/.test(norm(t.term))) t.modest = true;
  // «Atención de la revisoría fiscal»: el revisor es otro; el término solo no es algo que la persona haga.
  for (const t of usable) if (t.src.length && t.src.every((id) => new RegExp(`\\b(?:atencion|relacion|respuesta|enlace|apoyo) (?:de|del|a|al|con) (?:(?:la|el|los|las) )?${norm(t.term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(norm(line.get(id) ?? "")))) t.modest = true;

  // Un método con nombre propio que el CV no nombra («Lean Construction» por Last Planner) puede ir junto a su línea, no en el titular.
  for (const t of usable) if (coined(t.term.replace(/\s*\([^)]*\)/g, ""), posting) && !contentWords(t.term.replace(/\s*\([^)]*\)/g, "")).some((w) => t.src.some((id) => contentWords(line.get(id) ?? "").some((x) => sameWord(w, x))))) t.modest = true;

  // 3. Escribir. Cada trabajo por su lado y el perfil a la vez.
  let early: Awaited<typeof composing> = null;
  /** La forma adaptada, ya verificada, de un logro que quedó con las palabras de la persona. */
  const otherWay = new Map<string, string>();
  /** Todas las formas que pasaron las dos revisiones, para poder escoger la que menos cambia lo que dijo la persona. */
  const forms: { text: string; line: number }[] = [];
  const writeJob = async (e: Job, index: number): Promise<Trace[]> => {
    const ids = [...new Set(e.body)].filter((id) => contentWords(line.get(id) ?? "").length > 0);
    if (!ids.length) return [];
    // Un colegio con nombre en español no vuelve «traducido» un trabajo escrito en inglés: cada trabajo mira sus propias líneas.
    const translate = cvLang !== lang || ids.some((id) => foreignLine(line.get(id) ?? "", lang));
    emit({ type: "writing", job: index, role: heads.jobs[index].role, company: e.company });
    const terms = usable.flatMap((t) => {
      const src = t.src.filter((id) => ids.includes(id));
      return src.length ? [{ term: t.term, quote: t.quote, src }] : [];
    });
    const header = [heads.jobs[index].role, e.company].filter(Boolean).join(", ");
    const most = Math.max(1, Math.min(terms.length >= 2 ? 6 : 4, ids.length + 1));
    let n = 0;
    const named = heads.jobs[index].role;
    /** «Buscador de notas: separa…» debajo del título «Buscador de notas» repite el nombre. */
    const body = (t: string) => trim((named && (norm(t).startsWith(`${norm(named)}:`) || (/^\W*(?:voluntari|volunteer)/.test(norm(named)) && /^\W*(?:voluntari|volunteer)[^:]{3,90}:/.test(norm(t)))) ? t.slice(t.indexOf(":") + 1) : t).replace(/^\s*(?:también|tambien|además|ademas|also)\s+/i, ""));
    const voice = (t: string, src: number[]) => {
      if (lang !== "es") {
        // En un CV en inglés el «I» sobra: «I automated…» → «Automated…».
        // «My satisfaction score» es de la persona, no del equipo.
        if (src.length === 1 && /^[^a-z]*my /.test(norm(line.get(src[0]) ?? "")) && norm(line.get(src[0]) ?? "").replace(/^[^a-z]*my /, "").startsWith(norm(t).slice(0, 12))) t = `My ${t.charAt(0).toLowerCase()}${t.slice(1)}`;
        const source_ = src.length === 1 ? norm(line.get(src[0]) ?? "") : "";
        // «Directly», que la línea no dice; «the team», cuando era el equipo de soporte.
        if (source_ && !/\bdirect/.test(source_)) t = t.replace(/ directly(?= )/g, "");
        const crew = /\bthe ([a-z]+) team\b/.exec(source_)?.[1];
        if (crew && !mentions(t, crew)) t = t.replace(/\bthe team\b/, `the ${crew} team`);
        t = t.replace(/\bPostgreSQL SQL queries\b/, "SQL queries in PostgreSQL").replace(/^(Shared?) voice of/, "$1 the voice of");
        const own = capital(t.replace(/(?<= )i(?= )/g, "I").replace(/\bdoubts\b/g, "questions").replace(/^I (?=\p{Ll})/u, ""));
        return e.end && e.end !== "actual" ? englishPast(own) : englishNow(own, clean.get(src[0]) ?? line.get(src[0]) ?? "");
      }
      if (src.length === 1) {
        const from = norm(line.get(src[0]) ?? "");
        // «Al sur de la ciudad» puede ser afuera; «cuando se acababan» es tarde; «operé» se entiende mejor que «hice operación de».
        if (/\ben el (norte|sur|oriente|occidente) de\b/.test(from)) t = t.replace(/\bal (?=(?:norte|sur|oriente|occidente) de\b)/, "en el ");
        if (/\bse estaban? acabando\b/.test(from)) t = t.replace(/\bse acababan?\b/, (w) => (w.endsWith("n") ? "se estaban acabando" : "se estaba acabando"));
        t = t.replace(/^Hice (?:la )?operación de (?=máquinas? )/, "Operé ").replace(/^Hago (?:la )?operación de (?=máquinas? )/, "Opero ").replace(/ en formato papel$/, " en papel").replace(/\bla tabla empresarial\b/, "la tabla de la empresa");
      }
      if (src.length === 1) t = unowned(t, trim(clean.get(src[0]) ?? line.get(src[0]) ?? ""), e.end === "actual");
      const first = pastYear(firstPerson(spell(t).replace(/\brastreador\b/g, "registro"), e.end === "actual"), now.getFullYear());
      return plainer(tense(e, src, first));
    };
    const claims = (items: Sourced[]): Claim[] => items.map((b) => ({ id: `b${n++}`, text: voice(body(b.text), b.src), src: b.src.filter((id) => ids.includes(id)).slice(0, 3) }));
    // Otra pluma, a la vez: otras formas de decir cada línea, por si la primera la deja casi igual.
    const long = ids.filter((id) => contentWords(line.get(id) ?? "").length >= 4);
    let heard: Sourced[] = [];
    const versions = options.second && long.length && !translate
      ? client.complete(versionsPrompt({ header, current: e.end === "actual", lines: tidy(long), terms, near: verdict.near.map((x) => x.term), lang }), author, (d) => {
          // Si devolvió las líneas tal cual, no son otras formas: se piden otra vez.
          heard = d.bullets;
          const same = long.filter((id) => { const mine = d.bullets.filter((b) => b.src[0] === id); return mine.every((b) => Math.max(similarity(b.text, line.get(id) ?? ""), similarity(b.text, clean.get(id) ?? "")) > 0.9); });
          return same.length > long.length / 2 ? [`otra forma de decir ${same.map((id) => `L${id}`).join(", ")}: repetiste la línea`] : [];
        }).catch((e) => { if (heard.length) return { bullets: heard }; throw e; })
          .then((r) => judge(claims(r.bullets).map((c) => ({ ...c, id: `v${c.id}` })), both, shown(ids), terms, header))
          .then((r) => r.pass.filter((p) => !clumsy(p.text, lang) && (translate || !strayed(p.text, p.src.map((id) => `${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`), terms.filter((t) => t.src.some((id) => p.src.includes(id))).map((t) => t.term), lang))), () => [] as Claim[])
      : Promise.resolve([] as Claim[]);
    const first = await inTime(client.complete(bulletsPrompt({ header, current: e.end === "actual", lines: tidy(ids), terms, max: most, lang }), author, (d) => (d.bullets.length ? [] : ["bullets"])), { bullets: [] as Sourced[] });
    let { pass, wrong } = await judge(claims(first.bullets), both, shown(ids), terms, header);

    /** Menos de un tercio de lo que decía la línea sigue ahí, en sus palabras o con un término comprobado. */
    const missed = (text: string, own: string) => {
      const words = contentWords(own);
      return words.length >= 4 && words.filter((w) => contentWords(text).some((x) => sameWord(w, x))).length < words.length / 3 && !terms.some((t) => mentions(text, t.term) && mentions(own, t.quote));
    };
    /** «Cuentas por cobrar» está en su línea y en la vacante: cambiarlo por otro nombre le quita puntos. */
    const sharedLost = (text: string, id: number) => shared(clean.get(id) ?? line.get(id) ?? "", posting).filter((x) => !norm(text).includes(norm(x)) && !mentions(text, x));
    /** El sector o el producto que iba con lo que hizo, salvo que un término comprobado ya lo diga. */
    const detail = (text: string, id: number) => (terms.some((t) => t.src.includes(id) && mentions(text, t.term) && !mentions(line.get(id) ?? "", t.term)) ? [] : lostDetail(text, clean.get(id) ?? line.get(id) ?? ""));
    const gaps = () => {
      const text = pass.map((p) => p.text).join("\n");
      const cited = new Set(pass.flatMap((p) => p.src));
      const out: { id: number; message: string }[] = [];
      for (const id of ids) {
        const own = line.get(id) ?? "";
        const lost = lostNumbers(text, own);
        if (!cited.has(id) && contentWords(own).length >= 2) out.push({ id, message: `L${id} no se cuenta: ${clean.get(id) ?? own}` });
        else if (pass.some((p) => p.src.includes(id)) && lostFrequencies(text, translate ? (clean.get(id) ?? own) : own).length) out.push({ id, message: `De L${id} se perdió «${lostFrequencies(text, translate ? (clean.get(id) ?? own) : own).join("», «")}»: ${clean.get(id) ?? own}` });
        else if ((!translate || detectLanguage(clean.get(id) ?? "", 1) === lang) && pass.some((p) => p.src.includes(id)) && lostActions(text, clean.get(id) ?? own).length) out.push({ id, message: `De L${id} se perdió «${lostActions(text, clean.get(id) ?? own).join("», «")}»: ${clean.get(id) ?? own}` });
        else if (pass.some((p) => p.src.includes(id)) && sharedLost(text, id).length) out.push({ id, message: `La vacante también dice «${sharedLost(text, id).join("», «")}», y ya no está. Consérvalo, igual que en L${id}: ${clean.get(id) ?? own}` });
        else if (!translate && missed(text, clean.get(id) ?? own)) out.push({ id, message: `De L${id} se perdió casi todo: ${clean.get(id) ?? own}` });
        else if (pass.some((p) => p.src.includes(id)) && lostItems(text, clean.get(id) ?? own).length) out.push({ id, message: `De L${id} se perdió «${lostItems(text, clean.get(id) ?? own).join("», «")}». Nómbralo también: ${clean.get(id) ?? own}` });
        else if ((!translate || detectLanguage(clean.get(id) ?? "", 1) === lang) && pass.some((p) => p.src.includes(id)) && detail(text, id).length) out.push({ id, message: `De L${id} se perdió «${detail(text, id).join("», «")}». Dilo también: ${clean.get(id) ?? own}` });
        else if (lost.length) out.push({ id, message: `De L${id} se perdió «${lost.join("», «")}»: ${clean.get(id) ?? own}` });
      }
      for (const t of terms) if (!revoked.has(t.term) && !mentions(text, t.term) && !out.some((g) => t.src.includes(g.id))) out.push({ id: t.src[0], message: `Falta el término «${t.term}» en la viñeta de L${t.src[0]}: ${clean.get(t.src[0]) ?? ""}` });
      return out;
    };
    for (let round = 0; round < rounds; round++) {
      const missing = gaps();
      const rough = pass.flatMap((p) => (rude(p.text, p.src) ? [{ ...p, problems: [rude(p.text, p.src)] }] : []));
      // Palabras propias, pero otro orden: que lo primero que se lea sea el resultado o lo que pide la vacante.
      const copied = round === 0 ? pass.filter((p) => !rough.some((x) => x.id === p.id) && contentWords(p.text).length >= 6 && p.src.some((id) => similarity(p.text, clean.get(id) ?? "") > 0.92 || similarity(p.text, line.get(id) ?? "") > 0.92)) : [];
      // La primera corrección casi siempre alcanza a hacerse; sin ella vuelven las líneas originales.
      if ((round ? late() : late(9_000)) || (!wrong.length && !missing.length && !rough.length && !copied.length)) break;
      if (rough.length) {
        wrong = [...wrong, ...rough];
        pass = pass.filter((p) => !rough.some((x) => x.id === p.id));
      }
      // Un término que falta se arregla reescribiendo la viñeta de su línea, no repitiéndola.
      const redo = round === 0 ? pass.filter((p) => copied.includes(p) || missing.some((g) => p.src.includes(g.id))) : [];
      const COPIED = "Quedó igual a la línea. Cuenta lo mismo, con sus mismas palabras y cifras, en otro orden: empieza por el resultado o por lo que nombra un término comprobado. Ejemplo: «Bajé el tiempo de carga de 9 s a 3 s ajustando imágenes» → «Ajusté imágenes y bajé el tiempo de carga de 9 s a 3 s». No agregues palabras de relleno.";
      const fix = await inTime(client.complete(
        repairPrompt({ lines: tidy(ids), wrong: [...wrong, ...redo.map((p) => ({ ...p, problems: [...missing.filter((g) => p.src.includes(g.id)).map((g) => g.message), ...(copied.includes(p) ? [COPIED] : [])] }))], missing: missing.filter((g) => !redo.some((p) => p.src.includes(g.id))).map((g) => g.message), terms, lang, kind: "bullets" }),
        author
      ), { bullets: [] as Sourced[] });
      const again = await judge(claims(fix.bullets), both, shown(ids), terms, header);
      // La versión anterior solo se quita si la nueva cuenta lo mismo y pasó.
      const replaced = redo.filter((p) => again.pass.some((q) => q.src.some((id) => p.src.includes(id)) && !lostNumbers(q.text, p.text).length));
      pass = [...pass.filter((p) => !replaced.includes(p)), ...again.pass.filter((q) => !pass.some((p) => !replaced.includes(p) && norm(p.text) === norm(q.text)))];
      wrong = again.wrong;
    }
    pass = pass.filter((p) => !terms.some((t) => revoked.has(t.term) && mentions(p.text, t.term) && !mentions(both(p.src), t.term)));
    let written = distinct(oncePerLine(pass, both, (p) => terms.filter((t) => mentions(p.text, t.term)).length));
    // Una segunda lectura, de otro modelo, antes de salir.
    if (options.second && written.length) {
      // Lo que sigue sonando mal después de corregirlo no sale: vuelve la línea o entra otra forma.
      written = written.filter((p) => !rude(p.text, p.src));
      // Todo lo que llega al CV pasa por aquí, también las otras formas de decirlo; gana la más distinta que siga siendo cierta.
      const own = (p: Claim) => Math.max(...p.src.flatMap((id) => [similarity(p.text, clean.get(id) ?? ""), similarity(p.text, line.get(id) ?? "")]));
      const opens = (t: string) => norm(t).split(" ").slice(0, 2).join(" ");
      // De las formas que ya no son copia gana la que menos palabras nuevas trae: es la más fácil de creer.
      const worth = (p: Claim) =>
        (own(p) > 0.65 ? 1 : 0) + (p.src.some((id) => opens(line.get(id) ?? "") === opens(p.text)) ? 0.15 : 0) + 0.1 * newWords(p.text, both(p.src)).length +
        Math.max(0, p.text.length / Math.max(30, both([p.src[0]]).length / 2) - 1.15) - 0.15 * terms.filter((t) => mentions(p.text, t.term)).length;
      const whole = (v: Claim, than: string) => !lostNumbers(v.text, than).length && !v.src.some((id) => lostFrequencies(v.text, line.get(id) ?? "").length || lostActions(v.text, clean.get(id) ?? line.get(id) ?? "").length);
      const spare = await inTime(versions, []);
      const rivals = written.filter((w) => own(w) > 0.65).flatMap((w) =>
        spare.filter((v) => [...new Set(v.src)].sort().join() === [...new Set(w.src)].sort().join() && worth(v) < worth(w) - 0.05 && whole(v, w.text) && terms.every((t) => !mentions(w.text, t.term) || mentions(v.text, t.term)))
          .sort((x, y) => worth(x) - worth(y)).slice(0, 2).map((v) => ({ of: w.id, v })));
      // Una línea que nadie logró contar todavía: su mejor forma, antes de volver a las palabras originales.
      const told = new Set(written.flatMap((w) => w.src));
      const untold = long.filter((id) => !told.has(id)).flatMap((id) =>
        spare.filter((v) => v.src.length === 1 && v.src[0] === id && whole(v, line.get(id) ?? "")).sort((x, y) => worth(x) - worth(y)).slice(0, 1));
      const again = await judge([...written, ...rivals.map((r) => r.v), ...untold], both, shown(ids), terms, header, true);
      const passed = new Set(again.pass.map((p) => p.id));
      forms.push(...again.pass.filter((p) => p.src.length === 1).map((p) => ({ text: p.text, line: p.src[0] })));
      written = written.flatMap((w) => rivals.find((r) => r.of === w.id && passed.has(r.v.id))?.v ?? (passed.has(w.id) ? w : []));
      written.push(...untold.filter((v) => passed.has(v.id)));
      pass = written;
    }
    // Un logro que la persona ya contó bien, en primera persona y con su cifra, no se reescribe si la vacante no gana una palabra.
    const intact = new Set<number>();
    if (!translate && lang === "es") written = written.map((w) => {
      const own = w.src.length === 1 ? sameAccents(trim(clean.get(w.src[0]) ?? line.get(w.src[0]) ?? ""), w.text) : "";
      const said = own ? voice(body(own), w.src) : own;
      const figures = numbersIn(own).filter((x) => !/^(19|20)\d\d$/.test(x)).length;
      if (!own || !figures || said !== own || own.length > 200 || clumsy(own, lang) || (toPast(own) === own && !/^\p{L}+[éí](?!\p{L})/u.test(own)) || terms.some((t) => mentions(w.text, t.term) && !mentions(own, t.term))) return w;
      intact.add(w.src[0]);
      if (norm(own) !== norm(w.text)) otherWay.set(`${w.src[0]}:${own}`, w.text);
      return { ...w, text: own };
    // La línea entera ya lo dice todo: sobran las demás frases que salían solo de ella.
    }).filter((w, i, all) => w.src.length !== 1 || !intact.has(w.src[0]) || all.findIndex((x) => x.src.length === 1 && x.src[0] === w.src[0]) === i);
    // Lo que quedó palabra por palabra no se cuenta como adaptado.
    const start = (t: string) => norm(t).split(" ").slice(0, 2).join(" ");
    const kept = (p: Claim) => p.src.length === 1 && start(line.get(p.src[0]) ?? "") === start(p.text) && similarity(p.text, line.get(p.src[0]) ?? "") > 0.95;
    const out: Trace[] = written.map((p) => ({ id: "", text: p.text, from: cite(p.src), how: kept(p) ? "original" : "adapted", terms: terms.filter((t) => t.src.some((id) => p.src.includes(id)) && mentions(p.text, t.term)).map((t) => t.term) }));
    // Lo que sigue sin contarse vuelve con las palabras de la persona, solo corregidas.
    const back = gaps().filter((g) => !g.message.startsWith("Falta el término") && !intact.has(g.id));
    const literal = [...new Set(back.map((g) => g.id))].map((id) => ({ id: `o${id}`, text: lang === "es" ? verbFor(voice(body(clean.get(id) ?? line.get(id)!), [id]), e.end === "actual") : voice(body(clean.get(id) ?? line.get(id)!), [id]), src: [id] }));
    // Un CV nunca sale en dos idiomas. Si no alcanzó el tiempo, vale la traducción que ya se hizo de esa línea al leer el CV; si alguien le encontró un error, se corrige o queda fuera y se le dice a la persona.
    const checked = translate && literal.length ? await judge(literal, both, shown(ids), [], header) : null;
    const objected = (checked?.wrong ?? []).filter((w) => w.problems.some((p) => p !== UNREAD));
    const mended = objected.length
      ? await inTime(client.complete(repairPrompt({ lines: shown(objected.flatMap((w) => w.src)), wrong: objected, missing: [], terms: [], lang, kind: "bullets" }), author), { bullets: [] as Sourced[] })
          .then(async (fix) => (await judge(claims(fix.bullets).filter((c) => c.src.length === 1 && !foreignLine(c.text, lang)), both, shown(ids), [], header)).pass)
      : [];
    const safe = literal.flatMap((l) => {
      const id = l.src[0];
      if (!checked || checked.pass.some((p) => p.id === l.id)) return [l];
      if (!objected.some((w) => w.id === l.id)) return [l];
      const other = mended.find((m) => m.src[0] === id && !lostNumbers(m.text, line.get(id) ?? "").length);
      if (other) return [{ ...l, text: other.text }];
      if (!foreignLine(line.get(id) ?? "", lang)) return [{ ...l, text: trim(line.get(id)!) }];
      refused.add(id);
      return [];
    });
    for (const s of safe) out.push({ id: "", text: s.text, from: cite(s.src), how: cvLang !== lang && foreignLine(line.get(s.src[0]) ?? "", lang) ? "adapted" : "original", terms: [] });
    // Si la línea completa volvió, sobra la versión que perdió una cifra.
    const restored = new Set(safe.map((s) => s.text));
    const final = out.filter((o) => restored.has(o.text) || !safe.some((s) => o.from.length === 1 && o.from[0].line === s.src[0]));
    for (const l of literal) fallbacks.push({ id: `${index}:L${l.src[0]}`, action: "original", reason: back.find((g) => g.id === l.src[0])!.message });
    // Lo que se acerca a lo que piden va antes que lo que no tiene que ver.
    const close = (t: Trace) => verdict.near.some((n) => t.from.some((f) => norm(f.text).includes(norm(n.quote)) || norm(n.quote).includes(norm(f.text))));
    const rank = (t: Trace) => seat(t.from.map((f) => f.line)) * 10 - (t.terms.length ? 4 : close(t) ? 2 : 0) - (numbersIn(t.text).length ? 1 : 0);
    // «Unas 300 personas lo usan» no dice qué: se cuenta junto a la línea de encima.
    for (const t of [...final]) {
      const id = t.from.length === 1 ? t.from[0].line : 0;
      if (!id || !DANGLING.test(norm(line.get(id) ?? "")) || contentWords(line.get(id)!).length > 8) continue;
      const above = final.find((o) => o !== t && o.from.length === 1 && o.from[0].line === ids[ids.indexOf(id) - 1]);
      if (!above || above.text.length + t.text.length > 240) continue;
      const own = trim(clean.get(id) ?? line.get(id)!);
      above.text = `${above.text.replace(/\.$/, "")}. ${capital(own)}`;
      above.from = [...above.from, ...t.from];
      final.splice(final.indexOf(t), 1);
    }
    const sorted = final.map((t, i) => ({ t, i })).sort((a, b) => rank(a.t) - rank(b.t) || a.i - b.i).map(({ t }, j) => ({ ...t, id: `b${index}.${j}` }));
    // Un logro fuerte que la persona puso arriba, y que sirve para esta vacante, no baja por debajo de algo más flojo.
    const force = (t: Trace) => (/%/.test(t.text) || numbersIn(t.text).filter((n) => !/^(19|20)\d\d$/.test(n)).length >= 2 ? 1 : 0);
    const place = (t: Trace) => Math.min(...t.from.map((f) => ids.indexOf(f.line)));
    for (let i = 1; i < sorted.length; i++) {
      if (!force(sorted[i]) || seat(sorted[i].from.map((f) => f.line)) >= 50) continue;
      let to = i;
      while (to > 0 && !force(sorted[to - 1]) && place(sorted[to - 1]) > place(sorted[i])) to--;
      if (to < i) sorted.splice(to, 0, sorted.splice(i, 1)[0]);
    }
    sorted.forEach((t, j) => (t.id = `b${index}.${j}`));
    emit({ type: "bullets", job: index, role: heads.jobs[index].role, company: e.company, bullets: sorted });
    return sorted;
  };

  const top = focus.lines.find((id) => structure.jobs.some((e) => e.kind === "job" && e.body.includes(id)) && !UNNAMED.test(norm(line.get(id) ?? "")));
  const closest = top === undefined ? undefined : structure.jobs.findIndex((e) => e.body.includes(top));
  if (!heads.title) {
    // «Administrador de empresas recién graduado, …»: así se presenta la persona, aunque no esté en el encabezado.
    const own = structure.about.map((id) => ({ id, name: /^(?:soy )?(\p{L}[\p{L} ]{5,55}?) reci[eé]n (?:graduad|egresad|titulad)[oa]\b/iu.exec((clean.get(id) ?? line.get(id) ?? "").trim())?.[1] })).find((x) => x.name);
    if (own && !translate) Object.assign(heads, { title: capital(own.name!), titleSrc: [own.id] });
    else if (own && lang === "en" && heads.education[0] && structure.education[0]?.src.some((id) => mentions(line.get(id) ?? "", (own.name ?? "").split(" ").pop()!))) Object.assign(heads, { title: `${heads.education[0].name.replace(/^B\.?[AS]\.? (?:in )?/, "")} graduate`, titleSrc: [own.id, ...structure.education[0].src] });
  }
  const asks = [job.title, ...points.map((p) => p.ask)].join("\n");
  // «Oficial de construcion»: el cargo y los estudios llevan la misma ortografía que las tareas. Los nombres de empresas no se tocan.
  if (!translate && lang === "es") {
    const fixed = source.lines.map((l) => clean.get(l.id) ?? "").join("\n");
    Object.assign(heads, { title: accented(heads.title, fixed), jobs: heads.jobs.map((j) => ({ ...j, role: accented(j.role, fixed) })), education: heads.education.map((e) => ({ ...e, name: accented(e.name, fixed), detail: accented(e.detail, fixed) })), credentials: heads.credentials.map((e) => ({ ...e, name: accented(e.name, fixed), detail: accented(e.detail, fixed) })) });
  }
  let headline = chooseHeadline(heads, usable, structure, { lang, posting: asks, closest });
  /** Lo que piden, ya hizo y se puede nombrar en el perfil. Los programas van aparte, al final. */
  const nameable = (t: Term) => t.kind !== "herramienta" && !t.modest && t.term.length <= 60 && !COURSE.test(norm(t.term)) && !/^\p{L}{3,}(?:ar|er|ir)\s/iu.test(t.term) && structure.jobs.some((j) => t.src.some((id) => j.body.includes(id)));
  /** Los mejores hechos, contados corto para el perfil: abajo ya salen con todo su detalle. */
  const retold: Trace[] = [];
  const writeSummary = async (): Promise<Trace[]> => {
    const intro = [...new Set([...structure.title.src, ...structure.about])].map((id) => ({ id, text: clean.get(id) ?? line.get(id) ?? "" }));
    let mine = ownOpening(intro, heads.title || headline.role, lang);
    // Traducida, también pasa por el verificador.
    if (mine && translate && !(await judge([{ id: "s0", text: mine.text, src: mine.from.map((f) => f.line) }], both, shown(intro.map((l) => l.id)), [], "")).pass.length) mine = null;
    const opening = mine ?? openingSentence(heads, structure, usable, now, lang, source.lines, headline.role) ?? casualOpening(structure, heads, source, lang);
    if (opening) opening.from = cite(opening.from.map((f) => f.line));
    // Con tres cosas probadas que nombrar, el perfil las resume; lo que se escriba aquí solo sirve para decir su mejor resultado de otra forma.
    const themed = opening !== null && usable.filter(nameable).length >= 3;
    const facts: SourceLine[] = [];
    const origin = new Map<number, number[]>();
    const add = (text: string, from: number[]) => {
      facts.push({ id: facts.length + 1, text });
      origin.set(facts.length, from);
    };
    for (const id of structure.about) if (!opening?.from.some((f) => f.line === id) && contentWords(line.get(id) ?? "").length > 2) add(clean.get(id) ?? line.get(id)!, [id]);
    structure.jobs.forEach((e, i) => {
      for (const id of e.body) {
        // «Entrega 3 semanas antes», sin decir de qué obra: arriba no se entiende.
        if (UNNAMED.test(norm(line.get(id) ?? ""))) continue;
        const useful = usable.some((t) => t.src.includes(id)) || numbersIn(line.get(id) ?? "").length > 0 || seat([id]) < 8;
        if (useful && facts.length < 26) add(`${[heads.jobs[i].role, e.company].filter(Boolean).join(", ")}: ${clean.get(id) ?? line.get(id)}`, [id]);
      }
    });
    // Al perfil llega primero lo que un reclutador buscaría; con cuatro hechos basta para elegir.
    const first4 = facts.map((f) => ({ f, at: seat(origin.get(f.id)!) })).filter((x) => x.at < 50).sort((a, b) => a.at - b.at).slice(0, 3).map((x) => x.f);
    if (first4.length >= 2) {
      const kept = first4.map((f) => ({ text: f.text, from: origin.get(f.id)! }));
      facts.length = 0;
      origin.clear();
      for (const k of kept) add(k.text, k.from);
    }
    if (!facts.length) return opening ? [opening] : [];
    const near = (ids: number[]) => usable.filter((t) => ids.some((id) => (origin.get(id) ?? []).some((x) => t.src.includes(x))));
    const evidence = (ids: number[]) => ids.map((id) => `${facts[id - 1]?.text ?? ""}\n${both(origin.get(id) ?? [])}`).join("\n");
    let n = 0;
    const voice = (t: string, src: number[]) => {
      const from = src.flatMap((id) => origin.get(id) ?? []);
      const jobs = structure.jobs.filter((e) => from.some((id) => e.body.includes(id)));
      const said = pastYear(firstPerson(spell(t), jobs.length > 0 && jobs.every((e) => e.end === "actual")), now.getFullYear());
      return plainer(jobs.length === 1 ? tense(jobs[0], from.filter((id) => jobs[0].body.includes(id)), said) : jobs.length && jobs.every((e) => e.end && e.end !== "actual") ? toPast(said) : said);
    };
    /** «Manage calendars» de un empleo que ya terminó es «Managed calendars». */
    const ended = (t: string, src: number[]) => {
      const from = src.flatMap((id) => origin.get(id) ?? []);
      const jobs = structure.jobs.filter((e) => from.some((id) => e.body.includes(id)));
      return jobs.length && jobs.every((e) => e.end && e.end !== "actual") ? englishPast(t) : t;
    };
    /** Cada frase del perfil cuenta un solo hecho: si une dos, uno parece parte del otro. */
    const mixed = (src: number[]) => new Set(src.flatMap((id) => origin.get(id) ?? [])).size > 1 || structure.jobs.filter((e) => e.kind === "job" && src.flatMap((id) => origin.get(id) ?? []).some((id) => e.body.includes(id))).length > 1;
    const claims = (items: Sourced[]): Claim[] => items.map((s) => ({ id: `s${n++}`, text: lang === "en" ? ended(plainVerbs(s.text), s.src) : voice(s.text, s.src), src: s.src.filter((id) => id <= facts.length) }));
    const terms: TermForJob[] = facts.flatMap((f) => near([f.id]).map((t) => ({ term: t.term, quote: t.quote, src: [f.id] })));
    const first = early?.sentences.length ? { sentences: [] as Sourced[] } : await inTime(client.complete(summaryPrompt({ role: opening?.text ?? headline.role, facts, terms: usable.map((t) => t.term), lang }), author), { sentences: [] as Sourced[] });
    // La primera frase (oficio y tiempo) la arma el código: ahí es donde más se inventaba.
    const body = first.sentences.filter((s) => !/\b(con|with) \d+ (años|meses|years?|months?)\b/i.test(s.text));
    const { pass: held, wrong } = await judge(claims(body.slice(0, 2)), evidence, facts, terms, "");
    let pass = held;
    wrong.push(...pass.filter((p) => mixed(p.src)).map((p) => ({ ...p, problems: ["Une dos hechos distintos en una frase. Deja solo uno, con una sola línea en src."] })));
    pass = pass.filter((p) => !mixed(p.src));
    // «80 pedidos diarios» no puede subir al perfil como «80 pedidos»: con la cifra va su frecuencia.
    const dropped = (p: Claim) => (numbersIn(p.text).length ? lostFrequencies(p.text, p.src.map((id) => facts[id - 1]?.text ?? "").join("\n")) : []);
    wrong.push(...pass.filter((p) => dropped(p).length).map((p) => ({ ...p, problems: [`Se perdió «${dropped(p).join("», «")}». La cifra va con su frecuencia.`] })));
    pass = pass.filter((p) => !dropped(p).length);
    if (wrong.length && rounds && !late()) {
      const fix = await inTime(client.complete(repairPrompt({ lines: facts, wrong, missing: [], terms, lang, kind: "summary" }), author), { bullets: [] as Sourced[] });
      pass = [...pass, ...(await judge(claims(fix.bullets), evidence, facts, terms, "")).pass.filter((p) => !mixed(p.src) && !dropped(p).length)];
    }
    let fresh = distinct(oncePerLine(pass, evidence, () => 0)).filter((p) => !clumsy(p.text, lang) && !/\b(con|with) \d+ (años|meses|years?|months?)/i.test(p.text));
    if (options.second && fresh.length) fresh = (await judge(fresh, evidence, facts, terms, "", true)).pass;
    // La primera frase nombra una empresa: lo que pasó en otra lleva el nombre de la suya.
    const place = (p: Claim) => {
      const from = p.src.flatMap((id) => origin.get(id) ?? []);
      const job = structure.jobs.find((e) => e.kind === "job" && e.body.some((id) => from.includes(id)));
      const names = [...new Set(structure.jobs.map((e) => e.company).filter((c) => c && norm(opening?.text ?? "").includes(norm(c))))];
      if (!job?.company || !names.length || (names.length === 1 && names[0] === job.company) || norm(p.text).includes(norm(job.company))) return p.text;
      return `${p.text.replace(/\.$/, "")}${lang === "es" ? ", en" : ", at"} ${calm(job.company, true)}`;
    };
    // La empresa ya está en la primera frase: no se repite en la siguiente.
    const once = (t: string) => {
      const names = [...new Set(structure.jobs.map((e) => e.company).filter((c) => c && norm(opening?.text ?? "").includes(norm(c))))];
      return names.length === 1 ? t.replace(new RegExp(`,? (?:en|at|para|for) ${names[0].replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?=[.,;]|$)`, "i"), "") : t;
    };
    const rest = fresh.slice(0, 2).map((p, i): Trace => ({ id: `s${i + 1}`, text: unsaid(once(place(p)), opening?.text ?? ""), how: "adapted", terms: near(p.src).filter((t) => mentions(p.text, t.term)).map((t) => t.term), from: cite(p.src.flatMap((id) => origin.get(id) ?? [])) }));
    retold.push(...rest);
    return opening ? (themed ? [opening] : [opening, ...rest]) : rest;
  };

  /** El término lo dice el CV con otras palabras: ¿lo puede escribir suelto, en sus habilidades? Se lee aparte, mientras se escribe. */
  const literal = (t: Term) => source.lines.some((l) => contentWords(t.term).every((w) => contentWords(`${l.text}\n${clean.get(l.id) ?? ""}`).some((x) => sameWord(w, x))));
  const pieces = verdict.proven.filter((t) => ["tarea", "herramienta", "conocimiento"].includes(t.kind) && !foreignLine(t.term, lang) && !t.src.every((id) => /^[^a-z0-9]*(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(norm(line.get(id) ?? ""))));
  const vouching = Promise.all(options.second ? [...usable.filter((t) => !literal(t) && !t.modest && t.src.length), ...pieces].map(async (t, i) => {
    const from = shown(t.src.slice(0, 2));
    const words = newWords(t.term, both(t.src.slice(0, 2)));
    const claim = { id: `t${i}`, text: capital(t.term), src: from.map((l) => l.id), words };
    const [v] = await strict([claim], from, "Habilidades: ¿estas líneas muestran que la persona ya hace esto, completo y sin exagerar?").catch(() => [{ words: [], bad: [{ id: "", fragment: "", problem: "" }] }]);
    return v.bad.length || unproven(words, v.words, both(t.src.slice(0, 2))).length ? [] : [t.term];
  }) : []).then((x) => new Set(x.flat()));

  // El CV pensado entero ya suele estar listo y comprobado. El paso de siempre escribe solo lo que le faltó, o los trabajos que copió casi iguales.
  early = await inTime(composing, null, 1_000);
  const [vouched, summary, ...bullets] = await Promise.all([
    vouching,
    writeSummary(),
    ...structure.jobs.map((e, i) => {
      const mine = early?.written.filter((w) => w.job === i) ?? [];
      const told = new Set(mine.flatMap((w) => w.claim.src));
      const left = e.body.filter((id) => !told.has(id));
      const close = mine.length ? mine.reduce((sum, w) => sum + Math.max(...w.claim.src.map((id) => similarity(w.claim.text, line.get(id) ?? ""))), 0) / mine.length : 1;
      return writeJob(close > 0.8 ? e : { ...e, body: left }, i);
    })
  ]);

  const rulings = await inTime(arbitrating, []);
  for (const d of doubts) {
    const now_ = rule(d, rulings.find((r) => r.id === d.id), { lines: source.lines, jobs: structure.jobs, posting, months: (jobs) => monthsIn(jobs, now), study: (term) => studyStep(term, source.lines.filter((l) => structure.education.some((e) => e.src.includes(l.id)) || structure.title.src.includes(l.id)).map((l) => l.text)) });
    if (now_.state === "covered" && d.sure) continue;
    const was = [...report.covered, ...report.near, ...report.missing].find((x) => x.term === d.term);
    if (!was) continue;
    const mine = now_.lines.map((id) => bareLine(line.get(id) ?? "")).filter(Boolean);
    const quote = mine[0]?.slice(0, 200) ?? ("quote" in was ? was.quote : "");
    const note = now_.note || ("note" in was && typeof was.note === "string" ? was.note : "");
    report.covered = report.covered.filter((x) => x.term !== d.term);
    report.near = report.near.filter((x) => x.term !== d.term);
    report.missing = report.missing.filter((x) => x.term !== d.term);
    if (now_.state === "covered") report.covered.push({ term: d.term, kind: (d.kind ?? "conocimiento") as Kind, must: was.must, src: now_.lines, quote });
    else if (now_.state === "near" && quote) report.near.push({ term: d.term, must: was.must, quote, ...(note ? { note } : {}) });
    else report.missing.push({ term: d.term, must: was.must });
  }
  // Un cargo prueba ese cargo: lo que solo se apoya en el título, y el título no lo dice, no está cumplido.
  const titles = new Set([...structure.jobs.flatMap((j) => j.head.filter((id) => !j.body.includes(id))), ...structure.title.src]);
  for (const c of [...report.covered]) if (onlyTitle(c.term, kindOf(c.term), source.lines.filter((l) => c.src.includes(l.id) && (norm(l.text).includes(norm(c.quote)) || titles.has(l.id))).filter((l, _, all) => { const said = all.filter((x) => norm(x.text).includes(norm(c.quote))); return !said.length || said.includes(l); }), titles, cvLang === (detectLanguage(c.term, 1) ?? cvLang))) {
    // «Enseñanza de matemáticas» citada con el cargo, cuando otra línea dice «dicto matemáticas»: esa es la prueba.
    const said = plainlySaid(c.term, source.lines.filter((l) => !titles.has(l.id)));
    if (said) {
      Object.assign(c, { src: [said.id], quote: shortened(bareLine(said.text), 160) });
      continue;
    }
    report.covered = report.covered.filter((x) => x !== c);
    // «Servicio a la mesa» de una mesera que además tomaba pedidos: el cargo no lo prueba, pero decir que falta tampoco es cierto.
    const task = kindOf(c.term) === "tarea" ? structure.jobs.flatMap((j) => j.body).find((id) => c.src.includes(id) && !titles.has(id)) : undefined;
    if (task !== undefined) report.near.push({ term: c.term, must: c.must, quote: shortened(bareLine(line.get(task) ?? ""), 160) });
    else if (kindOf(c.term) === "tarea" && !POSTED.test(norm(c.term)) && c.quote) report.near.push({ term: c.term, must: c.must, quote: c.quote });
    else report.missing.push({ term: c.term, must: c.must });
  }
  // Llevar dos agendas no es haber sido «asistente ejecutivo», ni digitar facturas es causarlas: se compara, no se da por cumplido.
  const posts = source.lines.filter((l) => titles.has(l.id));
  for (const c of [...report.covered]) if (byOther(c.term, c.src.map((id) => line.get(id) ?? "")) || onlyHelped(c.term, source.lines.filter((l) => structure.jobs.some((j) => j.body.includes(l.id))).map((l) => l.text)) || otherPost(c.term, kindOf(c.term), posts) || (cvLang === (detectLanguage(c.term, 1) ?? cvLang) && misnamed(c.term, c.src.map((id) => line.get(id) ?? "").join("\n")))) {
    report.covered = report.covered.filter((x) => x !== c);
    report.near.push({ term: c.term, must: c.must, quote: c.quote });
  }
  // «Cafetería» con «cafetería» en el CV: decir «tu CV no lo dice así» es falso. Y haber trabajado junto a un chef no acerca a «chef ejecutivo».
  const tasks_ = tasksOf();
  for (const n of [...report.near]) {
    const src = source.lines.filter((l) => n.quote && norm(l.text).includes(norm(n.quote)));
    if (otherPost(n.term, kindOf(n.term), posts) && !src.some((l) => titles.has(l.id)) && !tasks_.some((t) => mentions(t, onlyAskWords(n.term)))) {
      report.near = report.near.filter((x) => x !== n);
      report.missing.push({ term: n.term, must: n.must });
      continue;
    }
    if (n.note || !src.length || revoked.has(n.term) || !["", "tarea", "conocimiento", "herramienta"].includes(kindOf(n.term) ?? "") || levelNote(n, source.lines)) continue;
    if (!mentions(n.quote, onlyAskWords(n.term)) || standing(n.quote, onlyAskWords(n.term)) !== "has" || byOther(n.term, src.map((l) => l.text)) || onlyHelped(n.term, tasks_) || otherPost(n.term, kindOf(n.term), posts) || misnamed(n.term, src.map((l) => l.text).join("\n"))) continue;
    report.near = report.near.filter((x) => x !== n);
    report.covered.push({ term: n.term, kind: (kindOf(n.term) ?? "conocimiento") as Kind, must: n.must, src: src.map((l) => l.id), quote: n.quote });
  }
  // Un término que un juez rechazó no queda en ningún otro lado.
  const dirty = (t: Trace) => [...revoked].some((x) => mentions(t.text, x) && !t.from.some((f) => mentions(f.text, x)));
  usable = usable.filter((t) => !revoked.has(t.term) && !byOther(t.term, t.src.map((id) => line.get(id) ?? "")));
  for (const t of verdict.covered.filter((c) => revoked.has(c.term))) verdict.near.push({ term: t.term, must: t.must, quote: t.quote });
  verdict.covered = verdict.covered.filter((t) => !revoked.has(t.term));
  for (const t of report.covered.filter((c) => [...revoked].some((x) => norm(x) === norm(c.term)))) report.near.push({ term: t.term, must: t.must, quote: t.quote });
  report.covered = report.covered.filter((c) => ![...revoked].some((x) => norm(x) === norm(c.term)));
  honour();
  // «Dirigir la operación de recibo» cumple con «coordino recepción, alistamiento y despacho»: «…de despacho» también, por la misma línea.
  for (const key of ["near", "missing"] as const) for (const x of [...report[key]]) {
    const twin = twinOf(x.term, report.covered, source.lines);
    if (!twin || revoked.has(x.term)) continue;
    (report[key] as { term: string }[]) = (report[key] as { term: string }[]).filter((y) => y !== x);
    report.covered.push({ term: x.term, kind: twin.kind, must: x.must, src: twin.src, quote: twin.quote });
  }
  // Cada requisito va en una sola lista: el mismo no puede estar cumplido y faltar.
  const placed_ = new Set<string>();
  const first_ = (x: { term: string }) => !placed_.has(norm(x.term)) && Boolean(placed_.add(norm(x.term)));
  report.covered = report.covered.filter(first_);
  report.near = report.near.filter(first_);
  report.missing = report.missing.filter(first_);
  // «Mínimo 1 año en el cargo» no se cumple con años en otro oficio.
  if (match.trade === "otro" || fit === "no") {
    const wanted = contentWords(needs.title || job.title);
    const did = heads.jobs.some((h) => contentWords(h.role).some((w) => !RANK.test(w) && wanted.some((x) => sameWord(w, x))));
    const others = did ? [] : report.covered.filter((c) => /\b(?:en|in) (?:el|the) (?:cargo|puesto|rol|role|position)\b\W*$/.test(norm(c.term)));
    report.covered = report.covered.filter((c) => !others.includes(c));
    report.missing.push(...others.map((c) => ({ term: c.term, must: c.must })));
  }
  // «1 año como desarrollador frontend» citando un cargo de atención al cliente: esos años son de otro oficio, en cualquier idioma.
  for (const c of [...report.covered]) {
    const post = kindOf(c.term) === "anos" || c.kind === "anos" ? postOf(c.term) : [];
    const roles = structure.jobs.flatMap((j, i) => [j.role, heads.jobs[i]?.role ?? ""]).concat(structure.title.text, heads.title);
    if (!post.length || roles.some((r) => contentWords(r).some((w) => post.some((x) => kindred(w, x))))) continue;
    report.covered = report.covered.filter((x) => x !== c);
    if (match.trade === "otro" || fit === "no") report.missing.push({ term: c.term, must: c.must });
    else report.near.push({ term: c.term, must: c.must, quote: c.quote, note: "Tus trabajos tienen otro cargo." });
  }
  // «Excel avanzado» con «excel avansado» en su lista, o «PPT vigente» con su permiso vigente: la cita ya lo prueba.
  for (const n of report.near.filter((x) => proves(x, source.lines))) {
    const at = source.lines.find((l) => norm(l.text).includes(norm(n.quote)));
    if (!at || (kindOf(n.term) === "tarea" && structure.skills.includes(at.id))) continue;
    report.near = report.near.filter((x) => x !== n);
    report.covered.push({ term: n.term, kind: (kindOf(n.term) ?? "conocimiento") as Term["kind"], must: n.must, src: [at.id], quote: n.quote });
  }
  // «Vigente hasta octubre de 2026» leído en diciembre: ya venció, lo haya comparado quien lo haya comparado.
  for (const c of [...report.covered]) {
    if (!["licencia", "estudio", "conocimiento"].includes(kindOf(c.term) ?? c.kind)) continue;
    const cited = source.lines.filter((l) => c.src.includes(l.id));
    const over = cited.length && cited.every((l) => lapsed(l.text, now)) ? lapsed(cited[0].text, now) : "";
    if (!over) continue;
    report.covered = report.covered.filter((x) => x !== c);
    report.near.push({ term: c.term, must: c.must, quote: c.quote, note: `Tu CV dice que venció en ${over}. Renuévalo antes de postularte.` });
  }
  // «2 años coordinando personal» no lo prueban dos cargos de auxiliar: en ningún renglón dice que haya tenido gente a cargo.
  for (const c of [...report.covered]) {
    if ((kindOf(c.term) ?? c.kind) !== "anos" || !leadsNobody(c.term, source.lines.map((l) => `${l.text}\n${clean.get(l.id) ?? ""}`).join("\n"))) continue;
    report.covered = report.covered.filter((x) => x !== c);
    report.missing.push({ term: c.term, must: c.must });
  }
  // «BPM» y «buenas prácticas de manufactura» son lo mismo.
  for (const n of [...report.near, ...report.missing.map((m) => ({ ...m, quote: "" }))]) {
    const at = longName(n.term) && source.lines.find((l) => norm(l.text).includes(longName(n.term)));
    if (!at) continue;
    report.near = report.near.filter((x) => x.term !== n.term);
    report.missing = report.missing.filter((x) => x.term !== n.term);
    report.covered.push({ term: n.term, kind: (kindOf(n.term) ?? "conocimiento") as Term["kind"], must: n.must, src: [at.id], quote: shortened(bareLine(at.text), 160) });
  }
  // «Atención al detalle, comunicación y orientación a resultados» no lo prueba una línea que no dice nada de eso; y «diseñar casos, definiendo datos de entrada» son dos cosas.
  for (const c of [...report.covered]) {
    const cited = source.lines.filter((l) => c.src.includes(l.id)).map((l) => `${l.text}\n${clean.get(l.id) ?? ""}`).join("\n");
    const says = (t: string) => contentWords(t).filter((w) => contentWords(cited).some((x) => sameWord(w, x))).length;
    const traits = c.term.split(/, | y | and /);
    if (traits.length > 1 && traits.every(isTrait) && !says(c.term)) { report.covered = report.covered.filter((x) => x !== c); continue; }
    const more = /, ((?:\p{L}+[aei]ndo|defining|including|ensuring) .{20,})$/u.exec(c.term)?.[1] ?? "";
    if (!more || contentWords(more).length < 4 || says(more) * 2 >= contentWords(more).length) continue;
    report.covered = report.covered.filter((x) => x !== c);
    report.near.push({ term: c.term, must: c.must, quote: c.quote, note: `Tu CV muestra la primera parte. No vi «${more}».` });
  }
  // Un certificado que piden y del que el CV no trae ningún papel, falta: haber trabajado con Scrum no es ser Scrum Master.
  for (const n of [...report.near]) {
    if (kindOf(n.term) !== "licencia" || !/certific/.test(norm(n.term)) || /\b(?:certific|curso|course|licen|diplom|carn|tarjeta|matricula|registro|vigen|venc|valid|expir|(?:19|20)\d\d)/.test(norm(`${n.quote} ${n.note ?? ""}`)) || structure.credentials.some((e) => mentions(n.quote, e.name))) continue;
    report.near = report.near.filter((x) => x !== n);
    report.missing.push({ term: n.term, must: n.must });
  }
  // «Nivel de inglés C1 certificado», que nadie sacó de la vacante, y el CV dice B1: es lo primero que tiene que saber.
  for (const asked of unheard(job.text, [...report.covered, ...report.near, ...report.missing].map((x) => x.term).concat(report.confirm), [source.city])) {
    const note = levelNote({ term: asked }, source.lines);
    if (note) report.near.push({ term: asked, must: !/\b(?:deseable|plus|nice to have|preferib|valora)/.test(norm(asked)), quote: source.lines.find((l) => /\b(?:ingles|english|frances|french|portugues|portuguese)\b/.test(norm(l.text)) && levelNote({ term: asked }, [l]))?.text ?? "", note });
  }
  fit = measure(report);
  // El encaje ya está medido. A la persona solo se le dice «coincide» de lo que su CV nombra; lo que se dedujo lo compara ella.
  if (cvLang === (detectLanguage(posting) ?? cvLang)) for (const c of [...report.covered]) {
    if (!["tarea", "conocimiento", "herramienta"].includes(kindOf(c.term) ?? c.kind)) continue;
    const asked_ = [c.term, ...(points[pointOf(c.term)]?.terms ?? [])];
    const quoted = source.lines.filter((l) => c.src.includes(l.id));
    const at = asked_.map((t) => namedIn(t, quoted, source.lines)).find(Boolean);
    if (at && quoted.includes(at)) {
      // «Le enseñé a pegar bloque» o el nombre del cargo prueban menos que la línea donde lo hizo.
      const shown = source.lines.find((l) => c.src.includes(l.id) && mentions(l.text, c.quote));
      if (shown && shown.id !== at.id && (/^\W*(?:(?:l[oae]s?|les?) )?ensen|^\W*trabajo con /.test(norm(shown.text)) || structure.jobs.some((j) => j.head.includes(shown.id)) || plainlySaid(c.term, source.lines)?.id === at.id)) {
        c.src = [at.id, ...c.src.filter((id) => id !== at.id)];
        c.quote = shortened(bareLine(at.text), 160);
      }
      continue;
    }
    // «Picking» con «sacar los pedidos con la lista»: ese término ya pasó su propia revisión contra esa línea.
    if (!at && !needsProof(c.term) && usable.some((t) => t.src.some((id) => c.src.includes(id)) && asked_.some((x) => mentions(x, t.term)))) continue;
    if (at) {
      c.src = [at.id];
      c.quote = shortened(bareLine(at.text), 160);
      continue;
    }
    inferred.add(c.term);
  }
  // «Documentación técnica» por las ganas de mejorar procesos, «registro contable» por pasar recibos a una hoja: hace falta una línea que lo diga, en cualquier idioma.
  for (const c of report.covered) if (unbacked(c.term, source.lines.filter((l) => c.src.includes(l.id)))) inferred.add(c.term);
  // «Elaborar tableros» con «Looker Studio» suelto en la lista: tener el programa no es haberlos hecho.
  for (const c of report.covered) if (kindOf(c.term) === "tarea" && c.src.length && c.src.every((id) => structure.skills.includes(id) && !structure.jobs.some((j) => j.body.includes(id))) && !plainlySaid(c.term, source.lines) && !contentWords(c.term).slice(1).some((w) => contentWords(both(c.src)).some((x) => sameWord(w, x)))) inferred.add(c.term);
  for (const c of report.covered) if (inferred.has(c.term) && kindOf(c.term) !== "tarea" && proves(c, source.lines)) inferred.delete(c.term);
  // El encaje que ve la persona sale de las mismas listas que ve: con las mismas cuentas, la misma respuesta.
  if (fit !== "no") {
    const seen = { ...report, ...shownReport() };
    fit = measure(seen, [seen]) === "yes" ? "yes" : "partial";
  }
  tell(true);
  // El titular y el perfil no anuncian lo que el informe no da por cumplido: ni «preparación para el ICFES» por un promedio, ni «tableros eléctricos» de quien ayudó a armarlos.
  const shown_now = shownReport();
  const claimable = (text: string): boolean => {
    // «Parrilla» de quien la cubría cuando faltaba el compañero: arriba promete más de lo que hay.
    const own = source.lines.filter((l) => structure.jobs.some((j) => j.body.includes(l.id)) && mentions(`${l.text}\n${clean.get(l.id) ?? ""}`, text));
    if (own.length && own.every((l) => /\b(?:cuando falta|cubri|reemplac|reemplaz|filled in)/.test(norm(l.text)))) return false;
    if (shown_now.covered.some((c) => mentions(c.term, text) || mentions(text, c.term))) return true;
    if (onlyHelped(text, tasks_)) return false;
    if (cvLang === lang && needsProof(text) && !namedIn(text, [], source.lines)) return false;
    // «Órdenes de compra» sí, aunque quede por comparar «órdenes de compra en SAP»: la duda es del requisito entero.
    const doubt = cvLang === lang && [...shown_now.near, ...report.missing].some((n) => mentions(text, onlyAskWords(n.term)));
    return !doubt || source.lines.some((l) => mentions(l.text, text) && standing(l.text, text) === "has" && !HELPING.test(norm(l.text)));
  };
  // «Constructora X, Cúcuta» como tarea: solo repite dónde trabajó.
  structure.jobs.forEach((j, i) => {
    const place = contentWords(`${j.role} ${heads.jobs[i].role} ${j.company} ${source.lines.filter((l) => j.head.includes(l.id)).map((l) => l.text).join(" ")}`);
    bullets[i] = bullets[i].filter((b) => bullets[i].length < 2 || !j.company || !mentions(b.text, j.company) || contentWords(b.text).some((w) => !place.some((x) => sameWord(w, x)) && !PLACES.has(w)));
  });
  structure.jobs.forEach((_, i) => {
    bullets[i] = bullets[i].flatMap((b) => {
      if (!dirty(b)) return [b];
      const own = trim(b.from.map((f) => clean.get(f.line) ?? f.text).join("; "));
      const text = lang === "es" ? firstPerson(own, structure.jobs[i].end === "actual") : own;
      return [{ ...b, text, how: "original" as const, terms: b.terms.filter((t) => !revoked.has(t)) }];
    });
  });
  // Un CV adaptado no puede salir casi igual: si casi todo quedó con las palabras de la persona, entran las formas adaptadas, de abajo hacia arriba.
  const alike = () => {
    const all = bullets.flat();
    return all.length ? all.reduce((sum, b) => sum + Math.max(...source.lines.map((l) => similarity(b.text, l.text))), 0) / all.length : 0;
  };
  for (const list of [...bullets].reverse()) for (const b of [...list].reverse()) {
    const other = b.from.length === 1 ? otherWay.get(`${b.from[0].line}:${b.text}`) : undefined;
    if (!other || alike() <= 0.8 || dirty({ ...b, text: other })) continue;
    Object.assign(b, { text: other, how: "adapted" });
  }
  // Un término dicho de otra forma se anuncia arriba solo si ya pasó la revisión dentro de una tarea, junto a su línea.
  const shownIn = [...[...bullets.flat(), ...summary].filter((b) => !dirty(b)).map((b) => b.text), ...(early ? [...early.written.map((w) => w.claim.text), ...early.sentences.map((s) => s.text)] : [])].join("\n");
  // Lo que otra lectura dejó «cerca» («churn» con una tasa de renovación) no se anuncia, aunque una lectura posterior lo acepte.
  const doubted = (t: Term) => !literal(t) && [...verdict.near, ...report.near].some((n) => mentions(n.term, t.term));
  const proved = (t: Term) => literal(t) || ["estudio", "licencia", "idioma", "anos"].includes(t.kind) || mentions(shownIn, t.term);
  // Si no entró en una tarea pero su lectura aparte lo confirmó, va en las habilidades, junto a la línea de donde salió.
  const aside = [...usable.filter((t) => !proved(t)), ...pieces.filter((t) => !revoked.has(t.term))].filter((t) => vouched.has(t.term) && !doubted(t));
  usable = usable.filter((t) => proved(t) && !doubted(t));
  // El cargo de la vacante nombra algo que la persona escribió igual en una tarea («cuentas por cobrar»): eso abre.
  const core: Term[] = structure.jobs.filter((j) => j.kind === "job").flatMap((j) => j.body).flatMap((id) =>
    shared(clean.get(id) ?? line.get(id) ?? "", job.title).filter((x) => x.length <= 42 && !HELPING.test(norm(line.get(id) ?? "")) && !heads.jobs.some((h) => mentions(h.role, x))).map((x): Term => ({ term: x.toLowerCase(), kind: "conocimiento", must: true, src: [id], quote: x }))).slice(0, 1);
  usable = [...core.filter((c) => !usable.some((t) => mentions(t.term, c.term))), ...usable];
  headline = chooseHeadline(heads, usable.filter((t) => t.kind === "estudio" || t.kind === "licencia" || t.kind === "idioma" || (claimable(t.term) && !overclaims(t.term, shown(t.src)))), structure, { lang, posting: asks, closest, studies: verdict.covered, bilingual: /\b(?:bilingu\w+|bilingual)\b/.test(norm(job.text)) ? source.lines.find((l) => /\b(?:bilingu\w+|bilingual)\b/.test(norm(l.text)))?.id : undefined });
  let profile = summary.filter((s) => !dirty(s));
  /** «Work with Python» dice que lo usa en un trabajo: no basta con tenerlo en la lista. */
  const inWork = (t: Term) => structure.jobs.some((j) => j.body.some((id) => mentions(line.get(id) ?? "", t.term) || mentions(clean.get(id) ?? "", t.term)));
  /** Lo que piden y se comprueba con un papel o una lista: licencias, idioma y programas, con sus nombres. */
  const closing = (): Trace | null => {
    const said = norm(profile.map((p) => p.text).join(" "));
    const proof = report.covered.filter((c) => c.must || c.src.length);
    const tools = usable.filter((t) => !t.modest && t.kind === "herramienta" && t.term.length <= 24 && (lang !== "en" || inWork(t)) && !WEAK_TOOL.test(norm(t.term)) && !said.includes(norm(t.term))).slice(0, 4);
    const papers = heads.credentials.filter((c) => c.name.length <= 60 && !(/^(?:curso|course)/.test(norm(c.name)) && tools.concat(usable).some((t) => t.kind === "herramienta" && mentions(c.name, t.term))) && c.src.some((id) => proof.some((p) => p.src.includes(id)))).filter((c) => !said.includes(norm(c.name)) && !tools.some((t) => mentions(c.name, t.term) && contentWords(c.name).length <= contentWords(t.term).length));
    const tongues = structure.languages.flatMap((l) => {
      const asked = languageNeeds(job.text, source.lines, lang).find((x) => x.state === "covered" && x.name.test(l.name));
      const label = asked && /^[abc][12]$|nativ|avanz|fluid|bilingu/.test(l.level) ? l : null;
      return label ? [{ text: `${lang === "es" ? { english: "inglés", spanish: "español" }[NAME_EN[l.name] ?? ""] ?? l.name : capital(NAME_EN[l.name] ?? l.name)}${/^[abc][12]$/.test(l.level) ? ` ${l.level.toUpperCase()}` : lang === "en" && /nativ/.test(l.level) ? " (native)" : ""}`, src: l.src, name: l.name }] : [];
    }).filter((l) => l.name !== (lang === "es" ? "espanol" : "ingles") || lang === "en");
    const items = [...papers.slice(0, 2).map((c) => ({ text: courseOf(lang === "es" && !/^[A-ZÁÉÍÓÚ]{2}|^[A-Z][a-z]+ [A-Z]/.test(c.name) ? c.name.charAt(0).toLowerCase() + c.name.slice(1) : c.name), src: c.src })), ...(lang === "es" ? tongues.slice(0, 2) : [])];
    const join = (list: string[]) => (list.length < 2 ? list.join("") : `${list.slice(0, -1).join(", ")} ${lang === "en" ? "and" : /^h?i(?![ae])/i.test(norm(list[list.length - 1])) ? "e" : "y"} ${list[list.length - 1]}`);
    // Un solo programa que piden y que la persona anotó con su nivel: «Manejo Excel intermedio».
    const levelled_ = tools.length || items.length ? undefined : splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? "")).find((x) => PROGRAMS.test(x) && /\b(?:intermedi[oa]|avanzad[oa]|intermediate|advanced)\b/.test(norm(x)) && mentions(posting, PROGRAMS.exec(x)![0]) && !said.includes(norm(x)) && x.length <= 30);
    const parts = [
      levelled_ ? `${lang === "es" ? "Manejo" : "Work with"} ${levelled_}` : "",
      items.length ? `${lang === "es" ? "Tengo" : items.every((x) => /\bcourse\b/i.test(x.text)) ? (items.length > 1 ? "Completed" : "Completed a") : "Hold"} ${join(items.map((x) => x.text))}` : "",
      lang === "en" && tongues.length ? `Speak ${listed(tongues.slice(0, 2).map((t) => t.text.replace(/ ([ABC][12])$/, " ($1)")), lang)}` : "",
      tools.length >= 2 ? `${lang === "es" ? "Manejo" : "Work with"} ${join(tools.map((t) => t.term))}` : ""
    ].filter(Boolean);
    if (!parts.length) return null;
    return { id: "s3", text: parts.join(". "), from: cite([...new Set([...items.flatMap((x) => x.src), ...(lang === "en" ? tongues.slice(0, 2) : []).flatMap((x) => x.src), ...(tools.length >= 2 ? tools.map((t) => t.src[0]) : []), ...(levelled_ ? structure.skills.filter((id) => mentions(line.get(id) ?? "", levelled_)) : [])])]), terms: [], how: "computed" };
  };
  /** Lo mismo que cuenta la tarea, pero corto y dicho de otra forma: repetir la frase entera parece un descuido. */
  const brief = (b: Trace): string => {
    const figures = numbersIn(b.text).filter((n) => !/^(19|20)\d\d$/.test(n));
    const other = retold.find((r) => !dirty(r) && r.from.every((f) => b.from.some((x) => x.line === f.line)) && numbersIn(r.text).length >= Math.min(figures.length, 2) && r.text.length <= b.text.length + 10 && similarity(r.text, b.text) < 0.85);
    // Si la línea dice que fueron varios, el perfil también.
    const group = b.from.some((f) => TOGETHER.test(norm(f.text)));
    return other && !(group && !TOGETHER.test(norm(other.text))) ? other.text : curtail(b.text);
  };
  const placed = (whole: Trace) => {
    const b = { ...whole, text: brief(whole) };
    const job = structure.jobs.find((e) => e.kind === "job" && b.from.some((f) => e.body.includes(f.line)));
    const names = structure.jobs.map((e) => e.company).filter((c) => c && norm(profile[0]?.text ?? "").includes(norm(c)));
    // «…del bazar de la parroquia, en Parroquia»: ya lo dijo.
    // El resultado del trabajo actual va justo después de nombrarlo: repetir la empresa sobra.
    return !job?.company || !names.length || job === structure.jobs.find((e) => e.kind === "job") || mentions(b.text, job.company) || new Set(names).size === 1 && names[0] === job.company ? b.text : `${b.text.replace(/\.$/, "")}${lang === "es" ? ", en" : ", at"} ${calm(job.company, true)}`;
  };
  // El perfil dice quién es la persona para este cargo; las tareas y sus cifras ya se cuentan abajo, una sola vez.
  const said = () => profile.map((p) => p.text).join("\n");
  const opening = profile.find((p) => p.id === "s0");
  const papers = licences(structure, source, clean, heads);
  if (opening) {
    // Un registro que piden y que está al día va en la primera frase: sin él, ni la llaman.
    const paper = papers.find((p) => p.name.length <= 45 && report.covered.some((c) => c.must && c.src.some((id) => p.src.includes(id)) && contentWords(p.name).some((w) => LICENCE.test(w) && contentWords(c.term).some((x) => sameWord(w, x)))));
    if (paper && !mentions(opening.text, paper.name)) {
      const next = opening.text.replace(/ (con|with) ((?:más de |over )?\d+ (?:años|meses|years|months) )/u, (_, by: string, rest: string) => ` ${by} ${paper.name.charAt(0).toLowerCase()}${paper.name.slice(1)} ${by === "con" ? "y" : "and"} ${rest}`);
      if (next !== opening.text) Object.assign(opening, { text: next, from: [...opening.from, ...cite(paper.src)] });
    }
    // Piden hotelería y el hotel fue el trabajo anterior: el perfil también lo nombra.
    const before = [...report.near, ...report.covered].filter((n) => n.must && /\b(?:anos|years|experiencia|experience)\b/.test(norm(n.term))).flatMap((n) => structure.jobs.flatMap((j, i) => (i > 0 && j.kind === "job" && j.company && heads.jobs[i].role && !mentions(opening.text, j.company) && j.body.some((id) => n.quote.length > 12 && norm(line.get(id) ?? "").includes(norm(n.quote).slice(0, 60))) ? [{ j, i }] : [])))[0];
    if (before && opening.how === "computed") Object.assign(opening, { text: `${opening.text.replace(/\.$/, "")}; ${lang === "es" ? "antes," : "previously"} ${heads.jobs[before.i].role.charAt(0).toLowerCase()}${heads.jobs[before.i].role.slice(1)} ${lang === "es" ? "en" : "at"} ${calm(before.j.company, true)}`, from: [...opening.from, ...cite(before.j.head)] });
  }
  const mine = ownWords(source.lines.filter((l) => structure.about.includes(l.id) && !opening?.from.some((f) => f.line === l.id)).map((l) => ({ id: l.id, text: clean.get(l.id) ?? l.text })), lang);
  const named: Term[] = [];
  // Cada tema necesita su propia prueba: que su línea lo diga, o que una tarea ya revisada lo diga. Si solo lo dice el perfil, además lo tiene que confirmar la lectura aparte.
  const inTasks = bullets.flat().filter((b) => !dirty(b));
  const tasks = structure.jobs.flatMap((j) => j.body).map((id) => contentWords(`${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`));
  const inTask = (t: Term) => tasks.some((own) => contentWords(t.term).every((w) => own.some((x) => sameWord(w, x))));
  const backed = (t: Term) => inTask(t) || inTasks.some((b) => b.how === "adapted" && mentions(b.text, t.term)) || (vouched.has(t.term) && !structure.credentials.some((c) => mentions(c.name, t.term)));
  for (const t of [...usable, ...aside].filter((x) => nameable(x) && backed(x) && claimable(x.term))) {
    if (named.length === 5 || mentions(`${said()}\n${headline.role}`, t.term) || named.some((n) => mentions(n.term, t.term) || mentions(t.term, n.term))) continue;
    if (VAGUE.test(norm(t.term)) || (mine && mentions(mine.text, t.term))) continue;
    named.push(t);
  }
  // El titular está justo encima: el perfil nombra lo que él no dijo, si alcanza para una frase.
  const unnamed = named.filter((t) => !mentions(headline.text, t.term));
  const figured = bullets.flat().some((b) => b.text.length <= 170 && !/^\d/.test(b.text) && numbersIn(b.text).some((n) => !/^(19|20)\d\d$/.test(n)) && !b.from.some((f) => UNNAMED.test(norm(f.text))));
  // «De 94 % a 99 %», «14 tableros para 40 gerentes» es un logro; «turnos de 12 pacientes» es el día a día.
  const strong = figured && bullets.flat().some((b) => numbersIn(b.text).filter((n) => !/^(19|20)\d\d$/.test(n)).length >= 2 || /%|mill[oó]n/.test(b.text));
  // Con una sola cosa nueva que nombrar, dice más un logro con su cifra que repetir el titular.
  if (unnamed.length >= 2 || (unnamed.length === 1 && (strong || (figured && named.length < 3)))) named.splice(0, named.length, ...unnamed);
  // Con uno solo, «Experiencia en SQL.» dice menos que un logro con su cifra.
  const lone = named.length === 1 && (profile.length >= 2 || figured);
  /** «Cargue y descargue, verificación de mercancía y picking»: los que ya llevan «y» van primero, para que la lista se lea bien. */
  /** «Atiendo la revisoría fiscal» debajo de «He tenido a cargo la relación con revisoría fiscal»: ya lo dijo la primera frase. */
  const echoes = (text: string) => {
    const words = contentWords(text);
    return Boolean(opening) && words.filter((w) => contentWords(`${opening!.text}\n${mine?.text ?? ""}`).some((x) => sameWord(w, x))).length >= words.length * 0.5;
  };
  const summed = (all: Term[]) => {
    // «Experience with load and unload trucks»: en inglés, una tarea que empieza con verbo no cabe en esa frase.
    const nouns_ = lang === "en" ? all.filter((t) => timeOf(t.term, "en") !== "now" && !/^put /i.test(t.term)) : all;
    const from = nouns_.length ? nouns_ : all;
    const joint = (x: string) => / (?:y|e|and) |, /.test(x);
    const list = from.map((t) => inline(t.term, lang).replace(/^(?=clientes )/, "manejo de ").replace(/^(?=hallazgos )/, "presentación de ").replace(/^(?=(?:adultos mayores|niñ[oa]s|primera infancia|pacientes|personas) ?)/, "trabajo con ")).sort((a, b) => Number(joint(b)) - Number(joint(a)));
    const many = list.length > 1 && joint(list[list.length - 1]);
    return `${lang === "es" ? "Experiencia en" : "Experience with"} ${many ? `${list.slice(0, -1).join(", ")}${lang === "es" ? ", y en " : ", and "}${list[list.length - 1]}` : listed(list, lang)}`;
  };
  /** Lo que la vacante pide y ya hizo; si no alcanza, las habilidades que la persona escribió y que también cuenta en un trabajo. */
  const themesFor = (first: Term[]): Term[] => {
    const list = first.slice(0, 4);
    const own = splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? ""));
    for (const x of own) {
      if (list.length >= 3) break;
      const at = structure.jobs.flatMap((j, i) => (relevantJob.some(Boolean) && !relevantJob[i] ? [] : j.body)).find((id) => standing(line.get(id) ?? "", x) === "has" && contentWords(x).every((w) => contentWords(`${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`).some((y) => sameWord(w, y))));
      if (at === undefined || contentWords(x).length > 5 || VAGUE.test(norm(x)) || structure.tools.some((k) => norm(k.name) === norm(x)) || mentions(headline.role, x) || revoked.has(x) || HELPING.test(norm(line.get(at) ?? "")) || list.some((n) => mentions(n.term, x) || mentions(x, n.term) || contentWords(x).some((w) => contentWords(n.term).some((y) => sameWord(w, y))))) continue;
      list.push({ term: x, kind: "conocimiento", must: false, src: [at], quote: x });
    }
    return list;
  };
  /** Un resultado de otro oficio («las paradas de la banda bajaron») no presenta a quien busca vender. */
  const relevantJob = structure.jobs.map((j, i) => {
    // «Auxiliar» no dice de qué: cuenta el oficio, no el nivel.
    const words = contentWords(heads.jobs[i].role).filter((w) => !RANK.test(w) && !/^operari[oa]$/.test(w));
    return [...usable, ...aside, ...report.covered].some((t) => t.src.some((id) => j.body.includes(id))) || norm(heads.jobs[i].role) === norm(headline.role) || (words.length > 0 && words.filter((w) => contentWords(posting).some((x) => sameWord(w, x))).length >= words.length / 2);
  });
  const fitting = (b: Trace) => !relevantJob.some(Boolean) || structure.jobs.some((j, i) => relevantJob[i] && b.from.some((f) => j.body.includes(f.line)));
  // Temas solos se leen como palabras clave: al lado va lo mejor que logró, si es corto y trae resultado.
  // «Hice el aseo de 13 baños» no presenta a una analista de selección, aunque un término de la vacante salga de ese trabajo.
  const sameTrade = structure.jobs.map((_, i) => contentWords(heads.jobs[i].role).some((w) => !RANK.test(w) && contentWords(headline.role).some((x) => sameWord(w, x))));
  const presents = (b: Trace) => {
    if (HELPING.test(norm(b.text))) return false;
    if (sameTrade.some(Boolean) && !structure.jobs.some((j, i) => sameTrade[i] && b.from.some((f) => j.body.includes(f.line)))) return false;
    // Una temporada, un trabajo que otro corrigió o «subió de 66 a 67» no son lo mejor que hizo.
    if (/^(?:en|in) (?:ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic|jan|apr|aug|dec)|\bmy (?:manager|boss|lead)\b/.test(norm(b.text))) return false;
    const step = /(\d[\d.,]*)\s?(?:%|por ciento)? (?:a|to) (\d[\d.,]*)/.exec(b.text);
    const [from, to] = step ? [step[1], step[2]].map((n) => parseFloat(n.replace(",", "."))) : [0, 9];
    return !step || Math.abs(to - from) >= Math.max(from, to) * 0.03;
  };
  const feats = inTasks.filter((b) => fitting(b) && presents(b) && b.text.length <= 125 && !/^\d|\btop \d/i.test(b.text) && !echoes(b.text) && !b.from.some((f) => UNNAMED.test(norm(f.text))) && (/%|mill[oó]n|\bcero\b|\bsin (?:accidentes|sanci[oó]n|hallazgos)/i.test(b.text) || numbersIn(b.text).filter((n) => !/^(19|20)\d\d$/.test(n)).length >= 2)).sort((x, y) => seat(x.from.map((f) => f.line)) - seat(y.from.map((f) => f.line)));
  let feat: Trace | undefined = feats[0];
  // La primera tarea está justo debajo: si no se puede decir más corta y el perfil ya dice en qué trabaja, repetirla sobra.
  const opener = [...bullets[structure.jobs.findIndex((j) => j.kind === "job")] ?? []][0];
  const shorter = (b: Trace) => brief(b).length <= b.text.length * 0.75 || similarity(brief(b), b.text) < 0.75;
  if (feat && opener && feat.from[0]?.line === opener.from[0]?.line && !shorter(feat)) feat = feats.slice(1).find((b) => /%|por ciento|percent|mill[oó]n|\b(?:pas[oóé]|subi[oó]|sub[ií]|baj[oóéa]\w*|redu\w+|went from|cut|grew|rose|increased|reduced)(?!\p{L})/iu.test(b.text)) ?? (unnamed.length >= 2 ? undefined : feat);
  // El perfil dice quién es, en qué trabaja y un solo resultado: el que más pesa para la vacante, corto y dicho de otra forma que abajo.
  const themes = themesFor(unnamed.length >= 2 ? unnamed : named);
  const worth = (b: Trace) => 2 * Math.max(0, 10 - seat(b.from.map((f) => f.line))) + 3 * b.terms.length + Math.min(2, numbersIn(b.text).filter((n) => !/^(19|20)\d\d$/.test(n)).length);
  const withFigure = (b: Trace) => fitting(b) && presents(b) && !echoes(b.text) && b.text.length <= 170 && /\d/.test(b.text.replace(/\b(?:19|20)\d\d\b/g, "")) && !/^\d/.test(b.text) && !(mine && (similarity(b.text, mine.text) > 0.6 || b.from.some((f) => f.line === mine.id))) && !b.from.some((f) => UNNAMED.test(norm(f.text)));
  if (opening) {
    // Una copia de la primera tarea no presenta mejor: antes va otro resultado; si no hay y el perfil ya dice en qué trabaja, sobra.
    const copies = (b: Trace) => similarity(brief(b), b.text) > 0.9;
    const outcome = (b: Trace) => /%|por ciento|percent|\bcero\b|\bpas[oó]\b|went from|\bde [\d.,]+ (?:\p{L}+ )?a [\d.,]+|from [\d.,]+ (?:\p{L}+ )?to [\d.,]+/iu.test(b.text);
    const list = [...feats.filter((b) => b === feat || !copies(b)), ...bullets.flat().filter(withFigure).sort((a, b) => worth(b) - worth(a))];
    const top = list.find((b) => !copies(b) || outcome(b)) ?? list[0];
    // «Experiencia en cuentas por cobrar. Gestiono cuentas por cobrar de 60 clientes»: el resultado ya lo dice.
    const told = (t: Term) => Boolean(top) && mentions(top!.text, t.term);
    profile = [opening];
    if (themes.length >= 2 && !themes.every(told)) profile.push({ id: "s1", text: summed(themes), from: cite([...new Set(themes.map((t) => t.src[0]))]), terms: themes.filter((t) => usable.includes(t)).map((t) => t.term), how: "adapted" });
    if (top) profile.push({ ...top, id: "s2", text: placed(top) });
  } else if (named.length && (!lone || feat)) {
    profile = [...(opening ? [opening] : []), { id: "s1", text: summed(named), from: cite([...new Set(named.map((t) => t.src[0]))]), terms: named.map((t) => t.term), how: "adapted" }];
    if (feat) profile = [...(unnamed.length > 1 || (unnamed.length && contentWords(unnamed[0].term).length > 2) ? profile : profile.filter((p) => p.id === "s0")), { ...feat, id: "s2", text: placed(feat) }];
  } else if (profile.filter((p) => p === opening || !echoes(p.text)).length < 2) {
    profile = profile.filter((p) => p === opening || !echoes(p.text));
    // Sin términos que resumir, un solo hecho con su cifra: el que más pesa para la vacante. Sin cifra solo repetiría una tarea de abajo.
    const best = bullets.flat().filter(withFigure).sort((a, b) => worth(b) - worth(a)).slice(0, 1);
    profile = [...profile, ...best.map((b) => ({ ...b, id: "s1", text: placed(b) }))];
  } else {
    profile = profile.filter((p) => p.id === "s0" || !(mine && similarity(p.text, mine.text) > 0.6)).slice(0, 2);
    // El modelo resumió otra cosa: si lo que miraría primero un reclutador tiene su cifra, eso va en el perfil.
    const core = [...bullets.flat()].sort((a, b) => seat(a.from.map((f) => f.line)) - seat(b.from.map((f) => f.line))).find((b) => seat(b.from.map((f) => f.line)) <= 2 && b.text.length <= 170 && !/^\d/.test(b.text) && !echoes(b.text) && numbersIn(b.text).some((n) => !/^(19|20)\d\d$/.test(n)) && !b.from.some((f) => UNNAMED.test(norm(f.text))));
    if (core) profile = profile.map((p) => (p.id === "s0" || (seat(p.from.map((f) => f.line)) === 0 && numbersIn(p.text).length) ? p : { ...core, id: p.id, text: placed(core) }));
  }
  // Un hecho de otro oficio no presenta a nadie, venga de donde venga.
  profile = profile.filter((p) => p.id === "s0" || !p.from.every((f) => structure.jobs.some((j) => j.body.includes(f.line))) || fitting(p));
  // Igual a la tarea de abajo, palabra por palabra: arriba va sin el cómo.
  profile = profile.map((p) => (p.id !== "s0" && inTasks.some((b) => similarity(b.text, p.text) > 0.9) ? { ...p, text: curtail(p.text) } : p));
  if (mine) profile = profile.filter((p) => p.id === "s0" || !echoes(p.text));
  if (mine) profile.splice(opening ? 1 : 0, 0, { id: "s2", text: properNames(mine.text), from: cite([mine.id]), terms: [], how: "original" });
  // Dos frases del perfil no cuentan lo mismo con otras palabras.
  profile = profile.filter((p, i) => {
    const words = contentWords(p.text);
    return !profile.slice(0, i).some((q) => words.length > 0 && words.filter((w) => contentWords(q.text).some((x) => sameWord(w, x))).length >= words.length * 0.7);
  });
  const last = profile.length ? closing() : null;
  if (last) profile.push(last);
  const composed = early;
  if (composed) {
    const clean_ = (t: string) => ![...revoked].some((x) => mentions(t, x));
    const at = (src: number[]) => cite(src);
    /** «En Compañía X, contesté…»: si la primera frase no deja claro de qué trabajo es, la frase lo dice. */
    const jobAt = (s: Claim) => structure.jobs.findIndex((e) => e.body.some((id) => s.src.includes(id)));
    const housed = (s: Claim, before?: Claim) => {
      const job = structure.jobs[jobAt(s)];
      const first = norm(profile.find((p) => p.id === "s0")?.text ?? "");
      const names = [...new Set(structure.jobs.map((e) => e.company).filter((c) => c && first.includes(norm(c))))];
      if (!job?.company || norm(s.text).includes(norm(job.company)) || (names.length === 1 && names[0] === job.company) || (before && jobAt(before) === jobAt(s))) return s.text;
      // Ninguna empresa nombrada todavía: lo del trabajo más reciente se entiende; lo anterior dice dónde fue.
      if (!names.length && job === structure.jobs.find((e) => e.kind === "job")) return s.text;
      // Lo que sigue haciendo solo puede ser de su trabajo de hoy.
      if (job.end === "actual" && (lang === "es" ? toPast(s.text) : englishPast(s.text)) !== s.text) return s.text;
      return `${lang === "es" ? "En" : "At"} ${calm(job.company, true)}, ${/^(?:\p{Lu}{2}|I )/u.test(s.text) ? s.text : s.text.charAt(0).toLowerCase() + s.text.slice(1)}`;
    };
    // Lo que el informe deja en duda o como faltante no se anuncia en el titular, salvo que el CV lo diga con esas palabras.
    const unsure_ = (t: { text: string; src: number[] }) => [...shownReport().near, ...report.missing].some((n) => mentions(n.term, t.text) && inDoubt(n.term, t.text)) && !t.src.some((id) => mentions(line.get(id) ?? "", t.text));
    const topics = composed.topics.filter((t) => clean_(t.text) && claimable(t.text) && !unsure_(t) && !heads.jobs.some((x) => x.role && norm(x.role) === norm(t.text)) && !mentions(headline.role, t.text) && !mentions(t.text, headline.role) && !sameTradeAs(t.text, headline.role));
    if (composed.sentences.some((s) => clean_(s.text))) {
      const kept = profile.filter((p) => p.id === "s0" || p === last);
      // Lo que pide la vacante y no cupo en el titular, en una frase; y una sola prueba: con dos, el perfil copiaba las tareas de abajo.
      const above = [headline.role, ...(topics.length ? topics.map((t) => t.text) : [headline.text])].join("\n");
      const other = fit === "no" ? [] : themes.filter((t) => !mentions(above, t.term) && !mentions(t.term, headline.role));
      const summing: Trace[] = other.length >= 2 ? [{ id: "s4", text: summed(other), from: cite([...new Set(other.map((t) => t.src[0]))]), terms: other.filter((t) => usable.includes(t)).map((t) => t.term), how: "adapted" }] : [];
      const told = composed.sentences.filter((s) => clean_(s.text) && !s.src.some((id) => structure.skills.includes(id) && !structure.jobs.some((j) => j.body.includes(id))) && !mixedTimes(s.text, lang)).slice(0, summing.length || fit === "no" ? 1 : 2).sort((a, b) => (jobAt(a) < 0 ? 99 : jobAt(a)) - (jobAt(b) < 0 ? 99 : jobAt(b))).map((s, i, all): Trace => ({ id: `s${i + 1}`, text: housed(s, all[i - 1]), from: at(s.src), terms: usable.filter((t) => mentions(s.text, t.term)).map((t) => t.term), how: "adapted" }));
      // «Experiencia en parrilla y panadería. Trabajé con parrilla, panadería…»: una de las dos sobra.
      if (summing.length && told.some((t) => other.every((o) => mentions(t.text, o.term)))) summing.length = 0;
      // Lo que ya dijo la frase pensada (el programa, la licencia) no se repite al cierre.
      profile = [...kept.filter((p) => p.id === "s0"), ...summing, ...told, ...kept.filter((p) => p.id !== "s0" && !contentWords(p.text).slice(1).every((w) => contentWords(told.map((t) => t.text).join(" ")).some((x) => sameWord(w, x))))];
    }
    // A quien no encaja se le anuncia su oficio y lo que nombró en su lista, no lo que pide otra vacante.
    if (fit === "no") topics.splice(0, topics.length, ...topics.filter((t) => structure.tools.some((k) => mentions(k.name, t.text)) || structure.skills.some((id) => mentions(line.get(id) ?? "", t.text))));
    if (topics.length) headline = { ...headline, text: [capital(latest(headline.role)), topics.map((t) => capital(t.text)).join(", ")].join(" | "), terms: topics.map((t) => t.text), src: [...new Set([...headline.src, ...topics.flatMap((t) => t.src)])] };
    const earlier = new Map(bullets.flat().filter((b) => b.how === "adapted" && b.from.length === 1 && !dirty(b)).map((b) => [b.from[0].line, b.text]));
    structure.jobs.forEach((_, i) => {
      const mine = composed.written.filter((w) => w.job === i && clean_(w.claim.text));
      const covered = new Set(mine.flatMap((w) => w.claim.src));
      const old = bullets[i].filter((b) => !b.from.every((f) => covered.has(f.line)));
      const fresh = mine.filter((w) => !old.some((b) => b.from.some((f) => w.claim.src.includes(f.line))));
      if (!fresh.length) return;
      bullets[i] = [...fresh.map((w): Trace => ({ id: "", text: options.compose === "labels" && w.label && !norm(w.claim.text).startsWith(norm(w.label)) ? `${capital(w.label)}: ${w.claim.text.charAt(0).toLowerCase()}${w.claim.text.slice(1)}` : w.claim.text, from: at(w.claim.src), terms: usable.filter((t) => t.src.some((id) => w.claim.src.includes(id)) && mentions(w.claim.text, t.term)).map((t) => t.term), how: "adapted" })), ...old].map((b, n) => ({ b, n, at: (old.length ? seat(b.from.map((f) => f.line)) : 0) + (b.from.every((f) => HELPING.test(norm(f.text)) || OCCASIONAL.test(norm(f.text))) && fresh.length + old.length > 2 ? 100 : 0) })).sort((x, y) => x.at - y.at || x.n - y.n).map((x) => x.b).map((b, j) => ({ ...b, id: `b${i}.${j}` }));
      emit({ type: "bullets", job: i, role: heads.jobs[i].role, company: structure.jobs[i].company, bullets: bullets[i] });
    });
    // Copió casi todas las líneas: donde el paso de siempre ya tenía una forma revisada, entra esa, de abajo hacia arriba.
    for (const b of [...bullets.flat()].reverse()) {
      const other = b.from.length === 1 ? earlier.get(b.from[0].line) : undefined;
      if (!other || alike() <= 0.8 || similarity(other, b.from[0].text) >= similarity(b.text, b.from[0].text) || clumsy(other, lang)) continue;
      const own = clean.get(b.from[0].line) ?? b.from[0].text;
      if (cvLang === lang && (lostActions(other, own).length || lostItems(other, own).length || lostFrequencies(other, own).length || contentWords(own).length > contentWords(other).length + 2 || untold(source.lines.filter((l) => l.id === b.from[0].line), clean, other, HEADING).length)) continue;
      Object.assign(b, { text: other, how: "adapted" });
    }
    // «Retención: la renovación de mis cuentas pasó de 81% a 90%»: la persona ya lo contaba bien; lo que faltaba era decir a qué responde. Cada nombre pasó la misma revisión que una habilidad.
    for (const n of composed.named) {
      if (alike() <= 0.8) break;
      const b = bullets.flat().find((x) => x.from.some((f) => n.src.includes(f.line)));
      const two = b && (joinedVerbs(b.text) || / (?:and|y|e) (?:\p{L}+ed|\p{L}+[éí]|answer|write|keep|run|plan|help|make)(?!\p{L})/u.test(b.text));
      // «Code review: reviewed pull requests» dice dos veces lo mismo.
      const head = contentWords(n.label).at(lang === "es" ? 0 : -1);
      // «Enseñanza de matemáticas: dicto matemáticas…»: también repite.
      // Dos etiquetas iguales seguidas, o «Ventas: vendí…», no dicen nada nuevo.
      if (b && ((/^ventas$/.test(norm(n.label)) && /\bvend/.test(norm(b.text))) || bullets.flat().some((x) => norm(x.text).startsWith(`${norm(n.label)}:`)) || (contentWords(n.label).at(-1) ?? "").toUpperCase() === (/\b[A-Z]{3,}\b/.exec(b.text)?.[0] ?? "-"))) continue;
      if (b && contentWords(n.label).slice(1).some((w) => w.length > 5 && contentWords(b.text).slice(0, 4).some((x) => sameWord(w, x)))) continue;
      if (!b || two || (head && contentWords(b.text).some((x) => sameWord(head, x))) || b.text.includes(":") || !clean_(n.label) || !claimable(n.label) || mentions(b.text, n.label) || contentWords(n.label).every((w) => contentWords(b.text).some((x) => sameWord(w, x)))) continue;
      Object.assign(b, { text: `${n.label}: ${/^\p{Lu}[\p{Ll} ]/u.test(b.text) ? b.text.charAt(0).toLowerCase() + b.text.slice(1) : b.text}`, how: "adapted" });
    }
  }
  // «Refunds up to 52 dollars», suelto en el perfil, no dice quién hizo qué. Y a quien viene de otro oficio, los temas del suyo no le ayudan en este.
  profile = profile.filter((p) => p.id === "s0" || p === last || p.how === "original" || (fit === "no" && p.id === "s1" && p.terms.length === 0 && /^Experien/.test(p.text) ? false : !untidy(p.text.replace(/^(?:En|At) [^,]+, (\p{L})/u, (_, c: string) => c.toUpperCase()), lang)))
    .map((p) => (lang === "es" ? { ...p, text: p.text.replace(/ y (?=h?i(?![aeo])\p{L})/giu, " e ") } : p));
  // «Consorcio Vías del Catatumbo — Ocaña»: es la empresa y su ciudad, no una tarea.
  structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].filter((b) => {
      const rest = j.company && norm(b.text).startsWith(norm(j.company)) && norm(b.text).length === b.text.length ? b.text.slice(j.company.length).replace(/^[\s—–|,-]+|[\s.]+$/g, "") : null;
      if (rest === null || bullets[i].length < 2 || !/^(?:\p{Lu}[\p{L}.]*(?: (?:de |del )?\p{Lu}[\p{L}.]*){0,2})?$/u.test(rest)) return true;
      if (!j.city) j.city = rest;
      return false;
    });
  });
  // El cargo repetido como si fuera una tarea no cuenta nada.
  structure.jobs.forEach((_, i) => { bullets[i] = bullets[i].filter((b) => bullets[i].length < 2 || ![heads.jobs[i].role, structure.jobs[i].role].some((r) => r && norm(r) === norm(b.text).replace(/[^a-z0-9]+$/, ""))); });
  // Cada tarea conserva el tiempo de su línea, la haya escrito quien la haya escrito.
  structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].map((b) => {
      const mine = b.from.map((f) => f.line).filter((id) => j.body.includes(id));
      return mine.length ? { ...b, text: asTold(b.text, mine.map((id) => clean.get(id) ?? line.get(id) ?? ""), Boolean(j.end) && j.end !== "actual", lang) } : b;
    });
  });
  // Y el perfil lo cuenta en el mismo tiempo que la tarea.
  if (lang === "es") profile = profile.map((p) => {
    const at = p.from.length === 1 ? structure.jobs.find((j) => j.body.includes(p.from[0].line)) : undefined;
    return at && /^s\d/.test(p.id) && p.id !== "s0" ? { ...p, text: asTold(attached(p.text, lang), [clean.get(p.from[0].line) ?? p.from[0].text], Boolean(at.end) && at.end !== "actual", lang) } : p;
  });
  if (lang === "en" && cvLang === lang) profile = profile.map((p) => (p.id !== "s0" && p.from.length === 1 && structure.jobs.some((j) => j.end === "actual" && j.body.includes(p.from[0].line)) ? { ...p, text: englishToday(p.text, p.from[0].text) } : p));
  // Con el CV en el idioma de la vacante, el titular solo dice lo que el CV dice así, y poco: una lista larga suena a palabras puestas para el filtro.
  if (headline.terms.length) {
    const parts = headline.text.split(" | ");
    const listed = headline.terms.map((t) => norm(t));
    const named = [...structure.tools.map((t) => t.name), ...splitSkills(structure.skills.map((id) => line.get(id) ?? ""))];
    const terms = announced(headline.terms, source.lines.map((l) => `${l.text}\n${clean.get(l.id) ?? ""}`), named, source.city, translate ? shownReport().covered.map((c) => c.term) : undefined);
    const last = parts.length > 1 && norm(parts[parts.length - 1]).split(", ").every((x) => listed.some((t) => t.split(", ").includes(x)));
    if (last) headline = { ...headline, terms, text: [...parts.slice(0, -1), ...(terms.length ? [terms.map((t) => capital(t)).join(", ")] : [])].join(" | ") };
  }
  // «Auxiliar de enfermería | Conductor de reparto» para un puesto de mesera: si nada encaja, el segundo cargo solo confunde.
  if (fit === "no" && !headline.terms.length) {
    const [first, ...rest] = headline.text.split(" | ");
    const second = rest.filter((x) => !heads.jobs.some((j) => j.role && norm(j.role) === norm(x)) || contentWords(x).every((w) => contentWords(posting).some((y) => sameWord(w, y))));
    headline = { ...headline, text: [first, ...second].join(" | ") };
  }
  // Una frase que reúne dos o tres pruebas de lo que piden sí presenta a la persona, aunque cada una se cuente abajo: es lo que separa un CV adaptado de uno ordenado.
  const gathered = fit === "no" ? undefined : profile.find((p) => /^s[12]$/.test(p.id) && p.how === "adapted" && !/^Experien/.test(p.text) && p.text.length >= 60 && new Set(p.from.map((f) => f.line)).size >= 2 && !mixedTimes(p.text, lang) && !/\p{L}(?:é|í|aba|ía) .+(?:,| y) manejo /u.test(p.text)
    && (p.terms.length > 0 || numbersIn(p.text).some((n) => !/^(19|20)\d\d$/.test(n))) && !p.from.some((f) => HELPING.test(norm(f.text)) || OCCASIONAL.test(norm(f.text)))
    // «En X, hice aseo» de quien hoy sigue en X y escribió «hago aseo» suena a que ya se fue.
    && !(lang === "es" && !translate && /(?:^|, |[ye] )(?:(?:l[oae]s? )?\p{L}+[éí]|hice|tuve|fui|di) /u.test(p.text) && structure.jobs.some((j) => j.end === "actual" && p.from.every((f) => j.body.includes(f.line))) && !p.from.some((f) => /(?<!\p{L})(?:\p{L}+[éí]|hice|tuve|fui|di)(?!\p{L})/u.test(f.text))));
  profile = profile.filter((p) => p === gathered || unrepeated([p], bullets.flat(), last?.id).length > 0);
  // «…de experiencia en A y B. En B, entregaba…»: el sitio se dice una vez.
  if (gathered && /^(?:En|At) /.test(gathered.text) && profile[0].id === "s0") profile[0] = { ...profile[0], text: withoutPlaces(profile[0].text, structure.jobs.map((j) => j.company)) };
  // «Experiencia en entrega de mercancía y recaudo», justo encima de esas dos tareas, no dice nada nuevo.
  if (bullets.flat().length <= SHORT_CV) profile = profile.filter((p) => p.id === "s0" || !/^Experienc(?:ia|e) /.test(p.text) || /\d/.test(p.text) || p.how === "original");
  // El mejor resultado, copiado tal cual arriba y otra vez en su tarea: en un CV corto se lee como una repetición.
  const twiceTold = (p: Trace) => [...bullets.flat().map((b) => b.text), ...(p.from.length === 1 && structure.jobs.some((j) => j.body.includes(p.from[0].line)) ? [clean.get(p.from[0].line) ?? "", line.get(p.from[0].line) ?? ""] : [])].some((t) => similarity(p.text, t) > 0.85);
  const said_ = profile;
  if (bullets.flat().length <= SHORT_CV) profile = profile.filter((p) => p.id === "s0" || !twiceTold(p));
  // Con solo el cargo y los años, el perfil no dice con qué cuenta la persona: sus estudios y lo que anotó en sus habilidades, tal cual.
  if (profile.length === 1 && profile[0].id === "s0" && bullets.flat().length <= SHORT_CV) {
    const own = splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? "")).filter((x) => standing(x, x) === "has" && !notASkill(x, source.city) && contentWords(x).length <= 4 && x.length <= 34 && !VAGUE.test(norm(x)) && !foreignLine(x, lang) && !byOther(x, source.lines.filter((l) => mentions(l.text, x)).map((l) => l.text)));
    const fresh = own.filter((x) => !mentions(headline.text, x));
    // Lo que ya cuentan las tareas o el titular no se repite: la lista completa está en su sección.
    const news = fresh.filter((x) => !bullets.flat().some((b) => mentions(b.text, x)) || mentions(posting, x));
    const list = news.map((x, i) => ({ x, i, asked: mentions(posting, x) })).sort((a, b) => Number(b.asked) - Number(a.asked) || a.i - b.i).slice(0, 3).map(({ x }) => properNames(PROGRAMS.test(x) || (!source.lines.some((l) => l.text !== l.text.toLowerCase() && l.text.includes(x.toLowerCase())) && structure.tools.some((t) => mentions(x, t.name)) && !COMMON_NOUN.test(norm(x)) && !/^\p{Lu}\p{Ll}+ (?:de |del |\p{Ll}{4,}$)/u.test(x)) ? x : inline(x, lang)));
    const study = heads.education[0];
    const shown = study ? contentWords(study.name) : [];
    // «Técnica en servicio al cliente» ya lo dice la primera frase.
    const twice = shown.filter((w) => contentWords(profile[0].text).some((x) => sameWord(w, x))).length * 2 > shown.length && /^(?:tecnic|tecnolog|ingenier|licenciad|administrador|contador|psicolog|bachiller|engineer|business admin)/.test(norm(profile[0].text));
    const text = background(study && !twice && !mentions(profile[0].text, study.name) && !/\b(?:en curso|sin terminar|incomplet|aplazad|semestre|in progress|unfinished)/.test(norm(`${study.detail} ${study.date} ${study.src.map((id) => line.get(id) ?? "").join(" ")}`)) ? study.name : "", list.length === 1 ? [] : list, lang);
    // La empresa está justo debajo: repetirla en el perfil solo alarga.
    if (text) profile = [{ ...profile[0], text: withoutPlaces(profile[0].text, structure.jobs.map((j) => j.company)) }];
    if (text) profile.push({ id: "s9", text, from: cite([...new Set([...(study && text.toLowerCase().includes(study.name.toLowerCase()) ? study.src : []), ...structure.skills.filter((id) => own.some((x) => mentions(line.get(id) ?? "", x)))])]), terms: [], how: "computed" });
  }
  // Quitarla deja el perfil en una sola frase: entonces vale más el resultado, aunque se repita.
  if (profile.length < 2) profile = said_;
  /** Una línea con las palabras de la persona, solo corregidas. */
  const asSaid = (j: Job, id: number) => {
    const own = trim(clean.get(id) ?? line.get(id) ?? "");
    return lang === "es" ? asTold(plainer(tense(j, [id], pastYear(firstPerson(own, j.end === "actual"), now.getFullYear()))), [own], Boolean(j.end) && j.end !== "actual", lang) : own;
  };
  // Última guarda: reescribir no cambia los hechos. Una palabra que ni la persona ni la vacante dijeron, o un día o una cifra de menos, y vuelve su línea.
  if (cvLang === lang) structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].map((b) => {
      const own = b.from.filter((f) => j.body.includes(f.line)).map((f) => line.get(f.line) ?? "");
      return b.from.length && own.length === b.from.length ? { ...b, text: sameBeat(sameYear(sameMoment(lang === "es" ? sameHabit(b.text, b.from.map((f) => clean.get(f.line) ?? line.get(f.line) ?? "")).replace(/ e (?=hacía)/gu, " y ") : b.text, own, j.end === "actual", lang, now.getFullYear()), own), own) } : b;
    }).flatMap((b) => {
      const ids = b.from.map((f) => f.line).filter((id) => j.body.includes(id) && !foreignLine(line.get(id) ?? "", lang));
      if (b.how === "original" || !ids.length || ids.length !== b.from.length) return [b];
      const allowed = usable.filter((t) => t.src.some((id) => ids.includes(id))).map((t) => t.term);
      const tie = tied(b.text, ids.map((id) => `${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`).join("\n"));
      const why = (tie && `La línea no dice «${tie}»`) || strayed(b.text, ids.map((id) => `${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`), allowed, lang) || movedTime(b.text, ids.map((id) => line.get(id) ?? ""), j.end === "actual", lang, now.getFullYear()) || droppedItem(ids.map((id) => line.get(id) ?? ""), `${bullets[i].map((x) => x.text).join("\n")}\n${headline.text}\n${structure.skills.map((id) => line.get(id) ?? "").join("\n")}`, bullets[i].map((x) => x.text).join("\n")) || (twoTimes(ids.map((id) => clean.get(id) ?? line.get(id) ?? ""), lang) || (ids.length > 1 && (mixedTimes(b.text, lang) || unrelated(ids.map((id) => line.get(id) ?? "")))) ? "Junta dos hechos que la persona contó aparte" : "");
      if (!why) return [b];
      fallbacks.push({ id: b.id, action: "original", reason: why });
      // «Notes search tool: splits my notes» debajo de ese mismo nombre: el nombre ya está en el título, y la etiqueta revisada dice a qué responde.
      const label = /^([^:.\d]{2,40}): /.exec(b.text)?.[1];
      const own_ = (id: number) => { const text = asSaid(j, id); const [, name, rest] = /^([^:]{3,60}): (.+)$/u.exec(text) ?? []; return label && ids.length === 1 && rest && j.role && norm(name) === norm(j.role) ? `${label}: ${rest}` : text; };
      // Una línea que otra tarea ya cuenta no se repite.
      const lone = ids.filter((id) => !bullets[i].some((x) => x !== b && x.from.some((f) => f.line === id)));
      return (lone.length ? lone : ids.slice(0, 1)).map((id, n) => { const text = own_(id); return { ...b, id: n ? `${b.id}.${n}` : b.id, text, from: cite([id]), terms: b.terms.filter((t) => mentions(text, t)), how: "original" as const }; });
    });
    // La línea entera volvió: las otras tareas sacadas de ella ya están dichas ahí.
    bullets[i] = bullets[i].filter((b, n, all) => !all.some((x, k) => k !== n && x.how === "original" && x.from.length === 1 && b.from.every((f) => f.line === x.from[0].line) && (b.how !== "original" || k < n)));
  });
  // Última guarda del idioma: si una tarea quedó en el de antes, entra su traducción.
  if (cvLang !== lang) structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].map((b) => {
      const own = b.from.length === 1 && foreignLine(b.text, lang) ? asSaid(j, b.from[0].line) : "";
      return own && !foreignLine(own, lang) ? { ...b, text: own } : b;
    });
  });
  // Una línea traducida tampoco pierde nada: si la versión reescrita dejó por fuera algo que sí trae su traducción, entra la traducción.
  if (cvLang !== lang) structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].map((b) => {
      const id = b.from.length === 1 ? b.from[0].line : -1;
      const own = id >= 0 && clean.has(id) ? asSaid(j, id) : "";
      if (!own || foreignLine(own, lang) || lostNumbers(own, line.get(id) ?? "").length || bullets[i].filter((x) => x.from.some((f) => f.line === id)).length > 1) return b;
      const gone = contentWords(own).slice(1).filter((w) => w.length > 3 && !contentWords(b.text).some((x) => sameWord(w, x)));
      return gone.length ? { ...b, text: capital(own.replace(/(?<!\b[ap]\.m)\.$/, "")), how: "adapted" } : b;
    });
  });
  // «…para aumentar la cobertura y reducir el tiempo» que se perdió al reescribir: es el resultado, y la traducción de su línea lo trae.
  if (cvLang !== lang) bullets.forEach((list, i) => { bullets[i] = list.map((b) => { const goal = b.from.length === 1 ? lostPurpose(b.text, clean.get(b.from[0].line) ?? "") : ""; return goal ? { ...b, text: `${b.text.replace(/\.$/, "")} ${goal}` } : b; }); });
  // «Pull requests» no son «solicitudes de extracción»: así no lo dice nadie en el oficio.
  if (translate && lang === "es") bullets.forEach((list, i) => { bullets[i] = list.map((b) => ({ ...b, text: inTrade(b.text, b.from.map((f) => f.text).join("\n")) })); });
  // «…that my manager edited» que se perdió al traducir: vuelve al final de la frase.
  if (translate && lang === "es") bullets.forEach((list, i) => { bullets[i] = list.map((b) => { const part = b.from.map((f) => othersPart(b.text, f.text) || lostAim(b.text, f.text)).find(Boolean); return part && detectLanguage(b.text, 2) !== "en" ? { ...b, text: `${b.text.replace(/\.$/, "")}, ${part.startsWith("así") ? "y " : ""}${part}` } : b; }); });
  // «Write SQL queries» en el trabajo de hoy, traducido, es «Escribo»: «Escribí» diría que ya no lo hace.
  if (translate && lang === "es") structure.jobs.forEach((j, i) => {
    if (j.end === "actual") bullets[i] = bullets[i].map((b) => (b.from.length && b.from.every((f) => timeOf(f.text, "en") === "now" && !/\b(?:19|20)\d\d\b/.test(f.text)) ? { ...b, text: habitNow(toNow(b.text)) }
      // «Refunds up to 57 dollars», sin verbo, en el trabajo de hoy: «Procesaba» diría que ya no lo hace.
      : b.from.length && b.from.every((f) => timeOf(f.text, "en") !== "then" && !/\b(?:19|20)\d\d\b/.test(f.text)) ? { ...b, text: habitNow(b.text) } : b));
  });
  // «…en las otras dos sedes cuando hace falta» que se perdió al reescribir: sin eso parece que fuera siempre.
  if (cvLang === lang) bullets.forEach((list, i) => { bullets[i] = list.map((b) => { const when = b.from.length === 1 && b.how === "adapted" ? lostWhen(b.text, clean.get(b.from[0].line) ?? b.from[0].text) : ""; return when ? { ...b, text: `${b.text.replace(/\.$/, "")} ${when}` } : b; }); });
  // En un trabajo que ya terminó, «cuando hace falta» es «cuando hacía falta».
  if (lang === "es") structure.jobs.forEach((j, i) => {
    if (j.end && j.end !== "actual") bullets[i] = bullets[i].map((b) => ({ ...b, text: whenNeeded(b.text).replace(/^Trabajé (?=(?:con|en) .+ cuando hacía falta)/u, "Trabajaba ") }));
  });
  if (lang === "es") profile = profile.map((p) => (p.how === "adapted" ? { ...p, text: whenNeeded(p.text) } : p));
  // «Validación de datos» en el trabajo de hoy, traducido, es «Validate data»: «Validated» diría que ya no lo hace.
  if (translate && lang === "en") structure.jobs.forEach((j, i) => {
    if (j.end !== "actual") return;
    const today = (b: Trace) => (b.from.length && b.from.every((f) => ONGOING.test(norm(f.text)) && !/\b(?:19|20)\d\d\b/.test(f.text)) ? { ...b, text: stillDone(b.text) } : b);
    // Y al revés: «Integré las pruebas» ya se hizo, aunque el trabajo siga.
    bullets[i] = bullets[i].map(today).map((b) => (b.from.length && b.from.every((f) => timeOf(f.text, "es") === "then") ? { ...b, text: englishPast(b.text) } : b));
    profile = profile.map((p) => (p.how === "adapted" && p.from.every((f) => j.body.includes(f.line)) ? today(p) : p));
  });
  if (translate && lang === "en") {
    const right = (b: Trace): Trace => ({ ...b, text: trueLevel(rightWord(b.text, b.from.map((f) => f.text).join("\n")), b.from.map((f) => f.text).join("\n")) });
    bullets.forEach((list, i) => { bullets[i] = list.map(right); });
    profile = profile.map(right);
  }
  const shown_ = bullets.flat().length;
  const labelled: string[] = [];
  // Lo que el titular ya anuncia no vuelve como etiqueta de una tarea («Gestión de cobranza: el recaudo subió…»).
  bullets.forEach((list, i) => { bullets[i] = list.map((b) => {
    const label = /^([^:.\d]{4,40}): (\p{L}.{15,})$/u.exec(b.text);
    if (!label || shown_ > SHORT_CV || timeOf(label[1], lang) || !(timeOf(label[2].replace(/^l[aeo]s? /u, ""), lang) || isVerb(label[2].split(" ")[0]) || /^(?:hago|tengo|pongo|doy) /.test(label[2])) || b.from.some((f) => norm(`${f.text}\n${clean.get(f.line) ?? ""}`).includes(`${norm(label[1])}:`))) return b;
    // El nombre que usa la vacante no se pierde: esa etiqueta ya tuvo la revisión de una habilidad.
    if (!mentions(`${headline.text}\n${label[2]}`, label[1])) labelled.push(label[1]);
    return { ...b, text: capital(label[2]) };
  }); });
  // «Refunds up to 47 dollars», en el trabajo de hoy, no dice que ya no los haga: «Process refunds».
  if (!translate && lang === "en") structure.jobs.forEach((j, i) => {
    if (j.end === "actual") bullets[i] = bullets[i].map((b) => (b.how === "adapted" && b.from.length && b.from.every((f) => !timeOf(f.text, "en") && !/\b(?:19|20)\d\d\b|\bwent from\b|\bto \d+ ?%/.test(f.text)) ? { ...b, text: stillDone(b.text) } : b));
  });
  // «Answer 45 emails» en el trabajo de hoy no es «Answered»; en el que ya terminó, «Review pull requests» sí es «Reviewed».
  if (cvLang === lang && lang === "en") structure.jobs.forEach((j, i) => {
    bullets[i] = bullets[i].map((b) => {
      if (b.from.length !== 1 || !j.end) return b;
      return { ...b, text: j.end === "actual" ? englishToday(b.text, b.from[0].text) : englishPast(b.text) };
    });
  });
  // «Hago 115 llamadas al día» en un trabajo que ya terminó era lo de todos los días: «Hacía», no «Hice».
  if (!translate && lang === "es") structure.jobs.forEach((j, i) => {
    if (!j.end || j.end === "actual") return;
    bullets[i] = bullets[i].map((b) => (b.from.length && b.from.every((f) => { const own = trim(clean.get(f.line) ?? f.text).replace(/^[^:.\d]{3,40}: (?=\p{L})/u, ""); return timeOf(own.replace(/^l[eo]s? /iu, ""), "es") === "now" && !/\b(?:19|20)\d\d\b/.test(own); }) ? { ...b, text: usedToDo(b.text) } : b));
    profile = profile.map((p) => (/^s[12]$/.test(p.id) && p.how === "adapted" && p.from.length && p.from.every((f) => { const own = trim(clean.get(f.line) ?? f.text); return j.body.includes(f.line) && timeOf(own.replace(/^l[eo]s? /iu, ""), "es") === "now" && !/\b(?:19|20)\d\d\b/.test(own); }) ? { ...p, text: usedToDo(p.text) } : p));
  });
  // «Trabajé con Kafka» junto a «Diseño y mantengo 9 microservicios»: la línea no dice que ya no lo haga, y el trabajo es el de hoy.
  if (lang === "es") structure.jobs.forEach((j, i) => {
    if (j.end === "actual") bullets[i] = bullets[i].map((b) => (b.from.length && b.from.every((f) => (!timeOf(f.text, cvLang) || /^[^\p{L}]*\p{Lu}\p{Ll}+ería /u.test(f.text)) && !/\d/.test(f.text)) ? { ...b, text: b.text.replace(/^Trabajé (?=con )/u, "Trabajo ") } : b));
  });
  profile = profile.map((p) => (p.id === "s3" ? { ...p, text: unsaidTools(p.text, profile.filter((x) => x !== p).map((x) => x.text).join("\n")) } : p)).filter((p) => p.text);
  // Un perfil de una sola frase le quita experiencia a la persona: el trabajo anterior del mismo oficio también cuenta, y lo que piden y ya hizo.
  if (fit !== "no" && profile.length && profile[0].id === "s0" && profile[0].how === "computed" && profile.map((p) => p.text).join(" ").length < 190) {
    const now_ = structure.jobs.findIndex((j) => j.kind === "job");
    const before = structure.jobs.findIndex((j, i) => i > now_ && j.kind === "job" && j.company && heads.jobs[i].role && relevantJob[i]);
    const told = profile.map((p) => p.text).join("\n");
    if (now_ >= 0 && before > 0 && /\b(?:experiencia|experience)\b/.test(told) && !/; (?:antes,|previously) /.test(told) && mentions(profile[0].text, structure.jobs[now_].company) && !mentions(told, structure.jobs[before].company)) {
      const role = heads.jobs[before].role;
      profile[0] = { ...profile[0], text: `${profile[0].text.replace(/\.$/, "")}; ${lang === "es" ? "antes," : "previously"} ${/^\p{Lu}\p{Ll}/u.test(role) ? role.charAt(0).toLowerCase() + role.slice(1) : role} ${lang === "es" ? "en" : "at"} ${calm(structure.jobs[before].company, true)}`, from: [...profile[0].from, ...cite(structure.jobs[before].head)] };
    }
    const fresh = themes.filter((t) => usable.includes(t) && !mentions(`${headline.text}\n${profile.map((p) => p.text).join("\n")}`, t.term));
    // «…años de experiencia. Experiencia en revisión del vehículo»: un solo tema junto a otra frase suena a relleno.
    if (fresh.length >= 2 ? profile.length <= 2 : fresh.length && profile.length === 1) profile.splice(1, 0, { id: "s1", text: summed(fresh), from: cite([...new Set(fresh.map((t) => t.src[0]))]), terms: fresh.map((t) => t.term), how: "adapted" });
    // Sin nada más que decir de la persona, lo que hace, con su cifra. No la primera tarea: esa se lee justo debajo.
    const first = bullets.flat()[0];
    const lately = (b: Trace) => now_ >= 0 && b.from.some((f) => structure.jobs[now_].body.includes(f.line));
    const best = profile.length === 1 ? bullets.flat().filter((b) => b !== first && withFigure(b)).sort((a, b) => Number(!lately(a)) - Number(!lately(b)) || worth(b) - worth(a))[0] : undefined;
    // «…antes, auxiliar en Hotel X. Allí trabajé…»: el hotel ya se acaba de nombrar.
    const there = best && before > 0 && profile[0].text.endsWith(calm(structure.jobs[before].company, true)) && best.from.every((f) => structure.jobs[before].body.includes(f.line));
    if (best) profile.push({ ...best, id: "s2", text: there ? `${lang === "es" ? "Allí" : "There, I"} ${brief(best).charAt(0).toLowerCase()}${brief(best).slice(1)}` : placed(best) });
  }
  // En un CV corto, copiar tareas arriba solo alarga: el perfil cuenta el recorrido y, de quien viene de otro oficio, lo que ya hizo y le sirve en cualquiera.
  // «Asesora Comercial» abajo y «Asesora comercial» en el titular: el mismo cargo se escribe igual.
  heads.jobs.forEach((h) => {
    const shown = capital(headline.role);
    if (h.role === shown || norm(h.role) !== norm(shown)) return;
    profile = profile.map((p) => (p.id === "s0" && p.text.startsWith(h.role) ? { ...p, text: `${shown}${p.text.slice(h.role.length)}` } : p));
    h.role = shown;
  });
  const trades: Trade[] = [];
  structure.jobs.forEach((j, i) => {
    const role = heads.jobs[i].role;
    if (j.kind !== "job" || !j.start || !j.end || !role || trades.some((t) => norm(t.role) === norm(role)) || casualJob(j, source.lines)) return;
    const same = structure.jobs.filter((x, k) => x.kind === "job" && x.start && x.end && norm(heads.jobs[k].role) === norm(role));
    const span = spanOf(same, now, lang, structure.jobs);
    if (span.months >= 6) trades.push({ role, ...span, head: same.flatMap((x) => x.head) });
  });
  const inCv = bullets.flat();
  if (!mine && profile[0]?.id === "s0" && profile[0].how === "computed" && trades.length) {
    const title = needs.title || job.title;
    const kin = (role: string) => contentWords(role).some((w) => !RANK.test(w) && contentWords(title).some((x) => sameWord(w, x)));
    // Nada de «Me postulo a…»: dicho en el CV queda suelto. Lo que sí ayuda es qué trae de esos trabajos.
    const across = fit === "no" && match.trade !== "mismo" && !trades.some((t) => kin(t.role));
    if (inCv.length <= SHORT_CV) {
      const main = trades.find((t) => norm(profile[0].text).startsWith(norm(t.role)));
      const opened = withoutPlaces(profile[0].text.replace(/; (?:antes|previously),? .+$/u, ""), structure.jobs.map((j) => j.company));
      // «11 años» de toda su vida de trabajo ya incluyen los del cargo anterior: sumarle «antes, 3 años» los cuenta dos veces.
      const said_ = Number(/\b(\d{1,2}) (?:años|years)\b/.exec(profile[0].text)?.[1] ?? 0);
      if (main && said_ * 12 <= main.months + 11) profile[0] = { ...profile[0], text: journey(opened, trades.filter((t) => t !== main), lang), from: cite([...new Set(trades.flatMap((t) => t.head))]) };
      const brought = across ? carried(source.lines.filter((l) => structure.jobs.some((j) => j.body.includes(l.id))), posting, lang) : null;
      const told: Trace[] = brought ? [{ id: "s1", text: brought.text, from: cite(brought.src), terms: [], how: "computed" }] : profile.slice(1).filter((p) => !(p.from.length && p.from.every((f) => inCv.some((b) => b.from.some((x) => x.line === f.line)))) && !(p.from.length > 1 && p.text.length > 120 && p.from.some((f) => inCv.some((b) => b.from.some((x) => x.line === f.line)))));
      // Un resultado con su cifra sí merece decirse dos veces; el día a día, no.
      const result = inCv.find((b, n) => n > 0 && b.text.length <= 125 && fitting(b) && presents(b) && /\d ?%|por ciento|percent|\b(?:pas[oó]|subi[oó]|went|grew|rose) (?:de|from) \d/iu.test(b.text));
      profile = [profile[0], ...told, ...(result && !told.some((p) => p.from.some((f) => result.from.some((x) => x.line === f.line))) ? [{ ...result, id: "s2", text: placed(result) }] : [])];
      // Con una sola frase, lo que además pide la vacante y ya hizo; si no alcanza, lo que la persona anotó en sus habilidades.
      if (profile.length === 1) {
        const more = fit === "no" ? [] : [...themes, ...usable].filter((t, i, all) => usable.includes(t) && t.kind !== "anos" && t.term.length <= 40 && claimable(t.term) && !mentions(`${headline.text}\n${profile[0].text}`, t.term) && !mentions(t.term, headline.role) && !all.slice(0, i).some((x) => mentions(x.term, t.term) || mentions(t.term, x.term))).slice(0, 3);
        const own = splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? "")).filter((x) => standing(x, x) === "has" && !notASkill(x, source.city) && x.length <= 34 && contentWords(x).length <= 4 && !VAGUE.test(norm(x)) && !foreignLine(x, lang)).slice(0, 3).map((x) => (PROGRAMS.test(x) ? x : inline(x, lang)));
        if (more.length >= 2) profile.push({ id: "s1", text: summed(more), from: cite([...new Set(more.map((t) => t.src[0]))]), terms: more.map((t) => t.term), how: "computed" });
        else if (own.length >= 2) profile.push({ id: "s9", text: background("", own, lang), from: cite(structure.skills), terms: [], how: "computed" });
      }
    }
  }
  // «Pacientes crónicos y adulto mayor», y la persona cuidó adultos mayores tres años: con quién ha trabajado es su mejor carta, y va en el perfil.
  if (whom && !translate && fit !== "no" && profile.length && !mentions(profile.map((p) => p.text).join("\n"), whom.term)) profile.splice(1, 0, { id: "s5", text: `He trabajado con ${whom.term}`, from: cite([whom.line]), terms: [], how: "adapted" });
  // Un resumen bien escrito es de la persona: va entero, sin nada delante ni detrás. En otro idioma, frase por frase y sin volverlo a armar.
  // «dbt», «npm», «iOS»: si es un programa que la persona siempre escribe en minúscula, así se queda.
  const ownCase = (t: string) => { const low = t.charAt(0).toLowerCase() + t.slice(1); return !/\s/.test(t) && structure.tools.some((x) => norm(x.name) === norm(t)) && source.lines.some((l) => new RegExp(`(?<![\\p{L}\\d])${low.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![\\p{L}\\d])`, "u").test(l.text)) && !source.lines.some((l) => l.text.includes(capital(low))) && !/[aeiouáéíóú]/.test(low) ? low : capital(t); };
  const presented = source.lines.filter((l) => structure.about.includes(l.id));
  const ready = (l: SourceLine) => clean.get(l.id) ?? l.text;
  const good = goodProfile(presented.map((l) => ({ text: l.text, clean: cvLang === lang ? ready(l) : l.text })), [structure.title.text, heads.title, ...structure.jobs.map((j, i) => `${j.role} ${heads.jobs[i].role}`)].join(" "))
    && presented.every((l) => HEADING.test(norm(l.text)) || (!foreignLine(ready(l), lang) && !lostNumbers(ready(l), l.text).length));
  if (good && cvLang !== lang) profile = ownProfile(presented.map((l) => ({ id: l.id, text: ready(l) })), isTrait, true).map((p, i): Trace => ({ id: i ? `s${i + 5}` : "s0", text: p.text, from: cite(p.src), terms: [], how: "adapted" }));
  // Y el titular también: el suyo, con lo que pide la vacante y él no decía, si está escrito en sus trabajos o en sus habilidades.
  const mast = good && structure.title.src.length === 1 ? ready(source.lines.find((l) => l.id === structure.title.src[0])!).trim().replace(/\.$/, "") : "";
  if (mast && mast.length <= 90 && /^\p{Lu}/u.test(mast) && mast !== mast.toUpperCase() && !/@|\d{4}/.test(mast) && contentWords(headline.role).every((w) => contentWords(mast).some((x) => sameWord(w, x)))) {
    const proof = source.lines.filter((l) => structure.skills.includes(l.id) || structure.about.includes(l.id) || structure.jobs.some((j) => j.body.includes(l.id))).map((l) => contentWords(ready(l)));
    // «Escalado de moldes» de quien «escala los moldes»: cada palabra sale de un mismo renglón suyo.
    const from_ = (t: string) => { const own = contentWords(t); return own.length > 0 && proof.some((p) => own.every((w) => p.some((x) => sameWord(w, x) || (w.length > 5 && x.slice(0, 5) === w.slice(0, 5))))); };
    // «Mejorar el tiempo de respuesta», «Grow organic traffic»: es una meta que se mide, no una especialidad.
    const measure_ = (t: string) => /\b(?:time|traffic|rate|level|satisfaction|retention|churn|score|quota|tiempos?|trafico|tasa|nivel|satisfaccion|cuota|indicadores|cobertura)\b/.test(norm(t)) || new RegExp(`\\b(?:improv\\w*|reduc\\w*|increas\\w*|grow\\w*|mejorar|aumentar|disminuir|bajar|subir|cumplir) (?:(?:el|la|los|las|the|our|con) )?${norm(t).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(norm(job.text));
    const named_ = (t: string) => structure.tools.some((x) => norm(x.name) === norm(t)) || splitSkills(structure.skills.map((id) => ready(source.lines.find((l) => l.id === id)!))).some((x) => norm(x) === norm(t));
    // Una sola especialidad, y suya: «Negociación de fletes» de quien «negocia fletes». «Liquidar la nómina» es una tarea y «carro de paro» un equipo, no lo que ella es.
    // «Capacitación manipuladores» no lo dijo nadie así: el nombre tiene que estar en la vacante o en su CV.
    const worded_ = (t: string) => [job.text, ...source.lines.map((l) => `${l.text}\n${ready(l)}`)].some((x) => norm(x).includes(norm(t))) || / de /.test(norm(t));
    const tongues = new Set(usable.filter((u) => u.kind === "idioma").map((u) => norm(u.term)));
    const inList_ = (t: string) => splitSkills(structure.skills.map((id) => ready(source.lines.find((l) => l.id === id)!))).some((x) => norm(x) === norm(t));
    const thing_ = (t: string) => / de /.test(norm(t)) && !/^(?:\p{L}+(?:ci[oó]n|si[oó]n|miento|eo|aje|ura|[eií]a)|control|manejo|cierre|c[aá]lculo|an[aá]lisis|dise[nñ]o|soporte|servicio|sistema|desarrollo|mercadeo|estudio)(?!\p{L})/iu.test(t) && !inList_(t);
    const duty_ = (t: string) => thing_(t) || (/\s/.test(t) && !/(?!^)\p{Lu}/u.test(t) && usable.some((u) => u.kind === "herramienta" && norm(u.term) === norm(t))) || /^\p{L}+(?:ar|er|ir)(?!\p{L})/iu.test(t) || /[()]/.test(t);
    const fits_ = (t: string) => t.length <= 34 && (/\s|\p{Lu}{2}/u.test(t.trim()) || named_(t)) && from_(t) && worded_(t) && !tongues.has(norm(t)) && !duty_(t) && !measure_(t) && !contentWords(t).some((w) => contentWords(mast).includes(w)) && !contentWords(t).every((w) => contentWords(mast).some((x) => sameWord(w, x)));
    const topics = fit === "no" ? [] : headline.terms.filter(fits_).slice(0, 1);
    // Sin una especialidad que nombrar, los programas que piden y ella maneja: es lo primero que se busca.
    if (!topics.length && fit !== "no") topics.push(...usable.filter((t) => t.kind === "herramienta" && named_(t.term) && (!/\s/.test(t.term) || /(?!^)\p{Lu}/u.test(t.term)) && !contentWords(t.term).some((w) => contentWords(mast).includes(w))).map((t) => t.term).slice(0, 2));
    // Ni programa: algo que la vacante pide y ella dice con esas palabras, o el idioma con su nivel.
    if (!topics.length && fit !== "no") topics.push(...usable.filter((t) => ["conocimiento", "tarea"].includes(t.kind) && t.term.length > 6 && fits_(t.term) && source.lines.some((l) => norm(`${l.text}\n${ready(l)}`).includes(norm(t.term)))).map((t) => t.term).slice(0, 1));
    if (!topics.length && fit !== "no") topics.push(...usable.filter((t) => t.kind === "idioma" && /\b[abc][12]\b/i.test(t.term) && t.term.length < 14).map((t) => t.term).slice(0, 1));
    headline = { ...headline, text: [mast, topics.map((t) => ownCase(t)).join(", ")].filter(Boolean).join(" | "), terms: topics, src: [...new Set([...structure.title.src, ...headline.src])] };
  }
  // Con el CV en el idioma de la vacante, lo que la persona ya contó bien se queda como lo contó.
  if (cvLang === lang) {
    // «(Turén) Personal a cargo: 18 obreros»: el lugar entre paréntesis ya está en el nombre o la ciudad de ese trabajo.
    const placed = (id: number) => { const j = structure.jobs.find((x) => x.body.includes(id)); return (t: string) => t.replace(/^\(([^)]{3,30})\)\s*(?=\p{L})/u, (all, name: string) => (j && mentions(`${j.company} ${j.city} ${j.head.map((h) => line.get(h) ?? "").join(" ")}`, name) ? "" : all)); };
    const own = (id: number) => capital(placed(id)(trim(clean.get(id) ?? line.get(id) ?? "")).replace(/(?<!\b[ap]\.m)\.$/, ""));
    const written = ownProfile(source.lines.filter((l) => structure.about.includes(l.id) && !foreignLine(l.text, lang)).map((l) => ({ id: l.id, text: clean.get(l.id) ?? l.text })), isTrait, good);
    if (written.length) {
      const told = written.map((p) => p.text).join("\n");
      const dated = /\b\d{1,2}\+? (?:anos|years)\b/.test(norm(told));
      const first = profile.find((p) => p.id === "s0" && !good && !dated && !/^(?:soy |i am )/i.test(told) && !mentions(told, heads.title || headline.role));
      const papers_ = profile.filter((p) => p.id === "s3" && !good && fit !== "no" && !contentWords(p.text).slice(1).some((w) => contentWords(told).some((x) => sameWord(w, x))));
      const asked_ = told.length < 110 && !good && fit !== "no" ? profile.filter((p) => /^Experien/.test(p.text) && p.id !== "s0" && p.terms.length > 1 && p.terms.every((t) => !mentions(told, t))) : [];
      profile = [...(first ? [first] : []), ...written.map((p, i): Trace => ({ id: first ? `s${i + 6}` : i ? `s${i + 5}` : "s0", text: p.text, from: cite(p.src), terms: [], how: "original" })), ...asked_.slice(0, 1), ...papers_.slice(0, 1)];
    }
    forms.push(...(early?.written ?? []).filter((w) => w.claim.src.length === 1).map((w) => ({ text: w.claim.text, line: w.claim.src[0] })));
    const termsOf = (ids: number[]) => usable.filter((t) => t.src.some((id) => ids.includes(id))).map((t) => t.term);
    const ended = (t: string) => (lang === "es" ? inThePast(t, lang) : t);
    const wording = { lang, own, solid: (id: number) => wellSaid(line.get(id) ?? "", clean.get(id) ?? line.get(id) ?? "", (t) => timeOf(t, lang)), forms: (id: number) => forms.filter((f) => f.line === id && ![...revoked].some((x) => mentions(f.text, x) && !mentions(own(id), x))).map((f) => f.text), termsOf, known: usable.map((t) => t.term), both: (id: number) => `${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`, timeOf: (t: string) => timeOf(t, lang), past: lang === "es" ? ended : (t: string) => t, strays: (b: Trace) => strayed(b.text, b.from.map((f) => `${f.text}\n${clean.get(f.line) ?? ""}\n${thenOf(own(f.line))}`), [...b.terms, ...termsOf(b.from.map((f) => f.line))], lang) || (/^Redes sociales: una cuenta /u.test(b.text) || USED_TO.test(b.text.replace(/^l[eo]s? /iu, "")) ? "" : clumsy(b.text.replace(/^Les? (\p{Ll})/u, (_, c: string) => c.toUpperCase()), lang)) };
    const foreign = structure.jobs.map((j) => j.body.some((id) => foreignLine(line.get(id) ?? "", lang)));
    const whole = profile.map((p) => p.text).join(" ");
    const kept = chooseWording(bullets.map((list, i) => (foreign[i] ? [] : list)), wording, structure.jobs.map((j) => j.end === "actual"), whole ? [Math.max(0, ...source.lines.map((l) => similarity(whole, l.text)))] : []);
    structure.jobs.forEach((j, i) => {
      if (foreign[i]) return;
      bullets[i] = kept[i].map((b) => (b.from[0] ? { ...b, text: capital(placed(b.from[0].line)(b.text)) } : b));
      emit({ type: "bullets", job: i, role: heads.jobs[i].role, company: j.company, bullets: bullets[i] });
    });
  }
  // «Soporte remoto a 230 usuarios», sin verbo, en el trabajo de hoy: «Brindé» diría que ya no lo hace.
  else if (lang === "es") structure.jobs.forEach((j, i) => {
    if (j.end === "actual") bullets[i] = bullets[i].map((b) => (b.how === "adapted" && b.from.length && b.from.every((f) => /^[^a-z0-9]*(?:soporte|\w+(?:cion|miento|aje|eo))\b/.test(norm(f.text)) && !timeOf(f.text, "es") && !/\b(?:19|20)\d\d\b/.test(f.text)) ? { ...b, text: toNow(b.text) } : b));
  });
  if (!good && bullets.flat().length <= SHORT_CV && profile.filter((p) => p.id === "s0" || !twiceTold(p)).length > 1) profile = profile.filter((p) => p.id === "s0" || !twiceTold(p));
  // El perfil se muestra cuando ya es el definitivo: sale de lo que pasó la revisión.
  emit({ type: "summary", headline: headline.text, sentences: profile });

  // 4. Armar. Todo lo que no es prosa sale del CV o del código.
  heads.credentials.unshift(...papers);
  // «Subestación de 225 kVA»: es algo que cuidó, no algo que sabe.
  const measured = (x: string) => /\d\s?(?:kva|kv|kw|hp|m2|m3|ton|toneladas)\b/.test(norm(x));
  const skills = splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? "")).filter((x) => standing(x, x) === "has").map((x) => (x === "Ágil" && source.lines.some((l) => /\bagile\b/i.test(l.text)) ? "Agile" : x));
  // Programas y equipos nombrados dentro de un trabajo: también son habilidades suyas.
  for (const t of structure.tools) {
    const name = withAccents(t.name, both(t.src));
    if (t.src.every((id) => standing(line.get(id) ?? "", t.name) !== "has") || byOther(t.name, t.src.map((id) => line.get(id) ?? ""))) continue;
    // «Licencia en SST, 2023» es un curso y «aplicación del celular» no nombra ningún programa.
    if (/\b(?:19|20)\d\d\b/.test(name) || structure.credentials.some((c) => mentions(c.name, name) && contentWords(c.name).length <= contentWords(name).length + 1) || UNNAMED_TOOL.test(norm(name)) || /^grupos? de /.test(norm(name))) continue;
    // «World Office» de un trabajo de otro oficio, para una vacante de cocina: queda contado en ese trabajo, no entre sus habilidades.
    if (!mentions(posting, t.name) && !/^(?:excel|word|office|ms office|microsoft)(?![\p{L}])/iu.test(t.name) && relevantJob.some(Boolean) && skills.length >= 3 && t.src.every((id) => structure.jobs.some((j, i) => !relevantJob[i] && j.body.includes(id)))) continue;
    // «Algo de JavaScript» no es una habilidad para anunciar suelta: queda contado en su trabajo.
    if (t.src.every((id) => new RegExp(`\\b(?:algo de|un poco de|some|a little) ${norm(t.name).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(norm(line.get(id) ?? "")))) continue;
    // «Arnés», «tableta», «máquina» son cosas de la tarea, no programas ni equipos que alguien busque.
    if (!mentions(posting, t.name) && t.src.every((id) => { const own = clean.get(id) ?? line.get(id) ?? ""; const at = norm(own).indexOf(norm(t.name)); return at >= 0 && norm(own).length === own.length && /^\p{Ll}/u.test(own.slice(at)) && contentWords(t.name).length === 1 && !PROPER[norm(t.name)] && !PROGRAMS.test(capital(t.name)); })) continue;
    if (measured(name) || /^(?:neveras?|transportadoras?|motores|lineas? de [a-z]+|bandas transportadoras|mobile apps?|movil(?:es)?|camion(?:es)?)$/.test(norm(name))) continue;
    // «Excel intermedio» en sus habilidades y «Excel básico» en un trabajo viejo: vale la que la persona puso en su lista.
    if (skills.some((x) => mentions(x, name.replace(/\s*\(?(?:b[aá]sic[oa]|intermedi[oa]|avanzad[oa]|basic|intermediate|advanced)\)?\s*/giu, " ").trim()))) continue;
    if (!translate && !skills.some((x) => mentions(x, name))) skills.push(capital(calm(levelled(name, t.src.map((id) => clean.get(id) ?? line.get(id) ?? "").join("\n")))));
  }
  for (const x of labelled) if (usable.some((t) => norm(t.term) === norm(x) || mentions(t.term, x) || mentions(x, t.term)) && !skills.some((k) => mentions(k, x))) skills.unshift(capital(x));
  // Lo que se anuncia arriba y el CV dice con esas palabras también es una habilidad: muchos filtros solo miran esa lista.
  if (!translate) for (const x of headline.terms) if (x.length <= 40 && source.lines.some((l) => structure.jobs.some((j) => j.body.includes(l.id)) && ` ${norm(l.text)} `.includes(` ${norm(x)} `)) && !skills.some((k) => mentions(k, x) || mentions(x, k))) skills.push(capital(x));
  // «Conozco muy bien las rutas»: es una frase, no una habilidad. No se pierde: va aparte.
  const phrases = structure.skills.flatMap((id) => (clean.get(id) ?? line.get(id) ?? "").split(/[,;|]\s*/)).map(trim).filter((x) => (SKILL_PHRASE.test(norm(x)) && contentWords(x).length > 2) || OFFERED.test(norm(x)));
  const listed_ = (x: string) => structure.skills.some((id) => norm(`${line.get(id) ?? ""}\n${clean.get(id) ?? ""}`).includes(norm(x)));
  // «Clústeres de Kubernetes» reemplazaba a «Kubernetes», que la persona sí puso en su lista: queda la suya.
  const ownList = good ? splitSkills(structure.skills.map((id) => clean.get(id) ?? line.get(id) ?? "")) : [];
  const swallows = (x: string) => !listed_(x) && ownList.some((o) => contentWords(o).length > 0 && mentions(x, o));
  // «Analizar requerimientos», en una lista de habilidades, es «Análisis de requerimientos».
  const nouns = (made: TailoredCv): TailoredCv => ({ ...made, skills: made.skills.map((x) => asNoun(x, lang)).filter((x) => !notASkill(x, source.city) && (listed_(x) || !asTask(x)) && (!good || listed_(x) || contentWords(x).length > 1 || PROGRAMS.test(x) || structure.tools.some((t) => mentions(t.name, x))) && !made.credentials.some((c) => norm(c.name) === norm(x))).filter((x, i, all) => all.findIndex((y) => norm(y) === norm(x)) === i) });
  // «Escucho los reclamos y los pasé», de quien escribió «y los paso»: en el trabajo de hoy, los verbos van como los dijo.
  if (lang === "es") structure.jobs.forEach((j, i) => {
    if (j.end === "actual") bullets[i] = bullets[i].map((b) => ({ ...b, text: presentAgain(b.text, b.from.map((f) => clean.get(f.line) ?? f.text)) }));
  });
  // «Redes sociales: una cuenta pasó de 1.121 a 5.221»: se dice en la misma frase.
  bullets.forEach((list) => list.forEach((b) => { b.text = b.text.replace(/^Redes sociales: una cuenta (?=\p{L})/u, "Una cuenta de redes sociales "); }));
  // «Lectura de planos» arriba y «planos sencillos» abajo: el límite que la persona puso va también en el perfil.
  profile = profile.map((p) => ({ ...p, text: keepLimit(p.text, source.lines.map((l) => (translate ? clean.get(l.id) ?? "" : clean.get(l.id) ?? l.text))) }));
  // «Algo de Python» no es «Manejo Python»: lo que la persona dijo a medias no se anuncia arriba.
  profile = profile.map((p) => (p.how === "original" ? p : { ...p, text: withoutHalf(p.text, source.lines.map((l) => l.text)) }));
  // Una frase que cita dos renglones y solo cuenta uno: el otro no está dicho, y vuelve abajo como su propia tarea.
  if (lang === "es") bullets.flat().forEach((b) => { b.text = firstAccent(b.text, b.from.map((f) => clean.get(f.line) ?? "").join("\n")); });
  bullets.forEach((list) => list.forEach((b) => { if (b.from.length > 1) b.from = reallyTold(b.text, b.from, (id) => clean.get(id) ?? line.get(id) ?? "", lang); }));
  const inOwnWords = (made: TailoredCv): TailoredCv => (good && !translate ? { ...made, skills: [...new Set(made.skills.flatMap((x) => (swallows(x) ? ownList.filter((o) => mentions(x, o)) : adds_(x) ? [x] : [])))].map(ownCase) } : made);
  // Con su propia lista, de la vacante solo entra un programa que la persona también nombra: «Requerimientos de la UGPP» o «Response time» no son habilidades.
  const adds_ = (x: string) => listed_(x) || /^\p{Lu}[\p{Lu}\d]+(?!\p{L})/u.test(x) || ((structure.tools.some((t) => norm(t.name) === norm(x)) || usable.some((t) => t.kind === "herramienta" && norm(t.term) === norm(x))) && (!/\s/.test(x) || /(?!^)\p{Lu}/u.test(x)));
  const build = () => inOwnWords(nouns(asWritten(assemble({ source, structure, heads, headline: headline.text, summary: profile, bullets, terms: usable.filter((t) => literal(t) && (t.kind === "herramienta" || !named.includes(t))), skills, lang, extra: [...phrases, ...extraLines(structure, source, clean)] }), lang)));
  let cv = build();
  // Lo que solo quedó en el perfil, o se cayó con un término rechazado, también va en su trabajo.
  structure.jobs.forEach((j, i) => {
    const told = [phrasesOf({ ...cv, summary: "" })].join("\n");
    for (const u of untold(source.lines.filter((l) => j.body.includes(l.id) && !refused.has(l.id) && !bullets[i].some((b) => b.from.some((f) => f.line === l.id))), clean, told, HEADING, false, true)) {
      if (bullets[i].some((b) => b.from.some((f) => f.line === u.line))) continue;
      bullets[i].push({ id: `b${i}.${bullets[i].length}`, text: asSaid(j, u.line), from: cite([u.line]), terms: [], how: "original" });
    }
  });
  cv = build();
  // Una tarea a la que se le perdió una parte vuelve completa, con las palabras de la persona.
  if (cvLang === lang) {
    const short = untold(source.lines.filter((l) => !foreignLine(l.text, lang)), clean, phrasesOf(cv), HEADING);
    let restored = false;
    structure.jobs.forEach((j, i) => {
      bullets[i] = bullets[i].map((b) => {
        const id = b.from[0]?.line;
        const gap = short.find((u) => u.line === id && j.body.includes(id));
        if (!gap || b.from.length !== 1 || b.how === "original") return b;
        restored = true;
        fallbacks.push({ id: `${i}:L${id}`, action: "original", reason: `Se perdió «${gap.text}»` });
        const text = asSaid(j, id);
        return { ...b, text, how: "original" as const, terms: b.terms.filter((t) => mentions(text, t)) };
      });
    });
    if (restored) cv = build();
  }
  keepLoose(cv, source, clean, structure, posting);
  // Una sección entera para «Waze», que ya está arriba, hace ver a la persona con menos de lo que sabe.
  const above = [cv.headline, ...profile.filter((p) => p.id !== "s9").map((p) => p.text), ...cv.experience.flatMap((e) => e.bullets)].join("\n");
  if (cv.skills.length < 3 && cv.skills.every((x) => mentions(above, x))) cv.skills = [];
  // «Auxiliar de enfermería, servicio de hospitalización»: el área que va junto al cargo se queda con el cargo.
  structure.jobs.forEach((j, i) => {
    const e = cv.experience[i];
    const area = untold(source.lines.filter((l) => j.head.includes(l.id) && !j.body.includes(l.id)), clean, [e.role, e.company, e.city, e.dates, ...cv.experience.flatMap((x) => [...x.bullets, x.company])].join("\n"), HEADING).find((u) => contentWords(u.text).length >= 2 && u.text.length <= 45 && !/\d/.test(yearsInFigures(norm(u.text))));
    // «(remote)» junto a la empresa: trabajar a distancia también es un dato del cargo.
    if (e && !e.city && source.lines.some((l) => j.head.includes(l.id) && DISTANT.test(norm(l.text)))) {
      const mixed = source.lines.some((l) => j.head.includes(l.id) && /\b(?:hybrid|hibrid[oa])\b/.test(norm(l.text)));
      e.city = lang === "es" ? (mixed ? "Híbrido" : "Remoto") : mixed ? "Hybrid" : "Remote";
    }
    if (area) e.role = e.role ? `${e.role}, ${area.text.charAt(0).toLowerCase()}${area.text.slice(1)}` : capital(area.text);
  });
  const trace: Trace[] = [
    { id: "headline", text: headline.text, from: cite(headline.src), terms: headline.terms, how: "computed" },
    ...profile,
    ...bullets.flat(),
    ...cv.skills.map((s, i): Trace => {
      const t = [...usable, ...aside].find((u) => norm(u.term) === norm(s) || norm(asNoun(u.term, lang)) === norm(s));
      const from = t ? t.src : [...structure.skills.filter((id) => norm(both([id])).includes(norm(s))), ...structure.tools.filter((x) => norm(x.name) === norm(s)).flatMap((x) => x.src.slice(0, 1))];
      return { id: `k${i}`, text: s, from: cite(from), terms: t ? [t.term] : [], how: t ? "adapted" : "original" };
    })
  ];
  emit({ type: "checked", texts: trace.length, fixed: caught.length, kept: fallbacks.filter((f) => f.action === "original").length });
  // «Tools: A, B» suelta: solo se calla si cada cosa quedó en las habilidades.
  const used = (t: string) => /^(?:methodologies|metodolog[ií]as|technologies|tecnolog[ií]as|tools|software|skills|stack|herramientas|sistemas|programas|habilidades)(?:\s*\([^)]*\)| (?:and|y|&) \p{L}+)?\s*:/iu.test(t.trim()) && splitSkills([t]).every((x) => cv.skills.some((k) => mentions(k, x)));
  const leftOut = () => {
    // «Sacar los pedidos con la lista» dicho como «picking» sí quedó contado.
    const named = (text: string) => !isTrait(text) && usable.some((t) => t.quote.length > 8 && mentions(shownIn, t.term) && (norm(text).includes(norm(t.quote)) || norm(t.quote).includes(norm(text))));
    const label = /^(?:ciudad|direccion|telefonos?|tel|celular|cel|correo|e?-?mail|fecha|nombres?|apellidos|edad|sexo|nacionalidad)\b[^:]{0,20}:?/;
    // «Pass the hard ones to tier 2» quedó como «escalated complex issues to tier 2»: contado con otras palabras y ya verificado.
    const retoldAs = (u: { line: number; text: string }) => bullets.flat().some((b) => b.how === "adapted" && b.from.some((f) => f.line === u.line) && (() => { const w = norm(u.text).split(/[^a-z0-9]+/).filter((x) => x.length > 3 || /^\d+$/.test(x)); const t = norm(b.text).split(/[^a-z0-9]+/); return /\d/.test(u.text) && w.filter((x) => t.includes(x)).length >= Math.max(2, w.length * 0.3); })());
    // «Busco clientes en los parqueaderos» que quedó como «Busqué clientes en los parqueaderos» no está por fuera.
    const told = (text: string) => { const words = contentWords(text).slice(1); const [only] = contentWords(text); if (!words.length && only && /o$/.test(only) && contentWords(phrasesOf(cv)).some((x) => x === only.replace(/o$/, "e") || x === only.replace(/o$/, "aba"))) return true; return words.length >= 2 && phrasesOf(cv).split("\n").some((p) => { const own = contentWords(p); return words.every((w) => own.some((x) => sameWord(w, x))); }); };
    // «Spanish: Native (C2)» quedó como «Español (C2)», y «B.S. in Civil Engineering» como «Ingeniería Civil»: ya están. Con dos estudios en el mismo renglón, cada uno trae sus palabras traducidas.
    const tongues = structure.languages.length > 0 && cv.languages.length >= structure.languages.length ? structure.languages.flatMap((l) => l.src) : [];
    const degree = (u: { line: number; text: string }) => structure.education.some((e) => e.src.includes(u.line)) && contentWords(u.text).filter((w) => !/^(?:licenciatura|licenciad[oa]|titulo|grado)$/.test(w) && !contentWords(phrasesOf(cv)).some((x) => sameWord(w, x))).length <= (translate ? 2 * structure.education.filter((e) => e.src.includes(u.line)).length : 0) && numbersIn(u.text).every((n) => numbersIn(phrasesOf(cv)).includes(n));
    // Traducida, «Inbound calls, entre 55 y 70 al día» está en la tarea que la cita con sus mismas cifras, y «SISTEMAS: SAP WM, Excel básico», en las habilidades.
    const moved = (u: { line: number; text: string }) => translate && ((/\d/.test(u.text) && bullets.flat().some((b) => b.from.some((f) => f.line === u.line) && numbersIn(u.text).every((n) => numbersIn(b.text).includes(n)))) || (structure.skills.includes(u.line) && splitSkills([line.get(u.line) ?? ""]).length <= cv.skills.length));
    // «De marzo del dos mil dieciocho a la fecha» ya está, en cifras, junto a su trabajo.
    const onlyDates = (text: string) => ranged(text) && datesIn(text).every((d) => cv.experience.some((e) => e.dates.includes(d.slice(0, 4)))) && !newWords(yearsInFigures(norm(text)).replace(/\d+/g, " "), DATE_WORDS).some((w) => !CURRENT.test(w));
    const inSkills = (text: string) => contentWords(text).length > 0 && contentWords(text).every((w) => cv.skills.some((k) => contentWords(k).some((x) => sameWord(w, x))));
    const rest = untold(source.lines, clean, phrasesOf(cv), HEADING, true).filter((u) => !(source.city && contentWords(u.text).length <= 1 && mentions(line.get(u.line) ?? "", source.city)) && !degree(u) && !(tongues.includes(u.line) && contentWords(u.text).length <= 6)).filter((u) => !told(u.text) && !moved(u) && !inSkills(u.text.replace(ALSO, "").replace(/^(?:some|algo de|un poco de) /iu, "")) && !onlyDates(u.text) && !retoldAs(u) && !/^(?:before (?:that|this)|antes(?: de eso)?|after that|despues(?: de eso)?|ahora|now|currently|actualmente)$/.test(norm(u.text).trim()) && (isTrait(u.text) || !(used(line.get(u.line) ?? "") || used(clean.get(u.line) ?? ""))) && !named(u.text) && !(label.test(norm(u.text)) && contentWords(u.text).length <= 3));
    // Lo que quedó fuera se dice con las palabras de la persona, no con la traducción.
    return [...new Set(rest.map((u) => u.line))].map((id) => {
      const parts = rest.filter((u) => u.line === id).map((u) => u.text).join(", ");
      const own = line.get(id) ?? "";
      return translate && !norm(own).includes(norm(rest.find((u) => u.line === id)!.text)) ? own.replace(/^[\s•·*–—-]+/, "").trim() : parts;
    });
  };
  const told_ = [...report.covered, ...report.near, ...report.missing].map((x) => x.term);
  const uncompared = unlisted(points, told_, report.confirm);
  // Y lo que nadie sacó de la vacante: ningún renglón que pida algo se queda sin decirse.
  uncompared.push(...unheard(job.text, [...told_, ...report.confirm, ...uncompared, job.title], [source.city]));
  // «C#» que el lector no contestó y el CV nombra tal cual: no es algo «sin comparar».
  const tongues_ = languageNeeds(job.text, source.lines, detectLanguage(job.text) ?? "es");
  for (const x of [...uncompared]) {
    // «Excellent written and spoken English» con «English (C1)»: sí hay con qué comparar.
    const need = contentWords(x).length <= 7 ? tongues_.find((l) => l.name.test(norm(x)) && l.quote) : undefined;
    const spoke = need && source.lines.find((l) => l.id === need.line);
    if (need && spoke && /\b(?:ingles|english|frances|french|portugues|portuguese)\b.{0,12}\b(?:[bc][12]|avanzad|advanced|fluid|fluent|nativ|bilingu)/.test(norm(spoke.text)) && need.state === "covered") {
      uncompared.splice(uncompared.indexOf(x), 1);
      report.covered.push({ term: x, must: true, quote: need.quote, src: [need.line], kind: "idioma" } as Report["covered"][number]);
      continue;
    }
    // «1 año de experiencia en máquina plana» de quien es «operaria de máquina plana» desde 2017: lo dicen su cargo y sus fechas.
    const asks = /\b(\d{1,2})\+? (?:anos?|years?)\b/.exec(norm(x));
    const topic = asks ? contentWords(x).filter((w) => !/^(?:\d+|minimo|menos|least|anos?|years?|experiencia|experience|cargo)$/.test(w)) : [];
    const held = topic.length ? structure.jobs.find((j) => j.kind === "job" && j.end && topic.every((w) => contentWords(j.role).some((o) => sameWord(w, o))) && monthsIn([j], now) >= Number(asks![1]) * 12) : undefined;
    const post = held && source.lines.find((l) => held.head.includes(l.id));
    if (post) {
      uncompared.splice(uncompared.indexOf(x), 1);
      report.covered.push({ term: x, must: true, quote: shortened(bareLine(post.text), 160), src: [post.id], kind: "anos" } as Report["covered"][number]);
      continue;
    }
    const at = contentWords(x).length <= 3 && x.length <= 30 ? source.lines.find((l) => mentions(l.text, x) && standing(l.text, x) === "has") : undefined;
    if (!at) continue;
    uncompared.splice(uncompared.indexOf(x), 1);
    report.covered.push({ term: x, must: points.find((p) => p.ask === x)?.must ?? false, quote: at.text, src: [at.id], kind: "conocimiento" } as Report["covered"][number]);
  }
  // Lo que falta de verdad y lo que solo está dicho de otra forma no se muestran igual.
  const told_lines = source.lines.filter((l) => structure.about.includes(l.id) || structure.jobs.some((j) => j.body.includes(l.id)));
  if (fit !== "no") for (const x of [...report.missing]) {
    if (["anos", "licencia", "idioma", "estudio", "herramienta", "condicion", "personal"].includes(kindOf(x.term) ?? "") || /deseable|nice to have|\bplus\b/.test(norm(x.term))) continue;
    const at = alsoSaid(x.term, told_lines);
    if (!at) continue;
    report.missing.splice(report.missing.indexOf(x), 1);
    report.near.push({ term: x.term, must: x.must, quote: at.text.replace(/^[^\p{L}\d]+/u, ""), note: /\bvigente/.test(norm(x.term)) && !/\bvigente/.test(norm(at.text)) ? "No dice si sigue vigente." : at.whole ? "Tu CV habla de esto. Mira si es justo lo que piden." : "Tu CV habla de una parte. Mira si alcanza para lo que piden." });
  }
  if (fit !== "no") for (const x of [...uncompared]) {
    const at = alsoSaid(x, told_lines);
    if (!at) continue;
    uncompared.splice(uncompared.indexOf(x), 1);
    report.near.push({ term: x, must: false, quote: at.text.replace(/^[^\p{L}\d]+/u, ""), note: at.whole ? "Tu CV habla de esto. Mira si es justo lo que piden." : "Tu CV habla de una parte. Mira si alcanza para lo que piden." });
  }
  // Un requisito coincide cuando el CV sostiene todas sus partes: «contratistas y temporales» con «contratistas» es solo una.
  const whole_cv = `${source.lines.map((l) => `${l.text}\n${clean.get(l.id) ?? ""}`).join("\n")}\n${cv.headline}`;
  for (const c of [...report.covered]) {
    const absent = ["tarea", "conocimiento", "herramienta"].includes(kindOf(c.term) ?? c.kind) ? unsupported(c.term, whole_cv) : [];
    if (!absent.length) continue;
    report.covered = report.covered.filter((x) => x !== c);
    report.near.push({ term: c.term, must: c.must, quote: c.quote, note: `Tu CV muestra una parte. No vi ${absent.map((x) => `«${x}»`).join(" ni ")}.` });
  }
  const translated_ = !sameTongue(job.text, source.lines.map((l) => l.text).join("\n"));
  return {
    unread: uncompared,
    cv, fit, fitReason: reasonOf({ ...report, ...shownReport(), fit }, headline.role, bindingLacks({ ...report, ...shownReport() }, points, job.text)), covered: shownReport().covered, near: shownReport().near.map((n) => ({ ...n, note: levelNote(n, source.lines) || (/^No vi /.test(n.note ?? "") && headline.terms.some((t) => norm(t) === norm(n.term)) ? "Tu CV no lo dice con ese nombre; ábrelo y mira si es lo que piden." : n.note) || unsaidIn(n, source) || whyNear(n, source.lines) })).map(({ note: said, ...n }) => { const note = trueNote(said, n, source.lines, translated_, now.getFullYear()); return note ? { ...n, note } : n; }), missing: report.missing.map((m) => ({ ...m, term: m.term.replace(/(?<=\p{L}{3})\.$/u, "") })), confirm: report.confirm,
    trace, caught, fallbacks, removedFromCv: source.removed, job: { title: needs.title || job.title, company: needs.company },
    leftOut: leftOut(),
    calls: client.calls
  };
}

/** Quien solo ha ayudado los fines de semana se presenta con sus estudios y dice eso mismo, sin años de cargo. */
function casualOpening(s: Structure, heads: Heads, source: CvSource, lang: Lang): Trace | null {
  const job = s.jobs.find((j) => j.kind === "job" && casualJob(j, source.lines));
  const study = heads.education[0];
  if (!job || !study) return null;
  const weekend = source.lines.some((l) => [...job.head, ...job.body].includes(l.id) && /fines? de semana|weekends?/.test(norm(l.text)));
  const span = job.start && job.end && job.end !== "actual" ? (lang === "es" ? ` entre ${job.start.slice(0, 4)} y ${job.end.slice(0, 4)}` : ` from ${job.start.slice(0, 4)} to ${job.end.slice(0, 4)}`) : "";
  const worked = weekend && job.company ? (lang === "es" ? `; ayudé los fines de semana en ${job.company}${span}` : `; helped on weekends at ${job.company}${span}`) : "";
  return { id: "s0", text: `${capital(study.name)}${worked}`, from: [...study.src, ...job.head].map((line) => ({ line, text: "" })), terms: [], how: "computed" };
}

/** «Subí la exactitud de 94,1% a 99,3% mediante conteos diarios» → sin el cómo, que se cuenta en la tarea. Quitar el final no agrega nada. */
/** «139 uniformes con 2 compañeras»: lo que se hizo entre varios se cuenta con los demás. */
const TOGETHER = /\b(?:con|with)(?: (?:otr[oa]s|other|mis?|my|l[oa]s|\d+|un|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez|two|three|four|five|six))* (?:companer|colega|obrer|auxiliar|ayudant|asesor|operari|tecnic|person|socio|desarrollador|developer|colleague|coworker|teammate|people|equipo|team\b)/;
export function curtail(text: string): string {
  if (text.length < 60) return text;
  // «Automaticé 180 casos con Selenium; la regresión pasó de…»: arriba basta lo primero, si ya trae su cifra.
  const [lead, more] = text.split(/;\s+/);
  if (more && lead.length >= 35 && numbersIn(lead).some((n) => !/^(19|20)\d\d$/.test(n)) && /^\p{L}+(?:é|í|o|ed|ilt|ew|ade|an|ut)(?!\p{L})/u.test(lead)) return lead;
  const last = Math.max(...[...text.matchAll(/\d[\d.,]*\s?%?/g)].map((m) => m.index + m[0].length), 0);
  const at = last ? text.slice(last).search(/,? (?:mediante|con|usando|gracias a|a trav[eé]s de|para|by|using|with|through|via) /) : -1;
  const short = at < 0 ? text : text.slice(0, last + at);
  // «80 pedidos con la lista al día»: esa frecuencia es de la cifra y no se puede quitar.
  if (TOGETHER.test(norm(text)) && !TOGETHER.test(norm(short))) return text;
  const paced = /\b(?:al|por|cada|per|an?|every) (?:dia|semana|mes|ano|turno|noche|day|week|month|year|shift)\b/.test(norm(text.slice(short.length)));
  return short.length >= 25 && !paced && !/[(«"]/.test(short.slice(last)) ? short : text;
}

/** «…como conductor en Transportes X» sobra cuando la primera frase ya lo dijo. */
export function unsaid(text: string, opening: string): string {
  const tail = / (?:como|as an?) (\p{L}.{3,90}?)\.?$/iu.exec(text);
  const said = new Set(contentWords(opening));
  return tail && opening && contentWords(tail[1]).every((w) => said.has(w)) ? `${text.slice(0, tail.index)}.` : text;
}

/** Grupos de dos o más palabras que la línea y la vacante escriben igual. */
export function shared(own: string, posting: string): string[] {
  const hay = ` ${norm(posting).replace(/[^a-z0-9+#]+/g, " ")} `;
  const out: string[] = [];
  for (const part of own.split(/[.;:,()•]+/)) {
    const words = part.trim().split(/\s+/).filter(Boolean);
    for (let i = 0; i < words.length; i++) {
      for (let j = Math.min(words.length, i + 6); j > i + 1; j--) {
        const run = words.slice(i, j).join(" ");
        const plain = norm(run).replace(/[^a-z0-9+#]+/g, " ").trim();
        if (contentWords(words[i]).length && contentWords(words[j - 1]).length && contentWords(run).length >= 2 && !/\d/.test(run) && hay.includes(` ${plain} `)) {
          out.push(run);
          i = j - 1;
          break;
        }
      }
    }
  }
  return out;
}

/** Tipos de herramienta que una marca del CV ya demuestra: tener PostgreSQL es tener una base de datos SQL. */
const BRANDS: [RegExp, RegExp][] = [
  [/^(?:sql databases?|relational databases?|bases? de datos (?:relacional(?:es)?|sql)|sql)$/, /\b(?:postgresql|postgres|mysql|mariadb|sql server|oracle database)\b/i],
  [/^(?:crm|sistemas? crm|herramientas? crm|crm (?:tools?|systems?))$/, /\b(?:salesforce|hubspot|zoho crm|pipedrive)\b/i],
  [/^(?:hojas? de calculo|spreadsheets?)$/, /\b(?:excel|google sheets)\b/i]
];

/** Forma, no verdad: el verificador ya lo aprobó, pero no se lee como un CV. */
/** Lo que hizo a ratos o un solo año sirve de prueba, no de titular. */
const OCCASIONAL = /\b(?:cuando falta|cubri[ao]? |cubria|reemplac|reemplaz|algo de|sencill|basic[oa]s?\b|filled in|a bit of|some )|^[^a-z]*(?:en|in|during|durante) (?:19|20)\d\d\b/;

/** Una frase del perfil que mezcla nombres con verbos («Digité facturas, manejo de caja y dejé…») o que no dice quién hizo qué. Mejor la frase de siempre que una mal armada. */
export function untidy(text: string, lang: Lang): boolean {
  if (/^(?:Experiencia en|Experience (?:in|with)) /.test(text)) return false;
  if (lang === "en") return /^(?:refunds|responsible|experience|management|support for)\b/i.test(text) || /^\p{L}+(?:tion|ment)\b/iu.test(text);
  const first = /^\p{L}+/u.exec(text)?.[0].toLowerCase() ?? "";
  if (!/^(?:el|la|los|las|mis?|soy|fui|hice|hago|tuve|tengo|puse|pongo|di|doy|vi|estuve|estoy|mantuve|mantengo|obtuve|conduje|reduje|produje|traduje|introduje|propuse|dispuse|compuse|repuse|contuve|sostuve|intervine|previne|extraje|traje|dije|digo)$/.test(first) && !/[éí]$|(?:aba|ía)$/.test(first) && !isVerb(first)) return true;
  if (/^(?:manejo|control|registro|apoyo|cargo|trabajo|cierre|diseño|desarrollo|reparto) (?:de|del) /i.test(text)) return true;
  const verb = /^(?:(?:l[oae]s?|les?|me|se l[oae]s?) )?\p{L}+[éí](?!\p{L})|^(?:hice|tuve|puse|di|fui|hago|tengo|pongo|doy)(?!\p{L})/iu;
  const parts = text.split(/, (?:y |e )?|; | y | e (?=h?i)/u);
  const nouns = parts.slice(1).filter((p) => /^(?:\p{Ll}+(?:ción|miento|aje)|manejo|control|registro|apoyo|cierre|armado|reunión|gestión) (?:de|del|al?) /u.test(p));
  // «Hice control de calidad, manejo de inventario y registro…» sí es una lista de cosas que hizo.
  return nouns.length > 0 && !(/^(?:hice|hago|tuve|tengo|brind|llev|realic|apoy)/i.test(parts[0]) && !parts.slice(1).some((p) => verb.test(p)));
}

export function clumsy(text: string, lang: Lang): string {
  const [first = "", second = ""] = norm(text).split(/[^a-z]+/);
  const raw = /^\p{L}+/u.exec(text)?.[0].toLowerCase() ?? "";
  const verb = /[éí]$/.test(raw) || /^(hice|puse|tuve|mantuve|estuve|obtuve|traje|di|fui|vi|supe|pude|conduje|reduje|produje|traduje|introduje|dije|propuse|dispuse|compuse|repuse|contuve|sostuve|soy|doy|voy|estoy|mantengo|hago|pongo)$/.test(raw) || (/[a-z]o$/.test(raw) && !/(miento|cio|rio|ado|ido|to|ajo|ipo|uno|empo|eso|icio|ulo|ogo|smo)$/.test(raw)) || /^(atiendo|vendo|surto|remito|emito|visito|audito|edito|gestiono|tramito|inserto|ejecuto|oriento|presento|levanto|monto|pinto|corto|trabajo|redacto|facturo|completo|reparto|imparto|dicto|limito|solicito|recluto|contacto|capacito|ajusto|asisto|registro|administro|suministro)$/.test(raw);
  if (lang === "es" && !verb) return `Empieza con el verbo en primera persona, no con «${first}».`;
  if (lang === "en" && /^(?:with|by|\p{L}+(?:ed|en) by) /iu.test(text)) return "Start with what the person did: «Built…», «Fixed…», not with who reported it or who helped.";
  if (lang === "en" && /^\p{L}+(?: \p{L}+){0,2}: /u.test(text)) return "Do not start with a label and a colon. Start with the verb.";
  if (lang === "en" && /; (?:went|rose|fell|dropped|grew) /.test(text)) return "«…; went from» has no subject. Say what went from one figure to the other.";
  if (lang === "es" && /^hic[eo] (?:el |la )?\w+(?:ado|cion) .*? y \w+(?:e|i|o) (?:para|en|de)\b/.test(norm(text)) && /^\p{L}+ .*? y \p{L}+[éí] /u.test(text)) return "Mezcla un nombre con un verbo. Usa dos verbos: «Pegué bloque y pañeté…».";
  if (lang === "es" && /, algo de .+ en (?:la|el) /.test(norm(text))) return "El término quedó pegado a la fuerza. Di la tarea con las palabras de la línea.";
  if (lang === "en" && /^\p{L}+ing of /iu.test(text)) return `Start with a past or present verb, not with «${first}».`;
  if (lang === "en" && /^\p{L}+ \d[\d,.]* \p{L}+ (?:database|list|file|spreadsheet)\b/iu.test(text)) return "Broken English. Say «a database of 1,300 patients», not «1,300 patient database».";
  if (lang === "en" && /\bperformed \p{L}+ tracking\b/iu.test(text)) return "Say «tracked supplier deliveries» or «handled delivery tracking», not «performed … tracking».";
  if (/^(induzco|induje) /.test(norm(text))) return "Di «Hago la inducción de…».";
  if (/vehiculos en camiones/.test(norm(text))) return "«vehículos en camiones» no se dice. Di «Cargué y descargué camiones».";
  if (lang === "es" && /^(posicione|posiciono|destaque|destaco|ubique) en /.test(norm(text))) return "Le falta el «me». Di «Quedé en…» o «Estuve en…», según lo que dice la línea.";
  if (/^limpi[eo]\b.*\by (?:hice )?(?:el |la )?(?:aseo|limpieza|manejo)\b/.test(norm(text))) return "«Limpié… y el aseo de…» no se dice. Di «Hice el aseo de… y de…».";
  if (lang === "es" && /\b(?:entregu?[eo]|lleve|llevo) .* y (?:recaud|cobr)[eo]$/.test(norm(text))) return "Queda a medias. Di qué recaudó, con las palabras de la línea: «hice el recaudo».";
  if (/\bademas de (?:su|sus) \p{L}+$/u.test(norm(text))) return "«…además de su diseño» queda colgado. Une los dos verbos: «Diseño y mantengo…».";
  if (lang === "es" && /^(?:hice|hago|realic[eo]|ejecut[eo]) .{3,45}\b(?:completad|realizad|ejecutad|efectuad|terminad)[oa]s?\b/.test(norm(text))) return "«Hago… completado» no se dice. Usa las palabras de la línea.";
  if (lang === "es" && /^\p{L}+ (?:grupo|equipo|contabilidad|cierre|presupuesto|inventario) /iu.test(text) && !/^(?:tuve|tengo|gane|gano) /.test(norm(text))) return "Le falta el artículo: «Coordino un equipo…», «Cierro la contabilidad…».";
  if (/^(?:trabajo|trabaje) en (?:mensajeria|auditorias?|conciliaciones|medios|despliegue)\b/.test(norm(text))) return "Suena vacío. Di qué se hizo, con las palabras de la línea.";
  if (/^(?:registr[eo]|hice|hago|realic[eo]) (?:la )?digitacion\b/.test(norm(text))) return "Di «Digité…».";
  if (/^(?:hice|hago|llev[eo]|realic[eo]|ejecut[eo]) (?:el |la )?(?:manejo|ensenanza)\b/.test(norm(text))) return "Suena a formulario. Usa el verbo de esa tarea: «Manejé…», «Enseñé…».";
  if (lang === "en" && /^perform(?:ed)? .+ by \p{L}+ing\b/iu.test(text)) return "Say what was done with its own verb: «Kept the calendars of 2 founders», not «Performed calendar management by keeping…».";
  if (/^gestion[eo] (?:el |la )?(?:manejo|gestion|administracion)\b/.test(norm(text))) return "Dice dos veces lo mismo. Usa un solo verbo: «Manejé…».";
  // «Cierro el cierre contable», «Programé la programación»: el verbo y lo que hace son la misma palabra.
  const echo = contentWords(text).slice(1, 3).find((w) => w !== first && w.length > 4 && first.length > 4 && w.slice(0, 5) === first.slice(0, 5));
  if (echo) return `«${first}» y «${echo}» son la misma palabra. Cambia el verbo: «Hago», «Llevo», «Preparo».`;
  const long = contentWords(text).filter((w) => w.length > 5);
  const twice = long.find((w, i) => long.indexOf(w) !== i);
  if (twice) return `Repite «${twice}». Dilo una sola vez, como lo diría una persona.`;
  if (/^(realice|ejecute|efectue|realizo|ejecuto) ?/.test(first) && /^(el|la|los|las)?$/.test(second) === false && /^(manejo|uso|gestion)$/.test(second)) return `«${first} ${second}» suena a formulario. Usa un verbo propio de la tarea.`;
  if (lang === "es" && /, \p{L}+(?:ando|iendo|yendo) [^,]+$/u.test(text)) return "Termina con un gerundio pegado. Une las dos cosas con «y», o di solo la principal.";
  if (lang === "es" && /^(?:hice|hago) (?:la )?operacion de\b/.test(norm(text))) return "Suena a formulario. Di «Manejé…» u «Operé…».";
  if (/, handling [a-z ]+$/.test(norm(text))) return "The term is glued to the end. Say it once, with its own verb.";
  if (/, (realizando|ejecutando|gestionando|aplicando|efectuando|performing|managing) /.test(norm(text))) return "Repite la idea con un gerundio. Di cada cosa una sola vez.";
  return "";
}

/** Dos textos sobre la misma línea que cuentan lo mismo: queda el que más dice, sin perder cifras. */
export function oncePerLine<T extends { text: string; src: number[] }>(items: T[], lines: (ids: number[]) => string, worth: (t: T) => number): T[] {
  const told = (t: T) => new Set(contentWords(lines(t.src)).filter((w) => contentWords(t.text).some((x) => sameWord(w, x))));
  const kept: T[] = [];
  for (const item of items) {
    const twin = kept.findIndex((k) => {
      if (!k.src.some((id) => item.src.includes(id))) return false;
      const [a, b] = [told(k), told(item)];
      const small = Math.min(a.size, b.size);
      return small === 0 || [...a].filter((w) => b.has(w)).length / small >= 0.5;
    });
    if (twin < 0) {
      kept.push(item);
      continue;
    }
    const other = kept[twin];
    const [more, less] = worth(item) > worth(other) || (worth(item) === worth(other) && told(item).size > told(other).size) ? [item, other] : [other, item];
    // La que pierde una cifra no puede ser la que queda.
    const best = lostNumbers(more.text, less.text).length && !lostNumbers(less.text, more.text).length ? less : more;
    kept[twin] = best;
  }
  return kept;
}

/**
 * «Prospección, cotizaciones y WhatsApp Business» → «cotizaciones en WhatsApp Business»: la persona las puso en una lista,
 * no dijo que una se hiciera con la otra. Devuelve el tramo que las une, o vacío.
 */
export function tied(text: string, evidence: string): string {
  const link = "(?:en|con|mediante|usando|por|a traves de|in|on|with|via|using|through|by)";
  const own = evidence.split("\n").map(norm);
  const flat = norm(text);
  for (const m of flat.matchAll(new RegExp(`([a-z0-9+#]{3,}) ${link} (?:(?:el|la|los|las|the|an?) )?([a-z0-9+#]{3,})`, "g"))) {
    const [whole, before, after] = m;
    // «En físico», «en inglés»: dice cómo, no con qué.
    if (/^(?:fisico|digital|ingles|espanol|english|spanish)$/.test(after)) continue;
    // «Con la lista» ya lo dijo la persona.
    if (own.some((l) => new RegExp(`\\b${link} (?:(?:el|la|los|las|the|an?) )?${after.replace(/[+]/g, "\\+")}(?![a-z0-9])`).test(l))) continue;
    const between = (a: string, b: string) => own.flatMap((l) => [...l.matchAll(new RegExp(`(?<![a-z0-9])${a.replace(/[+]/g, "\\+")}(?![a-z0-9])(.*?)(?<![a-z0-9])${b.replace(/[+]/g, "\\+")}(?![a-z0-9])`, "g"))].map((x) => x[1]));
    const gaps = [...between(before, after), ...between(after, before)];
    // Unidas solo por comas e «y» en todas partes donde la persona las nombra juntas.
    if (gaps.length && gaps.every((g) => /,|\b(?:y|e|and)\b/.test(g) && !new RegExp(`[.;:()]|\\b${link}\\b`).test(g))) return whole;
  }
  return "";
}

/**
 * «Trabajé en un evento de 347 personas» + «Lavaba los alimentos» → «Participé en
 * la manipulación de alimentos durante un evento para 347 personas»: falso. Dos
 * líneas caben en una frase solo si cada una queda en su propio tramo.
 */
export function fused(text: string, lines: string[]): boolean {
  const parts = text.split(/[,;:.](?!\d)\s*|\s(?:y|e|and)\s/u).map((x) => contentWords(x)).filter((x) => x.length);
  const only = lines.map((l, i) => contentWords(l).filter((w) => !lines.some((o, j) => j !== i && contentWords(o).some((x) => sameWord(w, x)))));
  const has = (part: string[], i: number) => part.some((w) => only[i].some((x) => sameWord(w, x)));
  const present = lines.map((_, i) => i).filter((i) => parts.some((part) => has(part, i)));
  // «3 restaurantes, con una cuenta que pasó de 1339 a 4283»: dice que esa cuenta es de ellos, y la persona no lo dijo.
  if (present.length > 1 && /, (?:con|with) (?:un|una|el|la|an?|the|one) [^,;.]+ (?:que|that|which) /iu.test(text) && !lines.some((l) => / (?:con|with) (?:un|una|el|la|an?|the|one) [^,;.]+ (?:que|that|which) /iu.test(l))) return true;
  // «…in Spanish and English for 55 accounts»: un mismo tramo trae algo de cada línea.
  return present.length > 1 && (parts.length < present.length || parts.some((part) => lines.filter((_, i) => has(part, i)).length > 1));
}

/** «Digité», no «Dígité»: en español una palabra lleva una sola tilde. */
const oneAccent = (t: string) => t.replace(/\p{L}+/gu, (w) => {
  const marks = [...w.matchAll(/[áéíóú]/gi)];
  if (marks.length < 2) return w;
  const last = marks[marks.length - 1].index;
  return [...w].map((c, i) => (i === last ? c : "áéíóúÁÉÍÓÚ".includes(c) ? c.normalize("NFD")[0] : c)).join("");
});
const trim = (t: string) => oneAccent(t).replace(/(?<=\p{L})zé(?=\s|$|,)/gu, "cé").replace(/^I (?=[a-z])/, "").replace(/^[\s•·*–—-]+/, "").replace(/^(funciones|responsabilidades|logros|functions|duties|responsibilities)\s*:\s*/i, "").replace(/[\s.;,]+$/, "").replace(/\b(EE\. ?UU|[ap]\.m)$/, "$1.").replace(/^\p{Ll}/u, (c) => c.toUpperCase());

/** Un requisito debe estar escrito en la vacante; si el modelo lo agregó, sale. */
const COUNT = ["cero", "un", "dos", "tres", "cuatro", "cinco", "seis", "siete", "ocho", "nueve", "diez"];
/** «6 meses» no son 6 años: el número vale solo si la vacante lo dice en años; en meses, se convierte; si no lo dice, no hay mínimo. */
export function statedYears(years: number, said: string): number {
  const n = `(?:${years}|${COUNT[years] ?? years}${years === 1 ? "|uno|one" : ""}|${["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten"][years] ?? years})`;
  if (new RegExp(`\\b${n}\\)?\\s*\\+?\\s*(?:o mas |or more |(?:a|-|to|y|o) \\d+ )?(?:anos?|years?|yrs?)\\b`).test(said)) return years;
  return new RegExp(`\\b${n}\\)?\\s*(?:mes|meses|months?)\\b`).test(said) ? years / 12 : 0;
}

/** «Gestión de compras» es más que «hacer órdenes de compra»: sin una palabra de mando en su línea, es solo parecido. */
const COMMAND = /^(?:gestion|administracion|direccion|gerencia|coordinacion|supervision|liderazgo|management|leadership)\b/;
const COMMANDS = /\b(?:gesti|admin|manej|dirig|direcc|geren|coordin|supervis|lider|encarg|respons|control|llev|a cargo|jef|manag|lead|led|own|run|ran|head|oversaw|overs)/;
/** «Técnico o tecnólogo en cocina» son dos opciones: basta tener una. «Agile/Scrum» también. */
export function choices(term: string): string[] {
  const m = /^(\p{L}+)\s+(?:o|u|or)\s+(\p{L}+)(\s.+)?$/u.exec(term.trim());
  if (m) return [`${m[1]}${m[3] ?? ""}`, `${m[2]}${m[3] ?? ""}`];
  // «Ingeniero civil o arquitecto»: cada lado se vale por sí solo, menos «afines» y parecidos.
  const sides = /^([^,;()]{4,40}?)\s+(?:o|u|or)\s+([^,;()]{4,40})$/u.exec(term.trim());
  if (sides) return [sides[1], sides[2]].filter((x) => !/\b(?:afines|similares|relacionad[oa]s|carreras|equivalente|related|similar)\b/i.test(x));
  // «Electricidad, electromecánica o afines».
  if (/,/.test(term) && /\s(?:o|u|or)\s/.test(term)) return term.split(/,\s*|\s+(?:o|u|or)\s+/).map((x) => x.trim()).filter((x) => x.length > 3 && !/\b(?:afines|similares|relacionad[oa]s|carreras|equivalente|related|similar)\b/i.test(x));
  const slash = /^([\p{L}+#.]{3,})\/([\p{L}+#.]{3,})$/u.exec(term.trim());
  return slash ? [slash[1], slash[2]] : [];
}

/** Un grupo que la línea no nombra («brigada de cocina») dice más que la tarea («preparo platos calientes»). */
const GROUP = /\b(?:brigadas?|cuadrillas?|jefaturas?|gerencias?|teams?|crews?|squads?)\b/;
/** «Selección masiva», «cuentas corporativas»: el adjetivo también tiene que estar en el CV. */
const QUALIFIER = /\b(?:production.grade|(?:calidad|nivel|listo|apto)s? (?:para|de) (?:la )?produccion|masiv|estrategic|ciclic|corporativ|industrial|internacional|global|enterprise|strategic|complex|large.scale|high.volume|end.to.end|cross.functional|domicili|cronic|avanzad|advanced|especializad|bilingu)\w*/;
/** «Onboarding de agentes nuevos» es más que haberlos acompañado. */
const SEVERAL = /\bsuites\b/;
const TRAIN = /\b(?:onboarding|induccion|capacitacion|entrenamiento|formacion|training|coaching)\b/;
/** «Presentar hallazgos a la gerencia»: la gerencia es quien escucha, no lo que la persona dirige. */
const listeners = (term: string) => term.replace(/\b(?:a|ante|con|para) (?:la |las )?(?:gerencias?|jefaturas?)\b/i, "");
export const outranks = (term: string, line: string) => (SEVERAL.test(norm(term)) && !/\b(?:suites|sets)\b/.test(norm(line))) || (QUALIFIER.test(norm(term)) && !norm(line).includes(QUALIFIER.exec(norm(term))![0].slice(0, 7))) || (TRAIN.test(norm(term)) && !/\b(?:onboard|induc|capacit|entren|form(?:e|o|acion|ar)\b|train|coach|teach|taught|ensen)/.test(norm(line))) || (COMMAND.test(norm(term).replace(/^(?:realizar|hacer|ejecutar|llevar) (?:la |el )?/, "")) && !COMMANDS.test(norm(line))) || (GROUP.test(norm(listeners(term))) && !GROUP.test(norm(line)) && !/\bequipos? (?:de|a) /.test(norm(line)));

/** «Rotación (PEPS)» o «HACCP»: una sigla de método que el CV no trae dice más que la tarea. Las que solo nombran un tipo de programa, no. */
const KINDS = /^(?:CRM|ERP|POS|API|APIS|REST|BI|SST|TI|IT|QA|UX|UI|EPP|PQR|PQRS|SAAS|B2B|B2C|RRHH|TAT|PLC)$/;
export const newInitials = (term: string, line: string) => (term.match(/\b[A-Z]{3,6}\b/g) ?? []).some((w) => term !== term.toUpperCase() && !KINDS.test(w) && !new RegExp(`\\b${w.toLowerCase()}\\b`).test(norm(line)));

/** Por qué encaja o no, dicho solo con lo que se comprobó. */
/** Lo que la vacante llama obligatorio («Certificación Scrum Master (obligatoria)») y el CV no muestra. Un certificado con fecha del que solo falta saber si sigue vigente no cuenta. */
export function bindingLacks(r: { near: { term: string; must: boolean; note?: string }[]; missing: { term: string; must: boolean }[] }, points: { ask: string; terms: string[]; kind?: string }[], posting: string): string[] {
  const binds = /\b(?:obligatori[oa]s?|indispensables?|excluyentes?|imprescindibles?|mandatory|required|must have)\b/;
  const lines = posting.split("\n").map(norm).filter((l) => binds.test(l) && l.length < 160 && !/^\W*(?:requisitos|requirements|required skills)/.test(l));
  return [...r.near.filter((x) => !/vigente/.test(norm(x.note ?? ""))), ...r.missing].filter((x) => {
    const p = points.find((q) => norm(q.ask) === norm(x.term));
    return x.must && p?.kind === "licencia" && (binds.test(norm(x.term)) || lines.some((l) => p.terms.some((t) => mentions(l, t))));
  }).map((x) => x.term);
}

export function reasonOf(v: Pick<TailorResult, "covered" | "near" | "missing"> & { fit: Fit }, trade: string, binding: string[] = []): string {
  const list = (items: string[]) => (items.length < 2 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} y ${items[items.length - 1]}`);
  // Lo deseable no es la razón de que falte algo, si también falta algo que sí piden.
  const firm = <T extends { term: string; must: boolean }>(from: T[]) => { const must = from.filter((x) => x.must && !/\b(?:deseable|plus|nice to have|preferib)/.test(norm(x.term))); return must.length ? must : from; };
  const names = (from: { term: string; must: boolean }[], n: number) => list([...from.filter((x) => x.must), ...from.filter((x) => !x.must)].slice(0, n).map((x) => `«${x.term}»`));
  const [has, lacks, less] = [names(v.covered, 3), names(firm([...[...v.near, ...v.missing].filter((x) => binding.includes(x.term)), ...(v.fit === "no" ? [...v.missing, ...v.near] : v.missing).filter((x) => !binding.includes(x.term))]), 3), names(firm(v.near), 3)];
  if (v.fit === "no") return `Vienes de ${trade ? `«${trade}»` : "otro oficio"} y esta vacante pide ${lacks || "otra experiencia"}.`;
  if (v.fit === "partial" && lacks) return `No vi pruebas de ${lacks}.`;
  if (v.fit === "partial" && less) return `Tu CV se acerca, pero no muestra del todo ${less}.`;
  return has ? `Lo que más coincide con tu CV: ${has}.` : "";
}

/** «Ser bachiller académico» cuando piden «bachiller»: el adjetivo que la vacante no trae sobra. */
function onlyAsked(ask: string, said: string): string {
  const extra = newWords(ask, said);
  if (!extra.length) return ask;
  return ask.replace(/(?<=(\p{L}+)) (\p{L}{5,})(?=$|[.,;) ])/gu, (all, before: string, word: string, at: number, full: string) =>
    (!/^ de(?:l)? /.test(full.slice(at + all.length)) && /(?:(?:ic|iv|ari)[oa]s?|al(?:es)?)$/.test(norm(word)) && extra.some((x) => norm(x) === norm(word)) && !/^(?:de|del|en|con|la|el|los|las|a|al|y|o|e|por|para|un|una)$/.test(norm(before)) && !/^(?:profesional|adicional|laboral)$/.test(norm(word)) ? "" : all));
}

/** «Excel» cuando la vacante dice «Excel avanzado» o «advanced Excel»: el nivel es parte de lo que piden. */
const LEVELS: [RegExp, string, string][] = [[/avanzad[oa]|advanced/, "avanzado", "advanced"], [/intermedi[oa]|intermediate/, "intermedio", "intermediate"], [/experto|expert/, "experto", "expert"]];
function withLevel(ask: string, r: { kind: string; term: string }, said: string): string {
  if (r.kind !== "herramienta" || LEVEL.test(norm(ask))) return ask;
  const name = norm(r.term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const found = LEVELS.find(([re]) => new RegExp(`\\b(?:${re.source}) (?:en |in |level )?${name}\\b|\\b${name} (?:nivel |level )?\\(?(?:${re.source})\\b`).test(norm(said)));
  return found ? (detectLanguage(ask, 1) === "en" || (ask === r.term && detectLanguage(said) === "en") ? `${found[2]} ${ask}` : `${ask} ${found[1]}`) : ask;
}

/** «Ingeniero civil» y «o ser arquitecto» son un solo requisito: basta con uno, y así se le dice a la persona. */
function joinOptions(list: JobNeeds["requirements"], said: string): void {
  for (const [i, r] of list.entries()) {
    const before = list[i - 1];
    if (!before || r.kind !== "estudio" || before.kind !== "estudio" || norm(r.ask) === norm(before.ask) || !(/^(?:o|u|or) /i.test(r.ask) || alternatives(said, r.term, before.term))) continue;
    const words = (t: string) => t.replace(/^(?:o|u|or) /i, "").split(" ");
    const [a, b] = [words(before.ask), words(r.ask)];
    let same = 0;
    while (same < b.length - 1 && norm(a[same] ?? "") === norm(b[same])) same++;
    const ask = `${before.ask} ${/^h?o/i.test(norm(b.slice(same).join(" "))) ? "u" : detectLanguage(before.ask, 1) === "en" ? "or" : "o"} ${b.slice(same).join(" ")}`;
    for (const x of list) if (x !== r && norm(x.ask) === norm(before.ask)) x.ask = ask;
    r.ask = ask;
  }
}

/** «Deseable Green Belt», «ISTQB certification preferred», «con matrícula»: lo corto y del final que una lectura suele saltarse. */
/** Los renglones cortos de «Requisitos» o «Funciones». Lo que ofrecen (salario, contrato, horario) no se pide. */
export function asksIn(said: string, spoken: string): JobNeeds["requirements"] {
  const found: JobNeeds["requirements"] = [];
  let asks = false;
  for (const raw of said.split("\n")) {
    const bullet = /^\s*[-•·*–]\s+(.+?)[.;]?\s*$/.exec(raw)?.[1];
    if (!bullet) {
      if (raw.trim()) asks = /\b(?:requisitos|funciones|perfil|responsabilidades|requirements|responsibilities|you will|you have|what you|need)\b/.test(norm(raw)) && !/\b(?:ofrec|benefic|offer|benefits)/.test(norm(raw));
      continue;
    }
    const words = contentWords(bullet);
    // Con la vacante en otro idioma no se puede contar sin traducirlo.
    if (!asks || spoken !== "es" || !words.length || words.length > 4 || /\d|[:,;(]/.test(bullet) || /\b(?:salario|contrato|horario|sueldo|auxilio|beneficio|turnos?|disponib|lugar|ciudad|tipo)/.test(norm(bullet))) continue;
    found.push({ term: bullet, ask: capital(bullet), kind: "conocimiento", must: true, years: 0, skipped: true });
  }
  return found;
}

function extras(said: string, spoken: string): JobNeeds["requirements"] {
  const found: JobNeeds["requirements"] = [];
  const add = (raw: string, must: boolean, kind: JobNeeds["requirements"][number]["kind"] = "conocimiento") => {
    const term = raw.replace(/^(?:experience (?:with|in) |experiencia (?:en|con) |conocimientos? (?:en|de) )/i, "").replace(/ experience$/i, "").trim();
    const cert = / certification$/i.test(term);
    // Con la vacante en otro idioma, solo lo que es un nombre se puede contar sin traducirlo.
    if (contentWords(term).length < 1 || contentWords(term).length > (spoken === "es" ? 4 : cert ? 3 : 2)) return;
    found.push({ term, ask: spoken !== "es" && cert ? `Certificación ${term.replace(/ certification$/i, "")}` : term.replace(/^\p{Ll}/u, (c) => c.toUpperCase()), kind: cert ? "licencia" : kind, must, years: 0 });
  };
  for (const line of said.split(/\n|\.(?=\s|$)|;/).map((x) => x.replace(/^[\s•·*–—-]+/, "").trim())) {
    const plus = /^(.{3,60}?) (?:(?:is|are) (?:a )?(?:plus|preferred|desirable)|preferred|es deseable|son deseables|deseables?)$/i.exec(line)?.[1] ?? /^(?:deseables?|nice to have|preferred)\s*:?\s+(.{3,90})$/i.exec(line)?.[1];
    if (plus) for (const one of plus.split(/,\s*|\s+(?:y|e|and)\s+/)) add(one, false);
  }
  const card = /\bcon (matrícula|tarjeta)(?: profesional)?\b/iu.exec(said);
  if (card) found.push({ term: card[1], ask: `${card[1].replace(/^./, (c) => c.toUpperCase())} profesional`, kind: "licencia", must: true, years: 0 });
  return found;
}

export function unadorned(ask: string, term: string): string {
  const said = norm(term);
  let out = ask;
  if (!/domin|expert/.test(said)) out = out.replace(/^Dominio de(l)? /u, "Manejo de$1 ");
  if (!/manten|mantain|maintain/.test(said)) out = out.replace(/^(\p{Lu}\p{L}+[aei]r) y mantener /u, "$1 ");
  if (!/excelen|buen/.test(said)) out = out.replace(/ (?:un |una )?(?:excelentes?|óptim[oa]s?) /u, " ");
  if (!/ durante /.test(said)) out = out.replace(/ durante .+$/u, "");
  return mentions(out, term) || !mentions(ask, term) ? out : ask;
}

/**
 * Los renglones de la vacante que ningún requisito recogió. La lectura a veces se salta una función larga
 * («Garantizar la documentación técnica y contribuir a la mejora continua…»): si nadie la nombra, la persona no se entera.
 */
export function dutiesIn(said: string, known: JobNeeds["requirements"]): JobNeeds["requirements"] {
  const found: JobNeeds["requirements"] = [];
  let asks = true;
  for (const raw of said.split("\n")) {
    const bullet = /^\s*[-•·*–]\s+(.+?)[.;]?\s*$/.exec(raw)?.[1];
    if (!bullet) {
      if (raw.trim()) asks = !/\b(?:ofrec\w*|benefici\w*|condiciones|modalidad|por que|nosotros|offer|benefits|perks|about us|why)\b/.test(norm(raw));
      continue;
    }
    const words = [...new Set(contentWords(bullet))];
    // Lo corto ya lo recoge asksIn; las cualidades y las condiciones no se comparan con el CV.
    if (!asks || words.length < 5 || words.length > 40 || /^[^:]{3,40}:/.test(bullet) || /\b(?:anos?|years?|meses|months)\b/.test(norm(bullet)) || isTrait(bullet) || /\b(?:anos?|years?|meses|months)\b/.test(norm(bullet)) || /\b(?:salario|sueldo|contrato|horario|auxilio|beneficio|turnos?|disponib\w*|deseables?|valoramos|valorable|salary|schedule|contract|plus|preferred|nice to have)\b/.test(norm(bullet))) continue;
    const told = known.some((k) => {
      const own = contentWords(`${k.term} ${k.ask}`);
      return (k.kind !== "anos" && mentions(bullet, k.term)) || words.filter((w) => own.some((x) => sameWord(w, x))).length / words.length >= 0.35;
    });
    if (told || found.length >= 4) continue;
    found.push({ term: bullet, ask: capital(bullet), kind: "tarea", must: true, years: 0, skipped: true });
  }
  return found;
}

const LITERAL = new Set(["tarea", "herramienta", "conocimiento", "licencia", "personal"]);
/**
 * Lo que pide la vacante, con sus palabras. Si lo que se le iba a mostrar a la persona trae alguna que el renglón
 * no dice, se quita lo que va delante; y si aún sobra algo, queda solo el nombre como está en la vacante.
 */
export function literalAsk(ask: string, term: string, said: string, tool = false): string {
  const every = said.split("\n").flatMap((l) => l.split(/(?<=[.;])\s+/));
  const lines = every.filter((l) => mentions(l, term));
  // «Diseñar y ejecutar casos de prueba funcionales, definiendo escenarios…» está entero en otro renglón, aunque el nombre corto venga de la presentación.
  if (!lines.length || every.some((l) => norm(l).includes(norm(ask.replace(/\.$/, ""))) && contentWords(ask).length > 2)) return ask;
  const parts = (t: string) => norm(t).split(/[^a-z0-9+#/]+/).filter((w) => w.length > 1 && !/^(?:de|del|la|el|los|las|en|con|para|por|al|un|una|como|que|su|sus|the|of|in|with|for|to|an?|and|or|as|at|on)$/.test(w));
  const here = parts(lines.join(" "));
  // «Conocimiento deseable en SAP»: que sea deseable se dice aparte.
  const bare = (t: string) => t.replace(/\s*\([^)]*\)/g, "").replace(/\s*(?<!\p{L})deseables?(?!\p{L}):?/giu, "").replace(/\.$/, "").trim();
  const spoken = detectLanguage(lines.join("\n"), 1) ?? detectLanguage(said) ?? "es";
  // Con la vacante en otro idioma no se comparan palabras: lo que se cuenta no puede traer más cosas que el renglón.
  const retold = spoken !== "es" && (detectLanguage(bare(ask), 1) ?? "es") !== spoken;
  const room = Math.max(...lines.map((l) => parts(l.replace(/^\W*(?:deseables?|nice to have|preferred)\s*:/iu, "")).length));
  // «Manejo de WMS» no pide más que «WMS»: a un programa se le dice así.
  const words_ = (t: string) => parts(retold ? t.replace(/(?<=A\/B) testing/iu, "").replace(/ web$/iu, "") : t);
  const loyal = (t: string) => { const w = words_(tool ? t.replace(/^manejo de /iu, "") : t); return w.length > 0 && (retold ? w.length <= room : w.every((x) => here.some((y) => x === y || (x.length > 3 && sameWord(x, y))))); };
  if (loyal(bare(ask)) && !/(?<!\()\bdeseable/i.test(ask)) return ask;
  const tail = bare(ask).replace(/^\p{L}+(?: \p{L}+)?(?: (?:y|e|o) (?:\p{L}+ )??\p{L}+)? (?:de(?:l)?|en|con|como|para)(?: (?:el|la|los|las|un|una))? /u, "");
  const lead = (t: string) => t.replace(/^(?:(?:y|e|o|al?|del?|en|con|como|para|el|la|los|las|un|una|of|in|with|on|to|and|or|the) )+/iu, "");
  const less = [bare(ask).replace(/^\p{L}+ /u, ""), tail].map(lead).find((t) => loyal(t) && (retold ? parts(t).length >= Math.min(2, parts(term).length) : mentions(t, term)));
  // «jefe de linea» como la lectura lo escribió: «jefe de línea».
  const at = norm(ask).length === ask.length ? norm(ask).indexOf(norm(term)) : -1;
  // «Certificación de auditor interno ISO 9001» no se queda en «Auditor interno ISO 9001».
  const paper = every.map((l) => bare(l.replace(/^[\s•·*–—-]+/u, ""))).find((l) => /^(?:certificaci[oó]n|certificado|curso|licencia|tarjeta|matr[ií]cula)(?!\p{L})/iu.test(l) && contentWords(l).length <= 6 && !/,| (?:y|e|o) /u.test(l) && mentions(l, term));
  const name = paper ?? less?.replace(/(?<=A\/B) testing/iu, "") ?? (at >= 0 ? ask.slice(at, at + term.length) : term);
  // Que esté vigente también lo piden.
  const own = properNames(/\bvigente\b/.test(norm(ask)) && lines.some((l) => /\bvigente\b/.test(norm(l))) && !/\bvigente\b/.test(norm(name)) ? `${name} vigente` : name);
  return /^\p{Lu}/u.test(ask) ? capital(own) : own;
}

/** «Realizar limpieza de oficinas» pide «limpieza de oficinas»: el verbo de cortesía no cuenta. */
const onlyAskWords = (term: string) => term.replace(/\s*\([^)]*\)/g, "").replace(/^(?:realizar|hacer|ejecutar|gestionar|manejar|manejo de|atender|prestar|brindar|apoyar|gesti[oó]n de|conocimientos? (?:en|de)|experiencia (?:en|con)|uso de) (?:(?:el|la|los|las) )?/iu, "");
const POSTED = /\b(?:jef[ea]|chef|supervisor[a]?|coordinador[a]?|gerente|director[a]?|lider|manager|head|residente)\b/;
const asked = (said: string, post: string) => said.split("\n").some((l) => norm(l).replace(/^[^a-z0-9]+/, "").trim() === norm(post));
const POST = /\b(?:chef|rector|supervisor|supervisora|coordinador|coordinadora|gerente|director|directora|manager|executive|ejecutiv[oa])\b/;
/** «1 año en el cargo (deseable si es como asistente ejecutivo)» son dos cosas: lo deseable no se da por cumplido dentro de lo otro. Y «chef ejecutivo» es un cargo, no una condición. */
function plainAsk(r: JobNeeds["requirements"][number]): JobNeeds["requirements"][number] {
  const ask = r.ask.replace(/\s*[([](?:[^)\]]*\b)?(?:deseable|preferible|preferiblemente|ideal|idealmente|nice to have|preferred|preferably)\b[^)\]]+[)\]]/iu, "").replace(/^at least (\d+) years? of experience in the (?:role|job|position)$/iu, (_, n: string) => `Al menos ${n} ${n === "1" ? "año" : "años"} de experiencia en el cargo`);
  const post = r.kind === "condicion" && POST.test(norm(r.term)) && contentWords(r.term).length <= 2;
  return { ...r, ask, ...(post ? { kind: "conocimiento" as const, ask: capital(r.term) } : {}) };
}

/** Lo deseable se dice como deseable, y en español. */
/** El término es, él solo, un renglón de «Funciones» o «Requisitos». */
function ownBullet(said: string, term: string): boolean {
  let asks = false;
  for (const raw of said.split("\n")) {
    const bullet = /^\s*[-•·*–]\s+(.+?)[.;]?\s*$/.exec(raw)?.[1];
    if (bullet) { if (asks && norm(bullet) === norm(term)) return true; }
    else if (raw.trim()) asks = /\b(?:requisitos|funciones|responsabilidades|requirements|responsibilities|need)\b/.test(norm(raw)) && !/\b(?:deseables?|ofrec\w*|benefic\w*|nice|plus|preferred|offer|benefits)\b/.test(norm(raw));
  }
  return false;
}
function labelNice(requirements: JobNeeds["requirements"], said: string): void {
  for (const [i, x] of requirements.entries()) {
    if (!x.must && x.kind !== "anos" && !/deseable|preferi|ideal|nice to have|preferred/i.test(x.ask) && said.split("\n").some((l) => { const m = /(?:^|[.] )(?:deseables?|nice to have|preferred)\s*:\s*([^.\n]+)/iu.exec(l); return (Boolean(m) && mentions(m![1], x.term)) || (mentions(l, x.term) && new RegExp(`${norm(x.term).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}[^,;.]{0,12}\\((?:deseable|nice to have|preferred|opcional|optional)\\)`).test(norm(l))); })) requirements[i] = { ...x, ask: `${x.ask} (deseable)` };
  }
}

export function settleNeeds(needs: JobNeeds, job: { title: string; text: string }): JobNeeds {
  const said = `${job.title}\n${job.text}`;
  const spoken = detectLanguage(said) ?? "es";
  const seen = new Set<string>();
  const requirements = needs.requirements.filter((r) => {
    const key = norm(r.term);
    // De unos años pedidos importa el número, que se comprueba aparte; el modelo nombra el tema con sus palabras.
    if (seen.has(key) || !(mentions(said, r.term) || (r.kind === "anos" && r.years > 0 && statedYears(r.years, norm(said)) === r.years))) return false;
    seen.add(key);
    return true;
  }).map(plainAsk).map((r) => {
    // Lo que se le cuenta a la persona también sale de la vacante: ni cifras ni palabras de más.
    // Con la vacante en inglés, lo pedido se cuenta en español: ahí se comprueban las cifras y los nombres, no cada palabra.
    const retold = spoken !== "es" && detectLanguage(r.ask, 1) !== spoken;
    const names = (r.ask.match(/(?<=\s|\()\p{Lu}[\p{L}\d.+#]*/gu) ?? []).filter((w) => !/^(?:Administraci|Ingenier|Contadur|Ingl|Espa|Licenc|T[ií]tulo)/.test(w));
    const loyal = numbersIn(r.ask).every((n) => numbersIn(said).includes(n)) && (retold ? r.kind === "estudio" || names.every((w) => norm(said).includes(norm(w))) : newWords(onlyAsked(r.ask, said).replace(/^\p{L}+ /u, ""), said).filter((w) => !/^(?:experiencia|experience|manejo|conocimientos?|nivel|tener|ser|contar|uso|persona|trabajo|trabajar)$/.test(w)).length === 0);
    const ask = loyal && r.ask ? (retold ? r.ask : onlyAsked(r.ask, said)).replace(/\.$/, "") : r.term;
    return { ...r, ask: withLevel(ask, r, said).replace(/(?<!\p{L})(?:ópera|opera)(?!\p{L})/gu, "Opera").replace(/^(S|s)oportar a /, (_, s: string) => (s === "S" ? "Dar soporte a " : "dar soporte a ")).replace(/^(?:manejo de |pruebas )?A\/B (?:testing|tests?)$/iu, spoken === "es" ? "$&" : "Pruebas A/B"), years: r.years ? statedYears(r.years, norm(said)) : 0 };
  });
  // «Diseño y ejecución de pruebas A/B» cuando la vacante solo dice «pruebas A/B»: pedir de más hace que parezca que falta algo.
  for (const x of requirements) for (const k of ["term", "ask"] as const) {
    const [, one, two, rest] = /^(\p{L}{4,}) (?:y|e) (\p{L}{4,}) (?:de |del )(?:la |las |los )?(.+)$/u.exec(x[k]) ?? [];
    if (rest && norm(said).includes(norm(rest)) && ![one, two].some((w) => norm(said).includes(norm(w).slice(0, 5)))) x[k] = capital(rest);
  }
  for (const [i, x] of requirements.entries()) {
    // La vacante solo dice «revisor fiscal» o «Python»: «apoyo al revisor fiscal» y «Python para análisis de datos» son de quien leyó.
    if (asked(said, x.term) && /\b(?:jef[ea] de|revisor|residente de|chef|supervisor)/.test(norm(x.term)) && !norm(x.ask).startsWith(norm(x.term)) && !/^(?:experiencia|deseable|haber)/.test(norm(x.ask))) {
      const at = norm(x.ask).indexOf(norm(x.term));
      requirements[i] = { ...x, ask: capital(at > 0 ? x.ask.slice(at, at + x.term.length) : x.term), kind: "conocimiento" };
    } else if (asked(said, x.term) && / para /.test(x.ask) && !/ para /.test(x.term)) requirements[i] = { ...x, ask: x.ask.replace(/ para .+$/u, "") };
    // «Dominio de SQL», «construir y mantener dashboards» o «un excelente servicio»: si la vacante solo dice la cosa, no se le suma nada.
    requirements[i] = { ...requirements[i], ask: asked(said, x.term) ? unadorned(requirements[i].ask, x.term) : requirements[i].ask };
    // «Trabajar con jefe de línea» cuando piden «jefe de línea»: es el cargo, no la compañía.
    const post = /^(?:trabaj(?:ar|o)|experiencia|relaci[oó]n|work(?:ing)?) (?:con|with) (?:(?:el|la|un|una|the|an?) )?(.+)$/iu.exec(x.ask)?.[1];
    if (requirements[i].ask === x.ask && post && POSTED.test(norm(post)) && contentWords(post).length <= 3 && asked(said, post) && !norm(said).includes(norm(x.ask).split(" ").slice(1).join(" "))) requirements[i] = { ...x, ask: capital(post), kind: "conocimiento" };
  }
  // «Operar parrilla», «liquidar impuestos», «Diseño y análisis de pruebas A/B»: si la vacante solo nombra la cosa, el resto lo puso quien leyó.
  for (const [i, x] of requirements.entries()) if (LITERAL.has(x.kind) || (x.kind === "condicion" && asked(said, x.term))) {
    const read = needs.requirements.find((q) => q.term === x.term)?.ask ?? x.ask;
    const own = literalAsk(norm(x.ask) === norm(x.term) ? read : x.ask, x.term, said, x.kind === "herramienta");
    const nice = /\b(?:deseables?|idealmente|preferible\w*|nice to have|preferred|plus|valora)\b/.test(norm(read)) ? " (deseable)" : "";
    // «Trabajo en alturas» es algo que se sabe hacer; un horario o un viaje lo confirma la persona.
    if (x.kind === "condicion" && /^trabajos? en alturas$/.test(norm(x.term))) x.kind = "conocimiento";
    if (own !== x.ask) requirements[i] = { ...x, ask: withLevel(/^\p{Lu}/u.test(x.ask) ? capital(own) : own, x, said) + (x.must || /deseable/.test(own) ? "" : nice) };
  }
  // «(obligatoria)» en la vacante también se le dice a la persona. «Scrum» no es obligatorio porque lo sea «Scrum Master».
  for (const [i, x] of requirements.entries()) if (!/obligatori/.test(norm(x.ask)) && x.kind !== "anos") {
    const label = said.split("\n").map((l) => /^[\s•·*–—-]*(.+?) (\(obligatori[oa]s?\))\W*$/iu.exec(l)).find((m) => m && contentWords(m[1]).length <= 8 && mentions(m[1], x.term) && contentWords(m[1]).every((w) => /^(?:certifica|contar|tener|curso|licencia|tarjeta)/.test(w) || contentWords(`${x.term} ${x.ask}`).some((y) => sameWord(w, y))))?.[2];
    if (label) requirements[i] = { ...x, ask: `${x.ask} ${label.toLowerCase()}` };
  }
  // «Deseable: rector» no es obligatorio, aunque la lectura lo haya puesto así.
  for (const [i, x] of requirements.entries()) if (x.must && x.kind !== "anos") {
    const at = said.split("\n").flatMap((l) => l.split(/(?<=[.;])\s+/)).filter((l) => mentions(l, x.term));
    if (at.length && at.every((l) => /^\W*(?:deseables?|nice to have|preferred)\s*:/iu.test(l))) requirements[i] = { ...x, must: false };
  }
  // Y un renglón propio de la lista que nadie marcó como deseable sí se pide, aunque la lectura lo haya puesto como opcional.
  for (const [i, x] of requirements.entries()) if (!x.must && x.kind !== "anos" && x.kind !== "condicion" && x.kind !== "personal" && ownBullet(said, x.term)) requirements[i] = { ...x, must: true };
  // «Orden y aseo» es una tarea, no una forma de ser: un renglón propio de la vacante que no nombra una cualidad se compara como los demás.
  for (const [i, x] of requirements.entries()) if (x.kind === "personal" && /\b(?:aseo|limpieza|cleaning)\b/.test(norm(x.term)) && asked(said, x.term)) requirements[i] = { ...x, kind: "tarea" };
  for (const [i, x] of requirements.entries()) requirements[i] = { ...x, ask: x.ask.replace(/\((?:nice to have|preferred|a plus)\)/iu, "(deseable)").replace(/^deseables?:? (?:(?:ser|tener|contar con|haber sido) )?(\p{L}.*)$/iu, (_, t: string) => `${capital(t)} (deseable)`).replace(/^unit tests?$/iu, spoken === "es" ? "$&" : "Pruebas unitarias") };
  labelNice(requirements, said);
  joinOptions(requirements, said);
  // «5 años de experiencia» que la lectura pasó por alto: es lo primero que mira quien contrata.
  for (const m of said.matchAll(/\b(\d{1,2})\s*\+?\s*(?:años|years) (?:de|of) (?:experiencia|experience)\b/giu)) {
    const before = norm(said.slice(0, m.index).split(/[.\n]/).pop() ?? "");
    if (Number(m[1]) > 15 || requirements.some((r) => r.years === Number(m[1])) || /\b(?:somos|empresa|compania|contamos|company|we|our|perfil|escribe)\b/.test(before)) continue;
    requirements.push({ term: spoken === "es" ? "experiencia" : "experience", ask: `${m[1]} años de experiencia`, kind: "anos", must: true, years: Number(m[1]) });
  }
  // Un renglón de la lista que la lectura se saltó («chef ejecutivo»): si no, la persona no se entera de que lo piden.
  for (const x of asksIn(said, spoken)) if (!requirements.some((r) => contentWords(x.term).some((w) => contentWords(`${r.term} ${onlyAskWords(r.ask)}`).some((y) => sameWord(w, y))))) requirements.push(x);
  for (const x of extras(said, spoken)) if (!requirements.some((r) => contentWords(x.term).some((w) => !COMMON.test(w) && contentWords(`${r.term} ${r.ask}`).some((y) => sameWord(w, y))))) requirements.push(x);
  requirements.push(...dutiesIn(said, requirements));
  if (spoken === "es") labelNice(requirements, said);
  return { title: needs.title && mentions(said, needs.title) ? needs.title : job.title, company: norm(said).includes(norm(needs.company)) ? needs.company : "", requirements };
}

/** El modelo a veces responde a medias: se le pide otra vez lo que falta. */
/** Los trabajos por un lado y lo demás por el otro, a la vez: es la lectura más larga. Si falta algo, se pide completa. */
async function readStructure(source: CvSource, lang: Lang, client: ModelClient, model: string): Promise<Structure> {
  const halves = await Promise.all((["jobs", "rest"] as const).map((part) => client.complete(structurePrompt(source.lines, lang, part), model).catch(() => null)));
  const [work, rest] = halves;
  if (work && rest) {
    const whole: Structure = { ...rest, title: work.title, jobs: work.jobs, about: work.about };
    if (!structureGaps(whole, source).length) return whole;
  }
  return client.complete(structurePrompt(source.lines, lang), model, (d) => structureGaps(d, source));
}

export function structureGaps(s: Structure, source: CvSource): string[] {
  const gaps: string[] = [];
  const has = (re: RegExp) => source.lines.some((l) => re.test(norm(l.text)));
  if (!s.jobs.length && has(/\b(19|20)\d{2}\b.*\b((19|20)\d{2}|actual\w*|hoy|fecha|present)\b|^(cargo|empresa)\b/)) gaps.push("jobs");
  if (!s.education.length && !s.credentials.length && has(/^(educacion|formacion|estudios?|education)\b|bachiller|universidad|university/)) gaps.push("education y credentials");
  if (s.jobs.length && !s.jobs.some((j) => j.body.length) && source.lines.length > 12) gaps.push("body de los trabajos");
  return gaps;
}

const DATE_WORDS = "enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre january february march april june july august september october november december empresa cargo tiempo periodo fecha desde hasta asta desde de presente actualidad";

/** Lo más reciente primero, solo cuando todas las fechas se conocen; en un mismo año sin mes, queda el orden de la persona. */
export function newestFirst<T extends { kind: string; start: string; end: string }>(jobs: T[]): T[] {
  const work = jobs.filter((j) => j.kind === "job");
  if (work.some((j) => !j.end)) return jobs;
  const key = (d: string) => (d === "actual" ? "9999" : d);
  const older = (a: string, b: string) => (key(a).startsWith(key(b)) || key(b).startsWith(key(a)) ? 0 : key(a) < key(b) ? 1 : -1);
  const sorted = [...work].sort((a, b) => older(a.end, b.end) || older(a.start, b.start));
  let at = 0;
  return jobs.map((j) => (j.kind === "job" ? sorted[at++] : j));
}

/** «Por mi cuenta» y «Voluntariado», que la persona contó de últimos, no van antes de su empleo por ser más nuevos. */
export function sideLast<T extends { kind: string; company: string; head: number[] }>(jobs: T[], lines: SourceLine[]): T[] {
  const first = (j: T) => Math.min(...j.head, Infinity);
  const side = (j: T) => j.kind === "job" && (!j.company || /^(?:voluntariados?|volunteer\w*|(?:trabajos? )?por mi cuenta|(?:trabajos? )?independientes?|freelance(?: work)?|self ?employed)$/.test(titleOver(j, lines))) && jobs.every((o) => o === j || o.kind !== "job" || first(o) < first(j));
  return jobs.filter((j) => j.kind === "job").length < 2 ? jobs : [...jobs.filter((j) => j.kind === "job" && !side(j)), ...jobs.filter(side), ...jobs.filter((j) => j.kind !== "job")];
}

/** El cargo escrito en una línea junto a la empresa o las fechas. Vacío si lo que queda no parece un cargo. */
function roleIn(line: string, company: string, city: string): string {
  const at = norm(line).indexOf(norm(company));
  const rest = (at >= 0 && norm(line).length === line.length ? line.slice(0, at) + line.slice(at + company.length) : line).replace(city || /$^/, "");
  const role = rest.split(/\s*[|,;•]\s*|\s{2,}|\s[-–—]\s/).map((x) => x.trim()).filter((x) => /\p{L}{3}/u.test(x) && !/\d/.test(x) && newWords(x, `${company} ${city} ${DATE_WORDS}`).length > 0);
  return role.length === 1 && role[0].length <= 60 && contentWords(role[0]).length <= 6 && !CURRENT.test(norm(role[0])) && toPast(role[0]) === role[0] ? role[0] : "";
}

/** «corporacion buen rumbo» escrito todo en minúsculas: el nombre de una empresa lleva mayúsculas. */
export const companyName = (company: string) => (/\p{Lu}/u.test(company) ? company : company.replace(/\p{L}[\p{L}\d]*/gu, (w: string, at: number) => (at && /^(?:de|del|la|las|los|el|y|e|en|of|the|and)$/.test(w) ? w : w.charAt(0).toUpperCase() + w.slice(1))));

/** En un CV todo en minúsculas, «Compania la ceiba azul» es «Compania la Ceiba Azul»: la mayúscula la puso el modelo a medias. */
export const properName = (name: string, cv: string) => companyName(name !== "" && cv.normalize("NFC").includes(name.normalize("NFC").toLowerCase()) && !cv.normalize("NFC").includes(name.normalize("NFC")) ? name.toLowerCase() : name);

/** «Compania» y «Rio» no son nombres de nadie: les falta la tilde o la eñe que el CV se comió. */
const spelled = (name: string) => name.replace(/(?<!\p{L})Corporacion(?!\p{L})/gu, "Corporación").replace(/(?<!\p{L})Compania(?!\p{L})/gu, "Compañía").replace(/(?<!\p{L})Rio(?= \p{Lu})/gu, "Río").replace(/(?<!\p{L})Cardon(?!\p{L})/gu, "Cardón").replace(/^(Compañía) la(?= \p{Lu})/u, "$1 La");

/**
 * «Auxiliar contable / Industrias X | enero 2020 - marzo 2026 / Practicante de enero a junio de 2021»: si la lectura tomó la etapa
 * por el cargo y dejó suelto el renglón de la empresa con sus fechas, el cargo y las fechas son los de ese renglón, y la etapa es una línea más.
 */
export function reheaded(s: Structure, source: CvSource): Structure["jobs"] {
  const claimed = new Set([...s.jobs.flatMap((j) => [...j.head, ...j.body]), ...[...s.education, ...s.credentials].flatMap((e) => e.src)]);
  const says = (id: number, company: string) => { const own = contentWords(source.lines.find((l) => l.id === id)?.text ?? ""); return contentWords(company).length > 0 && contentWords(company).every((w) => own.some((x) => sameWord(w, x))); };
  return s.jobs.map((j) => {
    if (j.kind !== "job" || !j.head.length || !j.company || j.head.some((id) => says(id, j.company))) return j;
    const first = Math.min(...j.head);
    const loose = source.lines.filter((l) => l.id < first && l.id >= first - 2 && !claimed.has(l.id) && says(l.id, j.company)).pop();
    if (!loose) return j;
    const dates = datesIn(loose.text);
    const current = CURRENT.test(norm(loose.text));
    if (dates.length < 2 && !(dates.length === 1 && current)) return j;
    const above = source.lines.find((l) => l.id === loose.id - 1 && !claimed.has(l.id) && !HEADING.test(norm(l.text)) && !/\d/.test(l.text) && contentWords(l.text).length <= 6);
    const role = above ? (norm(s.title.text) === norm(above.text) ? s.title.text : capital(above.text === above.text.toUpperCase() ? above.text.toLowerCase() : above.text)) : roleIn(loose.text, j.company, j.city);
    if (!role) return j;
    return { ...j, role, head: [...(above ? [above.id] : []), loose.id], body: [...new Set([...j.head, ...j.body])].sort((a, b) => a - b), start: dates[0], end: current && dates.length < 2 ? "actual" : dates[1] };
  });
}

/**
 * Cada trabajo recupera su encabezado. El renglón con la empresa y las dos fechas es suyo aunque la lectura lo dejara entre las tareas;
 * si ese renglón no dice el cargo, el cargo está encima, aunque se haya leído ya traducido o como última tarea del trabajo anterior.
 * Y una tarea que quedó en el encabezado vuelve a las tareas.
 */
export function squared(s: Structure, source: CvSource): Structure["jobs"] {
  const jobs = s.jobs.map((j) => ({ ...j, head: [...j.head], body: [...j.body] }));
  const text = (id: number) => source.lines.find((l) => l.id === id)?.text ?? "";
  const names = (line: string, value: string) => { const own = contentWords(line); return contentWords(value).length > 0 && contentWords(value).every((w) => own.some((x) => sameWord(w, x))); };
  const others = new Set([...[...s.education, ...s.credentials].flatMap((e) => e.src), ...s.skills, ...s.about, ...s.languages.flatMap((l) => l.src)]);
  /** Un renglón corto, sin cifras ni viñeta: puede ser un cargo. */
  const short = (id: number) => { const l = text(id); return l !== "" && !/^\s*[•·*▪●-]|\d|:/u.test(l) && !HEADING.test(norm(l)) && contentWords(l).length > 0 && contentWords(l).length <= 6; };
  const move = (id: number, j: Job, to: "head" | "body") => {
    for (const o of jobs) { o.head = o.head.filter((x) => x !== id); o.body = o.body.filter((x) => x !== id); }
    j[to] = [...j[to], id].sort((a, b) => a - b);
  };
  for (const j of jobs) {
    const mine = [...j.head, ...j.body];
    if (j.kind !== "job" || !j.company || !mine.length) continue;
    const first = Math.min(...mine);
    const since = j.start.slice(0, 4);
    const dated = source.lines.filter((l) => l.id >= first - 1 && l.id <= first + 2 && !others.has(l.id) && ranged(l.text) && names(l.text, j.company) && (!since || l.text.includes(since)) && !jobs.some((o) => o !== j && o.head.includes(l.id)))[0];
    if (!dated) continue;
    if (!j.head.includes(dated.id)) move(dated.id, j, "head");
    const alone = !names(dated.text, j.role) && newWords(dated.text.replace(/\d+/g, " "), `${j.company} ${j.city} ${DATE_WORDS}`).filter((w) => !CURRENT.test(w)).length === 0;
    if (alone && !j.head.some((id) => id !== dated.id && short(id))) {
      const [above, below] = [dated.id - 1, dated.id + 1];
      const post = short(below) && (names(text(below), j.role) || !jobs.some((o) => o.body.includes(below) || o.head.includes(below))) && !others.has(below) ? below : short(above) && !others.has(above) && !jobs.some((o) => o !== j && (o.head.includes(above) || (o.body.includes(above) && (o.body.length < 2 || toPast(text(above)) !== text(above))))) ? above : 0;
      if (post) move(post, j, "head");
    }
    for (const id of j.head.filter((x) => x > dated.id)) if (contentWords(text(id)).length >= 3 && !names(text(id), j.role) && !ranged(text(id)) && !/^[^:]{2,30}:/.test(text(id))) move(id, j, "body");
  }
  return jobs;
}

const SKILLS_TITLE = /^\W*(?:habilidades|competencias|conocimientos|skills|herramientas|tools)\b.{0,24}$/;

/** Un renglón con desde y hasta: «2012 - 2021», «2018 a hoy». */
function ranged(line: string): boolean {
  return datesIn(line).length >= 2 || (datesIn(line).length === 1 && CURRENT.test(norm(line)));
}

/**
 * «Taller Motor Crepúsculo, C.A.» en un renglón y debajo «Mecánico. 2012 - 2021»: el nombre de la empresa es parte del encabezado de ese trabajo.
 * Si la lectura lo dejó suelto, o como última tarea del trabajo anterior, vuelve a su sitio antes de repartir lo demás.
 */
export function withCompanyLine(s: Structure, source: CvSource): Structure["jobs"] {
  const jobs = s.jobs.map((j) => ({ ...j, head: [...j.head], body: [...j.body] }));
  const other = new Set([...s.education, ...s.credentials].flatMap((e) => e.src));
  const says = (line: string, company: string) => { const own = contentWords(line); return contentWords(company).length > 0 && contentWords(company).every((w) => own.some((x) => sameWord(w, x))); };
  for (const j of jobs) {
    const own = source.lines.filter((l) => j.head.includes(l.id));
    if (j.kind !== "job" || !j.company || !own.length || own.some((l) => says(l.text, j.company))) continue;
    const [first, last] = [Math.min(...j.head), Math.max(...j.head)];
    const line = [first - 1, last + 1, first - 2].map((id) => source.lines.find((l) => l.id === id)).find((l) => l && says(l.text, j.company) && !HEADING.test(norm(l.text)) && !other.has(l.id)
      && !jobs.some((o) => o !== j && o.head.includes(l.id)) && contentWords(l.text).length <= contentWords(j.company).length + 4);
    if (!line) continue;
    for (const o of jobs) o.body = o.body.filter((id) => id !== line.id);
    j.head = [...j.head, line.id].sort((a, b) => a - b);
  }
  return jobs;
}

/** «Cajera y promovida a supervisora de cajas, 2017 - 2022»: fue las dos cosas. Decir solo la última le quita la caja y le suma años de supervisora. */
export const PROMOTED = /(?<=^|[|.–—]\s*|,\s*)[\p{L} ]{3,40}?(?:,? (?:y )?(?:luego |despu[eé]s |posteriormente )?(?:promovid[oa]|ascendid[oa]|ascenso) a|,? (?:and )?(?:then |later )?promoted to|,? (?:y )?(?:luego|despu[eé]s)|,? then) [\p{L} ]{3,45}/iu;

/** «Estudié hasta octavo de bachillerato» no es «Bachillerato»: hasta dónde llegó va con el estudio. */
const UNFINISHED = /(?<!\p{L})(?:hasta (?:el |la )?(?:grado )?(?:primer[oa]?|segund[oa]|tercer[oa]?|cuart[oa]|quint[oa]|sext[oa]|s[eé]ptim[oa]|octav[oa]|noven[oa]|d[eé]cim[oa]|once|\d{1,2}[.°º]?)(?: (?:semestre|grado|a[ñn]o))?|\d{1,2}[.°º]? semestres?|sin terminar|inconclus[oa]|incomplet[oa]|aplazad[oa]|en curso|en pausa|unfinished|incomplete|in progress|on hold)(?!\p{L})/iu;

/**
 * El nombre de una institución se copia, no se arregla: «universidad valle del amaime» no es «Universidad del Valle».
 * Si las palabras no están seguidas en su línea, o el nombre sigue y se cortó, vale el pedazo entero que escribió la persona.
 */
export function wholeName(value: string, line: string): string {
  if (!value || norm(line).includes(norm(value)) && !new RegExp(`${norm(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")} (?:de|del|of|y|&) [a-z]`).test(norm(line))) return value;
  const mine = contentWords(value);
  const piece = line.split(/\s*[,|;•]\s*|\s[-–—]\s|\s\(|\)|\.\s/).map((x) => x.trim()).filter((x) => { const own = contentWords(x); return mine.every((w) => own.some((o) => sameWord(o, w))) && own.length <= mine.length + 2 && own.length > 0 && sameWord(own[0], mine[0]) && !/\d/.test(x); })[0];
  if (!piece || norm(piece) === norm(value)) return value;
  return piece === piece.toLowerCase() || piece === piece.toUpperCase() ? companyName(piece.toLowerCase()) : piece;
}

/** Fechas, empresa y ciudad solo si están en las líneas de ese trabajo; las líneas sueltas vuelven a su trabajo. */
export function settleStructure(read: Structure, source: CvSource): Structure {
  // El modelo a veces copia el texto del perfil en vez de decir en qué renglón está: lo que sigue a «Perfil» es el perfil.
  if (!read.about.length) {
    const used = new Set([...read.jobs.flatMap((j) => [...j.head, ...j.body]), ...read.education.flatMap((e) => e.src), ...read.credentials.flatMap((e) => e.src), ...read.skills]);
    const at = source.lines.findIndex((l) => /^[^a-z]*(?:(?:mi )?perfil(?: profesional)?|resumen(?: profesional)?|sobre mi|quien soy|presentacion|(?:professional )?(?:summary|profile)|about(?: me)?)[^a-z]*$/.test(norm(l.text)));
    const next = at < 0 ? -1 : source.lines.findIndex((l, i) => i > at && HEADING.test(norm(l.text)));
    if (at >= 0) read = { ...read, about: source.lines.slice(at + 1, next < 0 ? at + 1 : next).slice(0, 8).map((l) => l.id).filter((id) => !used.has(id)) };
  }
  const s: Structure = { ...read, jobs: withCompanyLine(read, source) };
  const valid = new Set(source.lines.map((l) => l.id));
  const text = (ids: number[]) => source.lines.filter((l) => ids.includes(l.id)).map((l) => l.text).join("\n");
  const only = (ids: number[]) => ids.filter((id) => valid.has(id));
  const inside = (value: string, where: string) => value !== "" && contentWords(value).every((w) => contentWords(where).some((x) => x === w || sameWord(w, x)));
  const whole = text([...valid]);
  const studies = new Set([...s.education, ...s.credentials].flatMap((e) => e.src));
  const jobs: Job[] = squared({ ...s, jobs: reheaded(s, source) }, source).map((j) => {
    let head = only(j.head.length ? j.head : j.body.slice(0, 1));
    // «• Practicante de cartera de enero a junio de 2021» debajo de la empresa: con viñeta y sin nombrarla, es algo que hizo ahí y no se puede perder.
    const dotted = (id: number) => /^\s*[•·*▪●-]\s*\p{L}/u.test(text([id]));
    const named = j.company ? head.filter((id) => !dotted(id) && inside(j.company, text([id]))) : [];
    const strays = named.length ? head.filter((id) => id > Math.min(...named) && dotted(id) && !inside(j.role, text([id]))) : [];
    head = head.filter((id) => !strays.includes(id));
    // «Community manager» en un renglón y la empresa en el siguiente: si el cargo quedó sin su línea, se busca al lado.
    if (j.role && head.length && !inside(j.role, text([...head, ...j.body]))) {
      const [top, end] = [Math.min(...head), Math.max(...head)];
      const near = source.lines.filter((l) => l.id >= top - 2 && l.id <= end + 2 && !head.includes(l.id) && contentWords(l.text).length <= 10 && !HEADING.test(norm(l.text)) && inside(j.role, l.text)).sort((a, b) => Math.min(Math.abs(a.id - top), Math.abs(a.id - end)) - Math.min(Math.abs(b.id - top), Math.abs(b.id - end)))[0];
      if (near) head.push(near.id);
      head.sort((a, b) => a - b);
    }
    // «Compañía X» en un renglón y «Docente. 2018 a hoy» en el de abajo: si el encabezado no trae fechas y el renglón de al lado es ese cargo con las suyas, también es encabezado.
    if (j.kind === "job" && j.role && head.length && !/\b(?:19|20)\d\d\b/.test(text(head))) {
      const beside = [Math.max(...head) + 1, Math.min(...head) - 1].find((id) => {
        const own = text([id]);
        const loose = newWords(yearsInFigures(norm(own)).replace(/\d+/g, " "), DATE_WORDS).filter((w) => !CURRENT.test(w));
        return ranged(own) && (!loose.length || (inside(j.role, own) && contentWords(own).length <= contentWords(j.role).length + 6)) && !studies.has(id) && !read.jobs.some((o) => o.head.includes(id));
      });
      if (beside !== undefined) head = [...head, beside].sort((a, b) => a - b);
    }
    const about = text(head);
    // Los años de un empleo no pueden desaparecer: si el modelo no dio una fecha que sirva, se toma la del renglón.
    const written = datesIn(source.lines.filter((l) => head.includes(l.id)).map((l) => l.text).join("\n"));
    const since = supportedDate(j.start, about) || (written.length ? written[0] : "");
    // «Ahora mi trabajo es en X, desde 2020»: con «desde» y sin un final, sigue ahí. «Trabajé desde 2015» no lo dice.
    const open = written.length === 1 && /\b(?:desde|since)\b/.test(norm(about)) && !/\b(?:hasta|asta|until|trabaje|estuve|fui|worked|was)\b/.test(norm(about));
    const end = ((CURRENT.test(norm(about)) || open) && j.end === "actual") || (open && !j.end) ? "actual" : (j.end !== "actual" && supportedDate(j.end, about)) || (written.length === 2 && written[1] > since ? written[1] : "");
    const risen = PROMOTED.exec(source.lines.filter((l) => head.includes(l.id)).map((l) => l.text).find((l) => PROMOTED.test(l) && inside(j.role, l)) ?? "")?.[0].trim();
    if (risen && norm(risen) !== norm(j.role)) j = { ...j, role: risen === risen.toUpperCase() ? capital(risen.toLowerCase()) : capital(risen) };
    return { ...j, head, body: [...new Set([...strays, ...only(j.body)])].sort((a, b) => a - b).filter((id) => !studies.has(id) || head.includes(id)), company: inside(j.company, whole) ? spelled(properName(j.company, whole)) : "", city: inside(j.city, about) ? j.city : "", start: since, end };
  }).filter((j) => j.head.length + j.body.length > 0);
  // «Practicante de cartera de enero a junio de 2021» debajo de otro cargo y sin empresa: es una etapa de ese trabajo, no otro.
  for (const j of [...jobs]) {
    // El modelo a veces le copia la empresa de encima: solo cuenta la que está en sus propias líneas.
    // La lectura también les pone a los dos el mismo renglón de la empresa: ese es del trabajo de encima.
    const alone = INTERN.test(norm(j.role)) ? j.head.filter((id) => !jobs.some((o) => o !== j && o.head.includes(id))) : j.head;
    if (!alone.length) continue;
    const own = j.company !== "" && inside(j.company, text(alone));
    if (own || /^\W*(?:voluntari|volunteer)/.test(norm(j.role)) || (j.kind !== "job" && !INTERN.test(norm(j.role))) || !j.start || !j.end || j.end === "actual") continue;
    const first = Math.min(...alone);
    const host = jobs.filter((o) => o !== j && o.kind === "job" && o.company && (!j.company || norm(o.company) === norm(j.company)) && Math.min(...o.head) < first && o.start && o.start <= j.start && (o.end === "actual" || (o.end !== "" && o.end >= j.end))).sort((a, b) => Math.min(...b.head) - Math.min(...a.head))[0];
    if (!host || jobs.some((o) => o !== j && Math.min(...o.head) > Math.min(...host.head) && Math.min(...o.head) < first)) continue;
    host.body = [...new Set([...host.body, ...j.head.filter((id) => !host.head.includes(id)), ...j.body])].sort((a, b) => a - b);
    if (INTERN.test(norm(j.role)) && j.start.length > 4 && j.end.length > 4) host.practice = { start: j.start, end: j.end };
    jobs.splice(jobs.indexOf(j), 1);
  }
  // «Voluntaria en el bazar de la parroquia, diciembre 2023: …» no es una tarea del restaurante de encima.
  for (const j of jobs) if (/^\W*(?:voluntari|volunteer)/.test(norm(j.role)) && !j.body.length) j.body = j.head.filter((id) => /:\s*\p{L}/u.test(text([id])));
  for (const j of [...jobs]) for (const id of [...j.body]) {
    const own = text([id]);
    const name = /^[^\p{L}]*((?:voluntari[oa]|volunteer)\b[^,:.]{3,60})/iu.exec(own)?.[1]?.trim();
    if (!name || j.head.includes(id) || /^\W*(?:voluntari|volunteer)/.test(norm(j.role))) continue;
    j.body = j.body.filter((x) => x !== id);
    const when = /\b(19|20)\d\d\b/.exec(own)?.[0] ?? "";
    const month = MONTHS.findIndex((m) => new RegExp(`\\b${m}\\p{L}*(?: de| del)? ${when}`, "u").test(norm(own))) + 1;
    const date = when && supportedDate(month ? `${when}-${String(month).padStart(2, "0")}` : when, own);
    jobs.push({ ...j, kind: "job", role: name, company: "", city: "", start: date, end: date, head: [id], body: /:\s*\p{L}/u.test(own) ? [id] : [] });
  }
  // «Excel básico: filtro la base y sumo», entre las tareas de un trabajo, es de ese trabajo aunque el modelo la haya puesto en habilidades.
  const within = (id: number) => {
    const own = text([id]);
    if (/^\W*(?:tools|software|skills|stack|herramientas|sistemas|programas|habilidades|conocimientos)\b/.test(norm(own)) || contentWords(own).length < 3 || own.split(/[,;|·•]/).length > 2 || jobs.some((j) => j.head.includes(id) || j.body.includes(id))) return undefined;
    const owner = jobs.filter((j) => j.kind === "job" && j.head.length && j.body.length && Math.min(...j.head) < id).sort((x, y) => Math.min(...y.head) - Math.min(...x.head))[0];
    return owner && id <= Math.max(...owner.head, ...owner.body) + 1 && !source.lines.some((l) => l.id > Math.min(...owner.head) && l.id < id && HEADING.test(norm(l.text))) ? owner : undefined;
  };
  const misplaced = [...s.skills].sort((x, y) => x - y).filter((id) => { const owner = within(id); if (owner) owner.body = [...owner.body, id].sort((x, y) => x - y); return Boolean(owner); });
  s.skills = s.skills.filter((id) => !misplaced.includes(id));
  // Una línea entre dos del mismo trabajo que nadie reclamó es de ese trabajo.
  // «HABILIDADES / parrilla / panadería básica»: una por renglón debajo de su título, aunque el modelo solo haya dado la primera. No son tareas del trabajo de al lado.
  const claims = new Set([...jobs.flatMap((j) => [...j.head, ...j.body]), ...studies, ...s.about, ...s.languages.flatMap((l) => l.src)]);
  const fixed = new Set([...jobs.flatMap((j) => j.head), ...studies, ...s.about, ...s.languages.flatMap((l) => l.src)]);
  const items: number[] = [];
  const over = source.lines.find((l) => SKILLS_TITLE.test(norm(l.text)) && !/[,;]/.test(l.text));
  if (over) for (const l of source.lines.filter((x) => x.id > over.id)) {
    if (HEADING.test(norm(l.text)) || fixed.has(l.id) || contentWords(l.text).length > 5 || /\d{3}/.test(l.text)) break;
    items.push(l.id);
  }
  for (const j of jobs) j.body = j.body.filter((id) => !items.includes(id));
  const taken = new Set([...claims, ...s.skills, ...items]);
  for (const l of source.lines) {
    if (taken.has(l.id) || HEADING.test(norm(l.text)) || contentWords(l.text).length < 2) continue;
    const owner = jobs.find((j) => Math.min(...j.head, ...j.body) < l.id && l.id < Math.max(...j.head, ...j.body));
    if (owner && !jobs.some((j) => j !== owner && Math.min(...j.head) > Math.min(...owner.head) && Math.min(...j.head) < l.id)) owner.body = [...owner.body, l.id].sort((a, b) => a - b);
  }
  // La última línea de un trabajo también se le escapa al modelo: va debajo de sus tareas y antes de otro cargo o de otra sección.
  for (const j of jobs) {
    if (!j.body.length) continue;
    const end = Math.max(...j.head, ...j.body);
    const run: number[] = [];
    let id = end + 1;
    for (; run.length <= 3; id++) {
      const l = source.lines.find((x) => x.id === id);
      if (!l || taken.has(id) || HEADING.test(norm(l.text)) || contentWords(l.text).length < 2 || /\b(?:19|20)\d\d\b.*(?:\b(?:19|20)\d\d\b|actual|present)/.test(norm(l.text)) || /^(?:software|sistemas|idiomas?|languages?|skills|referencias?|references?)\b/.test(norm(l.text))) break;
      run.push(id);
    }
    const next = source.lines.find((l) => l.id === id);
    if (run.length && run.length <= 2 && next && (HEADING.test(norm(next.text)) || jobs.some((o) => o.head.includes(next.id)))) j.body = [...j.body, ...run];
  }
  // El modelo leyó la empresa y dejó suelto el cargo: es la línea sin cifras de encima, o lo que queda al quitar la empresa y las fechas.
  for (const j of jobs) {
    if (j.role || !j.company || j.kind !== "job") continue;
    const first = Math.min(...j.head);
    const above = source.lines.find((l) => l.id === first - 1 && !taken.has(l.id) && !HEADING.test(norm(l.text)));
    const role = [...source.lines.filter((l) => j.head.includes(l.id)), ...(above ? [above] : [])].map((l) => ({ id: l.id, text: roleIn(l.text, j.company, j.city) })).find((x) => x.text);
    if (!role) continue;
    j.role = role.text;
    if (!j.head.includes(role.id)) j.head = [role.id, ...j.head];
  }
  // «Inglés básico para explicar la carta», «usaba arnés, tengo el curso de alturas vencido»: dice un estudio o un idioma, y también lo que hacía ahí.
  const named = (id: number) => [...[...s.education, ...s.credentials].filter((e) => e.src.includes(id)).map((e) => `${e.name} ${e.place} ${e.date} ${e.detail}`), ...s.languages.filter((l) => l.src.includes(id)).map((l) => `${l.name} ${l.level}`)].join(" ");
  for (const l of source.lines) {
    const label = named(l.id);
    if (!label || jobs.some((j) => j.head.includes(l.id) || j.body.includes(l.id)) || newWords(l.text, `${label} ${DATE_WORDS}`).length < 3) continue;
    const owner = jobs.filter((j) => Math.min(...j.head) < l.id).sort((a, b) => Math.min(...b.head) - Math.min(...a.head))[0];
    // Solo si está pegada a ese trabajo: más abajo, o después de un estudio, es la sección de estudios aunque no traiga título.
    if (owner && l.id <= Math.max(...owner.head, ...owner.body) + 1 && !source.lines.some((x) => x.id > Math.min(...owner.head) && x.id < l.id && HEADING.test(norm(x.text)))) owner.body = [...owner.body, l.id].sort((a, b) => a - b);
  }
  // «Buscador de notas: separa y busca…» puede ser título y tarea a la vez: si cuenta algo, también es cuerpo.
  const beyond = (j: Job, id: number) => newWords(text([id]), `${j.role} ${j.company} ${j.city} ${DATE_WORDS}`).length;
  // «Hago arreglos y vestidos para unas 12 clientas fijas, desde 2016»: el trabajo entero está en esa frase, y no se puede quedar en el cargo.
  const whole_ = (j: Job, id: number) => j.body.every((x) => x === id) && beyond(j, id) >= 2 && (timeOf(text([id]), "es") !== "" || timeOf(text([id]), "en") !== "");
  for (const j of jobs) for (const id of j.head) if (!j.body.includes(id) && (beyond(j, id) >= 4 || whole_(j, id))) j.body = [...j.body, id].sort((a, b) => a - b);
  // Una línea que solo es cargo, empresa o fecha no es una tarea.
  for (const j of jobs) j.body = j.body.filter((id) => !j.head.includes(id) || beyond(j, id) >= 3 || whole_(j, id));
  // «Data analyst with 3 years of experience…» que nadie reclamó, encima del primer trabajo: así se presenta la persona.
  const start = Math.min(...jobs.flatMap((j) => j.head), Infinity);
  const claimed = new Set([...jobs.flatMap((j) => [...j.head, ...j.body]), ...studies, ...s.about, ...s.skills]);
  const intro = source.lines.filter((l) => l.id < start && !claimed.has(l.id) && contentWords(l.text).length >= 5 && /\b\d{1,2} (?:anos|years)\b(?! de edad)/.test(norm(l.text))).map((l) => l.id);
  const entry = (e: Entry): Entry => {
    const ids = only(e.src);
    const own = text(ids);
    const date = norm(own).includes(norm(e.date)) ? e.date : (/(19|20)\d{2}/.exec(e.date)?.[0] ?? "");
    const stage = [UNFINISHED.exec(own)?.[0].trim() ?? ""].find((x) => x && !norm(`${e.name} ${e.detail}`).includes(norm(x))) ?? "";
    return { ...e, src: ids, place: inside(e.place, own) ? wholeName(e.place, own) : "", date: date && norm(own).includes(norm(date)) ? date : "", detail: [e.detail, stage.toLowerCase()].filter(Boolean).join(", ").replace(/\s*\([^)]*$/, "") };
  };
  const keep = (e: Entry) => e.src.length > 0;
  // El modelo a veces copia la lista en vez de dar su línea: una línea suelta con dos o más de sus programas es esa lista.
  const housed = new Set([...jobs.flatMap((j) => [...j.head, ...j.body]), ...s.title.src, ...[...s.education, ...s.credentials].flatMap((e) => e.src)]);
  const lists = source.lines.filter((l) => !housed.has(l.id) && /[,;|·•]/.test(l.text) && new Set(s.tools.filter((t) => mentions(l.text, t.name)).map((t) => norm(t.name))).size >= 2).map((l) => l.id);
  // Lo que está debajo del título «Habilidades» es la lista, aunque el modelo no haya dado su número.
  const title = source.lines.find((l) => SKILLS_TITLE.test(norm(l.text)) && !/[,;]/.test(l.text));
  if (title) for (const l of source.lines.filter((x) => x.id > title.id)) {
    if (HEADING.test(norm(l.text)) || housed.has(l.id)) break;
    if (/[,;|·•]/.test(l.text) && !lists.includes(l.id)) lists.push(l.id);
  }
  // «parrilla, panadería básica, corte de verduras» al final y sin título: también es su lista.
  const last = Math.max(0, ...jobs.flatMap((j) => [...j.head, ...j.body]));
  const free = new Set([...s.about, ...s.skills, ...lists, ...items, ...studies]);
  if (last) for (const l of source.lines) {
    if (l.id <= last || housed.has(l.id) || free.has(l.id) || /\d{3}|:|@/.test(l.text)) continue;
    const parts = l.text.split(/[,;|·•]\s*|\.\s+/).map(trim).filter(Boolean);
    if (parts.length >= 3 && parts.every((p) => contentWords(p).length <= 3 && p.split(/\s+/).length <= 5) && !parts.some((p) => SKILL_PHRASE.test(norm(p)))) lists.push(l.id);
  }
  return {
    // «Yo he trabajado toda la vida en oficios varios» cuenta algo; no es un cargo para poner arriba.
    title: /^(?:yo|soy|he|me|mi|trabaj|i|my|i'm|puedo|tengo|busco|persona)\b/.test(norm(s.title.text)) || contentWords(s.title.text).length > 8 ? { text: "", src: [] } : { text: s.title.text, src: only(s.title.src) },
    jobs: sideLast(newestFirst(jobs), source.lines), education: s.education.map(entry).filter(keep), credentials: s.credentials.map(entry).filter(keep),
    tools: s.tools.filter((t) => t.src.some((id) => inside(t.name, text([id])))),
    // Una frase del perfil o de un trabajo no es una lista de habilidades, aunque nombre alguna.
    skills: [...new Set([...only(s.skills), ...items, ...lists])].sort((a, b) => a - b).filter((id) => !(s.about.includes(id) || jobs.some((j) => j.body.includes(id))) || /^[^a-z0-9]*[a-z ]{4,40}:/.test(norm(text([id])))), about: [...only(s.about), ...intro], languages: s.languages.flatMap((l) => languageLabel(l, whole)).map((l) => ({ ...l, src: only(l.src) }))
  };
}

/** Las líneas bien escritas. Si la corrección cambió algo más que la escritura, queda la original. */
export async function cleanLines(lines: SourceLine[], lang: Lang, translate: boolean, client: ModelClient, model: string, limitMs: number): Promise<Map<number, string>> {
  const groups: SourceLine[][] = [[]];
  let size = 0;
  for (const l of lines) {
    if (size > 700) {
      groups.push([]);
      size = 0;
    }
    groups[groups.length - 1].push(l);
    size += l.text.length;
  }
  // «Pegue bloque y panete»: es pañetar, repellar la pared. Con la ñ nadie lo lee como «panel».
  const trade = (t: string) => (lang === "es" ? t.replace(/(?<!\p{L})panete(?!\p{L})/giu, /^[^\p{L}]*\p{L}+[eé](?= )/u.test(t) ? "pañeté" : "pañete") : t);
  const out = new Map(lines.map((l) => [l.id, trade(calm(l.text))]));
  await Promise.all(groups.map(async (group) => {
    const asked = client.complete(cleanPrompt(group, lang, translate), model).catch((e) => {
      if (e instanceof ModelFailure && e.code === "invalid_output") return { lines: [] };
      throw e;
    });
    // Es solo ortografía: si se queda pegada, esas líneas siguen como las escribió la persona.
    let timer: ReturnType<typeof setTimeout> | undefined;
    const done = await Promise.race([asked, new Promise<{ lines: [] }>((resolve) => { timer = setTimeout(() => resolve({ lines: [] }), limitMs); })]).finally(() => clearTimeout(timer));
    // Con una sola línea en español, a veces el modelo devuelve el CV en inglés traducido entero, al idioma que nadie pidió.
    const other = lang === "en" ? "es" : "en";
    const wrongWay = translate && detectLanguage(done.lines.map((l) => l.text).join("\n"), 2) === other;
    for (const c of done.lines) {
      const raw = group.find((l) => l.id === c.id)?.text;
      // «Esperiencia» y «experiencia» son la misma palabra: con la ortografía puesta se ve si la corrección cambió algo más.
      const own = raw && !translate && lang === "es" ? accented(raw, c.text) : raw;
      if (!own || wrongWay || (translate && foreignLine(c.text, lang) && !foreignLine(own, lang))) continue;
      const same = numbersIn(own).sort().join() === numbersIn(c.text).sort().join();
      const foreign = foreignLine(own, lang) || (detectLanguage(own, 2) ?? lang) !== lang;
      const faithful = translate && (foreign || detectLanguage(own, 2) === null) ? true : newWords(c.text, own).length === 0 && newWords(own, c.text).length === 0;
      if (!same || !faithful) {
        // Cambió «furgón» por «furgoneta»: esa palabra no se le cree, pero las tildes de las demás sí sirven.
        if (same && !translate && lang === "es") out.set(c.id, trade(calm(accented(own, c.text))));
        continue;
      }
      // Corregir no cambia la palabra ni el tiempo: «panete» no es «panele», ni «Answer 50 emails» es «Answered 50 emails».
      const kept = translate ? c.text : stillNow(own, unswapped(own, c.text));
      out.set(c.id, trade(calm(translate || lang !== "en" ? kept : sameTense(own, kept))));
    }
  }));
  if (!translate) return lessMeddling(lines, out);
  for (const l of lines) out.set(l.id, trueLevel(out.get(l.id) ?? l.text, l.text));
  return out;
}

/** «Refuerzo a los que van perdiendo», en un trabajo que ya terminó: «Reforzaba a los que van perdiendo». «Archivo físico» es un sustantivo y queda igual. */
export function inThePast(text: string, lang: Lang): string {
  const said = text.split(/(?<=\p{L}{3}\. )(?=\p{Lu})/u).map((t) => {
    const [, label = "", rest = t] = /^([^:.\d]{3,40}: )?(.*)$/su.exec(t) ?? [];
    const [, to = "", did = rest] = /^(l[eo]s? )?(.*)$/isu.exec(rest) ?? [];
    const bare = capital(did);
    if (/\b(?:19|20)\d\d\b/.test(rest) || timeOf(bare, lang) !== "now" || /^(?:primero|segundo|tercero|cuarto|quinto) |^(?:archivo|apoyo|cobro) (?!el |la |l[oa]s |un|a |en |\d)/iu.test(bare)) return t;
    // «Le mando al dueño un resumen» → «Le mandaba al dueño un resumen».
    const told = usedToDo(toPast(bare));
    const done = to ? capital(to.toLowerCase() + told.charAt(0).toLowerCase() + told.slice(1)) : told;
    return label ? label + done.charAt(0).toLowerCase() + done.slice(1) : done;
  });
  return whenNeeded(said.join("")).replace(/^Trabajé (?=(?:con|en) .+ cuando hacía falta)/u, "Trabajaba ");
}
/** Las formas en pasado de lo que la persona escribió en presente, para reconocer «los que iban» como suyo cuando dijo «los que van». */
export function thenOf(text: string): string {
  const odd: Record<string, string> = { va: "iba", van: "iban", es: "era", son: "eran", hay: "había", ve: "veía", ven: "veían" };
  return (text.toLowerCase().match(/\p{L}+/gu) ?? []).flatMap((w) => {
    if (odd[w]) return [odd[w]];
    const [, stem, end] = /^(\p{L}+?)(an|en|a|e|o)$/u.exec(w) ?? [];
    if (!stem) return [];
    const plural = end.endsWith("n") ? "n" : "";
    return [stem, stem.replace(/ue(?=[^aeiou]+$)/, "o"), stem.replace(/ie(?=[^aeiou]+$)/, "e")].flatMap((r) => (/^e/.test(end) ? [`${r}ía${plural}`] : end === "o" ? [`${r}aba`, `${r}ía`] : [`${r}aba${plural}`]));
  }).join(" ");
}

/** Las tildes que la corrección puso en las mismas palabras. «Publico» no pasa a «publicó»: eso cambia quién lo hizo. */
export function accented(own: string, fixed: string): string {
  const alike = new Map<string, string>();
  for (const w of fixed.match(/\p{L}{4,}/gu) ?? []) alike.set(heard(w), w.toLowerCase());
  const right = new Map((fixed.match(/\p{L}+/gu) ?? []).filter((w) => /[áéíóúñü]/i.test(w)).map((w) => [w.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase(), w.toLowerCase()]));
  return own.replace(/\p{L}+/gu, (w) => {
    // «Esperiencia», «porselanato»: suenan como la palabra corregida. Los nombres propios no se tocan.
    const same = w.length > 3 && (/^\p{Ll}/u.test(w) || own.startsWith(w) || w === w.toUpperCase()) ? alike.get(heard(w)) : undefined;
    const to = right.get(w.toLowerCase()) ?? (same && same !== w.toLowerCase() && !/[éó]$/.test(same) ? same : undefined);
    if (!to || (/o$/i.test(w) && /ó$/.test(to))) return w;
    return w === w.toUpperCase() && w.length > 1 ? to.toUpperCase() : /^\p{Lu}/u.test(w) ? capital(to) : to;
  }).replace(/(?<=\p{L}{2})ion(?!\p{L})/gu, "ión").replace(/(?<!\p{L})([Ff])urgon(?!\p{L})/gu, "$1urgón");
}
/** «publico las vacantes» corregido como «Publiqué…» ya no es ortografía: dice que dejó de hacerlo. */
export function stillNow(own: string, fixed: string): string {
  const [a, b] = [own, fixed].map((t) => /^[^\p{L}]*(\p{L}+)/u.exec(t)?.[1] ?? "");
  if (!/o$/i.test(a) || !/[eé]$/i.test(b) || bareWord(toPast(`${capital(a.toLowerCase())} la`)) !== bareWord(b)) return fixed;
  return fixed.replace(b, /^\p{Lu}/u.test(b) ? capital(a.toLowerCase()) : a.toLowerCase());
}
const bareWord = (t: string) => norm(t).split(" ")[0];

/** «Panete» (pañete) corregido como «panele» es otra palabra. Vale quitar o poner una letra, y las confusiones de siempre: b/v, s/c/z, g/j, i/y, m/n o una vocal. */
export function swapped(own: string, fixed: string): boolean {
  const [a, b] = [own, fixed].map((t) => norm(t).split(/[^a-z0-9]+/).filter(Boolean));
  if (a.length !== b.length) return false;
  const usual = ["bv", "scz", "ckq", "gj", "iy", "mn", "aeiou", "lr"];
  return a.some((w, i) => {
    const x = b[i];
    if (w === x || w.length !== x.length || w.length < 5) return false;
    const off = [...w].flatMap((c, k) => (c === x[k] ? [] : [c + x[k]]));
    return off.length === 1 && !usual.some((set) => set.includes(off[0][0]) && set.includes(off[0][1]));
  });
}

/** La línea corregida, con las palabras que la corrección cambió por otras puestas de vuelta. */
export function unswapped(own: string, fixed: string): string {
  if (!swapped(own, fixed)) return fixed;
  const mine = own.match(/[\p{L}\d]+/gu) ?? [];
  let i = 0;
  const out = fixed.replace(/[\p{L}\d]+/gu, (w) => { const o = mine[i++]; return o !== undefined && swapped(o, w) ? o : w; });
  return i === mine.length && !swapped(own, out) ? out : own;
}

/** Cargos y estudios en el idioma del CV nuevo. Lo traducido se comprueba después, como todo lo demás. */
async function translateNames(s: Structure, lang: Lang, client: ModelClient, model: string, own = false): Promise<Structure> {
  const names = [s.title.text, ...s.jobs.map((j) => j.role), ...[...s.education, ...s.credentials].flatMap((e) => [e.name, e.detail])];
  const asked = names.flatMap((text, i) => (text ? [i] : []));
  const ask = asked.map((i, k) => ({ id: k + 1, text: names[i] }));
  if (!ask.length) return s;
  const done = await client.complete(cleanPrompt(ask, lang, true), model).catch(() => ({ lines: [] as { id: number; text: string }[] }));
  const get = (i: number) => {
    const at = asked.indexOf(i);
    const next = at < 0 ? undefined : done.lines.find((l) => l.id === at + 1)?.text;
    // Un CV en inglés con empresas de nombre español no se traduce: solo cambia lo que está en el otro idioma.
    if (next && own && !foreignLine(names[i], lang) && detectLanguage(names[i], 1) !== (lang === "en" ? "es" : "en")) return names[i];
    return next && numbersIn(next).sort().join() === numbersIn(names[i]).sort().join() && next.length < names[i].length * 2 + 12 ? next.replace(/\.$/, "") : names[i];
  };
  let at = 1 + s.jobs.length;
  const entry = (e: Entry): Entry => ({ ...e, name: get(at++), detail: get(at++) });
  return { ...s, title: { ...s.title, text: get(0) }, jobs: s.jobs.map((j, i) => ({ ...j, role: get(i + 1) })), education: s.education.map(entry), credentials: s.credentials.map((e) => {
    const named = entry(e);
    // «Google IT Support Certificate»: el nombre oficial de una certificación no se traduce.
    return lang === "es" && /\b(?:certificate|certified|certification|professional|associate|practitioner)\b/i.test(e.name) ? { ...named, name: e.name } : named;
  }) };
}

/** «Customer Success Specialist, especialista en Éxito del Cliente»: el cargo es lo que escribió la persona; la traducción al lado sobra. */
export function unglossed(role: string, own: string): string {
  const [first, ...rest] = role.split(/\s*(?:,|\/|\(|\s[-–—]\s)\s*/);
  const said = contentWords(own);
  return rest.length && contentWords(first).length > 0 && norm(own).includes(norm(first)) && rest.every((r) => contentWords(r).length > 1 && contentWords(r).every((w) => !said.includes(w) || contentWords(first).includes(w))) ? first : role;
}

/** Otro requisito ya cumplido que es el mismo salvo la última palabra, si su línea también dice esa palabra. */
export function twinOf<T extends { term: string; src: number[] }>(term: string, covered: T[], lines: SourceLine[]): T | null {
  const mine = contentWords(term);
  if (mine.length < 3 || /\d/.test(term)) return null;
  const last = mine[mine.length - 1];
  return covered.find((c) => {
    const other = contentWords(c.term);
    return other.length === mine.length && other.slice(0, -1).every((w, i) => w === mine[i]) &&
      c.src.length > 0 && lines.some((l) => c.src.includes(l.id) && !HELPING.test(norm(l.text)) && contentWords(l.text).some((w) => sameWord(w, last)));
  }) ?? null;
}

/** La duda del informe es justo sobre este tema: «metodología Lean Construction» y «Lean Construction». En «prospección de clientes industriales» lo dudoso es «industriales», no «prospección de clientes». */
export function inDoubt(asked: string, topic: string): boolean {
  const core = contentWords(asked).filter((w, i) => !(i === 0 && /(?:ar|er|ir)$/.test(w)) && !/^(?:metodolog\w*|methodolog\w*|manejo|experiencia|experience|conocimientos?|knowledge|uso|deseables?|plus|manage|lead|run|drive|with|nice|have)$/.test(w));
  return core.length > 0 && core.every((w) => contentWords(topic).some((x) => sameWord(w, x)));
}

/** «Entrevisto y aplico pruebas. 18 contrataciones al mes»: una cifra suelta, sin verbo, va con la frase que la explica. */
export function attached(text: string, lang: Lang): string {
  return text.replace(/(?<=\p{Ll})\. (?=(\d[^.!?]*)[.]?$)/u, (dot, rest: string) => (/\p{L}+(?:[éíó]|aron|ieron|ed)(?!\p{L})| (?:es|son|fue|eran?|usan|is|are|was|were|use) /u.test(rest) ? dot : lang === "es" ? ", con " : ", with "));
}

/** Nombre propio de la vacante: dos o más palabras con mayúscula en medio de una frase («metodología Lean Construction»). */
export function coined(term: string, posting: string): boolean {
  const words = term.trim().split(/\s+/);
  if (words.length < 2) return false;
  const at = new RegExp(`(?<=\\p{Ll},? )${words.map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("\\s+")}(?!\\p{L})`, "giu");
  return [...posting.matchAll(at)].some((m) => m[0].split(/\s+/).every((w) => /^\p{Lu}/u.test(w)));
}

/** Palabras que dicen el nivel de un cargo o de un estudio: cambiarlas o quitarlas cambia el hecho. */
const RANK = /^(?:tecnic[oa]|tecnolog[oa]|bachiller|licenciad[oa]|ingenier[oa]|especialista|especializacion|maestria|magister|diplomado|curso|profesional|estudiante|egresad[oa]|auxiliar|asistente|ayudante|aprendiz|practicante|pasante|jef[ea]|lider|coordinador[a]?|supervisor[a]?|director[a]?|gerente|junior|senior|assistant|associate|intern|trainee|lead|head|manager|supervisor|director|bachelor|master|student|certificate|diploma)$/;

/**
 * Un cargo, un estudio o un curso se copia del CV: el modelo dice dónde está, no cómo se llama.
 * Vale lo que él escribió solo si son las mismas palabras (o una abreviatura completada: «aux» → «auxiliar»).
 * Si no, queda el pedazo del CV que más se parece. null: el CV no lo dice en esas líneas.
 */
export function copied(value: string, lines: string[]): string | null {
  const wanted = contentWords(value);
  if (!wanted.length) return null;
  const parts = lines.flatMap((l) => l.split(/\s[-–—|]\s|[|•;,]\s*|\t|\s{3,}/)).map(trim).filter((p) => contentWords(p).length > 0);
  const same = (w: string, x: string) => w === x || (x.length >= 3 && x.length <= 5 && w.length > x.length && w.startsWith(x));
  const hits = (p: string) => wanted.filter((w) => contentWords(p).some((x) => same(w, x))).length;
  const best = [...parts].sort((a, b) => hits(b) - hits(a) || a.length - b.length)[0];
  if (!best || !hits(best)) return null;
  const dropped = contentWords(best).filter((x) => RANK.test(x) && !wanted.some((w) => same(w, x)));
  const all = lines.join("\n");
  if (hits(all) === wanted.length && !(dropped.length && hits(best) === wanted.length)) return value;
  // Un renglón largo con otras cosas no es el nombre de nada.
  return hits(best) >= wanted.length / 2 && contentWords(best).length <= wanted.length + 3 ? best : null;
}

/** Cargos, estudios y cursos salen copiados del CV. Lo traducido se prueba; si no pasa, queda el texto del CV. */
/** «Ingeniero de QA (Remoto)»: desde dónde trabajó va con las fechas, no en el nombre del cargo. */
const noMode = (role: string) => role.replace(/\s*\((?:100 ?% )?(?:remot[oea]|hybrid|h[ií]brid[oa]|on-?site|presencial)\)/giu, "").trim() || role;
/** «EF Standard English Test…. And more»: el «y más» no es parte del nombre. */
const noMore = (name: string) => name.replace(/(?:[\s.…,]+(?:and more|and others|y m[áa]s|y otr[oa]s|entre otr[oa]s|etc))+[\s.…]*$/iu, "").replace(/[….]{2,}$/u, "").trim();
/** «Bachelor in Systems Engineering» aquí es «Ingeniería de Sistemas»; una licenciatura es de educación. «Technical degree in…», «Técnico en…». */
export function degreeHere(name: string, written: string): string {
  const own = norm(written);
  let out = name;
  if (!/\blicenciad|\blicenciatura/.test(own) && !/educa|pedagog|lengua|idioma|filolog/.test(norm(name))) out = out.replace(/^licenciatura en /iu, "");
  if (!/\btitulo/.test(own)) out = out.replace(/^t[ií]tulo (?:de |profesional (?:de|en) )?(?=t[ée]cnic|tecn[óo]log|ingenier)/iu, "");
  // En Colombia, quien terminó el colegio es bachiller.
  if (/\bhigh school\b|\bsecondary school\b|\bged\b/.test(own)) out = out.replace(/^(?:diploma|t[ií]tulo|certificado|graduad[oa])(?: (?:de|en|del))?(?: la)?(?: escuela| educaci[óo]n| ense[ñn]anza)? ?(?:secundaria|preparatoria|bachillerato|media|superior|high school)$/iu, "Bachiller");
  // «B.S. in Statistics» → «Estadística»: sin el nivel, un título universitario parece un curso.
  const level = /(?<!\p{L})(B\.? ?S\.?c?\.?|B\.? ?A\.?|M\.? ?S\.?c?\.?|M\.? ?A\.?|Bachelor(?:['’]s)?|Master(?:['’]s)?|Associate(?:['’]s)?)(?: degree| of (?:science|arts))? in /iu.exec(written)?.[1];
  if (level && /^\p{L}+(?: (?:de|del|y|e|la|los|las|\p{L}+)){0,5}$/u.test(out) && !/^(?:b\.?|m\.?|ingenier|licenci|bachelor|master|maestr|magister|pregrado|profesional|grado|tecnic|tecnolog|associate|especiali|administrador|contador|psicolog[oa]\b)/.test(norm(out))) {
    out = /^b/i.test(level) ? `Pregrado en ${common(out)}` : /^m/i.test(level) ? `Maestría en ${common(out)}` : out;
  }
  return out === name ? name : capital(out);
}
const common = (t: string) => t.replace(/(?<!\p{L})\p{Lu}\p{Ll}+/gu, (w) => w.toLowerCase());

async function settleHeads(s: Structure, written: Structure, source: CvSource, clean: Map<number, string>, client: ModelClient, options: TailorOptions): Promise<Heads> {
  const text = (ids: number[]) => ids.map((id) => `${source.lines.find((l) => l.id === id)?.text ?? ""}\n${clean.get(id) ?? ""}`).join("\n");
  const items = [
    ...s.jobs.map((j, i) => ({ id: `r${i}`, text: j.role, src: [...j.head, ...j.body] })),
    ...s.education.flatMap((e, i) => [{ id: `e${i}`, text: e.name, src: e.src }, { id: `d${i}`, text: e.detail, src: e.src }]),
    ...s.credentials.flatMap((e, i) => [{ id: `c${i}`, text: e.name, src: e.src }, { id: `x${i}`, text: e.detail, src: e.src }]),
    { id: "t", text: s.title.text, src: s.title.src }
  ].filter((i) => i.text);
  // El nombre tal como lo leyó, sin traducir.
  const raw = new Map<string, string>([
    ...written.jobs.map((j, i) => [`r${i}`, j.role] as const), ...written.education.map((e, i) => [`e${i}`, e.name] as const),
    ...written.credentials.map((e, i) => [`c${i}`, e.name] as const), ["t", written.title.text] as const
  ]);
  const exact = new Map<string, string>();
  for (const i of items) {
    const own = raw.get(i.id);
    if (own === undefined || own !== i.text) continue;
    const name = copied(own, i.src.flatMap((id) => [clean.get(id) ?? "", source.lines.find((l) => l.id === id)?.text ?? ""]).filter(Boolean));
    if (name) exact.set(i.id, name);
  }
  const ok = new Map<string, boolean>();
  const pending: (Claim & { words: string[] })[] = [];
  for (const i of items) {
    if (exact.has(i.id)) {
      ok.set(i.id, true);
      continue;
    }
    const { facts, words } = checkClaim(i, text(i.src), [], text(i.src));
    if (facts.length) ok.set(i.id, false);
    else if (words.length) pending.push({ ...i, words });
    else ok.set(i.id, true);
  }
  if (pending.length) {
    const ids = [...new Set(pending.flatMap((p) => p.src))];
    const v = await orElse(client.complete(verifyPrompt(source.lines.filter((l) => ids.includes(l.id)), pending, "Cargos y estudios: revisa que no suban de nivel ni agreguen un área."), options.judge), { words: [], bad: pending.map((p) => ({ id: p.id, fragment: "", problem: "No se pudo comprobar." })) });
    for (const p of pending) ok.set(p.id, !unproven(p.words, v.words.filter((w) => w.id === p.id), text(p.src)).length && !v.bad.some((b) => b.id === p.id));
  }
  // Con las palabras de la persona: la parte de su línea que más se parece.
  const own = (value: string, ids: number[], drop: string[]) => {
    const parts = ids.flatMap((id) => (clean.get(id) ?? "").split(/\s[-–—|]\s|[|•:;,]\s*/)).map((p) => p.trim()).filter((p) => p.length > 2 && !/^\W*(19|20)\d{2}\W*$/.test(p) && !drop.some((d) => d && norm(p) === norm(d)) && !/^(empresa|cargo|tiempo|funciones)$/i.test(p));
    const score = (p: string) => contentWords(value).filter((w) => contentWords(p).some((x) => sameWord(w, x))).length;
    const best = [...parts].sort((a, b) => score(b) - score(a))[0];
    return best && score(best) > 0 ? trim(best) : "";
  };
  /** Lo que se escribe: el nombre copiado, lo traducido que pasó, su pedazo del CV o, antes que nada en blanco, lo que decía sin traducir. */
  const settled = (id: string, value: string, ids: number[], drop: string[]) => exact.get(id) ?? (ok.get(id) ? value : own(value, ids, drop) || copied(raw.get(id) ?? "", ids.map((n) => source.lines.find((l) => l.id === n)?.text ?? "")) || "");
  // Quien escribió «ayudé» fue ayudante; «auxiliar» es un cargo que nadie le dio.
  const humble = (glossed: string, ids: number[]) => {
    const role = unglossed(glossed, ids.map((id) => source.lines.find((l) => l.id === id)?.text ?? "").join("\n"));
    const said = norm(text(ids));
    return /^(?:auxiliar|asistente)\b/i.test(role) && !/\b(?:aux\w*|asist\w*)\b/.test(said) && /\bayud/.test(said) ? role.replace(/^\p{L}+/u, "Ayudante") : role;
  };
  const fine = (value: string, ids: number[]) => withAccents(calm(value), ids.map((id) => clean.get(id) ?? "").join("\n"));
  return {
    title: ok.get("t") ? tradeOf(noMode(fine(exact.get("t") ?? s.title.text, s.title.src))) : "",
    titleSrc: s.title.src,
    jobs: s.jobs.map((j, i) => ({ role: j.role ? tradeOf(noMode(fine(humble(settled(`r${i}`, j.role, j.head, [j.company]), [...j.head, ...j.body]), j.head))) : "" })),
    education: s.education.map((e, i) => ({ ...e, name: degreeHere(fine(settled(`e${i}`, e.name, e.src, [e.place]) || trim(clean.get(e.src[0]) ?? ""), e.src), source.lines.filter((l) => e.src.includes(l.id)).map((l) => l.text).join("\n")), place: properName(calm(e.place, true), source.lines.map((l) => l.text).join("\n")).replace(/(?<=(?:Educativ[oa]|Colegio|Instituto|Instituci[oó]n|Escuela|Liceo|Fundaci[oó]n) )l(as|os|a)(?= \p{Lu})/gu, "L$1"), detail: ok.get(`d${i}`) ? e.detail : "" })),
    credentials: s.credentials.map((e, i) => ({ ...e, name: fine(settled(`c${i}`, e.name, e.src, [e.place]) || trim(clean.get(e.src[0]) ?? ""), e.src), place: noMore(properName(calm(e.place, true), source.lines.map((l) => l.text).join("\n"))), detail: ok.get(`x${i}`) ? e.detail.replace(/^(?:Vencid[oa]|Vigente|Expedid[oa]|En curso)(?!\p{L})/u, (w) => w.toLowerCase()) : "" }))
  };
}

/** Meses trabajados en unos empleos, sin contar dos veces los que se cruzan. */
export function monthsIn(jobs: Job[], now: Date): number {
  const at = (v: string, last: boolean) => (v === "actual" ? now.getFullYear() * 12 + now.getMonth() : Number(v.slice(0, 4)) * 12 + (v[5] ? Number(v.slice(5)) - 1 + (last ? 1 : 0) : 0));
  const worked = new Set<number>();
  for (const j of jobs) {
    if (j.kind !== "job" || !j.start || !j.end) continue;
    // Con solo el año en una punta no se redondea a favor.
    const exact = j.start.length > 4;
    const from = at(j.start, false) + (exact ? 0 : j.end.length > 4 && j.end !== "actual" ? 11 : j.end === "actual" ? 11 : 0);
    for (let m = from; m < at(j.end, true); m++) worked.add(m);
  }
  return worked.size;
}

async function settleMatch(needs: JobNeeds, match: Match, jobText: string, s: Structure, source: CvSource, client: ModelClient, judge: string, now: Date) {
  const covered: Term[] = [];
  const proven: Term[] = [];
  const near: TailorResult["near"] = [];
  const missing: TailorResult["missing"] = [];
  const confirm: string[] = [];
  const line = new Map(source.lines.map((l) => [l.id, l.text]));
  const flat = (t: string) => norm(t).replace(/[^a-z0-9%+#]+/g, " ").trim();
  const spoken = languageNeeds(jobText, source.lines, detectLanguage(jobText) ?? "es");
  // Solo estudiado: un curso no es haberlo hecho.
  const studied = new Set(s.credentials.flatMap((e) => e.src).filter((id) => !s.jobs.some((j) => j.body.includes(id)) && !s.skills.includes(id)));
  const doubt: { id: string; term: string; quote: string; line: string; to: Term; near: boolean }[] = [];
  needs.requirements.forEach((r, i) => {
    if (r.kind === "condicion" || r.kind === "personal") {
      // «Sin comparendos» ya lo dice el CV: no se le pregunta otra vez.
      const stated = source.lines.some((l) => contentWords(r.term).length > 0 && contentWords(r.term).every((w) => contentWords(l.text).some((x) => sameWord(w, x))) && (standing(l.text, r.term) === "has" || norm(l.text).includes(norm(r.term))));
      if (r.kind === "condicion" && !stated) confirm.push(r.term);
      return;
    }
    // Los idiomas se comparan por nivel, aparte.
    if (spoken.some((l) => l.name.test(norm(r.term)))) return;
    const m = match.matches.find((x) => x.id === `r${i}`);
    const brand = BRANDS.find(([kind]) => kind.test(norm(r.term)))?.[1];
    const owned = brand && source.lines.find((l) => brand.test(l.text) && standing(l.text, brand.exec(l.text)![0]) === "has");
    if (owned) return void covered.push({ term: r.term, kind: r.kind, must: r.must, src: [owned.id], quote: brand.exec(owned.text)![0] });
    for (const option of r.kind === "anos" ? [] : choices(r.term)) {
      const has = source.lines.find((l) => ` ${flat(l.text)} `.includes(` ${flat(option)} `) && standing(l.text, option) === "has");
      if (has && flat(option).length > 2) return void covered.push({ term: r.kind === "estudio" ? r.term : option, kind: r.kind, must: r.must, src: [has.id], quote: option });
    }
    const src = (m?.src ?? []).filter((id) => line.has(id));
    const { term, kind, must } = r;
    // «Contadora pública» es «contador público»: el mismo título, no hay nada que juzgar.
    const title = kind === "estudio" ? source.lines.find((l) => contentWords(term).length > 0 && contentWords(term).every((w) => contentWords(l.text).some((x) => sameWord(w, x))) && standing(l.text, term) === "has") : undefined;
    if (title) return void covered.push({ term, kind, must, src: [title.id], quote: shortened(title.text, 90) });
    if (kind === "anos") {
      const jobs = s.jobs.filter((j) => [...j.head, ...j.body].some((id) => src.includes(id)));
      const claimed = Math.max(0, ...src.flatMap((id) => (norm(line.get(id)!).match(/\d+(?= anos| years)/g) ?? []).map(Number)));
      const label = `${r.years >= 1 ? `${r.years} ${r.years === 1 ? "año" : "años"}: ` : r.years ? `${Math.round(r.years * 12)} meses: ` : ""}${term}`;
      if (m?.status === "si" && !outranks(term, src.map((id) => line.get(id)!).join("\n")) && ((r.years < 1 ? monthsIn(jobs, now) / 12 : Math.floor(monthsIn(jobs, now) / 12)) >= r.years || claimed >= r.years)) covered.push({ term, kind, must, src, quote: m.quote });
      else if (m && m.status !== "no" && (jobs.length || claimed)) near.push({ term: label, must, quote: m.quote });
      else missing.push({ term: label, must });
      return;
    }
    // La cita tiene que existir, palabra por palabra, en una línea del CV.
    // «Control de programación... comités semanales» junta dos pedazos: vale el primero que exista tal cual.
    const pieces = m ? [m.quote, ...m.quote.split(/\.{3}|…/)].map((x) => x.trim()).filter((x) => flat(x).length > 2) : [];
    const located = pieces.map((x) => ({ x, id: [...src, ...line.keys()].find((id) => flat(line.get(id)!).includes(flat(x))) })).find((p) => p.id !== undefined);
    const at = located?.id;
    if (m && located) m.quote = located.x;
    if (!m || m.status === "no" || at === undefined) {
      const literal = source.lines.find((l) => ` ${flat(l.text)} `.includes(` ${flat(term)} `) && standing(l.text, term) === "has");
      const learning = source.lines.find((l) => ` ${flat(l.text)} `.includes(` ${flat(term)} `) && standing(l.text, term) === "learning");
      if (!literal && learning) near.push({ term, must, quote: shortened(learning.text, 160) });
      else if (literal && flat(term).length > 2) covered.push({ term, kind, must, src: [literal.id], quote: term });
      else missing.push({ term, must });
      return;
    }
    const found: Term = { term, kind, must, quote: m.quote, src: [...new Set([at, ...src])] };
    // Dicho igual en cualquier línea del CV: no hay nada que dudar.
    const same = [at, ...line.keys()].find((id) => ` ${flat(line.get(id)!)} `.includes(` ${flat(term)} `) && standing(line.get(id)!, term) === "has");
    const stance = same === undefined ? standing(line.get(at)!, line.get(at)!.toLowerCase().includes(term.toLowerCase()) ? term : m.quote) : "has";
    if (stance !== "has") {
      if (stance === "learning") near.push({ term, must, quote: m.quote });
      else missing.push({ term, must });
      return;
    }
    if (same !== undefined) covered.push(same === at ? found : { ...found, src: [same], quote: term });
    else doubt.push({ id: `r${i}`, term, quote: m.quote, line: line.get(at)!, to: { ...found, src: [at] }, near: m.status === "cerca" || outranks(term, line.get(at)!) || newInitials(term, line.get(at)!) || halfMissing(term, line.get(at)!) !== "" });
  });
  if (doubt.length) {
    // De a tres y a la vez: con menos que pensar, cada respuesta llega antes.
    const parts = Array.from({ length: Math.ceil(doubt.length / 3) }, (_, i) => doubt.slice(i * 3, i * 3 + 3));
    // Dos preguntas distintas al mismo tiempo: «¿lo puede decir?» y «¿qué estaría exagerando?».
    const [checked, doubted] = await Promise.all([termCheckPrompt, termDoubtPrompt].map(async (ask) => (await Promise.all(parts.map((p) => orElse(client.complete(ask(p), judge), { results: [] })))).flatMap((r) => r.results)));
    for (const d of doubt) {
      const first = checked.find((x) => x.id === d.id);
      const said = first?.ok ?? "no";
      const other = doubted.find((x) => x.id === d.id);
      const fair = other?.ok === "cerca" && onlyOmits(other.why, d.term) ? "si" : (other?.ok ?? "no");
      // Los tres tienen que estar de acuerdo; si no, baja un escalón.
      if (said === "si" && fair === "si" && !d.near) {
        covered.push(d.to);
        continue;
      }
      // «Contratación y gestión de contratistas»: contratar no, gestionar sí. Esa parte se puede decir si otra lectura la confirma.
      const part = provenPart(first?.part ?? "", d.term);
      if (said === "cerca" && part && !outranks(part, d.line) && !newInitials(part, d.line)) proven.push({ ...d.to, term: part });
      if (said !== "no") near.push({ term: d.term, must: d.to.must, quote: d.quote });
      else missing.push({ term: d.term, must: d.to.must });
    }
  }
  for (const l of spoken) {
    const must = needs.requirements.find((r) => l.name.test(norm(r.term)))?.must ?? false;
    if (l.state === "covered") covered.push({ term: l.term, kind: "idioma", must, src: [l.line], quote: l.quote });
    else if (l.state === "near") near.push({ term: l.term, must, quote: l.quote });
    else missing.push({ term: l.term, must });
  }
  // Un curso o un nivel básico se cuentan como lo que son.
  for (const t of [...covered]) {
    const own = t.src.filter((id) => !studied.has(id));
    if (!own.length && t.kind === "tarea") {
      covered.splice(covered.indexOf(t), 1);
      near.push({ term: t.term, must: t.must, quote: t.quote.length > 12 ? t.quote : shortened(line.get(t.src[0])!, 120) });
      continue;
    }
    const named = source.lines.filter((l) => mentions(l.text, t.term));
    const basic = new RegExp(`${norm(t.term).replace(/[^a-z0-9 ]/g, ".")}\\s*\\(?(?:nivel )?(?:basic|nocion|principiante|beginner)|(?:basic|nociones de|algo de|un poco de|conocimientos? basicos? de) ${norm(t.term).replace(/[^a-z0-9 ]/g, ".")}`);
    if (!own.length || (named.length > 0 && named.every((l) => basic.test(norm(l.text)) || /\bbasic/.test(norm(l.text).slice(norm(l.text).indexOf(norm(t.term)), norm(l.text).indexOf(norm(t.term)) + norm(t.term).length + 9))))) t.modest = true;
  }
  // «AWS, GCP o Azure»: con una basta; las otras no faltan.
  const has = [...covered.flatMap((c) => [c.term, c.quote])];
  const met = (m: { term: string }) => covered.some((c) => mentions(c.term, m.term)) || [...has, ...(missing.includes(m as never) ? near.map((n) => n.term) : [])].some((h) => alternatives(jobText, m.term, h));
  for (const list of [missing, near]) for (const m of [...list]) if (met(m)) list.splice(list.indexOf(m), 1);
  for (const m of [...missing]) if (near.some((n) => mentions(n.term, m.term))) missing.splice(missing.indexOf(m), 1);
  const order = new Map(needs.requirements.map((r, i) => [r.term, i + (r.must ? 0 : 20)]));
  covered.sort((a, b) => (order.get(a.term) ?? 30) - (order.get(b.term) ?? 30));
  return { covered, near, missing, confirm, proven };
}

/** «No incluye conciliaciones»: el término calla algo de la línea, y callar no es exagerar. */
export function onlyOmits(why: string, term: string): boolean {
  const m = /^(?:omite|no incluye|no menciona|excluye|deja (?:por )?fuera|calla)\b(.*)$/.exec(norm(why).trim());
  return Boolean(m && contentWords(m[1]).length && !/\bagrega|anade|implica|sugiere/.test(m[1]) && !contentWords(m[1]).some((w) => contentWords(term).some((x) => sameWord(w, x))));
}

/** La parte del término que se probó: solo con sus palabras, más corta y que diga algo por sí sola. */
export function provenPart(part: string, term: string): string {
  const own = contentWords(part);
  const fits = own.length > 0 && own.length < contentWords(term).length && own.every((w) => contentWords(term).some((x) => sameWord(w, x)));
  return fits && !/^(?:manejo|gestion|control|conocimiento|experiencia|management)$/.test(norm(part)) ? part.replace(/\.$/, "") : "";
}

/** «area» y «área»: las tildes que ya puso la corrección se quedan. */
export const sameAccents = (own: string, better: string) => {
  const forms = new Map((better.match(/\p{L}+/gu) ?? []).map((w) => [norm(w), w]));
  return own.replace(/\p{Ll}\p{L}+/gu, (w) => {
    const form = forms.get(norm(w));
    return form && form.length === w.length && w === norm(w) ? form : w;
  });
};

type Report = Omit<Pick<TailorResult, "covered" | "near" | "missing" | "confirm">, "covered"> & { covered: (Term & { unsure?: boolean })[] };
type Point = { id: string; ask: string; must: boolean; terms: string[]; kind?: string; skipped?: boolean };

/** Lo que pide la vacante, como se le dice a la persona: las opciones de un mismo requisito son un solo punto. */
export function pointsOf(needs: JobNeeds): Point[] {
  const out: Point[] = [];
  needs.requirements.forEach((r) => {
    // «Rector (deseable)» o «chef ejecutivo» es un cargo, no una forma de ser: también se le cuenta a la persona.
    const post = r.kind === "personal" && /\b(?:chef|rector|supervisor|supervisora|coordinador|coordinadora|coordinator|jef[ea]|gerente|director|directora|manager|lider de|head of|residente|administrador|administradora|executive|ejecutiv[oa])\b/.test(norm(r.term));
    if (r.kind === "personal" && !post) return;
    const same = out.find((p) => norm(p.ask) === norm(r.ask || r.term));
    if (same) {
      same.terms.push(r.term);
      same.must ||= r.must;
    } else out.push({ id: `p${out.length}`, ask: r.ask || r.term, must: r.must, terms: [r.term], kind: post ? "conocimiento" : r.kind, ...(r.skipped ? { skipped: true } : {}) });
  });
  return out;
}

/** «Presencial en Bogotá o Medellín» y vive en Medellín: su ciudad ya es una de las dos. */
export function eitherCity(posting: string, one: string, own: string): boolean {
  const plain = (t: string) => norm(t).replace(/ d\.?c\.?$/, "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const [a, b] = [plain(one), plain(own)];
  const or = "(?: d\\.?c\\.?)?(?:,? (?:o|u|or) (?:en |in )?| ?/ ?)";
  return new RegExp(`\\b(?:${a}${or}${b}|${b}${or}${a})\\b`).test(norm(posting));
}

/** El informe para la persona. La cita tiene que existir; los idiomas y los años los confirma el código. */
/** Los puntos de la vacante que no quedaron en ninguna lista. Los que se juntaron con otro parecido sí quedaron. */
export function unlisted(points: Point[], listed: string[], confirm: string[]): string[] {
  const all = [...listed, ...confirm];
  return points.filter((p) => {
    // La ciudad donde ya vive, o un horario: no hay nada que comparar.
    if (p.kind === "condicion" || p.kind === "personal" || p.kind === "idioma" || (p.kind === "anos" && (all.some((t) => /\b(?:anos?|years?|mes(?:es)?|months?|experiencia|experience)\b/.test(norm(t))) || !/\b(?:en|as|in|como|with|con) /.test(norm(p.ask)))) || isTrait(p.ask) || /^(?:capacidad|comunicaci[oó]n|orientaci[oó]n|actitud|habilidad(?:es)?) /iu.test(p.ask)) return false;
    const own = contentWords(p.ask).filter((w) => !COMMON.test(w));
    return !all.some((t) => norm(t).startsWith(norm(p.ask)) || p.terms.some((x) => mentions(t, x)) || (own.length > 0 && own.filter((w) => contentWords(t).some((x) => sameWord(w, x))).length / own.length >= 0.6));
  }).map((p) => p.ask);
}
export function settleReport(points: Point[], said: { id: string; state: string; quote: string; note: string }[], strict: Report, jobText: string, source: CvSource, s: Structure, now: Date): Report {
  const flat = (t: string) => norm(t).replace(/[^a-z0-9%+#]+/g, " ").trim();
  const spoken = languageNeeds(jobText, source.lines, detectLanguage(jobText) ?? "es");
  const out: Report = { covered: [], near: [], missing: [], confirm: [] };
  const core = (t: string) => contentWords(t).filter((w) => !COMMON.test(w));
  // Con la vacante en un idioma y el CV en otro, no encontrar una palabra no dice nada.
  const translated = (detectLanguage(source.lines.map((l) => l.text).join("\n")) ?? "es") !== (detectLanguage(points.map((p) => p.ask).join("\n"), 2) ?? "es");
  /** Los trabajos del oficio que piden: los años se cuentan ahí, no manejando un camión. */
  const kin = s.jobs.filter((j) => j.kind === "job" && (contentWords(j.role).filter((w) => !RANK.test(w)).some((w) => contentWords(jobText).some((x) => sameWord(w, x))) || strict.covered.some((c) => ["tarea", "herramienta", "conocimiento"].includes(c.kind) && c.src.some((id) => j.body.includes(id)))));
  const all = Math.floor(monthsIn(s.jobs.filter((j) => j.kind === "job"), now));
  const tongueOf = (term: string) => spoken.find((l) => l.name.test(norm(term)) && contentWords(term).length <= 6);
  for (const p of points) {
    const { must } = p;
    // «BLS vigente» no se resume en «BLS»: que esté al día es lo que piden.
    const term = !/vigente|al dia/.test(norm(p.ask)) && ["licencia", "estudio", "conocimiento"].includes(p.kind ?? "") && new RegExp(`${norm(p.ask).replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\)? vigente\\b`).test(norm(jobText)) ? `${p.ask} vigente` : p.ask;
    const own = said.find((x) => x.id === p.id);
    // Lo que ya decidió la comparación estricta sobre este mismo punto.
    const about = (t: string) => p.terms.some((x) => norm(x) === norm(t) || choices(x).some((o) => norm(o) === norm(t))) || norm(t).endsWith(norm(term));
    const old = { yes: strict.covered.find((c) => about(c.term)), near: strict.near.find((c) => about(c.term)), no: strict.missing.some((c) => about(c.term)), ask: strict.confirm.some((c) => about(c)) };
    // Nadie comparó este renglón con el CV: no se le dice que le falta ni que lo tiene.
    if (p.skipped && !own && !old.yes && !old.near) continue;
    const pieces = (own?.quote ?? "").split(/\.{3}|…|;/).map((x) => x.trim()).filter((x) => flat(x).length > 1);
    const where = pieces.map((x) => ({ x, l: source.lines.find((l) => flat(l.text).includes(flat(x))) })).find((x) => x.l);
    let state = own?.state ?? (old.yes ? "cumple" : old.near ? "parte" : old.ask ? "pregunta" : "falta");
    const quote = where?.x ?? old.yes?.quote ?? old.near?.quote ?? "";
    const src = where?.l ? [where.l.id] : (old.yes?.src ?? []);
    if (state === "cumple" && !quote) state = "falta";
    if (state === "falta" && old.yes) state = "cumple";
    let note = faithfulNote(honestNote(own?.note ?? "", source, quote), `${term}\n${jobText}`, source);
    // Un horario o un viaje lo confirma la persona, aunque su CV dé una pista.
    if (old.ask && state !== "falta") state = "pregunta";
    // «Trabajar en Bucaramanga» y vive en Bucaramanga: no hay nada que preguntar.
    const town = /\b(?:equipos?|teams?)\b/.test(norm(term)) ? undefined : /^(?:trabajar|trabajo|vivir|residir|work|live|based)\b.*? (?:en|in) (.+)$/.exec(norm(term))?.[1];
    // «Trabajar en parrilla» no es una ciudad: si en sus trabajos ya lo hizo, no hay nada que preguntar.
    const spot = town && !/\p{Lu}/u.test(term.replace(/^\p{Lu}/u, "")) ? source.lines.find((l) => s.jobs.some((j) => j.body.includes(l.id)) && !HELPING.test(norm(l.text)) && mentions(l.text, town) && standing(l.text, town) === "has") : undefined;
    if (spot) {
      out.covered.push({ term, kind: "tarea", must, src: [spot.id], quote: shortened(bareLine(spot.text), 160) });
      continue;
    }
    if (town) {
      if (source.city && (norm(town).includes(norm(source.city)) || eitherCity(jobText, town, source.city))) continue;
      state = "pregunta";
    }
    // «Viajes a Cúcuta» para quien vive en Cúcuta: lo que tiene que decidir es la ciudad del trabajo.
    if (source.city && /\bviaj/.test(norm(term)) && norm(term).includes(norm(source.city))) {
      const base = /\ben (\p{Lu}\p{L}+(?: \p{Lu}\p{L}+)?),? con viajes\b/u.exec(jobText)?.[1];
      if (base) out.confirm.push(`Trabajar en ${base}`);
      continue;
    }
    // «Trabajo en alturas» o «licencia C3» que el CV no nombra: es algo que le falta, no algo que confirmar.
    if (own?.state === "pregunta" && state === "pregunta" && !old.ask && !town && p.kind !== "condicion" && p.kind !== "personal" && !p.terms.some((x) => source.lines.some((l) => mentions(l.text, x)))) state = old.yes ? "cumple" : old.near ? "parte" : "falta";
    // «Disponibilidad de turnos», «trabajo remoto»: haber trabajado de noche no responde por la persona.
    if (AVAILABLE.test(norm(term)) && !source.lines.some((l) => /\b(?:disponib|dispuest|willing|availab)/.test(norm(l.text)))) state = "pregunta";
    // «Manejo de Excel», sin nivel: tener Excel basta.
    if (state === "parte" && old.yes && !LEVEL.test(norm(term)) && !tooNew(old.yes)) state = "cumple";
    // «Tecnólogo o profesional» con un título técnico: es un escalón menos, no lo mismo.
    const step = studyStep(term, source.lines.filter((l) => s.education.some((e) => e.src.includes(l.id)) || s.title.src.includes(l.id)).map((l) => l.text));
    if (state === "cumple" && step) {
      state = "parte";
      note = step;
    }
    // Una lectura dice que sí y la otra que no aparece: solo cuenta si la cita, o lo que hizo en sus trabajos, nombra lo mismo.
    const told = [quote, ...source.lines.filter((l) => s.about.includes(l.id) || s.jobs.some((j) => [...j.head, ...j.body].includes(l.id))).map((l) => l.text)];
    const named = told.some((t, i) => contentWords(term).some((w) => w.length > (i ? 8 : 4) && !COMMON.test(w) && contentWords(t).some((x) => sameWord(w, x))));
    if (state === "cumple" && old.no && !old.yes && !old.near && (newInitials(term, quote) || !named)) {
      state = "parte";
      note = "";
    }
    // «Restaurantes de alto volumen», «selección masiva»: el tamaño también lo piden.
    const scale = /\b(?:alto volumen|(?<!consumo )masiv[ao]s?|a gran escala|high.volume|large.scale)\b/;
    if (state === "cumple" && scale.test(norm(term)) && !source.lines.some((l) => scale.test(norm(l.text)))) {
      state = "parte";
      // «120 cubiertos por noche» sí dice un tamaño: se muestra, y la persona decide si es el que piden.
      const size = source.lines.find((l) => s.jobs.some((j) => j.body.includes(l.id)) && VOLUME.test(norm(l.text)) && !(quote && l.text.includes(quote)));
      const said = size ? bareLine(size.text) : "";
      note = said ? `También dice «${said.length > 110 ? `${said.slice(0, 110).replace(/\s+\S*$/, "")}…` : said}». Mira si es el tamaño que piden.` : "";
    }
    // «Cuidar indicadores de FCR» con «soluciono en el primer contacto»: la sigla no está en ninguna parte.
    if (state === "cumple" && !/ (?:o|or|u) |\bSQL\b/.test(term) && newInitials(term, source.lines.map((l) => l.text).join("\n")) && !tongueOf(term) && !["estudio", "licencia"].includes(p.kind ?? "")) {
      state = "parte";
      note = "";
    }
    // «Digitaba facturas» no es causarlas: quien digita, archiva o ayuda no hace lo que piden.
    const clerk = /^[^a-z0-9]*(?:digit|archiv|escane|fotocopi)(?:o|e|aba|ar|aci[oó]n)\b/;
    const typed = source.lines.find((l) => quote !== "" && norm(l.text).includes(norm(quote)));
    if (state === "cumple" && typed && clerk.test(norm(typed.text)) && !/\b(?:digit|archiv|escane|document|dato|registr)/.test(norm(term))) {
      state = "parte";
      note = "";
    }
    // «Docker y Kubernetes» son dos: con uno solo, falta el otro.
    const pair = /(?:^|\s)(\p{Lu}[\p{L}\d.+#]+) (?:y|e|and|&) (\p{Lu}[\p{L}\d.+#]+)(?=\s|$|[,.;(])/u.exec(term);
    const halves = pair ? [pair[1], pair[2]].map((x) => source.lines.some((l) => !HEADING.test(norm(l.text)) && mentions(l.text, x))) : [];
    if (state === "cumple" && pair && halves[0] !== halves[1]) {
      state = "parte";
      note = `Tienes ${halves[0] ? pair[1] : pair[2]}; no mencionas ${halves[0] ? pair[2] : pair[1]}.`;
    }
    // «Inglés B2» con B1 en el CV nunca se da por cumplido, diga lo que diga el modelo.
    const tongue = tongueOf(term);
    if (tongue) state = tongue.state === "covered" ? "cumple" : tongue.state === "near" ? "parte" : "falta";
    const asked = Number(/\b(\d{1,2})\s*\+?\s*(?:anos?|years?)\b/.exec(norm(term))?.[1] ?? 0);
    if (state === "cumple" && asked * 12 > all + 2 && all > 0 && !source.lines.some((l) => [...norm(l.text).matchAll(/\b(\d{1,2}) (?:anos|years)\b(?! de edad)/g)].some((m) => Number(m[1]) >= asked))) {
      state = "parte";
      note = `Tus trabajos suman ${all >= 24 ? `${Math.floor(all / 12)} años` : `${all} meses`}.`;
    }
    // «2 años de experiencia», sin decir en qué: son años en este oficio.
    if (p.kind === "anos" && asked && GENERIC_YEARS.test(norm(term)) && s.jobs.some((j) => j.start)) {
      const own = Math.floor(monthsIn(kin, now));
      const heads = source.lines.filter((l) => kin[0]?.head.includes(l.id));
      const head = heads.find((l) => mentions(l.text, kin[0].role)) ?? heads[0];
      if (!head) {
        out.missing.push({ term, must });
        continue;
      }
      const enough = own + 2 >= asked * 12;
      if (enough) out.covered.push({ term, kind: "anos", must, src: [head.id], quote: bareLine(head.text) });
      else out.near.push({ term, must, quote: bareLine(head.text), note: `Tus trabajos en eso suman ${own >= 24 ? `${Math.floor(own / 12)} años` : `${own} meses`}.` });
      continue;
    }
    // «3 años como Data Engineer» con «Data analyst»: los años son de otro cargo.
    const post = p.kind === "anos" ? contentWords(/\b(?:como|as an?) (.+?)(?= en | in |[,.;(]|$)/.exec(norm(term))?.[1] ?? "").filter((w) => !RANK.test(w)) : [];
    const native = (detectLanguage(jobText) ?? "es") === (detectLanguage(source.lines.map((l) => l.text).join("\n")) ?? "es") && post.every((w) => contentWords(jobText).some((x) => sameWord(w, x)));
    const titled = (words: string[]) => words.every((w) => [s.title.text, ...s.jobs.map((j) => j.role)].some((r) => contentWords(r).some((x) => sameWord(w, x))));
    // «Mercaderista o surtidor»: con uno de los dos cargos basta.
    const either = post.length ? choices(/\b(?:como|as an?) (.+?)(?= en | in |[,.;(]|$)/.exec(norm(term))?.[1] ?? "") : [];
    if (state === "cumple" && native && post.length && !titled(post) && !either.some((o) => titled(contentWords(o).filter((w) => !RANK.test(w))))) {
      state = "parte";
      note = "Tus trabajos tienen otro cargo.";
    }
    // «5 años como asistente de directivos C-level» con «asistente de dos socios»: para quién fue también lo piden.
    const top = /\bc.level\b|\bc.suite\b|\balta (?:direccion|gerencia)\b/;
    if (state === "cumple" && top.test(norm(term)) && !source.lines.some((l) => top.test(norm(l.text)) || /\b(?:ceo|cfo|coo|cto|presidente|president|chief)\b/.test(norm(l.text)))) {
      state = "parte";
      note = "Tu CV no dice que fuera para directivos de ese nivel.";
    }
    // «Plagas, enfermedades y malezas» con «plagas: cogollero, chinche, maleza»: lo que la lista nombra y el CV no, se dice.
    const list = /(?:^| )([\p{Ll}-]{4,}), ([\p{Ll}-]{4,}) (?:y|e|and) ([\p{Ll}-]{4,})[.]?$/u.exec(term)?.slice(1) ?? [];
    const absent = list.filter((w) => !source.lines.some((l) => contentWords(l.text).some((x) => sameWord(norm(w), x))));
    if (state === "cumple" && !translated && absent.length && absent.length < list.length) {
      state = "parte";
      note = `No vi ${absent.map((w) => `«${w}»`).join(" ni ")} en tu CV.`;
    }
    // «Certificación BLS vigente» con «BLS, 2023»: el CV no dice si sigue vigente. Una tarjeta profesional no se vence.
    const proof = source.lines.filter((l) => src.includes(l.id) || (quote && l.text.includes(quote))).map((l) => norm(l.text)).join("\n");
    if (state === "cumple" && /\b(?:vigente|al dia|valid|up to date)\b/.test(norm(term)) && !/\b(?:vigente|al dia|valid|current|up to date)\b/.test(proof) && !/\b(?:tarjeta|matricula|rethus|registro)\b/.test(norm(term))) {
      state = "parte";
      note = "No dice si sigue vigente.";
    }
    // «Primeros auxilios vigentes» con «vigente hasta noviembre de 2026», leído en diciembre: ya venció, y hay que renovarlo antes de postularse.
    const over = ["licencia", "estudio", "conocimiento"].includes(p.kind ?? "") || /\bvigente|\bvalid|\bcurrent/.test(norm(term)) ? proof.split("\n").map((l) => lapsed(l, now)).find(Boolean) : "";
    if (state === "cumple" && over && !proof.split("\n").some((l) => !lapsed(l, now) && /\bvigente\b/.test(l))) {
      state = "parte";
      note = `Tu CV dice que venció en ${over}. Renuévalo antes de postularte.`;
    }
    // «Production-grade Python» con pandas para un informe: el apellido también se prueba.
    if (state === "cumple" && !tongue && p.kind !== "estudio" && !(p.kind === "anos" && old.yes) && outranks(term, proof || quote)) {
      state = "parte";
      note = "";
    }
    // «Gestionar retenciones» con «Curso de retenciones»: lo estudió, no dice que lo haya hecho.
    const lesson = proof !== "" && proof.split("\n").every((l) => /^[^a-z0-9]*(?:curso|diplomado|seminario|taller|course|workshop)\b/.test(l));
    if (state === "cumple" && lesson && !["estudio", "licencia", "conocimiento"].includes(p.kind ?? "") && !/\b(?:curso|certific|course)/.test(norm(term)) && !source.lines.some((l) => !HEADING.test(norm(l.text)) && !proof.includes(norm(l.text)) && core(term).filter((w) => !LEVEL.test(w)).some((w) => contentWords(l.text).some((x) => sameWord(w, x))))) {
      state = "parte";
      note = "Tienes el curso; tu CV no dice que lo hayas hecho en un trabajo.";
    }
    // «Aplicar e interpretar pruebas» con «aplico pruebas»: son dos cosas, y solo se ve una.
    const twoVerbs = /^(\p{L}{4,}(?:ar|er|ir)) (?:y|e) (\p{L}{4,}(?:ar|er|ir))\b/iu.exec(term);
    const unseen = (twoVerbs?.slice(1) ?? []).filter((v) => !source.lines.some((l) => norm(l.text).split(/[^a-z]+/).some((w) => w.startsWith(norm(v).slice(0, Math.max(4, v.length - 3))))));
    if (state === "cumple" && unseen.length && !translated) {
      state = "parte";
      note = `No vi ${unseen.map((v) => `«${v.toLowerCase()}»`).join(" ni ")} en tu CV.`;
    }
    // «Dar soporte a analistas» con tableros que usan los jefes de tienda: a quién se ayuda también lo piden.
    const helped = /^(?:dar soporte|soportar|soporte|apoyar|asistir|support) (?:a |to )?(?:los |las |the )?([a-z]{5,})/.exec(norm(term))?.[1];
    if (state === "cumple" && helped && !contentWords(proof || quote).some((x) => x.slice(0, 5) === helped.slice(0, 5))) {
      state = "parte";
      note = "";
    }
    // «Contratación y administración de contratistas» con «coordino subcontratistas»: contratar no aparece.
    const acts = /\b([a-z]{4,})acion (?:y|e) (?:[a-z]+ de|la [a-z]+ de)\b/.exec(norm(term))?.[1];
    if (state === "cumple" && acts && !translated && !source.lines.some((l) => norm(l.text).split(/[^a-z]+/).some((w) => w.startsWith(acts) && !/^ist/.test(w.slice(acts.length))))) {
      state = "parte";
      note = `No vi «${/\p{L}+aci[oó]n(?= (?:y|e) )/iu.exec(term)?.[0].toLowerCase() ?? `${acts}ación`}» en tu CV.`;
    }
    // «Apoyé la facturación» no es «gestionar la facturación».
    if (state === "cumple" && !["estudio", "licencia", "anos"].includes(p.kind ?? "") && proof && proof.split("\n").every((l) => HELPING.test(l)) && !/\b(?:apoy|ayud|colabor|asist|support|assist|help)/.test(norm(term))) {
      state = "parte";
      note = "Tu CV dice que ayudaste en eso; la vacante pide hacerlo.";
    }
    // «Órdenes de compra en SAP» sin SAP en el CV: el programa también lo piden.
    const program = PROGRAMS.exec(term)?.[0];
    if (state === "cumple" && program && !/ (?:o|or) |\/|similar/.test(norm(term)) && !source.lines.some((l) => mentions(l.text, program))) {
      state = "parte";
      note = `Haces algo de eso; no mencionas ${program}.`;
    }
    // «Profesional en logística» con «Tecnología en Logística».
    if (state === "cumple" && /^(?:ser |titulo )?profesional\b/.test(norm(term)) && !/tecnolog|tecnic/.test(norm(term)) && /^[^a-z]*(?:tecnolog|tecnic)/.test(proof)) {
      state = "parte";
      note = "Tu estudio en eso es técnico o tecnólogo; piden profesional.";
    }
    // «Profesional en mercadeo» no lo acerca una tarea: o hay un estudio, o falta.
    if ((state === "parte" || state === "cumple") && (p.kind === "estudio" || /^(?:ser |titulo |tener )?(?:de |en )?(?:profesional|tecnic[oa]|tecnolog[oa]|bachiller|carrera|degree|bachelor)\b/.test(norm(term))) && src.length && !src.some((id) => s.title.src.includes(id) || [...s.education, ...s.credentials].some((e) => e.src.includes(id)))
      && ![...s.education, ...s.credentials].some((e) => contentWords(term).length > 0 && contentWords(term).every((w) => contentWords(e.name).some((x) => sameWord(w, x))))) state = "falta";
    // «Profesional en logística o administración o ingeniería industrial»: con la carrera de una de las opciones, no falta.
    if ((state === "falta" || !s.education.some((e) => src.some((id) => e.src.includes(id)))) && p.kind === "estudio" && / (?:o|u|or) /.test(term)) {
      const level = STEPS.findIndex(([re]) => re.test(norm(term)));
      const fields = term.split(/,\s*|\s+(?:o|u|or)\s+/).map((x) => contentWords(x).filter((w) => !STEPS.some(([re]) => re.test(w)) && !/^(?:titulo|carrera|ser|degree|afines|similares)$/.test(w))).filter((x) => x.length);
      const degree = s.education.find((e) => fields.some((f) => f.every((w) => contentWords(e.name).some((x) => sameWord(w, x)))) && (level < 0 || !STEPS.slice(0, level).some(([re]) => re.test(norm(e.name)))));
      const at = degree && source.lines.find((l) => degree.src.includes(l.id));
      if (at) {
        out.covered.push({ term, kind: "estudio", must, src: [at.id], quote: bareLine(at.text) });
        continue;
      }
    }
    // «Trabajar con Scrum» y el CV nombra Scrum: no hay que preguntarlo.
    if (state === "pregunta" && !town && !AVAILABLE.test(norm(term))) {
      const name = [PROGRAMS.exec(term)?.[0] ?? "", ...(term.match(/\b(?:Scrum|Kanban|Agile|Lean)\b/g) ?? [])].filter(Boolean).find((x) => source.lines.some((l) => !HEADING.test(norm(l.text)) && mentions(l.text, x)));
      const at = name && source.lines.find((l) => !HEADING.test(norm(l.text)) && mentions(l.text, name));
      if (at) {
        out.covered.push({ term, kind: old.yes?.kind ?? "conocimiento", must, src: [at.id], quote: at.text });
        continue;
      }
    }
    // «2 años en compras» con siete meses de práctica: lo que falta es tiempo, y se dice.
    const where2 = s.jobs.find((j) => src.some((id) => j.head.includes(id) || j.body.includes(id)));
    if (state === "parte" && p.kind === "anos" && asked && where2?.start && kin.every((j) => j === where2)) {
      const spent = Math.floor(monthsIn([where2], now));
      if (spent > 0 && spent + 2 < asked * 12) note = `Tu trabajo en eso suma ${spent >= 24 ? `${Math.floor(spent / 12)} años` : `${spent} meses`}.`;
    }
    // Los años alcanzan y lo que queda en duda es otra cosa: se dice cuál, en vez de dejarlo como una falta.
    if (state === "parte" && p.kind === "anos" && asked && !note && !translated && kin.length) {
      const own = Math.floor(monthsIn(kin, now));
      if (own + 2 >= asked * 12) note = `Tus trabajos parecidos suman ${Math.floor(own / 12)} años: mira si es la experiencia que piden.`;
    }
    // Ni una palabra en común entre lo que piden y la cita («posventa» con «llamo al cliente»): también se vuelve a leer.
    const apart = !translated && ["tarea", "conocimiento"].includes(p.kind ?? "") && !contentWords(term).some((w) => !COMMON.test(w) && contentWords(quote).some((x) => sameWord(w, x)));
    const unsure = (!old.yes || apart) && !tongue && !asked && !step && !["estudio", "licencia"].includes(p.kind ?? "") && !source.lines.some((l) => ` ${flat(l.text)} `.includes(` ${flat(term)} `));
    // «El recaudo subió de 66 a 87 por ciento» no muestra un año de experiencia: lo muestra el cargo con sus fechas.
    const held = p.kind === "anos" && asked && !source.lines.some((l) => src.includes(l.id) && (s.title.src.includes(l.id) || s.about.includes(l.id) || s.jobs.some((j) => j.head.includes(l.id)) || /\b(?:anos?|years?)\b/.test(norm(l.text)))) ? kin[0] : undefined;
    const titleLine = held && source.lines.find((l) => held.head.includes(l.id));
    if (state === "cumple" && titleLine) out.covered.push({ term, kind: "anos", must, src: [titleLine.id], quote: bareLine(titleLine.text) });
    else if (state === "cumple") out.covered.push({ term, kind: old.yes?.kind ?? "conocimiento", must, src, quote: tongue?.quote ?? quote, ...(unsure ? { unsure } : {}) });
    else if (state === "parte") out.near.push({ term, must, quote: tongue?.quote ?? quote, ...(note ? { note } : {}) });
    else if (state === "pregunta") out.confirm.push(jobCity(jobText) && norm(term) === norm(jobCity(jobText)!) ? `Trabajar en ${term}` : term);
    else out.missing.push({ term, must });
  }
  // «Remote» en la vacante y en ninguna lista: también es algo que la persona decide.
  if (/^\W*(?:remote|remoto|100 ?% remot[oe])\W*$|\b(?:remote|remoto|teletrabajo)\.(?:\s|$)/m.test(jobText.split("\n").map(norm).join("\n")) && ![...out.covered, ...out.near, ...out.missing].some((x) => /\b(?:remot|teletrabajo)/.test(norm(x.term))) && !out.confirm.some((x) => /\b(?:remot|teletrabajo)/.test(norm(x)))) out.confirm.push("Trabajo remoto");
  // La vacante es en otra ciudad: es lo primero que la persona tiene que decidir, y su CV no lo responde.
  const place = jobCity(jobText);
  if (place && source.city && !eitherCity(jobText, place, source.city) && norm(place).replace(/ d\.?c\.?$/, "") !== norm(source.city).replace(/ d\.?c\.?$/, "") && !/\b(?:remot[oa]|remote|teletrabajo|desde casa|work from home)\b/.test(norm(jobText)) && !out.confirm.some((c) => norm(c).includes(norm(place)))) out.confirm.push(`Trabajar en ${place}`);
  // «LangSmith o similar» y «herramientas como LangSmith»: la misma falta dicha dos veces.
  const twice = (a: string, b: string) => core(a).length > 0 && core(a).filter((w) => core(b).some((x) => sameWord(w, x))).length >= core(a).length * 0.75;
  out.missing = out.missing.filter((m, i) => !out.missing.slice(0, i).some((o) => twice(m.term, o.term)));
  out.covered = out.covered.filter((c, i) => !out.covered.slice(0, i).some((o) => o.quote === c.quote && core(c.term).every((w) => core(o.term).some((x) => sameWord(w, x))) && core(c.term).length > 0));
  // «Administrar usuarios en Directorio Activo» y «conocimiento en administración de Directorio Activo», con la misma línea: un punto.
  out.near = out.near.filter((n, i) => !out.near.slice(0, i).some((o) => o.quote === n.quote && core(n.term).length > 0 && core(n.term).filter((w) => core(o.term).some((x) => sameWord(w, x))).length >= core(n.term).length * 0.6));
  // El nivel de idioma que pide la vacante se dice siempre, aunque la lectura de requisitos lo haya pasado por alto.
  for (const l of spoken) {
    // «Título en lenguas modernas o inglés» no es el nivel: solo cuenta como dicho lo que habla del nivel.
    const levelled = /\b[abc][12]\b|\b(?:nivel|level|basic\w*|intermedi\w*|avanzad\w*|advanced|fluid\w*|fluent|nativ\w*|bilingu\w*|written|spoken|escrit\w*|hablad\w*)\b/;
    if (l.state === "covered" || [...out.covered, ...out.near, ...out.missing].some((x) => l.name.test(norm(x.term)) && (levelled.test(norm(x.term)) || contentWords(x.term).length <= 3))) continue;
    const must = jobText.split("\n").some((x) => l.name.test(norm(x)) && levelled.test(norm(x)) && !/\b(?:deseable|plus|nice to have|preferib|valora)/.test(norm(x)));
    if (l.state === "near") out.near.push({ term: l.term, must, quote: l.quote });
    else out.missing.push({ term: l.term, must });
  }
  // «Periodismo o mercadeo»: con uno basta. Y un mismo punto dicho dos veces se cuenta una.
  const inside = (a: string, b: string) => contentWords(a).every((w) => contentWords(b).some((x) => sameWord(w, x)));
  // Solo entre cosas de la misma clase («título en…», «formación en…»): en «Excel avanzado, AWS o GCP», el Excel no es una opción.
  const cloud = (t: string) => /^(?:aws|amazon web services|gcp|google cloud|azure)$/.test(norm(t));
  const either = (a: string, b: string) => (cloud(a) && cloud(b) && alternatives(jobText, a, b)) || contentWords(a).some((w) => contentWords(b).some((x) => sameWord(w, x))) && alternatives(jobText, a, b);
  for (const list of [out.near, out.missing]) for (const m of [...list]) if (out.covered.some((c) => either(m.term, c.term))) list.splice(list.indexOf(m), 1);
  for (const c of [...out.covered]) {
    if (out.covered.some((o) => o !== c && o.quote === c.quote && sameStudy(c.term, o.term) && out.covered.indexOf(o) < out.covered.indexOf(c))) {
      out.covered.splice(out.covered.indexOf(c), 1);
      continue;
    }
    if (out.covered.some((o) => o !== c && o.quote === c.quote && either(c.term, o.term) && out.covered.indexOf(o) < out.covered.indexOf(c)) || out.near.some((n) => inside(c.term, n.term))) out.covered.splice(out.covered.indexOf(c), 1);
  }
  for (const list of [out.near, out.missing]) for (const n of [...list]) if (list.some((o) => o !== n && inside(n.term, o.term) && (!inside(o.term, n.term) || list.indexOf(o as never) < list.indexOf(n as never)))) list.splice(list.indexOf(n as never), 1);
  return out;
}

const bareLine = (t: string) => t.replace(/^[\s•·*–—-]+/, "").trim();
const GENERIC_YEARS = /^(?:minimo |al menos |tener |contar con |at least )?\d{1,2}\+? (?:anos|years) (?:de|of) (?:experiencia|experience)(?: (?:laboral|general|profesional|en el (?:cargo|sector|area)|in the (?:role|field)))?$/;
/** Solo la persona puede responder por esto. */
const AVAILABLE = /^(?:disponibilidad|disposicion|disponible)\b|^(?:trabajo |modalidad |esquema )?(?:100 ?% )?(?:remoto|hibrido|presencial)\b|^(?:availability|available|willing|willingness|remote work|hybrid work|on-?site)\b/;
/** Cuánta gente o cuántas cosas atendía; años y meses no son tamaño. */
const VOLUME = /(?<![a-z\d])\d[\d.,]*\s+(?!(?:anos?|meses|mes|dias?|horas?|years?|months?|days?|hours?|de)\b)[a-z]{4,}s\b/;
/** Un nivel, una cantidad o un apellido que el CV puede no alcanzar. */
const LEVEL = /\d|avanzad|intermedi|expert|advanced|fluent|alto nivel|nivel|macros|dinamic|dax|certificad|vigente|anos|meses|years/;
const tooNew = (t: Term) => t.modest === true;
const STEPS: [RegExp, string][] = [
  [/\bbachiller(?:ato)?\b/, "bachillerato"],
  [/\btecnic[oa]\b/, "técnico"],
  [/\btecnolog[oa]\b|\btecnologia en\b/, "tecnólogo"],
  [/\bprofesional\b|\buniversitari[oa]\b|\bpregrado\b|\bingenier[oa]\b|\bingenieria\b|\blicenciad[oa]\b|\buniversidad\b/, "profesional"]
];
/** Lo que falta para el nivel de estudios pedido, solo cuando el CV dice cuál tiene y es menor. */
export function studyStep(term: string, studies: string[]): string {
  const t = norm(term);
  if (!/^(?:ser |titulo |formacion |nivel |estudios? )?(?:de |en )?(?:academic[oa] )?(?:tecnic|tecnolog|profesional|universitari|pregrado)/.test(t) || /matricula|tarjeta|carne|ingles|experiencia/.test(t)) return "";
  const asked = STEPS.findIndex(([re]) => re.test(t));
  const own = STEPS.reduce((best, [re], i) => (studies.some((x) => re.test(norm(x))) ? i : best), -1);
  return asked > own && own >= 0 ? `Tienes ${STEPS[own][1]}; piden ${STEPS[asked][1]}.` : "";
}
/** «Formación en electricidad» y «formación en electromecánica» probadas con el mismo título: un solo punto. */
const sameStudy = (a: string, b: string) => {
  const [x, y] = [contentWords(a), contentWords(b)];
  return /\b(?:formacion|titulo|tecnic|tecnolog|profesional|carrera|degree|estudios?)/.test(norm(a)) && x.length >= 3 && x.filter((w) => y.includes(w)).length >= x.length - 1;
};

/** Palabras que casi cualquier vacante y casi cualquier CV comparten: no prueban nada. */
const COMMON = /^(?:experiencia|experience|manejo|manejar|trabajo|trabajar|realiza\w*|gestion\w*|apoyo|apoyar|conocimiento\w*|cliente\w*|equipo\w*|area|producto\w*|servicio\w*|proficien\w*|familiarity|knowledge|dominio)$/;

/** «Tienes 8 años»: las cifras y las siglas que la nota le atribuye a la persona tienen que estar en su CV. */
const MONTHS = ["ene", "feb", "mar", "abr", "may", "jun", "jul", "ago", "sep", "oct", "nov", "dic"];
/** «Falta registro y cuadre de caja» cuando la vacante solo dice «manejo de caja»: lo que se dice que piden tiene que estar en la vacante. */
export function faithfulNote(whole: string, posting: string, source: CvSource): string {
  // «Piden manejo de caja completo»: el «completo» lo puso el modelo.
  const note = /\bcomplet[oa]s?\b/.test(norm(posting)) ? whole : whole.replace(/(\b(?:falta(?:n|ría)?|pide[n]?|requiere[n]?|exige[n]?)\b.*?) complet[oa]s?(?=\.?$)/iu, "$1");
  const wanted = /\b(?:falta(?:n|ría)?|pide[n]?|la vacante pide|requiere[n]?|exige[n]?)\b(.+)$/iu.exec(note)?.[1];
  if (!wanted) return note;
  const known = contentWords(`${posting}\n${source.lines.map((l) => l.text).join("\n")}`);
  return contentWords(wanted).some((w) => !/^(?:hacerlo|hacerla|experiencia|manejo|nivel|avanzad[oa]|basic[oa]|vigente|anos?|meses|conocimientos?|vacante|ejemplo|directa|propia|uso)$/.test(w) && !known.some((x) => sameWord(w, x))) ? "" : note;
}
export function honestNote(note: string, source: CvSource, quote = ""): string {
  const all = norm(source.lines.map((l) => l.text).join("\n"));
  // «Falta mencionar HACCP» empuja a escribir algo que quizá no hizo.
  if (/\bfalta(?:n|ría)? (?:mencionar|decir|nombrar|agregar|incluir)\b/i.test(note)) note = note.replace(/\bfalta(?:n|ría)? (?:mencionar|decir|nombrar|agregar|incluir)\b/i, "no mencionas").replace(/ (?:completo|explícitamente|explícita|explícito)(?=[.;]|$)/i, "");
  // «No lo aplicaste en un trabajo», «no diseñas modelos»: el CV calla, y callar no es negarlo.
  if (/\bno (?:lo |la |los |las |te )?(?!mencion|dice|aparece|lo dice|se ve|nombra|especifica)\p{L}+(?:s|ste)\b/iu.test(note)) return "";
  // «Tienes acompañar nuevos» no es una frase.
  if (/^(?:ya )?tienes \p{L}+(?:ar|er|ir)\b/iu.test(note)) return "";
  // «Pero no inventario completo» deja creer que algo de eso sí hizo.
  if (/\bpero no .{3,40} complet[oa]s?\b/i.test(note)) return "";
  // «Controlas fechas» de quien guardó alimentos con la fecha pegada: el verbo también tiene que estar en su CV.
  const act = /^(?:ya )?(\p{L}{4,})(?:s|ste)\b/iu.exec(note)?.[1];
  if (act && !/^(?:tiene|hace|ere|trabaja|menciona|cuenta|estudia|dice|vive|habla)$/.test(norm(act)) && !all.split(/[^a-z]+/).some((w) => w.startsWith(norm(act).slice(0, 5)))) return "";
  // «Haces órdenes de compra, pero en Siigo»: que estén en el mismo CV no quiere decir que las hiciera ahí.
  const place = /\bpero (?:en|con) ([\p{L}\d .]+?)(?:,|;|$)/iu.exec(note)?.[1];
  if (place && !contentWords(place).every((w) => contentWords(quote).some((x) => sameWord(w, x)))) return "";
  const mine = note.split(/;|,? pero |, falta|\. /)[0];
  if (!/^(?:ya )?\p{L}+(?:s|ste)\b/iu.test(mine)) return note;
  // «Tienes control básico» de inventarios: cada palabra que se le atribuye tiene que estar en su CV.
  const own = contentWords(all);
  const said = contentWords(mine.replace(/^(?:ya )?\p{L}+/iu, "")).filter((w) => !/^\d/.test(w) && !/^(?:anos?|meses|experiencia|manejo|nivel|curso|estudio|solo|algo|trabajo|tecnico|como)$/.test(w));
  if (said.some((w) => !own.some((x) => sameWord(w, x)))) return "";
  const claims = [...numbersIn(mine), ...(mine.match(/\b[A-Z]{2,6}\b/g) ?? []).map((x) => x.toLowerCase())];
  return claims.every((c) => new RegExp(`(?<![a-z0-9])${c.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?![a-z0-9])`).test(all)) ? note : "";
}

/** Por qué un punto quedó en duda, solo con lo que se puede comprobar: las palabras de la vacante que no están en ninguna línea del CV. */
export function unsaidIn(near: { term: string; quote: string }, source: CvSource): string {
  const all = source.lines.map((l) => l.text).join("\n");
  // En otro idioma, no encontrar la palabra no dice nada.
  if (!near.quote || (detectLanguage(near.term, 1) ?? "es") !== (detectLanguage(all) ?? "es")) return "";
  const own = contentWords(all);
  const asked = (near.term.match(/[\p{L}\d][\p{L}\d+#./-]*/gu) ?? []).filter((w) => contentWords(w).length > 0 && !COMMON.test(norm(w)) && !/^\d|(?:ar|er|ir)$|^(?:deseable|minimo|curso|tener|nivel|vigente|plus|anos?|years?|atencion|basic[oa]s?|agentes?|personal|planeacion|informes?|edicion|higiene|confort|metodologias?|superior|toma|relacion|seguimiento|herramientas?|casos?|administracion|integracion|elaboracion|usuarios?|vehiculos?)$/.test(norm(w)));
  const absent = asked.filter((w) => !own.some((x) => sameWord(norm(w), x)));
  return absent.length > 0 && absent.length < asked.length && absent.length <= 2 ? `No vi ${absent.map((w) => `«${w}»`).join(" ni ")} en tu CV.` : "";
}

/** Grupos de personas con los que se trabaja; se compara la palabra de la vacante con la del CV. */
const PEOPLE = [/\badultos? mayor(?:es)?\b/, /\bprimera infancia\b/, /\bnin[oa]s\b/, /\bpacientes? (?:cronic|pediatric|oncologic|psiquiatric|renal)\w*/, /\bpersonas? (?:con|en condicion de) discapacidad\b/];
export function sharedPeople(posting: string, lines: { id: number; text: string }[]): { term: string; line: number } | null {
  for (const who of PEOPLE) {
    if (!who.test(norm(posting))) continue;
    for (const l of lines) {
      const at = who.exec(norm(l.text));
      const own = at && norm(l.text).length === l.text.length ? l.text.slice(at.index, at.index + at[0].length) : null;
      if (own) return { term: own.toLowerCase(), line: l.id };
    }
  }
  return null;
}

const groupsOf = <T>(items: T[], size: number): T[][] => {
  const n = Math.ceil(items.length / size);
  return Array.from({ length: n }, (_, i) => items.slice(Math.round((i * items.length) / n), Math.round(((i + 1) * items.length) / n)));
};

/** Programas que una vacante pide por su nombre: tener la tarea no es manejar el programa. */
const PROGRAMS = /(?<![\p{L}\d])(?:SAP|Oracle|Siigo|World Office|Helisa|Novasoft|Salesforce|HubSpot|Zendesk|Jira|Power BI|Tableau|Looker|Excel|Docker|Kubernetes|Airflow|dbt|Snowflake|AutoCAD|Revit|MS Project|Shopify|Mailchimp|Magneto|HiringRoom|Selenium|Playwright|Jenkins|JMeter|React|Angular|Node\.js|TypeScript|Python|Java|SQL Server|PostgreSQL|MySQL|MongoDB|Redis|Kafka)(?![\p{L}\d])/u;
/** Una línea que empieza contando que ayudó a otro. */
const HELPING = /^[^a-z0-9]*(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/;
/** La vacante pide mandar gente y el CV no lo muestra: por mucho que sepa del oficio, encaja en parte. */
export const leadsUnproven = (r: Pick<Report, "near" | "missing">, lines: string[]): boolean =>
  [...r.near, ...r.missing].some((x) => x.must && /^(?:liderar|dirigir|coordinar|supervisar|lead|manage|supervise|brigada|equipo) ?(?:a |de |el |la |un |una |al |the |a )*(?:equipos?|personal|brigadas?|cuadrillas?|personas|team|people|staff|crew)\b/.test(norm(x.term))) &&
  !lines.some((l) => /\b(?:lider|dirig|dirij|coordin|supervis|jefe|jefa|encargad|a cargo|lead|led|manage)/.test(norm(l)));

/** Piden React y Node.js y ninguno está: con la mitad de sus programas ausente, un «sí» a secas engaña. */
export const namesMissing = (r: Pick<Report, "covered" | "near" | "missing">, lines: SourceLine[]): boolean => {
  // «Experiencia escribiendo pruebas unitarias» es algo que se sabe hacer; «1 año de experiencia», no.
  const span = (x: { term: string }) => YEARS_ASKED.test(norm(x.term)) && /\d|^experienc\w+$/.test(norm(x.term));
  const named = (x: { term: string; must: boolean }) => x.must && !span(x) && /(?<![\p{L}\d])(?:(?!(?:KPI|SLA|TMO|FCR|CSAT|NPS|ROI|AHT)S?(?!\p{L}))\p{Lu}{2,6}|\p{Lu}\p{Ll}+\.js|(?:[Rr]eact|[Aa]ngular|[Vv]ue|[Pp]ython|[Jj]ava|[Dd]jango|[Dd]ocker|[Kk]ubernetes|[Gg]raph[Qq][Ll])|\p{Lu}\p{Ll}+\p{Lu}\p{L}*)(?![\p{L}\d])/u.test(x.term);
  const gone = [...r.near, ...r.missing].filter((x) => named(x) && (r.missing.some((m) => m.term === x.term) || namesAbsent(x.term, lines).length > 0));
  // Con el doble de lo pedido ya cumplido, dos programas ausentes se avisan, pero no cambian el veredicto.
  if (r.covered.filter((x) => x.must && !span(x)).length >= 2 * [...r.near, ...r.missing].filter((x) => x.must).length) return false;
  return gone.length >= 2 && gone.length >= r.covered.filter(named).length;
};

const YEARS_ASKED = /^(?:\d+\+? (?:anos|years)|(?:minimo|al menos|at least) \d+ (?:anos?|meses|years?)|experiencia|experience)\b/;
/** El encaje sale de lo que se comprobó, no de la impresión del modelo. */
export function fitOf(trade: Match["trade"], { covered, near, missing }: Report, lines: string[] = []): Fit {
  const weight = (list: { must: boolean }[], nice = 1) => list.reduce((n, x) => n + (x.must ? 2 : nice), 0);
  // Lo deseable que falta pesa poco: no tenerlo no descarta a nadie.
  const total = weight(covered) + weight(near) + weight(missing, 0.5);
  const share = total ? (weight(covered) + weight(near) * 0.5) / total : 0;
  const known = contentWords(lines.join("\n"));
  const strange = (term: string) => {
    const words = contentWords(term).filter((w) => !/^(?:\d+|anos?|years?|meses|minimo|experiencia|experience)$/.test(w));
    return words.filter((w) => !known.some((x) => sameWord(w, x))).length * 2 >= words.length;
  };
  // Viene de un oficio cercano y la experiencia que piden no se ve: por mucho que sume lo demás, encaja en parte.
  const unproven = [...near, ...missing].some((x) => x.must && YEARS_ASKED.test(norm(x.term)) && strange(x.term) && !/tus trabajos parecidos suman/.test(norm(("note" in x && typeof x.note === "string" && x.note) || "")));
  if (trade === "cercano" && unproven && share >= 0.12) return "partial";
  // Con el mismo cargo pero más funciones ausentes que cumplidas, un «sí» a secas le esconde a la persona lo que falta.
  const tasks = (list: { term: string; must: boolean }[]) => list.filter((x) => x.must && !YEARS_ASKED.test(norm(x.term))).length;
  if (trade === "mismo" && share < 0.65 && tasks(missing) >= tasks(covered)) return "partial";
  return trade === "otro" ? (share >= 0.2 ? "partial" : "no") : share >= (trade === "mismo" ? 0.47 : 0.65) ? "yes" : share >= 0.12 || trade === "mismo" ? "partial" : "no";
}

/** Quita la viñeta cuyo contenido ya está dicho, con sus cifras, en otra del mismo trabajo. */
export function distinct<T extends { text: string }>(bullets: T[]): T[] {
  const stems = (t: string) => new Set(contentWords(t).map((w) => w.slice(0, 5)));
  const inside = (a: string, b: string) => {
    const [x, y] = [stems(a), stems(b)];
    const nums = new Set(numbersIn(b));
    return numbersIn(a).every((n) => nums.has(n)) && [...x].filter((w) => y.has(w)).length >= 0.8 * x.size;
  };
  const kept: T[] = [];
  for (const b of bullets) {
    if (kept.some((k) => inside(b.text, k.text))) continue;
    const wider = kept.findIndex((k) => inside(k.text, b.text));
    if (wider >= 0) kept[wider] = b;
    else kept.push(b);
  }
  return kept;
}

const NAME_EN: Record<string, string> = { espanol: "spanish", ingles: "english", frances: "french", portugues: "portuguese", italiano: "italian", aleman: "german", mandarin: "mandarin" };

/** «Basic Canva» no es «Canva»: el nivel que la persona escribió va con el programa. */
export function levelled(name: string, lines: string): string {
  const own = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const level = "(?:b[áa]sic[oa]?|intermedi[oa]|intermediate|avanzad[oa]|advanced)";
  const found = new RegExp(`(?<![\\p{L}\\d])(?:${level} ${own}|${own} \\(?${level}\\)?)(?![\\p{L}\\d])`, "iu").exec(lines)?.[0];
  return found ? found.replace(/ \(([^)]*)\)?$/, " ($1)") : name;
}
const UNNAMED_TOOL = /^(?:(?:la|el|un|una) )?(?:aplicacion(?:es)?|app|programas?|sistemas?|software|celular|telefono|computador(?:a)?|computer|phone)(?: (?:del?|la|el|movil|celular|empresa|interno|interna|compania|the|company))*$/;
const PLAIN_TRAIT = /\b(?:proactiv|dinamic|responsab|honest|puntual|actitud|equipo|presion|lider)/;
const askedTrait = (text: string, posting: string) => isTrait(text) && !PLAIN_TRAIT.test(norm(text)) && contentWords(text).some((w) => TRAIT_WORD.test(w) && contentWords(posting).some((x) => sameWord(w, x)));
const TRAIT_WORD = /^(?:amab|rapid|empat|organiz|carism|pacien)/;

/** «Around 300 people use it», «la usan 40 gerentes»: habla de lo que dijo la línea de encima. */
const DANGLING = /\buse it\b|\b(?:lo|la|los|las) (?:usan|utilizan|usaban)\b|^[^a-z0-9]*used by\b/;
const UNNAMED = /^[^a-z0-9]*entrega \d/;

const LICENCE = /\b(rethus|copnia|tarjeta profesional|matricula profesional|registro medico|licencia (de conduccion|[abc][123])\b)/;

/** Un registro obligatorio escrito dentro del perfil («con registro RETHUS vigente») también va en Cursos y certificaciones. */
function licences(s: Structure, source: CvSource, clean: Map<number, string>, heads: Heads): Entry[] {
  const papers = norm(heads.credentials.map((c) => `${c.name} ${c.detail}`).join("\n"));
  const jobs = new Set(s.jobs.flatMap((j) => j.body));
  return source.lines.flatMap((l) => {
    const text = clean.get(l.id) ?? l.text;
    const hit = LICENCE.exec(norm(text));
    if (!hit || jobs.has(l.id) || papers.includes(hit[1])) return [];
    // «Matrícula profesional CONTE en clase TE-1» en el perfil y «Matrícula CONTE TE-1» en su lista: es el mismo papel.
    const at = norm(text).indexOf(hit[1]);
    // norm conserva el largo salvo tildes compuestas; se corta por la cláusula, no por la letra.
    const clause = text.split(/[.;|,•]|\s(?:con|y|with|and)\s/).map((c) => c.trim()).find((c) => norm(c).includes(hit[1]));
    const marks = (clause ?? "").match(/\p{Lu}[\p{Lu}\d-]+/gu) ?? [];
    if (marks.length && papers.includes(hit[1].split(" ")[0]) && marks.every((m) => papers.includes(norm(m)))) return [];
    return at >= 0 && clause && clause.length <= 60 ? [{ name: capital(trim(clause).replace(/^(?:tengo|cuento con|i have|i hold) (?:(?:la|el|una?|my|an?) )?/iu, "")), place: "", date: "", detail: "", src: [l.id] }] : [];
  });
}

/** «Moto propia y licencia A2», «conozco las tiendas de todo el Tolima»: el dato suelto que nadie recogió va aparte, no se pierde. */
function keepLoose(cv: TailoredCv, source: CvSource, clean: Map<number, string>, s: Structure, posting: string) {
  const work = new Set(s.jobs.flatMap((j) => [...j.head, ...j.body]));
  const text = phrasesOf(cv);
  const whole = (u: { line: number; text: string }) => (source.lines.find((l) => l.id === u.line)?.text ?? "").split(/(?<=[.!?])\s+/).find((x) => x.includes(u.text)) ?? clean.get(u.line) ?? "";
  // Lo que sobró de la frase con que la persona se presentó no se entiende suelto; se dice en «quedó por fuera».
  const opened = (id: number) => s.about.includes(id) && /\b\d{1,2} (?:anos|years)\b/.test(norm(source.lines.find((l) => l.id === id)?.text ?? ""));
  // «ISTQB Foundation Level, 2021» ya está arriba, traducido: la misma sigla y el mismo año en un mismo certificado.
  const twin = (t: string) => { const marks = t.match(/\p{Lu}{3,}|\b(?:19|20)\d\d\b/gu) ?? []; return marks.some((m) => /\p{Lu}/u.test(m)) && cv.credentials.some((c) => marks.every((m) => `${c.name} ${c.date}`.includes(m))); };
  const loose = untold(source.lines.filter((l) => !work.has(l.id) && !opened(l.id)), clean, text, HEADING).filter((u) => !twin(u.text))
    .map((u) => ({ ...u, text: trim(clean.has(u.line) && u.text === source.lines.find((l) => l.id === u.line)?.text ? clean.get(u.line)! : u.text) }))
    // Una cualidad se queda fuera, salvo que la vacante pida esa misma («atención amable»).
    .filter((u) => (askedTrait(u.text, posting) || (!isTrait(u.text) && !isTrait(whole(u)))) && contentWords(u.text).length >= 2 && u.text.length <= 130 && !/^\d+$/.test(u.text))
    // «I help customers get value» suelto al final no dice nada: se le cuenta a la persona como lo que quedó por fuera.
    .filter((u) => !(s.about.includes(u.line) && !/\d/.test(u.text) && !shared(u.text, posting).length));
  // «Usaba arnés» suelto no dice nada: va la frase completa.
  const told = loose.map((u) => {
    const all = trim(clean.has(u.line) && !/[.!?] /.test(clean.get(u.line)!) ? clean.get(u.line)! : whole(u));
    // «…pruebas funcionales» cuando la frase seguía «, de rendimiento y de API»: cortada, dice menos de lo que la persona escribió.
    const cut = all.length <= 170 && all.startsWith(u.text) && /^,? /.test(all.slice(u.text.length));
    return cut || (contentWords(u.text).length < 4 && all.length <= 130 && mentions(all, u.text)) ? all : u.text;
  }).filter((x) => !sameDegree(x, cv.education))
    .filter((x) => !ALSO.test(x) || !splitSkills([x]).every((k) => cv.skills.some((o) => mentions(o, k))))
    // «Habilidades (Herramientas): UiPath»: lo que sigue a la etiqueta ya está en su lista.
    .filter((x) => { const list = /^(?:tools|software|skills|stack|herramientas|sistemas|programas|habilidades)\b[^:]{0,45}:\s*(.+)$/iu.exec(x)?.[1]; return !/^(?:tools|software|skills|stack|herramientas|sistemas|programas|habilidades)(?: \([^)]*\))?:?$/iu.test(x) && (!list || !splitSkills([list]).every((k) => cv.skills.some((o) => mentions(o, k)))); });
  // La ciudad ya está arriba, la empresa en su trabajo y el idioma en su lista: al final solo va lo que falta por decir.
  const known = (t: string) => s.jobs.some((j) => j.company && contentWords(j.company).every((w) => contentWords(t).includes(w)) && contentWords(t).length <= contentWords(j.company).length + 1) || cv.languages.some((l) => (contentWords(l).length > 1 && contentWords(t).every((w) => contentWords(l).includes(w))) || norm(l).replace(/[^a-z0-9]+/g, " ").trim() === norm(t).replace(/[^a-z0-9]+/g, " ").trim()) || cv.skills.some((k) => norm(k) === norm(t));
  const papers = [...cv.credentials.map((c) => c.name), ...cv.contact, cv.summary].join("\n");
  const tidied = (list: string[]) => [...new Set(list.map((t) => withoutPlace(t, source.city)).map((t) => { const parts = t.split(/ [·•|] | y (?=\p{L})/u); return parts.length > 1 && parts.some((x) => known(x) || (contentWords(x).length > 1 && mentions(papers, x))) ? parts.filter((x) => !known(x) && !(contentWords(x).length > 1 && mentions(papers, x))).join(" · ") : t; })
    .filter((t) => t && !known(t)).map(capital))];
  cv.extra = tidied([...(cv.extra ?? []), ...[...new Set(told)].slice(0, 3)]);
  // «English: intermediate, leo documentación»: el nivel ya está en su idioma; lo que cuenta de más va ahí mismo.
  cv.extra = cv.extra.filter((x) => {
    const [, name = "", detail = ""] = /^(\p{L}+)\s*[:(–-]?\s*(?:nivel )?(?:b[aá]sic[oa]?|intermediate|intermedi[oa]|avanzad[oa]|advanced|fluid[oa]|fluent|[abc][12])\)?\s*[,:;.–-]?\s*(.*)$/iu.exec(x) ?? [];
    const to = name ? languageLabel({ name, level: "" }, x)[0]?.name.slice(0, 4) : undefined;
    const at = to ? cv.languages.findIndex((l) => languageLabel({ name: l.split(" ")[0], level: "" }, l)[0]?.name.slice(0, 4) === to && l.includes("(")) : -1;
    if (at < 0) return true;
    if (detail && !cv.languages[at].includes(":")) cv.languages[at] = `${cv.languages[at]}: ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`;
    return false;
  });
  if (!cv.extra.length) delete cv.extra;
}

/** «Respuesta a 4 requerimientos», contados y sin frecuencia: ya se respondieron. «Respondo a 4» diría que sigue pasando. */
export function answered(text: string, own: string): string {
  const done = own.split("\n").some((l) => /\brespuesta a (?:\w+ )?\d+ /.test(l) && !/\b(?:diari\w+|semanal\w*|mensual\w*|anual\w*|(?:al|por|cada) (?:dia|semana|mes|ano))\b/.test(l));
  return done ? text.replace(/(?<!\p{L})([Rr])espondo(?= (?:a )?(?:los )?\d)/gu, "$1espondí") : text;
}

/** Hasta aquí, el CV cabe en una mirada. */
const SHORT_CV = 7;
/** «Remote | March 2021 – Present», «Ledgerly (remote)»: trabajar a distancia, dicho aparte junto al cargo. */
const DISTANT = /(?:^|[|·,(–—-])\s*(?:100 ?% )?(?:remot[oea]|hybrid|hibrid[oa])\s*(?:$|[|·,)–—-])/;
/** Dos nombres de lo mismo: cambiar uno por el otro no cambia el hecho. */
const SAME_THING: Record<string, string> = { findings: "results", results: "findings", responses: "answers", answers: "responses", colleagues: "coworkers", coworkers: "colleagues", respuestas: "contestaciones" };
const LIGHT = /^(?:hacia|hac[eo]|llev[eoa]|tuv|tengo|tenia|fui|soy|era|di$|do[iy]$|atend|atiend|sosteng|sostuv)/;
const WEEKDAY = /\b(?:lunes|martes|miercoles|jueves|viernes|sabados?|domingos?|(?:mon|tues|wednes|thurs|fri|satur|sun)days?)\b/g;
/** Qué cambió de más una tarea reescrita frente a sus líneas; vacío si cuenta lo mismo. La etiqueta de delante tuvo su propia revisión. */
export function strayed(text: string, lines: string[], terms: string[], lang: Lang = "es"): string {
  const own = lines.join("\n");
  const said = text.replace(/^[^:.\d]{2,40}: /, "");
  const mine = contentWords(own);
  // «Causación de facturas» → «Causé facturas», «Leo planos» → «Leí planos»: el mismo verbo en otro tiempo. Y a una línea sin verbo hay que ponerle uno.
  const verbs = new Set([...said.toLowerCase().normalize("NFC").matchAll(/(?:^|[,;:] | [ye] )(?:l[oae]s? |les? )?(\p{L}+(?:[éío]|aba|ía)|\p{L}*(?:us|uv|ic|ij|uj)e|(?:d|s|v|est)oy|fui|di)(?=[ ,.]|$)/gu)].map((m) => norm(m[1])));
  // «Cutting report preparation» → «Reduced report preparation»: en inglés cambia el verbo, no el hecho. Los nombres no cambian.
  const english = new Set([...said.matchAll(/(?:^|, (?:and )?| and )(\p{L}+)(?= )/giu)].map((m) => m[1]).filter((w) => /ed$/.test(w) || englishPast(`${capital(w)} it`) !== `${capital(w)} it`).map(norm));
  const nominal = lines.every((l) => !l.split("\n").some((x) => /^[^\p{L}]*(?:l[oae]s? |les? )?\p{L}+(?:[éí]|aba|ía)(?!\p{L})/iu.test(x) || (toPast(capital(x.replace(/^[^\p{L}]+/u, "").toLowerCase())) !== capital(x.replace(/^[^\p{L}]+/u, "").toLowerCase()))));
  const root = (w: string) => w.slice(0, w.length > 3 ? 3 : 2);
  const added = newWords(said, `${own}\n${terms.join("\n")}`).filter((w) => !/^(?:junto|unas|unos)$/.test(w) && !(SAME_THING[w] && new RegExp(`\\b${SAME_THING[w]}\\b`).test(norm(own))) && !(/^mensual/.test(w) && /\bmes\b/.test(norm(own))) && !(/^semanal/.test(w) && /\bsemana\b/.test(norm(own))) && !(/^anual/.test(w) && /\bano\b/.test(norm(own)))
    // «Contar la mercancía» → «conteo de la mercancía»: el nombre de esa misma acción.
    && !(/(?:eo|cion|miento)$/.test(w) && mine.some((x) => /(?:ar|er|ir|aba|ia|e|o)$/.test(x) && x.length > 4 && x.slice(0, 4) === w.slice(0, 4))) && !english.has(w) && !(verbs.has(w) && (nominal || LIGHT.test(w) || mine.some((x) => root(x) === root(w)))));
  // «Built dashboards for the marketing team» no dice que ese equipo los usara.
  const use = /\b(?:used|adopted|relied on) (?:by|daily|weekly)\b|\b(?:usad|utilizad)[oa]s? (?:por|a diario)\b|\bque (?:usa|usan|usaba|usaban|utiliza|utilizan) (?:el|la|los|las)\b/.exec(norm(said))?.[0];
  if (use && !/\bus(?:e|es|ed|ing|a|an|o|aba|aban|ado|ada|ados|adas|aron)\b|\butiliz/.test(norm(own))) return `«${use}» no lo dijo la persona`;
  if (added.length) return `«${added.join("», «")}» no lo dijo la persona ni lo pide la vacante`;
  const glued = lang === "es" ? [...norm(said).matchAll(/\b[a-z]{3,}(?:ando|iendo)\b/g)].map((m) => m[0]).find((w) => !/^(?:cuando|siendo)$/.test(w) && !norm(own).includes(w)) : undefined;
  if (glued) return `«${glued}» une a la fuerza la palabra de la vacante`;
  // «Basic Canva for birthday cards» no son «basic birthday cards»: lo básico es el manejo del programa.
  if (/^[^a-z]*some [a-z]+:/.test(norm(own)) && !/^some /.test(norm(said))) return "Se perdió que es solo algo";
  if (/\b(?:algo|un poco) de /.test(norm(own)) && !/\b(?:algo|un poco|basic)/.test(norm(text)) && lines.length === 1) return "Se perdió que es solo algo";
  // «Booked flights and hotels» → «travel booking, including flights»: da a entender que hubo más.
  if (/\b(?:including|incluyendo|incluid[oa]s?|entre otr[oa]s|such as|como por ejemplo)\b/.test(norm(said)) && !/\b(?:includ|incluy|incluid|such as|otr[oa]s)/.test(norm(own))) return "Da a entender que hubo más";
  // «Aseo de 3 pisos de oficinas» no es «oficinas en 3 pisos».
  const whole = /\b(\d+ [a-z]+) de ([a-z]{4,})/.exec(norm(own));
  if (whole && norm(said).includes(whole[1]) && norm(said).includes(whole[2]) && !norm(said).includes(whole[0])) return `«${whole[0]}» quedó partido`;
  // «After I compressed the images» → «after compressing»: ya no se sabe quién.
  if (/\bafter i [a-z]+ed\b/.test(norm(own)) && /\bafter [a-z]+ing\b/.test(norm(said))) return "Se perdió quién lo hizo";
  const level = /\b(?:basic|some) ([a-z]{3,})/.exec(norm(own));
  if (level && /\bbasic /.test(norm(said)) && !norm(said).includes(level[0])) return `«${level[0]}» quedó calificando otra cosa`;
  // «El promedio de mis grupos pasó de 46 a 71» ya es una frase; «Tengo grupos con promedio que pasó…» la enreda.
  if (/^(?:tengo|tuve|tenia) /.test(norm(said)) && lines.length === 1 && lines[0].split("\n").every((l) => /^[^a-z]*(?:el|la|los|las|mi|mis|una|un) .*\b(?:paso|pasaron|subio|bajo|aumento|crecio) de\b/.test(norm(l)))) return "La frase de la persona ya decía el resultado";
  // «La caja la cuadraba la administradora» → «mientras la administradora cuadraba la caja»: que fuera al tiempo no lo dijo.
  const during = /\b(?:mientras|al mismo tiempo|a la vez|while|at the same time)\b/.exec(norm(said))?.[0];
  if (during && !/\b(?:mientras|mismo tiempo|a la vez|simultane\w*|while|same time)\b/.test(norm(own))) return `«${during}» no lo dijo la persona`;
  // «Le enseñé a pegar bloque» → «Enseñé mampostería»: lo que se enseñó es lo que dice la línea, no todo el oficio que nombra la vacante.
  if (/^\W*(?:l[oae]s? |les? )?(?:ensen|capacit|entren|instru|taught|teach|train)/.test(norm(said)) && terms.length) {
    const wider = strayed(text, lines, [], lang);
    if (wider) return wider;
  }
  // «Trabajo con cotizaciones, y WhatsApp Business» → «cotizaciones con WhatsApp Business»: usar lo uno para lo otro no lo dijo.
  const lastOf = /^\W*(?:trabajo|work(?:ed)?) (?:con|with) [^.;]*?,? (?:y|e|and) ([a-z0-9][a-z0-9 .+#-]{2,30}?)(?:,|$)/m.exec(norm(own))?.[1];
  if (lastOf && [" con ", " with ", " usando ", " using "].some((w) => norm(said).includes(`${w}${lastOf}`) && !norm(own).includes(`${w}${lastOf}`)) && !new RegExp(`^\\W*trabaj\\w+ con ${lastOf.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`).test(norm(said))) return `«con ${lastOf}» une dos cosas que la persona nombró aparte`;
  const days = [...norm(own).matchAll(WEEKDAY)].map((m) => m[0]).filter((d) => !norm(text).includes(d));
  return days.length ? `Se perdió «${days[0]}»` : "";
}

/** «Limpié archivos y comparto un informe»: lo que ya pasó y lo que sigue haciendo no caben en la misma tarea. */
export function twoTimes(lines: string[], lang: Lang): boolean {
  if (lines.length < 2) return false;
  const kinds = new Set(lines.map((l) => timeOf(l, lang)));
  return kinds.has("now") && kinds.has("then");
}
/** «Reemplacé al coordinador» y «recibí un reconocimiento en 2023»: con una fecha o una cifra de por medio y nada en común, juntarlos hace creer que van juntos. */
export function unrelated(lines: string[]): boolean {
  // «Fui director de grupo de 9B» y «subo las guías»: un encargo y una tarea de siempre no son un mismo hecho.
  // «Trabajo con X, Y y Z en las tres sedes» ya es una lista larga: otra tarea pegada al final la vuelve ilegible.
  if (lines.length > 1 && lines.some((l) => /^\W*trabajo con .*,/.test(norm(l)))) return true;
  if (!lines.some((l) => /\b(?:19|20)\d\d\b/.test(l) || /^\W*(?:fui |era |soy )?(?:director|directora|coordinador|coordinadora|lider|jefe|jefa|representante|vocero|vocera) (?:de|del)\b/.test(norm(l)))) return false;
  return lines.every((a, i) => lines.every((b, k) => k <= i || !contentWords(a).some((w) => contentWords(b).some((x) => sameWord(w, x)))));
}
/** El «cuando…» con que termina la línea y que el texto ya no trae. Vacío si no falta o si lo que lo antecede tampoco está. */
export function lostWhen(text: string, line: string): string {
  const [, before = "", when = ""] = /^(.+?),? ((?:cuando|siempre que|solo si|when|only if) [^.;:]{5,45})\.?$/iu.exec(line.trim()) ?? [];
  if (!when || /(?<!\p{L})(?:cuando|siempre que|si|when|if|durante|en ausencia)(?!\p{L})/iu.test(text)) return "";
  const near = contentWords(before).slice(-4);
  const kept = contentWords(when).filter((w) => contentWords(text).some((x) => sameWord(w, x)));
  return kept.length === 0 && near.filter((w) => contentWords(text).some((x) => sameWord(w, x))).length >= 2 ? (when === when.toUpperCase() ? when.toLowerCase() : `${when[0].toLowerCase()}${when.slice(1)}`) : "";
}
/** «Trabajaba con datáfono … cuando hace falta» → «… cuando hacía falta». */
const WENT: Record<string, string> = { chocan: "chocaban", cruzan: "cruzaban", falta: "faltaba", completa: "completaba", termina: "terminaba", necesita: "necesitaba", solicita: "solicitaba", acaba: "acababa", daña: "dañaba", agota: "agotaba", presenta: "presentaba", llena: "llenaba", vence: "vencía", rompe: "rompía" };
/** Palabras que en ese oficio se dicen en inglés, o que son el nombre de un programa. */
const JARGON: [said: RegExp, wrong: RegExp, right: string][] = [
  [/\bpull requests?\b/i, /solicitud(?:es)? de (?:extracci[óo]n|incorporaci[óo]n(?: de cambios)?|cambios|validaci[óo]n)/giu, "pull requests"],
  [/\bgoogle sheets?\b/i, /(?:una |las |la )?hojas? de c[áa]lculo de google(?: sheets?)?/giu, "Google Sheets"],
  [/\bgoogle docs?\b/i, /(?:un |los |el )?documentos? de google(?: docs?)?/giu, "Google Docs"]
];
export const inTrade = (text: string, line: string): string => JARGON.reduce((t, [said, wrong, right]) => (said.test(line) ? t.replace(wrong, right).replace(`${right} (${right})`, right) : t), text);
export const whenNeeded = (text: string): string => (timeOf(text, "es") === "then" ? text.replace(/(?<= (?:cuando|si) (?:una?|el|la|l[oa]s) \p{L}+ )est(á|án)(?!\p{L})/gu, (_, v: string) => (v === "á" ? "estaba" : "estaban")).replace(/(?<= (?:cuando|si) (?:se )?)(\p{L}+)(?!\p{L})/gu, (w) => WENT[w] ?? w).replace(/(?<= )(cuando|si) (hace falta|se necesita|se requiere|es necesario)(?!\p{L})/giu, (_, w: string, v: string) => `${w} ${({ "hace falta": "hacía falta", "se necesita": "se necesitaba", "se requiere": "se requería", "es necesario": "era necesario" } as Record<string, string>)[v.toLowerCase()]}`) : text);
/** «Wrote 8 help articles that my manager edited» → «Escribí 8 artículos de ayuda»: sin la parte del jefe, el trabajo parece todo suyo. Devuelve el pedazo que falta. */
export function lostOther(text: string, line: string): string {
  const who = "manager|supervisor|boss|lead|director|team ?mate|colleague|coworker|jefe|jefa|gerente|coordinador|coordinadora|supervisora|directora|administrador|administradora|contador|contadora|companero|companera|ingeniero|ingeniera";
  const part = new RegExp(`\\b(?:that|which|que|la|lo|las|los) (?:(?:my|the|a|mi|el|la|un|una) )?(?:${who})\\b(?: \\S+){1,4}|\\bque (?:me )?(?:\\w+aba|\\w+ia|\\w+o) (?:mi|el|la) (?:${who})\\b`).exec(norm(line))?.[0];
  if (!part) return "";
  return /\b(?:manager|supervisor|boss|lead|director|teammate|colleague|coworker|jef[ea]|gerente|coordinador|administrador|contador|companer|ingenier|lider|encargad|superior|responsable)\w*/.test(norm(text)) ? "" : part;
}
const ACHIEVED: Record<string, string> = { managed: "gestioné", improved: "mejoré", ensured: "garanticé", maintained: "mantuve", increased: "aumenté", reduced: "reduje", cut: "reduje" };
const AIMS: [asked: RegExp, es: string, root: string][] = [[/^product quality$/, "la calidad del producto", "calidad"], [/^(?:software|code) quality$/, "la calidad del software", "calidad"], [/^data quality$/, "la calidad de los datos", "calidad"], [/^(?:the )?quality$/, "la calidad", "calidad"], [/^(?:customer|client) satisfaction$/, "la satisfacción de los clientes", "satisfac"], [/^(?:system |app |site )?performance$/, "el rendimiento", "rendimiento"], [/^efficiency$/, "la eficiencia", "eficien"], [/^(?:operating |operational )?costs$/, "los costos", "costo"], [/^sales$/, "las ventas", "venta"], [/^response times?$/, "los tiempos de respuesta", "respuesta"], [/^test coverage$/, "la cobertura de pruebas", "cobertura"]];
/** «Managed product quality by creating user stories» traducido como «Creé historias de usuario»: se perdió para qué. Devuelve lo que falta. */
export function lostAim(text: string, line: string): string {
  const [, did = "", what = ""] = /^[^a-z]*(managed|improved|ensured|maintained|increased|reduced|cut) ((?:[a-z]+ ){0,2}[a-z]+) by [a-z]+ing\b/.exec(norm(line)) ?? [];
  const aim = AIMS.find(([re]) => re.test(what));
  return aim && !norm(text).includes(aim[2]) ? `así ${ACHIEVED[did]} ${aim[1]}` : "";
}
const DID: Record<string, string> = { edited: "editó", reviewed: "revisó", approved: "aprobó", checked: "revisó", corrected: "corrigió", signed: "firmó", wrote: "escribió", designed: "diseñó", led: "lideró", closed: "cerró" };
/** «…that my manager edited» → «que editó mi jefe». Vacío si no falta o no se sabe decir. */
export function othersPart(text: string, line: string): string {
  const [, who = "", did = ""] = /^(?:that|which) my (manager|supervisor|boss) (\w+)/.exec(lostOther(text, line)) ?? [];
  return DID[did] ? `que ${DID[did]} mi ${who === "supervisor" ? "supervisor" : "jefe"}` : "";
}
/** «Ejecuté un enfoque híbrido, combinando pruebas…» → «… y combiné pruebas…»: es lo que hizo, dicho con su verbo. */
export function ungerund(text: string): string {
  if (!/^\p{L}+[éí](?!\p{L})/u.test(text)) return text;
  return text.replace(/, (\p{Ll}{3,})ando (?=\p{L})/u, (all, root: string, at: number) => {
    const did = conjugate(`${root}ar`, false);
    // Dos cosas ya unidas con «y» llevan coma antes de la tercera.
    return did && !/, \p{Ll}+(?:ando|iendo|yendo) /u.test(text.slice(at + all.length)) ? `${/ [ye] \p{Ll}+[éí](?!\p{L})/u.test(text.slice(0, at)) ? "," : ""} ${/^h?i(?![aeo])/.test(did) ? "e" : "y"} ${did} ` : all;
  });
}
/** «…para aumentar la cobertura y reducir el tiempo de pruebas»: para qué lo hizo, si la tarea ya no lo dice. */
export function lostPurpose(text: string, own: string): string {
  const goal = / ((?:para \p{Ll}+(?:ar|er|ir)(?:l[oae]s?)?|to (?:increase|reduce|improve|ensure|support|keep|avoid|prevent|speed)) [^.;]{8,90})$/u.exec(own.trim().replace(/[\s.]+$/, ""))?.[1] ?? "";
  const words = contentWords(goal);
  // «…y optimizar procesos»: se quedó con la mitad del para qué.
  const half = /(?: [ye]| and) (\p{Ll}+(?:ar|er|ir) [^,.;]{4,50}|[a-z]+ [^,.;]{4,50})$/u.exec(goal)?.[0] ?? "";
  const own_ = contentWords(half);
  if (own_.length >= 2 && / (?:para|to) /.test(text) && !own_.some((w) => contentWords(text).some((x) => sameWord(w, x))) && words.filter((w) => !own_.includes(w)).every((w) => contentWords(text).some((x) => sameWord(w, x)))) return half.trim();
  return words.length >= 2 && words.filter((w) => contentWords(text).some((x) => sameWord(w, x))).length * 2 < words.length && text.length + goal.length <= 260 ? goal : "";
}
/** En qué momento dice la persona que hizo eso, según sus palabras. «Manejo de brilladora» nombra la tarea y no dice cuándo. */
function ownMoment(text: string, lang: Lang, year: number): "now" | "then" | "" {
  const own = capital(text.replace(/^[^\p{L}]+/u, "").toLowerCase());
  if (lang === "es" && /^\p{L}+ de(?:l)? /u.test(own)) return "";
  if (lang === "es" && !/(?:o|oy|[éí]|aba|ía)$/.test(own.split(" ")[0]) && !/^(?:hice|tuve|puse|fui|di)\b/i.test(own)) return "";
  if (lang === "es" && /^(?:archivo|registro|inventario|servicio|aseo|cargo|trabajo|equipo|promedio|diseño|cobro|recaudo|reparto|control|manejo)$/i.test(own.split(" ")[0])) return "";
  // «Mantengo … durante 2024»: con un año ya cerrado, el pasado es lo correcto.
  return timeOf(pastYear(own, year), lang);
}
/** Lo que la persona cuenta en presente en su trabajo actual sigue en presente, y lo que cuenta en pasado sigue en pasado. Vacío si está bien. */
export function movedTime(text: string, lines: string[], current: boolean, lang: Lang, year: number): string {
  const said = timeOf(text.replace(/^[^:.\d]{2,40}: (?=\p{L})/u, ""), lang);
  const own = [...new Set(lines.map((l) => ownMoment(l, lang, year)))];
  if (!said || own.length !== 1 || !own[0] || own[0] === said || (!current && said === "then")) return "";
  return "Cambia si la persona lo hace hoy o ya lo hizo";
}
/** «Publiqué» de «publico» vuelve a «publico», y «hago la separación» de «separaba» pasa a «hacía la separación»: se conserva la palabra de la vacante y también el tiempo. */
export function sameMoment(text: string, lines: string[], current: boolean, lang: Lang, year: number): string {
  if (lang !== "es" || !movedTime(text, lines, current, lang, year)) return text;
  const [, label = "", body] = /^([^:.\d]{2,40}: )?(.+)$/su.exec(text) ?? [];
  if (!body) return text;
  const habit = lines.every((l) => /^[^\p{L}]*\p{L}+(?:aba|ía)(?!\p{L})/iu.test(l));
  const moved = timeOf(body, lang) === "then" ? toNow(capital(body)) : habit ? wasDoing(toPast(capital(body))) : toPast(capital(body));
  const out = label ? `${label}${moved.charAt(0).toLowerCase()}${moved.slice(1)}` : moved;
  return movedTime(out, lines, current, lang, year) ? text : out;
}
/** Tareas de siempre dichas como nombre, sin fecha ni resultado. */
const ONGOING = /^[^a-z]*(?:validacion|pruebas?|control|manejo|seguimiento|revision|atencion|soporte|monitoreo|preparacion|coordinacion|supervision|mantenimiento|registro|elaboracion|gestion|conciliacion(?:es)?) (?:de|del|a|en|al)\b/;
const STILL: Record<string, string> = { Validated: "Validate", Tested: "Test", Performed: "Perform", Controlled: "Control", Managed: "Manage", Handled: "Handle", Reviewed: "Review", Supported: "Support", Monitored: "Monitor", Prepared: "Prepare", Coordinated: "Coordinate", Supervised: "Supervise", Maintained: "Maintain", Recorded: "Record", Tracked: "Track", Reconciled: "Reconcile", Conducted: "Conduct", Provided: "Provide", Processed: "Process", Used: "Use", Answered: "Answer", Issued: "Issue", Scheduled: "Schedule", Published: "Publish", Updated: "Update" };
const stillDone = (text: string): string => text.replace(/^(\p{Lu}\p{Ll}+ed)(?= )/u, (w) => STILL[w] ?? w).replace(/(?<= and )(\p{Ll}+ed)(?= )/u, (w) => STILL[capital(w)]?.toLowerCase() ?? w);
/** «Manejo Kafka y Docker» cuando el perfil ya contó lo que hace con Kafka: queda lo que no se ha dicho, si todavía dice algo. */
export function unsaidTools(text: string, said: string): string {
  return text.split(/\. (?=\p{Lu})/u).flatMap((part) => {
    const [, verb, list] = /^(Manejo|Work with) (.+?)\.?$/u.exec(part) ?? [];
    if (!verb) return [part];
    const items = list.split(/, | y | e | and /);
    const left = items.filter((x) => !mentions(said, x));
    if (left.length === items.length) return [part];
    return left.length < 2 ? [] : [`${verb} ${left.slice(0, -1).join(", ")} ${verb === "Manejo" ? "y" : "and"} ${left[left.length - 1]}`];
  }).join(". ");
}
/** «Cierre diario de 4 cajas» no son «4 cajas diarias»: la frecuencia es de lo que se hace. */
export function sameBeat(text: string, lines: string[]): string {
  const m = /(\p{L}+) (diari|semanal|mensual)[oa]?s? de (\d[\d.,]*) (\p{L}+)/iu.exec(lines.join("\n"));
  if (!m) return text;
  const [, what, beat, n, thing] = m;
  return text.replace(new RegExp(`(${what}) de ${n} ${thing} ${beat}(?:[oa]?s|es)(?!\\p{L})`, "iu"), (_, own: string) => `${own} ${m[0].split(" ")[1].toLowerCase()} de ${n} ${thing}`);
}
/** «Actas de avance, memorias de cantidades y liquidación de contrato» contado solo como la liquidación: lo demás de esa línea también lo hizo. */
export function droppedItem(lines: string[], told: string, tasks = told): string {
  const seen = contentWords(told);
  for (const l of lines) {
    const items = l.replace(/\.$/, "").split(/, (?:y |e |and )?| y | e | and /).map((x) => x.trim()).filter(Boolean);
    if (items.length < 3) continue;
    // Tenerlo en la lista de habilidades perdona una cosa; si ya no queda casi nada de lo que usa en ese trabajo, la línea se vació.
    const inJob = contentWords(tasks);
    const emptied = items.slice(0, -1).filter((x) => contentWords(x).length > 0 && !contentWords(x.replace(/^\W*(?:trabajo|trabaje|work|worked) (?:con|with) /i, "")).some((w) => inJob.some((k) => sameWord(w, k))));
    if (emptied.length >= 2 && emptied.length > items.length / 2) return `Se perdió «${emptied[0]}»`;
    const gone = items.find((x) => contentWords(x).length >= 2 && !contentWords(x).some((w) => seen.some((k) => sameWord(w, k))));
    if (gone) return `Se perdió «${gone}»`;
  }
  return "";
}
/** «En 2022 llevé…» puede ser una vez; «durante 2022» suena a todo el año. */
export function sameYear(text: string, lines: string[]): string {
  const own = norm(lines.join("\n"));
  return text.replace(/\b(durante|during|throughout) ((?:19|20)\d\d)\b/giu, (all, w: string, y: string) => (own.includes(`${norm(w)} ${y}`) || !new RegExp(`\\b(?:en|in) ${y}\\b`).test(own) ? all : `${/^d.*e$/i.test(w) ? (w[0] === "D" ? "En" : "en") : w[0] === w[0].toUpperCase() ? "In" : "in"} ${y}`));
}
/** El tiempo del primer verbo; una línea sin verbo («Despliegue en AWS») no tiene. */
export function timeOf(text: string, lang: Lang): "now" | "then" | "" {
  const own = capital(text.replace(/^[^\p{L}]+/u, ""));
  if ((lang === "es" ? toPast(own) : englishPast(own)) !== own) return "now";
  const first = /^\p{L}+/u.exec(own)?.[0] ?? "";
  return (lang === "es" ? /(?:[éí]|aba|ía)$/.test(first) || /^(?:Hice|Tuve|Puse|Fui|Di)$/.test(first) : /ed$/.test(first) || /^(?:Built|Wrote|Led|Ran|Made|Kept|Found|Went|Sold|Taught|Took|Sent|Held|Set|Cut)$/.test(first)) ? "then" : "";
}
/** «Hago aseo de 3 pisos, y separé el reciclaje», en una sola frase del perfil: dos tiempos para el mismo trabajo. */
export const mixedTimes = (text: string, lang: Lang): boolean => twoTimes(text.split(/, (?:y |e |and )?| y | e | and /).filter((x) => x.trim()), lang);
/** De los renglones que cita una frase, los que de verdad cuenta: de cada uno se busca lo que los otros no dicen. */
export function reallyTold<T extends { line: number }>(text: string, from: T[], said: (line: number) => string, lang: Lang): T[] {
  const own = contentWords(text);
  const share = (f: T): number => {
    const other = from.filter((x) => x.line !== f.line).flatMap((x) => contentWords(said(x.line)));
    const words = foreignLine(said(f.line), lang) ? [] : contentWords(said(f.line)).filter((w) => !other.some((x) => sameWord(w, x)));
    return words.length < 3 ? 1 : words.filter((w) => own.some((x) => sameWord(w, x))).length / words.length;
  };
  const kept = from.filter((f) => share(f) >= 0.3);
  return kept.length ? kept : from;
}
/** En un CV corto las tareas están justo debajo: una frase del perfil que las repite no dice nada nuevo. En uno largo, sí ayuda a encontrar lo principal. */
export function unrepeated(profile: Trace[], tasks: Trace[], closing?: string): Trace[] {
  if (tasks.length > SHORT_CV) return profile;
  return profile.filter((p) => p.id === "s0" || p.id === closing || !p.from.length || /^Experien/.test(p.text) || !p.from.every((f) => tasks.some((b) => b.from.some((x) => x.line === f.line))));
}

/** El cargo del que piden los años: «1 año como desarrollador frontend», «en el cargo de mesera». Sin cargo nombrado, nada. */
export const postOf = (term: string): string[] => contentWords(/\b(?:como|as an?|(?:cargo|rol|role|puesto|position) (?:de|del|of)) (.+?)(?= en | in |[,.;(]|$)/.exec(norm(term))?.[1] ?? "").filter((w) => !RANK.test(w));
/** Las mismas palabras de un cargo, aunque una esté en inglés: «developer» y «desarrollador». */
const TITLES = [/^(?:desarroll|develop|program|ingenier|engineer)/, /^(?:docent|profesor|maestr|teach|instructor)/, /^(?:vende|vent|comercial|sales|sell)/, /^(?:meser|wait|server)/, /^(?:conduct|chofer|driver)/, /^(?:disen|design)/, /^(?:cocin|cook|chef)/, /^(?:enferm|nurs)/, /^(?:contab|contad|account)/, /^(?:analist|analyst)/, /^(?:cajer|cashier)/, /^(?:bodeg|almacen|warehouse)/, /^(?:recepcion|reception)/, /^(?:cobr|collect|cartera)/];
export const kindred = (a: string, b: string): boolean => sameWord(a, b) || TITLES.some((re) => re.test(a) && re.test(b));

/** «Docente de matemáticas | Enseñanza de matemáticas»: el tema solo repite el cargo. */
export const sameTradeAs = (topic: string, role: string) => {
  const own = contentWords(topic).filter((w) => !/^(?:ensenanza|ensenar|docencia|clases|trabajo|labores|servicios?|atencion|teaching|work)$/.test(w));
  return own.every((w) => contentWords(role).some((x) => sameWord(w, x)));
};

const NOUN: Record<string, string> = { analizar: "Análisis", disenar: "Diseño", gestionar: "Gestión", elaborar: "Elaboración", ejecutar: "Ejecución", automatizar: "Automatización", planificar: "Planificación", desarrollar: "Desarrollo", coordinar: "Coordinación", redactar: "Redacción", documentar: "Documentación" };
/** Una habilidad se nombra; «Analizar requerimientos» suena a tarea. */
export const asNoun = (skill: string, lang: Lang): string => (lang === "es" ? skill.replace(/^(\p{L}+) (?=\p{L})/u, (all, w: string) => (NOUN[norm(w)] ? `${NOUN[norm(w)]} de ` : all)).replace(/ de el /, " del ") : skill);
/** «Mesera con 6 años de experiencia en Grupo X y Almacenes Y» → «Mesera con 6 años de experiencia». Si la frase cuenta algo más, queda igual. */
export function withoutPlaces(text: string, companies: string[]): string {
  const [, head, tail] = /^(.+ (?:de experiencia|of experience))(?: en| at) (.+?)\.?$/u.exec(text) ?? [];
  if (!tail) return text;
  const rest = companies.filter(Boolean).sort((a, b) => b.length - a.length).reduce((t, c) => t.split(norm(c)).join(""), norm(tail));
  return rest.length < norm(tail).length && /^(?:[\s,]|\b(?:y|e|and)\b)*$/u.test(rest) ? head : text;
}
/** Objetos de trabajo que no son un programa ni una marca: en medio de una frase van en minúscula. */
const COMMON_NOUN = /^(?:parrilla|evaluacion|entrevistas?|radios?|minutas?|camaras?|bandejas?|datafonos?|brilladoras?|fileteadoras?|maquinas?|multimetros?|planillas?|cafeteria|caja|empaque|montacargas|estibadora|bascula|taladro|pulidora|soldador|calculadora|impresora)\b/;
/** «Técnico en cocina, con conocimientos en parrilla, panadería básica y corte de verduras»: lo que la persona anotó de sí misma, sin decir que lo hizo en un trabajo. */
export function background(study: string, skills: string[], lang: Lang): string {
  // Un bachillerato no presenta a nadie; ya está en su sección.
  const shown = study.length <= 60 && !/^(?:bachiller|high school|secondary|(?:diploma|titulo|estudios?) (?:de |en )?(?:escuela |educacion )?(?:secundaria|bachiller)|primaria|(?:primer|segundo|tercer|cuarto|quinto|sexto|septimo|octavo|noveno|decimo|once)[oa]? ?(?:grado|semestre)?|\d+)\b/.test(norm(study)) ? capital(study) : "";
  const field = lang === "es" && shown && !/^(?:tecnic|tecnolog[oa]|licenciad|licenciatura|ingenier|contador|administrador|auxiliar|profesional|especialista|enfermer|abogad|pregrado|posgrado|titulo|asociad|psicolog[oa]\b(?!ia))/.test(norm(shown));
  if (lang === "en") return !skills.length ? shown : shown ? `${shown}, with skills in ${listed(skills, lang)}` : `Skills include ${listed(skills, lang)}`;
  if (skills.length === 1) return "";
  if (!skills.length) return shown ? (field ? `Formación en ${/^\p{L}\p{Ll}/u.test(shown) ? shown.charAt(0).toLowerCase() : shown.charAt(0)}${shown.slice(1)}` : shown) : "";
  return shown ? `${field ? `Formación en ${/^\p{L}\p{Ll}/u.test(shown) ? shown.charAt(0).toLowerCase() : shown.charAt(0)}${shown.slice(1)}` : shown}, con conocimientos en ${listed(skills, lang)}` : `Conocimientos en ${listed(skills, lang)}`;
}

/** «Manejo waze y excel»: los nombres propios, como se escriben. */
const PROPER: Record<string, string> = { wartegg: "Wartegg", freshdesk: "Freshdesk", "a/b": "A/B", react: "React", agile: "Agile", python: "Python", java: "Java", sql: "SQL", "next.js": "Next.js", "google docs": "Google Docs", sap: "SAP", niif: "NIIF", mysql: "MySQL", postgresql: "PostgreSQL", mongodb: "MongoDB", selenium: "Selenium", playwright: "Playwright", postman: "Postman", jira: "Jira", scrum: "Scrum", aws: "AWS", ec2: "EC2", github: "GitHub", uipath: "UiPath", "power automate": "Power Automate", linkedin: "LinkedIn", geogebra: "GeoGebra", autocad: "AutoCAD", typescript: "TypeScript", javascript: "JavaScript", css: "CSS", html: "HTML", "meta business suite": "Meta Business Suite", icfes: "ICFES", iva: "IVA", "google classroom": "Google Classroom", "whatsapp business": "WhatsApp Business", "world office": "World Office", waze: "Waze", whatsapp: "WhatsApp", excel: "Excel", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", siigo: "Siigo", canva: "Canva", trello: "Trello", "google calendar": "Google Calendar", "google sheets": "Google Sheets", "google sheet": "Google Sheet", computrabajo: "Computrabajo", "google drive": "Google Drive", "looker studio": "Looker Studio", "power bi": "Power BI", monday: "Monday", tuesday: "Tuesday", wednesday: "Wednesday", thursday: "Thursday", friday: "Friday", saturday: "Saturday", sunday: "Sunday" };
const properNames = (t: string) => t.replace(new RegExp(`(?<!\\p{L})(?:${Object.keys(PROPER).join("|")})(?!\\p{L})`, "gu"), (w) => PROPER[w]);

/** Los nombres de programas de todo el CV, como los escriben sus dueños. */
const asWritten = (cv: TailoredCv, lang: Lang): TailoredCv => {
  const re = new RegExp(`(?<!\\p{L})(?:${Object.keys(PROPER).filter((x) => (lang === "en" ? x !== "excel" && x !== "agile" && x !== "react" : !/day$/.test(x))).join("|")})(?!\\p{L})`, "giu");
  const fix = (t: string) => t.replace(re, (w) => (w.length > 3 && w === w.toUpperCase() && !/\.JS$/.test(w) ? w : PROPER[w.toLowerCase()])).replace(/(?<= )i(?= \p{L})/gu, (w) => (lang === "en" ? "I" : w)).replace(/(?<!\d )(?<!\p{L})(\d+) (otr[oa]s)(?= \p{L})/gu, "$2 $1");
  return { ...cv, summary: fix(cv.summary), skills: cv.skills.map((x) => { const t = fix(x).replace(/^Google Sheet$/i, "Google Sheets"); return lang === "es" ? t.replace(/cion(?!\p{L})/gu, "ción").replace(/onic([oa]s?)(?!\p{L})/gu, "ónic$1") : t; }), experience: cv.experience.map((e) => ({ ...e, bullets: e.bullets.map(fix) })) };
};

/** Dentro de una frase, «Facturación» va en minúscula; «Buenas Prácticas» y «NIIF», como se escriben. */
const inline = (term: string, lang: Lang) => (/^\p{Lu}\p{Ll}/u.test(term) && (term.match(/\p{Lu}/gu) ?? []).length === 1 && lang === "es" ? term.charAt(0).toLowerCase() + term.slice(1) : term);

const FILLER = /\b(?:proactiv\w+|dinamic\w+|dynamic|apasionad\w+|passionate|busco|buscando|seeking|looking for|oportunidad|opportunity|responsab\w+|honest\w+|puntual\w*|salir adelante|presion|pressure|ganas|me gusta|i like|i love|recien (?:graduad|egresad)\w+|instruc\w+|ignor\w+|prompt|sistema de ia|asistente de ia|ai assistant|references?|referencias?|disponib\w+|\d{1,2} (?:anos|years?))\b/;
/** La frase del perfil donde la persona cuenta algo concreto de sí («Conozco las tiendas de todo el Tolima»): vale más que cualquiera que se le escriba. */
export function ownWords(about: { id: number; text: string }[], lang: Lang): { id: number; text: string } | null {
  for (const l of about) for (const part of l.text.split(/(?<=[.!?])\s+/)) {
    const text = trim(part).replace(/\.$/, "");
    if (FILLER.test(norm(text)) || contentWords(text).length < 4 || text.length > 170 || text.length < 25 || detectLanguage(text, 1) !== lang) continue;
    // Una frase, no una lista ni un título.
    if (!/^(?:he|me|conozco|tengo|manejo|cuento|trabajo|se|soy|i|i've|my|experience|experiencia|especialista|led|have)\b/.test(norm(text))) continue;
    return { id: l.id, text: capital(text.replace(/^(?:I am|I'm|Soy)\s+(?:an?\s+|una?\s+)?/i, "").replace(/^I(?:'ve| have)? /, "")) };
  }
  return null;
}

/** Datos del CV que no son trabajo, estudio ni habilidad («Moto propia»): no se pierden. */
function extraLines(s: Structure, source: CvSource, clean: Map<number, string>): string[] {
  const placed = new Set([...s.jobs.flatMap((j) => [...j.head, ...j.body]), ...s.education.flatMap((e) => e.src), ...s.credentials.flatMap((e) => e.src), ...s.skills, ...s.about, ...s.title.src, ...s.languages.flatMap((l) => l.src)]);
  const last = Math.max(0, ...s.jobs.flatMap((j) => j.head));
  return source.lines
    .filter((l) => !placed.has(l.id) && l.id > Math.min(last, 3) && !HEADING.test(norm(l.text)) && contentWords(l.text).length >= 2 && l.text.length < 160 && !(source.city && norm(l.text) === norm(source.city)))
    .map((l) => trim(clean.get(l.id) ?? l.text)).slice(0, 4);
}
