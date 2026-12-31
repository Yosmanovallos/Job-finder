import { standing } from "./checks.js";
import { sameWord } from "./evidence.js";
import { contentWords, norm } from "./text.js";
import type { SourceLine } from "./source.js";

// La prueba más barata y la que más confianza cuesta perder: si el CV ya dice el
// requisito con esas palabras, no puede salir como duda por lo que opine un modelo.

/** Palabras de relleno del requisito: no son lo que se pide demostrar. */
const FILLER = /^(?:deseables?|preferibles?|plus|realiza\w*|hacer|hace\w*|efectua\w*|ejecuta\w*|tener|haber|contar|conta\w*|cumpli\w*|conocimientos?|conocer|manejo|manejar|curso|nice|have|knowledge|skills?|experiencia|experience|strong|solidos?|buen|buena)$/;
const HELPED = /\b(?:apoy|ayud|colabor|asisti|particip|observ|practic|helped|assisted|supported|shadowed|participated)/;
const LEVEL = /\b(?:avanzad|intermedi|basic|experto|expert|advanced|fluid|fluent|nativ|bilingu|senior|vigente|valid|certificad|certified|profesional|[abc][12]\b)/;

/** Oficios y herramientas que nombran lo mismo con otras palabras. Solo pares que nadie del oficio discutiría. */
const SAME: [asked: RegExp, said: RegExp][] = [
  [/^(?:realizar |hacer )?(?:la )?inspeccion(?:es)? preoperacional(?:es)?(?: (?:del|de) (?:vehiculo|camion|moto))?$/, /\brevis\w+ (?:diaria )?(?:del?|el|la|los) (?:vehiculo|camion|moto|carro)\b.*\b(?:todos los dias|diari|antes de)|\brevis\w+ .*\b(?:aceite|llantas|frenos)\b.*\bantes de salir\b/],
  [/^(?:conocimientos? (?:de|en) |knowledge of |manejo de )?(?:sql databases|relational databases|bases de datos (?:sql|relacionales))$/, /\b(?:postgresql|mysql|mariadb|sql server|oracle)\b/],
  [/^(?:realizar |hacer |efectuar )?(?:la |las )?(?:gestion|labores|manejo) de (?:cobranza|cobro|cartera)$/, /\b(?:clientes|cuentas|cartera) .*\b(?:mora|vencid)|\bcobr\w+ .*\bcartera\b|\brecaud\w+ .*\bcartera\b/],
  [/^(?:manejo de |experiencia en )?(?:pauta digital|publicidad digital)$/, /\bpauta\w*\b.*\b(?:facebook|instagram|meta|google|tiktok)\b|\b(?:meta|google) ads\b/],
  [/^(?:realizar |hacer |efectuar |ejecutar )?(?:la )?revision del vehiculo$/, /\brevis\w+ .*\b(?:aceite|llantas|frenos)\b/],
  [/^(?:elaborar |elaboracion de |presentar |preparar |hacer )?(?:los )?informes$/, /\b(?:informes?|reportes?|resumen) (?:diari|semanal|mensual)/],
  [/^(?:gestion de |gestionar |manejo de |manejar |administrar )?(?:las )?redes sociales$/, /\b(?:instagram|tiktok|facebook)\b/],
  [/^(?:gestion de |gestionar |efectuar |realizar )?(?:el )?recaudo$/, /\brecib\w+ (?:la plata|el dinero|los pagos)\b/],
  [/^(?:realizar |hacer |gestionar |efectuar )?(?:la )?(?:prospeccion|busqueda) de clientes$/, /\bprospeccion\b|\bbus(?:c|qu)\w+ clientes\b/],
  // «Servía los tintos y organizaba la sala de juntas» es el servicio de cafetería.
  [/^(?:servicio de )?cafeteria$/, /\b(?:serv|sirv|prepar)\w* .*\b(?:tintos?|cafe|aromaticas?)\b/],
  [/^(?:elaborar |elaboracion de |realizar |hacer |preparar |enviar )?(?:las )?cotizaciones$/, /\bcotizacion(?:es)?\b/],
  [/^(?:prestar |realizar )?(?:el )?servicio a la mesa$/, /\batend\w+ .*\bmesas\b|\btom\w+ (?:el|los) pedidos? .*\b(?:cocina|mesas?|carta)\b/],
  [/^(?:realizar |hacer |ejecutar )?(?:trabajos? de |labores de |obras? de )?mamposteria$/, /\b(?:pegu?\w*|pega de) (?:bloque|ladrillo)/],
  [/^(?:operar|operacion de|manejar|manejo de) maquinas? de (?:produccion|confeccion)$/, /\b(?:maquina plana|fileteadora|collarin|troqueladora|inyectora|empacadora)\b/],
  [/^(?:realizar |hacer |hacer las )?ventas$/, /\b(?:vendedor|vendi|vendo|vendia)\w*/],
  [/^(?:atender |atencion de |dar |brindar |resolver )?(?:incidentes|casos|tickets|soporte)(?: tecnico)? (?:de|en) primer nivel$/, /\bsoporte tecnico (?:de )?(?:primer nivel|nivel (?:1|uno)\b)|\b(?:level|tier) 1 (?:technical )?support\b/],
  [/^(?:realizar |hacer |ejecutar |ejecucion de |realizacion de |aplicar )?(?:los )?acabados(?: (?:de|en) (?:la )?(?:obra|construccion))?$/, /\b(?:enchap|panet|estuc)\w*/]
];

