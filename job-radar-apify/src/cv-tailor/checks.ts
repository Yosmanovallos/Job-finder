import { contentWords, detectLanguage, norm, numbersIn } from "./text.js";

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
  { name: "liderazgo", re: /\b(lider\w*|lead(er|ing|s)?|led|dirig\w+|dirij\w+|encabec\w+|jef[ea]s?|gerentes?|managers?|head of)\b/, source: /\b(lider\w*|lead\w*|led|dirig\w+|dirij\w+|direccion|director\w*|jef[ea]s?|gerentes?|managers?|encargad\w+|a cargo|headed?)\b/ },
  { name: "supervisión o coordinación", re: /\b(supervis\w+|coordin(o|e|ad\w+|ator|ated|ating|acion|ation|ar))\b/, source: /\b(supervis\w+|coordin\w+|lider\w*|dirig\w+|direccion|director\w*|jef[ea]s?|encargad\w+|a cargo)\b/ },
  { name: "gestión", re: /\b(gestion(e|o|ar|ando|aba)|administr(e|o|ar|ando)|managed?|managing|oversaw|oversee\w*)\b/, source: /\b(gesti\w+|administr(?!ativ|ador\w* de empresas|acion de empresas)\w+|manej\w+|manag\w+|oversaw|oversee\w*|llev\w+|encargad\w+|respons\w+|a cargo|own(ed|s|er)?|handl\w+|control\w*|r[au]n|coordin\w+|supervis\w+|lider\w*|led|jef[ea]s?|seguimiento|atend\w+|atien\w+)\b/ },
  { name: "capacitación", re: /\b(capacit(e|o|ar|amos|ando|acion|aciones)|entren(e|o|ar|ando|amiento)|onboarding|induccion|training|instru(i|yo|ir)|forme|train(ed|ing|s)?|coached|taught)\b/, source: /\b(capacit\w+|entren\w+|instru\w+|form(ar|e|o|acion|ador\w*)|ense[n]\w+|docen\w+|train\w*|coach\w*|taught|teach\w*|tutor\w*|induccion|onboarding)\b/ },
  { name: "un efecto en otros", re: /\b(enabl\w+|empower\w+|allow(?:ed|ing|s)|ensur\w+|permiti(?:o|endo)?|facilit(?:e|o|ando)|garanti(?:ce|zo|zando)|asegur(?:e|o|ando)|contribu\w+)\b/, source: /\b(enabl\w+|empower\w+|allow\w*|ensur\w+|permit\w+|facilit\w+|garantiz\w+|asegur\w+|contribu\w+|para que|so that)\b/ },
  { name: "senior", re: /\b(senior|sr\.?)\b/, source: /\b(senior|sr\.?)\b/ },
  { name: "experto o avanzado", re: /\b(expert[oa]?s?|especialista|specialist|avanzad[oa]s?|advanced|dominio|mastery|proficien\w+)\b/, source: /\b(expert[oa]?s?|especialista|specialist|especializa\w+|avanzad[oa]s?|advanced)\b/ },
  { name: "certificado", re: /\b(certificad[oa]s?|certified|licenciad[oa])\b/, source: /\b(certific\w+|certified|licenciad[oa]|licencia|istqb|curso|diplomado)\b/ },
  { name: "dominio de idioma", re: /\b(bilingue|bilingual|fluid[oa]|fluent|nativ[oa]|native)\b/, source: /\b(bilingue|bilingual|fluid[oa]|fluent|nativ[oa]|native|c1|c2)\b/ }
];

const RESULT = /\b(aument\w+|increment\w+|increas\w+|grew|crec\w+|reduj\w+|reduc\w+|cut(ting)?|disminu\w+|decreas\w+|ahorr\w+|sav(ed|ing)|mejor(e|o|ando|ar|amos)|improv\w+|optimi[zc]\w+|aceler\w+|boost\w+|logr(?:e|o|ando|ar|amos)|achiev\w+|duplic\w+|doubl\w+|maximi[zc]\w+)\b/;
/** Quien escribió «bajé», «subí» o «logré» sí dijo que lo hizo. */
const DID = /\b(baje|subi|eleve|logre|logramos|pase de|lleve de|bajando|subiendo|lowered|raised|brought)\b/;
/** Una cifra que se mueve de un valor a otro: «del 88% al 96%», «from 3 days to 5 hours», «en 5 días; antes tomaba 12». */
const MOVES = /\b(?:de|del|from|entre|between)\s+(?:el\s+)?\$?([\d][\d.,]*)\s*(?:%|[a-z]+)?\s+(?:a|al|to|y|and|hasta)\s+(?:el\s+|los\s+)?\$?([\d][\d.,]*)|\b([\d][\d.,]*)\b[^.]{0,30}\b(?:antes|previously|before)\b\D{0,20}([\d][\d.,]*)/g;
const HELD = /\b(mantuv\w+|manteng\w+|manten\w+|sostuv\w+|sosteng\w+|conserv\w+|maintain\w*|kept|held|sustained)\b/;
/** «de 9 a 3», «pasó de», «antes tomaba»: el CV ya cuenta un cambio, así que decir «reduje» es fiel. */
const CHANGE = /\b(de|from) [\d.,%]+.{0,25}\b(a|to) [\d.,%]+|\bpaso de\b|\bantes\b|\bwent from\b|\bbaj[eo]\b|\bsubio\b/;