/** Lo que tiene que aparecer en la línea para decir que el CV nombra eso. */
const NEEDS: [asked: RegExp, said: RegExp][] = [
  [/\bservicio al cliente\b|\bcustomer service\b/, /\bservicio al cliente\b|\batencion al (?:cliente|usuario|publico)|\b(?:atend|atiend)\w+ .*\b(?:clientes?|usuarios?|publico)\b|\b(?:customer|client) (?:service|support|care)\b/],
  [/\bcontrol de calidad\b|\bquality control\b/, /\bcalidad\b|\bquality\b|\binspec/],
  [/^preparacion (?:para|de) (?:el |los |las )?(?:icfes|examen|pruebas)/, /\b(?:prepar|refuerz|reforz|repas)\w* .*\b(?:icfes|examen|pruebas)/],
  [/\bacabados\b/, /\b(?:enchap|acabado|estuc|pint)\w*/]
];

/** Lo que se da por hecho con facilidad y solo cuenta si la línea lo nombra, en español o en inglés. */
const PLAIN_PROOF: [asked: RegExp, said: RegExp][] = [
  [/\bdocument(?:acion|ar|ation|ing)\b/, /\bdocument|\bmanual(?:es|s)? (?:de|for)\b|\bwiki\b/],
  // «Seguimiento de defectos hasta el cierre» no es solo reportarlos.
  [/\b(?:seguimiento (?:de|a) (?:los )?(?:defectos|errores|bugs|incidencias|fallas)|(?:defect|bug|issue) (?:tracking|follow))/, /\b(?:seguimiento|segui|sigo|track|follow|clos(?:e|ed|ing|ure)|cierre|cerr|retest|verif\w+ (?:the )?fix)/],
  // «97 clientes activos en mi cartera» es de quien vende; gestionar cartera es cobrarla.
  [/\bcartera\b(?! (?:de clientes|comercial))/, /\b(?:cobr|mora\b|morosidad|vencid|recaud|acuerdos? de pago|contab)|\b(?:practicante|auxiliar|analista|asesor|asesora|gestor|gestora|gestion|jef[ea]|area|departamento) (?:de|en) cartera\b/],
  // «Trabajo con Looker Studio» dice el programa; no dice que haya hecho un tablero.
  [/\bdashboards?\b|\btableros? (?:de (?:control|indicadores|datos|gestion)|en (?:power bi|tableau|looker|data studio|excel))\b/, /\bdashboards?\b|\btableros?\b(?! electric)|\bpanel(?:es|s)?\b|\bvisuali[sz]/],
  [/\b(?:registros? contables?|contabilidad|bookkeeping)\b/, /\b(?:contab|contador|bookkeep|accounting|accounts? (?:payable|receivable)|concili|reconcil|causa|factur|invoic|ledger|impuest|nomina|payroll)/]
];
export const unbacked = (term: string, quoted: SourceLine[]): boolean => PLAIN_PROOF.some(([asked, said]) => asked.test(norm(term)) && !quoted.some((l) => said.test(norm(l.text))));