const FLUFF =
  /\b(proactiv[oa]|dinamic[oa]|dynamic|apasionad[oa]|passionate|orientad[oa] a (resultados|logros)|results?[- ](driven|oriented)|proven track record|amplia (experiencia|trayectoria)|solida (experiencia|trayectoria|formacion)|solidos? conocimientos|extensive experience|excelentes? (habilidades|actitud|comunicacion)|excellent (communication|skills)|team player|trabajo bajo presion|altamente (motivad|calificad)\w*|highly (motivated|skilled)|busco (una )?oportunidad|seeking (an? )?opportunit\w*|ganas de (trabajar|aprender)|comprometid[oa] con|detail[- ]oriented)\b/;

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
  if (result && !RESULT.test(e) && !DID.test(e) && !CHANGE.test(e)) add("fact", "result", `«${result[0]}» afirma un resultado que las líneas citadas no dicen. Di solo lo que hizo.`);
  // «2% por debajo del presupuesto» no es «un ahorro»: ahorrar lo dice la persona o no se dice.
  const saved = /\b(?:ahorr\w+|sav(?:ed|ings?))\b/.exec(t);
  if (saved && !/\b(?:ahorr\w+|sav(?:e|ed|ing|ings))\b/.test(e)) add("fact", "result", `«${saved[0]}» no está en las líneas citadas. Di la cifra como la dice la línea.`);
  // «hasta 4 millones» no es «4 millones».
  for (const m of e.matchAll(/\b(hasta|casi|max(?:imo)?(?: de)?|up to|nearly|almost) (?:\$ ?)?(\d[\d.,]*)/g)) {
    const n = m[2].replace(/[.,]$/, "");
    if (/^(19|20)\d\d$/.test(n) || !new RegExp(`(?<![\\d.,])${n.replace(/\./g, "\\.")}(?!\\d)`).test(t)) continue;
    // «del 2 hasta 5» es un rango; su cambio lo mira la regla de dirección.
    if (/\d[\d.,%]*\s*$/.test(e.slice(0, m.index))) continue;
    if (!/\b(?:hasta|casi|unos|unas|alrededor|cerca|aproximadamente|maximo|max|around|about|up to|nearly|almost|approximately|some|roughly|as many as)\b/.test(t)) add("fact", "approx", `El CV dice «${m[0]}». Conserva «${m[1]}».`);
  }
  // «Auditorías con INVIMA» no dice quién auditó; «una serie de preguntas» no son «suites»; cambiar de posición no es reubicar.
  if (/\baudit(?:e|o|ando|ed|ing)\b/.test(t) && !/\baudit(?:e|o|ar|ando|ed|ing|or|ora)\b/.test(e)) add("fact", "agency", "La línea habla de auditorías sin decir que la persona las hiciera. Di «Atendí auditorías» o usa sus palabras.");
  if (/\bsuites\b/.test(t) && !/\b(?:suites|sets)\b/.test(e)) add("fact", "level", "La línea habla de una sola serie. Dilo en singular.");
  if (/\breubic\w+/.test(t) && !/\breubic\w+/.test(e)) add("fact", "level", "Reubicar no es lo que dice la línea. Usa sus palabras.");
  // «Manejo de clientes molestos» no dice que fueran quejas.
  if (/\b(?:quejas?|reclamos?|reclamaciones|pqrs?|complaints?)\b/.test(t) && !/\b(?:quej|reclam|pqr|complain|claim|garantia)/.test(e)) add("fact", "object", "La línea no habla de quejas ni reclamos. Usa sus palabras.");
  // «Leo planos para la ejecución de los trabajos»: el para qué lo puso quien escribió.
  const use = /\bpara (?:la|el|los|las) ([a-z]{4,}(?:cion|sion|miento))\b/.exec(t);
  if (use && detectLanguage(whole, 1) !== "en" && !contentWords(evidence).some((x) => x.slice(0, 5) === use[1].slice(0, 5))) add("fact", "purpose", `La línea no dice «${use[0]}». Quítalo.`);
  if (/\blevantamiento\b/.test(t) && !/\blevant/.test(e)) add("fact", "level", "Un levantamiento es medir un terreno. Usa la palabra de la línea.");
  // «…en el proceso de costura»: el área o el proceso que nadie escribió.
  const field = /\b(?:en|dentro de|durante|in|within) (?:(?:el|la|los|the) )?(?:procesos?|areas?|sector|departamento|ambito|department|industry) (?:de|del|of) (?:la |los |las |the )?([a-z]{4,})/.exec(t);
  if (field && detectLanguage(whole, 1) !== (detectLanguage(text, 1) === "en" ? "es" : "en") && !contentWords(evidence).some((x) => x.slice(0, 5) === field[1].slice(0, 5))) add("fact", "purpose", `La línea no dice «${field[0]}». Quítalo.`);
  // «Cumplí un presupuesto de 104%»: el porcentaje es el cumplimiento, no el presupuesto.
  if (/\bcumpl\w+ (?:un|el|con|con el|con un)? ?presupuesto\b.{0,20}\bde (?:un )?[\d.,]+ ?%/.test(t)) add("fact", "result", "El porcentaje es el cumplimiento, no el presupuesto. Di «Cumplí el N% del presupuesto».");
  // «APIs para 5 proyectos» no es «desarrollé 5 proyectos».
  for (const m of e.matchAll(/\b(?:for|para) (\d[\d.,]*) /g)) {
    if (new RegExp(`(?:^|[.;,] |\\b(?:y|and) )[a-z]+ ${m[1].replace(/[.,]/g, "\\$&")} `).test(t) && !new RegExp(`(?:^|\\n)[^a-z0-9]*[a-z]+ ${m[1].replace(/[.,]/g, "\\$&")} `).test(e)) add("fact", "object", `La línea dice «${m[0].trim()}»: el trabajo fue para ellos. Conserva ese orden.`);
  }
  // «Recibo y despacho de 34 personas» cuando coordina a 34 personas.
  const crew = /\b([a-z]+) de (\d+) (?:personas|empleados|trabajadores)\b/.exec(t);
  if (crew && !/^(?:equipos?|grupos?|cuadrillas?|total|nomina|social|planta|plantilla|mas|menos|cerca|alrededor|cargo)$/.test(crew[1]) && !new RegExp(`\\bde ${crew[2]} `).test(e)) add("fact", "object", `«${crew[0]}» cambia a quién se refiere la cifra. Deja las ${crew[2]} personas junto a su verbo, como en la línea.`);
  if (/^(?:entregue|despache|atendi|llegue|cumpli)(?: a tiempo)? del? [\d.,]+ ?%/.test(t)) add("fact", "result", "Así no se entiende qué cambió. Di «Las entregas a tiempo pasaron del N% al N%», con las palabras de la línea.");
  if (/\bteams\b/.test(t) && !/\b(?:teams|equipos)\b/.test(e) && /\b(?:team|equipo)\b/.test(e)) add("fact", "number", "La línea habla de un solo equipo. Dilo en singular.");
  // «…para garantizar la continuidad del cuidado»: un propósito que nadie escribió.
  const purpose = PURPOSE.exec(t);
  if (purpose && detectLanguage(whole) === detectLanguage(text)) {
    const said = contentWords(evidence).map((x) => x.slice(0, 5));
    const words = contentWords(purpose[1]).map((x) => x.slice(0, 5));
    if (words.length && !words.some((x) => said.includes(x))) add("fact", "purpose", `«${purpose[0].trim()}» agrega un propósito que las líneas citadas no dicen. Quítalo.`);
  }
  // «para 6.500 referencias» no es «para gestionar 6.500 referencias»: ese verbo no lo escribió la persona.
  const aim = /\bpara ([a-z]{3,}(?:ar|er|ir)(?:l[oa]s?)?)\b/.exec(t);
  if (!purpose && aim && detectLanguage(whole, 1) !== "en" && !contentWords(evidence).some((x) => x.slice(0, 4) === aim[1].slice(0, 4))) add("fact", "purpose", `La línea no dice «${aim[0]}». Quita ese verbo.`);
  // «algo de JavaScript» no es «JavaScript»: el matiz de la persona se respeta.
  for (const m of e.matchAll(/\b(?:algo de|un poco de|nociones (?:basicas )?de|some|a little|basic knowledge of) ([a-z0-9+#.]*[a-z0-9+#])/g)) {
    if (t.includes(m[1]) && !/\b(algo|algun[oa]?s?|unos|unas|poco|nociones|basic\w*|some|little)\b/.test(t)) add("fact", "level", `El CV dice «${m[0]}». Conserva ese matiz.`);
  }
  // «Se redujeron las paradas» no dice quién lo logró: no pasa a «Reduje».
  for (const m of e.matchAll(/(?<!\b(?:no|me) )\bse (reduj|logr|aument|disminuy|increment|mejor|ahorr|super|alcanz|baj|elev|recuper)[a-z]{1,5}\b/g)) {
    const own = new RegExp(`(?<!\\bse )\\b${m[1].slice(0, 5)}[a-z]{0,3}[ei]\\b`).exec(t);
    if (own) add("fact", "agency", `El CV dice «${m[0]}», sin decir que lo hizo la persona. Conserva «${m[0]}».`);
  }
  // «My renewal rate went from 81% to 90%»: tampoco dice que lo logró ella sola.
  const drift = /\b(?:went|rose|grew|dropped|fell|climbed) from\b|\b(?:subio|bajo|paso|crecio|aumento|disminuyo) (?:de|del)\b(?= [\d.,%$]+)/.exec(e);
  // La dirección de un cambio: lo que subió no «se mantuvo» ni quedó «entre» dos valores, y nadie lo logró si el CV no lo dice.
  for (const m of e.matchAll(MOVES)) {
    const [one, two] = [m[1] ?? m[4], m[2] ?? m[3]].map((n) => n.replace(/[.,]$/, ""));
    const both = [one, two].every((n) => numbersIn(t).includes(numbersIn(n)[0] ?? n));
    if (!both || /^(19|20)\d\d$/.test(one)) continue;
    const span = new RegExp(`\\b(?:entre|between) (?:el )?${one.replace(/\./g, "\\.")}`).test(t) && !/\b(?:entre|between)\b/.test(m[0]);
    if (span || (HELD.test(t) && !HELD.test(e) && !/\b(?:entre|between)\b/.test(m[0]))) add("fact", "direction", `El CV cuenta un cambio de ${one} a ${two}, no algo que se mantuvo. Dilo como cambio.`);
    const own = /\b(?:reduje|reduciendo|redujo|subi|baje|aumente|mejore|eleve|logre|logrando|incremente|optimice|reduced|reducing|cutting|cut|raised|increased|improved|lowered|achieved)\b/.exec(t);
    const free = e.replace(/\bse [a-z]+(?:eron|o)\b/g, "");
    if (own && !issues.some((i) => i.code === "agency") && !RESULT.test(free) && !DID.test(free)) add("fact", "agency", `El CV da las dos cifras sin decir que la persona lo logró. Di el dato sin «${own[0]}».`);
  }
  const claimed = /\b(?:increased?|improved?|raised?|boost(?:ed)?|reduced?|cut|grew|grow|lift(?:ed)?|driv(?:e|ing)|drove|increasing|improving|raising|reducing|subi|baje|aumente|incremente|mejore|reduje|eleve|logre|elevando|subiendo|aumentando|mejorando|incrementando|reduciendo|logrando)\b/.exec(t);
  if (drift && claimed && !RESULT.test(e.replace(drift[0], "")) && !e.includes(claimed[0])) add("fact", "agency", `El CV dice que la cifra «${drift[0]}…», no que la persona lo logró. Dilo igual: «${drift[0]}…».`);
  const fluff = FLUFF.exec(t);
  if (fluff) add("quality", "fluff", `«${fluff[0]}» es relleno. Cámbialo por un hecho o quítalo.`);
  return issues;
}

/** Cada cuánto, no qué. */
const WHEN = /^(diari|mensu|seman|anual|daily|month|week|per|dia|dias|day|days|hora|horas|hours|mes|meses|ano|anos|year)/;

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
    phrase(list, from, span).map((w) => w.replace(/[^a-z0-9]/g, "")).filter((w) => w.length > 1 && !/^\d/.test(w) && (w.length === 2 ? !["de", "al", "en", "la", "el", "to", "of", "in", "by", "mi", "se", "un", "por", "per"].includes(w) : contentWords(w).length > 0)).map((w) => w.slice(0, 5));
  const said = tokens(evidence);
  /** «115 llamadas al día a clientes»: lo contado son las llamadas; lo que sigue a «a», «con» o «en» ya es otra cosa. */
  const counted = (list: string[]) => { const end = list.findIndex((w, j) => j > 0 && /^(?:a|con|en|to|with|at|para|for)$/.test(w)); return end < 0 ? list : list.slice(0, end); };
  const out: string[] = [];
  tokens(text).forEach((token, i, all) => {
    const n = value(token);
    if (!n || /^(19|20)\d{2}$/.test(n)) return;
    // «de 210 a 60»: la cosa contada viene después del rango.
    if (/^(a|to|y|and|o|or|hasta|-|–)$/.test(all[i + 1] ?? "") && /^\d/.test(all[i + 2] ?? "")) return;
    // «120 test questions» por «120 example questions», «300 users» por «300 people use it»: la cosa contada es la misma.
    const nouns = following(all, i, 4).filter((w) => !WHEN.test(w)).slice(0, 2);
    const places = said.flatMap((w, j) => (value(w) === n ? [(() => { const near = said.slice(j + 1, j + 1 + counted(said.slice(j + 1, j + 7)).length); const own = following([w, ...near], 0, 6).filter((x) => !WHEN.test(x)); return own.length ? own : following(said, j, 6).filter((x) => !WHEN.test(x)); })()] : []));
    const same = (a: string, b: string) => a === b || (Math.min(a.length, b.length) >= 3 && (a.startsWith(b) || b.startsWith(a)));
    // «5 client project REST APIs» cuando eran «5 client projects»: en inglés lo contado es la última palabra del grupo.
    const run = (list: string[], from: number) => { const near = list.slice(from + 1, from + 7); const stop = near.findIndex((w) => /[,;:.]$/.test(w)); const next = stop < 0 ? near : near.slice(0, stop + 1); const end = next.findIndex((w) => /^(?:in|of|for|to|by|on|at|and|with|from|per|using|across|a|the)$/.test(w)); return (end < 0 ? next : next.slice(0, end)).map((w) => w.replace(/[^a-z0-9]/g, "").slice(0, 5)).filter(Boolean); };
    if (detectLanguage(text, 1) === "en" || detectLanguage(evidence, 1) === "en") {
      const mine = run(all, i);
      const heads = said.flatMap((w, j) => (value(w) === n ? run(said, j).slice(-1) : []));
      if (heads.length && heads.every((h) => mine.slice(0, -1).includes(h) && mine[mine.length - 1] !== h)) return void out.push(`${token} ${all[i + 1] ?? ""}`.trim());
    }
    if (nouns.length && places.length && places.every((p) => p.length > 0 && !p.some((x) => nouns.some((noun) => same(x, noun))))) out.push(`${token} ${all[i + 1] ?? ""}`.trim());
  });
  return out;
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

const DENIED = /(?:\b(?:no|nunca|tampoco)\s+(?:(?:lo|la|los|las|me|he|se|tengo|tuve|cuento|muy|mucho|bien|con|todavia|aun)\s+)*(?:manej|se\b|tengo|conozc|conoci|trabaj|us|domin|hablo|cuento|poseo|he\b|aplic|aprend|experien|certific)|\bsin\s+(?:experiencia|conocimient|manejo|certific|licencia|curso|titulo|saber)|\b(?:do not|don't|dont|never|haven't|have not|no)\s+(?:have|use|used|know|work|worked|experience|knowledge|speak)|\bme falta|\bni\b)[^.;:]*$/;
const LEARNING = /\b(?:aprendiendo|estoy estudiando|quiero aprender|quisiera aprender|me gustaria|me interesa|interes(?:ad[oa])? (?:en|por)|por aprender|learning|want to learn|interested in|currently studying)\b[^.;:]*$/;

/** «No manejo SAP», «sin experiencia en ventas», «SAP: no», «aprendiendo SAP»: nombrarlo no es tenerlo. */
export function standing(line: string, term: string): "has" | "learning" | "lacks" {
  const t = norm(line);
  const want = norm(term);
  let at = t.indexOf(want);
  if (at < 0) return DENIED.test(t) ? "lacks" : LEARNING.test(t) ? "learning" : "has";
  let worst: "has" | "learning" | "lacks" = "lacks";
  // Basta una mención que sí lo afirme («No manejo SAP B1, pero sí SAP R3»).
  for (; at >= 0; at = t.indexOf(want, at + want.length)) {
    const before = t.slice(0, at).split(/,?\s+(?:pero|but|aunque)\s+/).pop()!;
    const lacks = DENIED.test(before) || /^\s*[:(–-]\s*(?:no|ningun[oa]?|nada|none|nulo)\b/.test(t.slice(at + want.length));
    if (!lacks && !LEARNING.test(before)) return "has";
    if (!lacks) worst = "learning";
  }
  return worst;
}

const MONTHS: Record<string, string[]> = {
  "01": ["ene", "jan"], "02": ["feb"], "03": ["mar"], "04": ["abr", "apr"], "05": ["may"], "06": ["jun"],
  "07": ["jul"], "08": ["ago", "aug"], "09": ["sep", "set"], "10": ["oct"], "11": ["nov"], "12": ["dic", "dec"]
};

const UNITS = "uno dos tres cuatro cinco seis siete ocho nueve dies onse dose trese catorse quinse diesiseis diesisiete diesiocho diesinueve veinte veintiuno veintidos veintitres veinticuatro veintisinco veintiseis veintisiete veintiocho veintinueve treinta".split(" ");
const TENS: Record<string, number> = { sesenta: 60, setenta: 70, ochenta: 80, noventa: 90 };
/** «Marzo del dos mil dieciséis» es marzo de 2016. Se compara por como suena: «diesiseis» y «beinte» también son años. */
export function yearsInFigures(plain: string): string {
  const sound = (w: string) => w.replace(/^b/, "v").replace(/z/g, "s").replace(/c(?=[ei])/g, "s").replace(/^dies y /, "diesi").replace(/^veinte y /, "veinti");
  return plain
    .replace(/\bdos mil ((?:die[zsc] y |[vb]einte y )?[a-z]+)\b/g, (whole, w: string) => { const n = UNITS.indexOf(sound(w)) + 1; return n ? `20${String(n).padStart(2, "0")}` : whole; })
    .replace(/\bmil nove[cs]ientos (sesenta|setenta|ochenta|noventa)(?: y ([a-z]+))?\b/g, (whole, ten: string, unit?: string) => { const n = unit ? UNITS.indexOf(sound(unit)) + 1 : 0; return n > 9 || (unit && !n) ? whole : `19${TENS[ten] + n}`; });
}

/** La fecha solo conserva lo que está en las líneas citadas: sin mes respaldado, queda el año; sin año, nada. */
/** Las fechas que trae el renglón del trabajo, en orden: «febrero 2018 - agosto 2026». Sirve cuando el modelo escribió «actualidad» y el renglón dice otra cosa. */
export function datesIn(text: string): string[] {
  return [...yearsInFigures(norm(text)).matchAll(/(?:([a-z]{3,})\.?(?: de| del)? )?\b((?:19|20)\d\d)(?:-(0[1-9]|1[0-2]))?(?!\d)/g)].map((m) => {
    const named = m[1] && Object.keys(MONTHS).find((k) => MONTHS[k].some((p) => m[1].startsWith(p)));
    return named || m[3] ? `${m[2]}-${named || m[3]}` : m[2];
  });
}

export function supportedDate(value: string, evidence: string): string {
  const v = norm(value);
  if (/^(actual\w*|present\w*|hoy|current|today)$/.test(v)) return "actual";
  const m = /^((?:19|20)\d{2})(?:-(\d{2}))?$/.exec(v);
  if (!m) return "";
  const e = yearsInFigures(norm(evidence));
  if (!e.includes(m[1])) return "";
  if (!m[2] || !MONTHS[m[2]]) return m[1];
  const byName = MONTHS[m[2]].some((p) => new RegExp(`\\b${p}`).test(e));
  const byNumber = new RegExp(`${m[1]}[-/]${m[2]}\\b|\\b0?${Number(m[2])}/${m[1]}`).test(e);
  return byName || byNumber ? `${m[1]}-${m[2]}` : m[1];
}