/** Lo que dice quien de verdad hizo esa acción, en español o en inglés. Las que no están aquí se prueban con su propia raíz. */
const ACTS: [act: RegExp, done: RegExp][] = [
  [/^(?:gestion|manejo|administracion|management|administration)$/, /\b(?:gestion|gestor|manej|administr|resolv|resuelv|coordin|llev\w+ (?!.*\b(?:al?|hasta|para)\b)|manag|keep|kept|handl|dirig|dirij|cuadr|program)/],
  [/^(?:seguimiento|monitoreo|tracking|monitoring)$/, /\b(?:seguimiento|segui|sigo|rastre|monitor|track|follow)/],
  [/^(?:analisis|analysis)$/, /\banali|\banaly/],
  [/^(?:planeacion|planificacion|planning|scheduling)$/, /\b(?:plane|planific|program|agend|plan|schedul)/],
  [/^(?:desarrollo|development|construccion|creacion)$/, /\b(?:desarroll|develop|constru|build|built|program|cre[aeo]|creat|hic|hag|hac|diseñ|disen)/],
  [/^(?:liderazgo|leadership|direccion)$/, /\b(?:lider|led|lead|dirig|dirij|direct|jef|coordin|a cargo|manag)/],
  [/^(?:capacitacion|formacion|entrenamiento|training|onboarding)$/, /\b(?:capacit|ensen|entren|form[aeo]|induc|train|taught|teach|onboard|coach)/],
  [/^(?:elaboracion|preparacion|redaccion|realizacion|ejecucion|preparation|reporting)$/, /\b(?:elabor|prepar|hic|hag|hac|redact|escrib|constru|arm[aeo]|realiz|ejecut|aplic|report|resum|write|wrote|built|build|creat|made|pas[aeo]|mand)/],
  [/^(?:operacion|operation)$/, /\b(?:oper|manej|conduc|run|ran|maquina)/],
  [/^(?:atencion|servicio|support|service)$/, /\b(?:atenc|atend|atiend|serv|sirv|contest|respond|resolv|resuelv|support|answer|help|recib)/],
  [/^(?:recepcion|recibo)$/, /\b(?:recep|recib)/],
  [/^(?:optimizacion|mejoramiento|mejora|optimization|improvement)$/, /\b(?:optimi|mejor|reduj|reduc|baj[aeo]|aument|improv|cut|faster)/],
  [/^(?:mantenimiento|maintenance|reparacion|repair)$/, /\b(?:mante|maint|repar|arregl|cambi|repair|fix)/],
  [/^(?:implementacion|implementation|despliegue|deployment)$/, /\b(?:implement|despleg|despli|deploy|instal|mont[aeo]|configur|launch|migr|rolled)/],
  [/^manipulacion$/, /\b(?:manip|lav|guard|prepar|cocin|empac|almacen|conserv)/],
  [/^(?:separacion|clasificacion)$/, /\b(?:separ|clasific|recicl)/],
  [/^(?:limpieza|aseo|cleaning)$/, /\b(?:limpi|ase[aoe]|clean|lav|desinfec|barr|trap)/],
  [/^(?:toma|captura)$/, /\b(?:tom[aeo]|captur|digit|ingres)/],
  [/^(?:contratacion|seleccion|reclutamiento|recruiting|recruitment|hiring)$/, /\b(?:contrat|selecc|reclut|entrevist|recruit|hir|interview)/],
  [/^(?:verificacion|revision|inspeccion|validacion|review|inspection|verification)$/, /\b(?:verif|revis|inspec|valid|compar|check|review|inspect)/],
  [/^control$/, /\bcontrol/],
  [/^(?:coordinacion|coordination)$/, /\b(?:coordin|organi[zc]|a cargo)/],
  [/^(?:supervision)$/, /\b(?:supervis|a cargo|lider|oversaw|led)/],
  [/^(?:negociacion|negotiation)$/, /\bnegoti|\bnegoci/],
  [/^(?:auditoria|audit)$/, /\baudit/],
  [/^(?:diseno|design)$/, /\b(?:disen|design|dibuj|draw|drew)/],
  [/^(?:investigacion|research)$/, /\b(?:investig|research)/],
  [/^(?:instalacion|installation)$/, /\b(?:instal|mont[aeo])/],
  [/^(?:evaluacion|evaluation)$/, /\b(?:evalu|calific|grad(?:e|ed|ing)\b)/],
  [/^(?:facturacion|billing|invoicing)$/, /\b(?:factur|invoic|bill)/],
  [/^(?:conciliacion|reconciliation)$/, /\b(?:concil|reconcil|cuadr)/],
  [/^(?:liquidacion|payroll)$/, /\b(?:liquid|payroll|nomina)/],
  [/^(?:distribucion|distribution)$/, /\b(?:distrib|repart|entreg|deliver)/],
  [/^testing$/, /\b(?:test|prob|prueb|pruebas)/]
];
const ACT = /^(?:\p{L}{3,}(?:cion|sion|miento)|gestion|control|manejo|analisis|diseno|desarrollo|liderazgo|monitoreo|limpieza|aseo|toma|despliegue|servicio|auditoria|mejora)$/u;
const ENGLISH_ACT = /^(?:management|administration|tracking|monitoring|analysis|planning|scheduling|development|leadership|training|onboarding|preparation|reporting|operation|support|optimization|improvement|maintenance|repair|implementation|deployment|cleaning|recruiting|recruitment|hiring|coordination|negotiation|installation|evaluation|testing|design)$/;

/**
 * «Gestión de cartera», «Seguimiento de defectos»: una especialidad es una acción sobre algo. Que la línea
 * nombre la cosa no basta; tiene que contar que la persona hizo esa acción. Lo que no nombra una acción pasa.
 */
export function overclaims(topic: string, quoted: SourceLine[]): boolean {
  const said = norm(topic).trim();
  const own = quoted.map((l) => norm(l.text));
  if (own.some((l) => ` ${l.replace(/[^a-z0-9]+/g, " ")} `.includes(` ${said.replace(/[^a-z0-9]+/g, " ")} `)) || plainlySaid(topic, quoted)) return false;
  const es = /^([a-z]+) (?:(?:de|del|en|a|al|para|con) )?(.+)$/.exec(said);
  const en = /^(.+) ([a-z]+)$/.exec(said);
  const [act, thing] = es && ACT.test(es[1]) ? [es[1], es[2]] : /^[a-z]+ of /.test(said) && ENGLISH_ACT.test(said.split(" ")[0]) ? [said.split(" ")[0], said.replace(/^[a-z]+ of /, "")] : en && ENGLISH_ACT.test(en[2]) ? [en[2], en[1]] : ["", ""];
  if (!act) return false;
  const done = ACTS.find(([re]) => re.test(act))?.[1];
  const root = act.slice(0, 5);
  // La acción y la cosa, en la misma línea; si está en otro idioma, la cosa no se puede comparar por su nombre.
  const did = own.filter((l) => done?.test(l) || l.split(/[^a-z]+/).some((w) => w.startsWith(root)));
  if (!did.length) return true;
  const things = contentWords(thing);
  return things.length > 0 && own.some((l) => things.some((w) => contentWords(l).some((x) => sameWord(w, x)))) && !did.some((l) => things.some((w) => contentWords(l).some((x) => sameWord(w, x))));
}

export const needsProof = (term: string): boolean => NEEDS.some(([re]) => re.test(norm(term)));

/**
 * «Toma de pedidos» probada con «atendía 9 mesas» es una deducción, y puede ser cierta, pero el CV no lo dice.
 * Devuelve la línea que sí lo nombra; si no hay ninguna, null.
 */
export function namedIn(term: string, quoted: SourceLine[], lines: SourceLine[]): SourceLine | null {
  // Haberlo hecho prueba más que habérselo enseñado a otros.
  quoted = [...quoted].sort((a, b) => Number(/\bense[nñ]/.test(norm(a.text))) - Number(/\bense[nñ]/.test(norm(b.text))));
  // Llamar a quien debe no es atenderlo, sacar galletas quemadas no es «control de calidad» y un promedio no dice quién preparó a los estudiantes.
  const proof = NEEDS.find(([re]) => re.test(norm(term)))?.[1];
  if (proof) {
    const at = [...quoted, ...lines].find((l) => proof.test(norm(l.text)) && !HELPED.test(norm(l.text)));
    return at ?? null;
  }
  const words = contentWords(norm(term).replace(/\([^)]*\)/g, " ")).filter((w) => !FILLER.test(w) && !/^(?:gestion\w*|elabora\w*|operar?|operacion|control|servicio|trabajos?|realizar|revision|proceso\w*|brindar|prestar|management|using|web)$/.test(w));
  const plain = plainlySaid(term, lines);
  if (!words.length || plain) return plain ?? quoted[0] ?? null;
  const kin = (a: string, b: string) => sameWord(a, b) || (a.length >= 5 && b.length >= 5 && a.slice(0, 5) === b.slice(0, 5));
  const says = (l: SourceLine, how: "some" | "every") => words[how]((w) => contentWords(l.text).some((x) => kin(w, x)));
  const alone = (l: SourceLine) => !HELPED.test(norm(l.text));
  return quoted.find((l) => says(l, "every") && alone(l)) ?? lines.find((l) => says(l, "every") && alone(l)) ?? quoted.find((l) => says(l, "every")) ?? lines.find((l) => says(l, "every") && !HELPED.test(norm(l.text))) ?? quoted.find((l) => says(l, "some")) ?? null;
}

/** La línea del CV que ya dice lo que piden, con sus palabras o con las del oficio. */
export function plainlySaid(term: string, lines: SourceLine[]): SourceLine | null {
  const asked = norm(term).replace(/\([^)]*\)/g, " ").replace(/[.:]/g, " ").replace(/\s+/g, " ").trim();
  // Un nivel, unos años o una cifra se comparan aparte: aquí solo cuentan las cosas que se saben hacer.
  if (/\d/.test(asked) || LEVEL.test(asked)) return null;
  const words = contentWords(asked).filter((w) => !FILLER.test(w));
  // «Dicto matemáticas en octavo» es enseñar matemáticas.
  const subject = /^(?:ensenar|ensenanza (?:de|del)|docencia (?:de|en)|dictar(?: clases de)?) (?:la |las |los |el )?([a-z]{4,})/.exec(asked)?.[1];
  const same = SAME.find(([re]) => re.test(asked))?.[1];
  // «Gestión de redes» la prueba mejor «Manejo el Instagram» que «Hice pauta en Facebook».
  const managing = /^(?:gestion|manej|administr)|^(?:las )?redes sociales$/.test(asked) ? /^[^a-z]*(?:gestion|manej|administr)/ : /servicio a la mesa$/.test(asked) ? /\batend\w+ .*\bmesas\b/ : null;
  return (managing ? [...lines].sort((a, b) => Number(managing.test(norm(b.text))) - Number(managing.test(norm(a.text)))) : lines).find((l) => {
    const own = norm(l.text);
    if (HELPED.test(own)) return false;
    // Haberlo enseñado, o nombrarlo entre lo que maneja, prueba menos que haberlo hecho.
    if (same?.test(own) && !/^\W*(?:l[oae]s? |les? )?ensen|^\W*trabajo con /.test(own)) return true;
    if (subject && new RegExp(`\\b(?:dict|ensen)\\w+ (?:clases de )?(?:\\w+ y )?${subject}`).test(own)) return true;
    if (words.length < 2 || standing(l.text, term) !== "has") return false;
    // Juntas y no regadas: «control de fechas y calidad del servicio» no es «control de calidad».
    const at = contentWords(own);
    const first = at.findIndex((_, i) => words.every((w, k) => at[i + k] !== undefined && sameWord(w, at[i + k])));
    return first >= 0;
  }) ?? null;
}

const RANKS = ["intermedi", "avanzad"];
const IN_ENGLISH: Record<string, string> = { ingles: "english", frances: "french", portugues: "portuguese" };
const LEVEL_ES: Record<string, string> = { basic: "básico", intermediate: "intermedio", advanced: "avanzado" };
/** Un idioma con otro nivel se explica siempre con los dos niveles: «Tienes inglés B1; piden B2.» */
export function levelNote(near: { term: string }, lines: SourceLine[]): string {
  const asked = norm(near.term);
  const tongue = /\b(ingles|english|frances|french|portugues|portuguese)\b/.exec(asked)?.[1];
  const wanted = /\b([abc][12])\b|\b(basic|intermedi|avanzad|intermediate|advanced|fluid|fluent)/.exec(asked)?.[0];
  if (tongue && wanted) {
    const root = { english: "ingles", french: "frances", portuguese: "portugues" }[tongue] ?? tongue;
    const own = lines.map((l) => new RegExp(`(?:${root.slice(0, 5)}|${IN_ENGLISH[root]})\\w* *[:(-]? *(b[aá]sico|basic|intermedi(?:o|ate)|avanzado|advanced|[abc][12])\\b`, "iu").exec(l.text.normalize("NFC").replace(/Inglés/gi, "ingles"))?.[1]).find(Boolean);
    if (own) return `Tienes ${root === "ingles" ? "inglés" : root === "frances" ? "francés" : "portugués"} ${/\d/.test(own) ? own.toUpperCase() : LEVEL_ES[own.toLowerCase()] ?? own.toLowerCase()}; piden ${/\d/.test(wanted) ? wanted.toUpperCase() : "más nivel"}.`;
  }
  return "";
}

/** Por qué un punto quedó por confirmar, cuando nada más lo explicó. Nunca se deja una duda sin motivo. */
export function whyNear(near: { term: string; quote: string }, lines: SourceLine[]): string {
  const asked = norm(near.term);
  const level = levelNote(near, lines);
  if (level) return level;
  if (/^[^a-z0-9]*(?:le )?(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(norm(near.quote)) && !/\b(?:apoy|ayud|colabor|asist|support|assist|help)/.test(asked)) return "Tu CV dice que ayudaste en eso; la vacante pide hacerlo.";
  // Una sigla se escribe igual en cualquier idioma: si no está, no está.
  const acronyms = [...new Set(near.term.match(/(?<![\p{L}\d])[A-Z]{2,6}s?(?![\p{L}\d])/gu) ?? [])].filter((a) => !lines.some((l) => norm(l.text).split(/[^a-z0-9]+/).includes(norm(a)) || norm(l.text).split(/[^a-z0-9]+/).includes(norm(a).replace(/s$/, ""))));
  if (acronyms.length && acronyms.length <= 2) return `No vi ${acronyms.map((a) => `«${a}»`).join(" ni ")} en tu CV.`;
  if (RANKS.some((r) => asked.includes(r)) && contentWords(near.quote).some((w) => contentWords(asked).some((x) => sameWord(w, x))) && !["basic", ...RANKS].some((r) => norm(near.quote).includes(r))) return "Tu CV lo nombra, pero no dice qué nivel tienes.";
  // «Prospección» entre las habilidades y piden «prospectar clientes»: sí lo dice, pero sin un ejemplo.
  // «Causar facturas» con «digitaba facturas»: lo que se nombra son las facturas, no la causación.
  const own = contentWords(near.quote);
  const verb = /^(?:causar|causacion|liquidar|liquidacion|declarar|registrar|elaborar|disenar|dirigir|liderar)/.exec(asked)?.[0];
  if (verb && !norm(near.quote).includes(verb.slice(0, 5))) return "Se parece a lo que hiciste, pero tu CV no lo dice así.";
  if (contentWords(asked).some((w) => w.length >= 7 && !/^(?:client|empres|servic|trabaj|proces|person)/.test(w) && own.some((x) => x.length >= 7 && x.slice(0, 6) === w.slice(0, 6)))) return "Tu CV lo nombra, pero no cuenta un ejemplo claro.";
  return near.quote ? "Se parece a lo que hiciste, pero tu CV no lo dice así." : "";
}
