import { sameWord } from "./evidence.js";
import { isVerb, joinedVerbs, toPast } from "./first-person.js";
import { contentWords, detectLanguage, norm } from "./text.js";

// La acción es lo que más se infla en un CV: «atiendo» que pasa a «resuelvo»,
// «coordino» a «dirijo», «usado por 40 gerentes» a «permití a 40 gerentes». En
// vez de una regla por cada exageración, el verbo tiene que ser el de la
// persona, uno que diga lo mismo, o uno que no afirme nada.

/** Principios de palabra que cuentan la misma acción. Lo que no está aquí no se da por igual. */
const SAME = [
  "reduj reduz reduc baj disminu recort acort cut lower", "aument sub increment elev increas grew grow rais",
  "elabor prepar hice hago hacer redact escrib gener arm cre produj prepar", "registr document anot nota diligenci log record",
  "sac sal alist separ prepar recog picking proces despach pick", "revis verific inspeccion comprob cheque control check verif review inspect",
  "organiz orden arregl", "llam contact telefon call", "negoci acord acuerd negotiat", "acompan apoy ayud colabor asist help support assist aid",
  "cobr recaud collect", "repart distribu entreg reparti deliver distribut", "conduc condu manej transport drive drove driv", "limpi ase desinfect clean",
  "ensen capacit entren form instru teach taught train coach", "desarroll constru program cre built build develop creat wrote writ", "implement implant implement",
  "migr traslad pas mov migrat mov", "program agend plane planif schedul plan", "present expon expus inform report shar present deliver", "vend vent comercializ sell sold sale",
  "surt abastec repon repus stock", "repar arregl mantenim manten mantu repair fix maintain keep kept", "administr manej llev gestion control manag handl", "us manej utiliz oper use operat",
  "le lect lei read", "cerr cierr clos", "cont cuent conte count", "ped pid pedi order", "prob prueb test", "atend atien atenc respond contest recib answer attend handl respond serv",
  "recib recep recib receiv", "instal mont arm install mount assembl", "seg sig segu track follow monitor", "diagnost diagnos", "carg cargu load", "descarg descargu unload",
  "public post", "filtr preselec seleccion screen", "entrevist interview", "encontr identific detect hall found find identif spot", "ejecut realiz hice hago aplic hizo run ran perform execut conduct",
  "concili cuadr reconcil", "caus caus", "liquid liquid", "visit recorr", "cumpl alcanc meet met", "lider dirig dirij direcc encabez lead led", "supervis supervis", "coordin coordinat",
  "desplieg despleg desplieg deploy", "ajust optimiz tun adjust", "limpi un clean join", "resum sintetiz summar", "marc senal flag", "bana ban", "mezcl mix", "cubr cobert cover", "own manag handl run ran", "prepar cocin desayun almuerz comid",
  "mand envi remit send sent", "ped pid solicit", "llen dilig", "junt reun recop", "avis inform report notific", "reemplaz cubr cubri", "llev transport", "propon propus ofrec", "digit registr ingres", "dict ensen", "pas entreg remit"
].map((c) => c.split(" "));

/** «Surtido y exhibición» con «surtir góndolas»: una de las dos está y la otra no. Devuelve la que falta. */
export function halfMissing(term: string, line: string): string {
  const pair = /^(?:realizar |hacer )?(?:(?:el|la|los|las) )?([a-z]{5,}) (?:y|e|and) (?:(?:el|la|los|las) )?([a-z]{5,})\b/.exec(norm(term));
  if (!pair) return "";
  const has = (w: string) => contentWords(line).some((x) => same(w, x));
  const [one, two] = [has(pair[1]), has(pair[2])];
  return one === two ? "" : one ? pair[2] : pair[1];
}

/** Verbos que solo dicen que se trabajó en algo. */
const PLAIN = /^(hice|hago|tuve|tengo|trabaj[eo]|use|uso|utilic|utiliz|particip|brind|di$|doy$|fui$|soy$|estuv|estoy|elabor|llev[eo]$|realic|realizo|ejecut|efectu|perform|work|use[ds]?$|handl|did$|do$|carried|complet|had$|have$|was$|served)/;

const share = (a: string, b: string) => {
  let n = 0;
  while (n < Math.min(a.length, b.length) && a[n] === b[n]) n++;
  return n >= 4 && n >= Math.min(a.length, b.length) - 3 ? true : a === b;
};

/** Donde una línea dice qué se hizo: lo primero de cada parte, y cualquier palabra con forma de verbo. «Hasta el cierre» no es «cerré». */
export function actions(lines: string): string[] {
  const heads = norm(lines).replace(/\([^)]*\)/g, " ").split(/[.;:,•\n]+|\s+(?:y|e|and|o)\s+/).flatMap((part) => part.replace(/^[\s*•·–—-]+/, "").split(/\s+/).slice(0, 1));
  const forms = lines.normalize("NFC").toLowerCase().split(/[^\p{L}]+/u).filter((w) => /(?:ando|iendo|yendo|ing|ed|aba|aban|ía|é|í|ar|er|ir|arlo|arlos|arla|arlas)$/u.test(w)).map(norm);
  // «Hago el control de…» es controlar.
  const done = [...norm(lines).matchAll(/\b(?:hago|hice|hacia|realizo|realice|llevo|lleve) (?:el |la |los |las )?([a-z]{5,})/g)].map((m) => m[1]);
  return [...new Set([...heads, ...forms, ...done])].filter((w) => w.length > 2 && !/^(con|por|para|del|los|las|una|the|and|for|with|que)$/.test(w));
}
const same = (a: string, b: string) => sameWord(a, b) || share(a, b) || (a.length <= 5 && a.length >= 4 && b.startsWith(a.slice(0, -1))) || SAME.some((c) => c.some((p) => a.startsWith(p)) && c.some((p) => b.startsWith(p)));

/** Lo que la persona dijo que hacía y el texto calló: «cobraba y cuadraba la caja» no es solo «hice el arqueo». */
export function lostActions(text: string, line: string): string[] {
  const said = norm(text).split(/[^a-z0-9]+/).filter((w) => w.length > 1);
  if (detectLanguage(line, 2) === "en") {
    // «Ran a survey and summarized the results»: las dos cosas se cuentan.
    return line.split(/[.;:,•()]+|\s+and\s+/).flatMap((part) => /^\s*([A-Za-z]{3,}ed|ran|built|wrote|led|kept|grew|sold|taught|won|held|made|own|run|write|lead|manage|handle|build|plan)\b/i.exec(part)?.[1] ?? [])
      .filter((v) => !PLAIN.test(norm(v)) && !said.some((w) => same(norm(v), w)));
  }
  // En presente también: «publico vacantes, entrevisto y aplico pruebas».
  const now = [...(joinedVerbs(line.normalize("NFC").trim()) ?? []), ...line.normalize("NFC").split(/[.;:,•()]+|\s+(?:y|e)\s+/u).flatMap((part) => {
    const w = /^\s*(\p{L}{4,}o)\s+(?!de\b|del\b)/iu.exec(`${part} `)?.[1];
    return w && toPast(`${w[0].toUpperCase()}${w.slice(1)} la`) !== `${w[0].toUpperCase()}${w.slice(1)} la` && isVerb(w) ? [w] : [];
  })].filter((v) => !PLAIN.test(norm(v)) && !said.some((w) => same(norm(v), w)));
  return [...now, ...line.normalize("NFC").split(/[.;:,•()]+|\s+(?:y|e|and)\s+/u).flatMap((part) => /^\s*(\p{L}{4,}(?:aba|ía|é|í))(?!\p{L})/iu.exec(part)?.[1] ?? []).filter((v) => !PLAIN.test(norm(v)) && !said.some((w) => same(norm(v), w)))];
}

const NOT_VERB = /^(?:el|la|los|las|un|una|unos|unas|en|entre|de|del|con|por|para|mi|mis|su|sus|casi|cada|le|les|me|se|the|a|an|my|in|on|at|for|with|some|about)$/;
/** «Python scripts to classify…», «Notes search tool: …»: una cosa hecha, contada sin verbo. Decir que la hizo no agrega nada. */
const MADE = /^[^a-z0-9]*(?:(?!(?:to|for|que|para|the|an?|our|el|la|los|las|mi) |[a-z]+(?:ed|ing) )[a-z0-9+#.]+ ){0,3}(?:scripts?|tool|app|bot|website|dashboards?|macros?|herramienta|aplicacion|buscador|pagina web|tableros?)\b(?! (?:de trabajo|support))/;
const MAKE = /^(?:built|build|developed|develop|created|create|wrote|write|cre[eo]|desarroll[eo]|constru\w+|program[eo]|escrib\w+|hice)$/;

/** El verbo que el CV no respalda, o null. Con otro idioma decide el verificador: aquí no se adivina. */
export function strangeVerb(text: string, lines: string): string | null {
  const [mine, theirs] = [detectLanguage(text, 1), detectLanguage(lines, 2)];
  if (mine && theirs && mine !== theirs) return null;
  const source = actions(lines);
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  // También los verbos unidos: «Atendí llamadas y resolví casos».
  const joined = [...text.matchAll(/(?:,| y| e) (\p{L}{3,}[éí])(?![\p{L}])/gu)].map((m) => m[1]);
  for (const raw of [first, ...joined]) {
    const verb = norm(raw);
    // «El recaudo subió…», «My score went…»: no empieza con un verbo, así que aquí no hay acción que comparar.
    if (raw === first && NOT_VERB.test(verb)) continue;
    if (raw === first && MAKE.test(verb) && lines.split("\n").some((l) => MADE.test(norm(l)))) continue;
    if (!verb || PLAIN.test(verb) || source.some((w) => same(verb, w))) continue;
    return raw;
  }
  return null;
}

/** Nombres que dicen otra cosa que la línea: retener no es renovar, compartir un informe con alguien no es rendirle cuentas, y «pasó de… a…» no dice quién lo logró. */
export function misnamed(text: string, line: string): string | null {
  const [t, l] = [norm(text), norm(line)];
  const found = (re: RegExp) => re.exec(t)?.[0] ?? null;
  if (/\b(?:renewal|renovacion)/.test(l) && !/\b(?:retention|retencion|retain|retuv|churn)/.test(l)) return found(/\b(?:retention|retencion|churn)\b/);
  if (/\bshared? .*\b(?:with|to)\b|\bsend\b|\bsent\b/.test(l) && !/\breport(?:ed|ing)? to\b/.test(l)) return found(/\breport(?:ed|ing)? to\b/);
  if (/\b(?:paso|pasaron|subio|subieron|bajo|bajaron) (?:de|del) |\bwent (?:from|up|down)\b/.test(l) && !/\b(?:hice|logre|aument|increment|hacer|creci|grew|increased|achieved|reduje|reduced|improved|mejore)/.test(l)) return found(/\b(?:hice crecer|llev[eo] (?:una|la) (?:cuenta|pagina) de|(?:took|raised|brought|pushed) (?:the |an )?\w+ (?:from|up)|logre|aumente|incremente|mejore|reduje|grew|increased|achieved|reduced|improved)\b/);
  // Digitar recibos no es llevar la contabilidad, y avisar que una póliza vence no es posventa.
  if (!/\b(?:book ?keep|account|contab|reconcil|concili|ledger|invoic|factur|causa|payable|receivable)/.test(l)) { const w = found(/\b(?:bookkeeping|contabilidad|accounting)\b/); if (w) return w; }
  if (!/\b(?:pos(?:t)? ?-?venta|after.?sales|garantia|reclamo|devoluci|satisfaccion|warranty|complaint)/.test(l)) { const w = found(/\b(?:post?venta|after.?sales)\b/); if (w) return w; }
  // Digitar facturas no es causarlas, y «algo raro» no es un incidente.
  if (!/\bcaus/.test(l)) { const w = found(/\bcaus(?:acion|ar|e|o|aba) (?:de )?(?:las )?facturas\b/); if (w) return w; }
  if (!/\b(?:incident|emergenc|accident|novedad|event)/.test(l)) { const w = found(/\b(?:incidentes?|incidents?)\b/); if (w) return w; }
  if (!/\binminente/.test(l)) { const w = found(/\binminentes?\b/); if (w) return w; }
  // Los pacientes no son internos, y los signos vitales se llaman así en todas partes.
  if (/\bpacientes?\b/.test(l) && !/\binternos?\b/.test(l)) { const w = found(/\binternos?\b/); if (w) return w; }
  if (/\bsignos vitales\b/.test(l)) { const w = found(/\bconstantes vitales\b/); if (w) return w; }
  // «Trabajé en un evento de 336 personas» fue uno, no «eventos».
  for (const [, one] of l.matchAll(/\bun[ao]? ([a-z]{4,})/g)) {
    const many = new RegExp(`\\b${one}${/[aeiou]$/.test(one) ? "s" : "es"}\\b`);
    if (!many.test(l)) { const w = found(many); if (w) return w; }
  }
  return null;
}

const AID = /\b(?:apoy|ayud|colabor|asist[ií]|help|assist|support)/;
/** «Ayudé al ingeniero a armar 3 tableros» no es «Armé 3 tableros»: quien ayudó lo sigue diciendo. */
export function lostHelp(text: string, lines: string[]): string | null {
  const t = contentWords(text);
  const line = lines.find((l) => {
    const own = norm(l).replace(/^[^a-z0-9]+/, "");
    if (!/^(?:apoy|ayud|colabor|asist[io]|helped|assisted|supported)/.test(own)) return false;
    const rest = contentWords(own.replace(/^\S+/, ""));
    return rest.length > 0 && rest.filter((w) => t.some((x) => sameWord(w, x))).length * 2 >= rest.length;
  });
  return line && !AID.test(norm(text)) ? line.trim() : null;
}

/** De «recepción, almacenamiento, alistamiento y despacho» se quedó uno por fuera, o «PostgreSQL» se volvió «bases de datos». */
export function lostItems(text: string, line: string): string[] {
  const t = contentWords(text);
  const kept = (part: string) => contentWords(part).some((w) => t.some((x) => sameWord(w, x) || (/^(?:recib|recep)/.test(w) && /^(?:recib|recep)/.test(x))));
  const lists = [...line.normalize("NFC").matchAll(/(?:\p{L}+(?: \p{L}+)?, )+\p{L}+(?: \p{L}+)? (?:y|e|and) \p{L}+/gu)].map((m) => m[0].split(/, | (?:y|e|and) /).filter((x) => contentWords(x).length));
  const out = lists.filter((l) => l.length >= 3 && l.filter(kept).length >= 2).flatMap((l) => l.filter((x) => !kept(x)));
  // Nombres de programas: «PostgreSQL», «Node.js», «SAP». En una línea toda en mayúsculas no se distinguen.
  const brands = line === line.toUpperCase() ? [] : line.match(/(?<![\p{L}\d])(?:\p{Lu}\p{Ll}+\p{Lu}[\p{L}\d]*|[A-Z][a-z]+\.js|\p{Lu}{3,7})(?![\p{L}\d])/gu) ?? [];
  return [...new Set([...out, ...brands.filter((b) => !norm(text).includes(norm(b)))])];
}

const VAGUE = /^(?:dia|dias|mes|meses|semana|ano|anos|turno|area|empresa|persona|personas|punto|parte|tipo|trabajo|medio|forma|nivel|day|days|week|month|year|years|team|company|area|type|people)$/;
/** «Clientes de un operador móvil» que queda en «clientes»: el sector, el producto o el lugar es muchas veces lo que decide. */
export function lostDetail(text: string, line: string): string[] {
  const kept = (w: string) => contentWords(text).some((x) => sameWord(w, x));
  const out: string[] = [];
  const phrase = /(\p{L}{4,})(?: \p{L}{4,})? (?:de|del|para|sobre|for|of|from|about) (?:(?:un|una|unos|unas|el|la|los|las|a|an|the|my|our|mi|mis) )?(\p{L}{4,}(?: \p{L}{5,})?)/giu;
  for (let m = phrase.exec(line); m; m = phrase.exec(line)) {
    phrase.lastIndex = m.index + m[1].length;
    const words = contentWords(m[2]).filter((w) => !VAGUE.test(w));
    if (!contentWords(m[1]).some(kept) || words.some(kept) || !words.length) continue;
    // «Pedidos de los clientes» se entiende sin decirlo; «clientes de un operador móvil», no.
    const whose = /^(?:clientes?|usuarios?|customers?|clients?|users?)\b/i.test(m[2]) ? / (?:de|del|of|from) (?:(?:un|una|el|la|los|las|a|an|the) )?(\p{L}{4,}(?: \p{L}{4,})?)/iu.exec(line.slice(m.index + m[0].length - m[2].length))?.[1] : m[2];
    if (whose && !contentWords(whose).some(kept)) out.push(whose === m[2] ? m[0].trim() : `clientes de ${whose}`);
  }
  // «…por turno en medicina interna»: el servicio o el área donde lo hizo.
  const where = / en (\p{Ll}{4,}(?: \p{Ll}{4,})?)\.?$/u.exec(line.trim());
  if (where && line.split(/\s+/).length > 5 && !contentWords(where[1]).some((w) => kept(w) || VAGUE.test(w))) out.push(where[0].trim());
  return [...new Set(out)];
}

/** «40 embarques mensuales» no es «seguimiento mensual a 40 embarques»: el ritmo es de la cifra, no de la tarea. */
export function movedPace(text: string, line: string): string {
  for (const m of norm(line).matchAll(/\b(\d[\d.,]*) (?:\p{L}+ ){1,2}((?:diari|semanal|mensual|anual|daily|weekly|monthly|yearly)\p{L}*)/gu)) {
    const root = m[2].slice(0, 5);
    const figure = m[1].replace(/[.,]+$/, "").replace(/[.]/g, "\\.");
    if (new RegExp(`\\b${root}\\p{L}* .*\\b${figure}\\b`, "u").test(norm(text)) && !new RegExp(`\\b${figure}\\b.*\\b${root}`, "u").test(norm(text))) return `Son «${m[0]}»: «${m[2]}» va con la cifra, no con la tarea.`;
  }
  return "";
}

/** «La app móvil de pagos» no son «mobile apps», y «5 grupos de 39 estudiantes» no son 39 estudiantes en total. */
export function rescaled(text: string, line: string): string {
  const one = /\b(?:la|el|una?|the|an?) (?:\p{L}+ )?(app|aplicaci[oó]n|application|plataforma|platform|p[aá]gina|website|tienda|store|sede|bodega|restaurante|planta|equipo|team|marca|brand|proyecto|project)(?!\p{L})/iu.exec(line)?.[1];
  if (one) {
    const root = norm(one).replace(/(?:cion|cation)$/, "");
    const many = new RegExp(`\\b(${root}\\p{L}*s)\\b`, "u").exec(norm(text))?.[1];
    if (many && !new RegExp(`\\b${many}\\b`).test(norm(line)) && !(root === "app" && /\bapp\b/.test(norm(text)))) return `«${many}» son varios y la línea habla de uno solo.`;
  }
  const each = /\b(\d+) (\p{L}+) (?:de|of) (\d+) (\p{L}+)/u.exec(norm(line));
  if (each && new RegExp(`\\b${each[1]}\\b`).test(text) && new RegExp(`\\b${each[3]}\\b`).test(text) && !new RegExp(`${each[1]} ${each[2].slice(0, 4)}\\p{L}* (?:\\p{L}+ ){0,2}(?:de|of|con|with|each|cada).{0,12}${each[3]}`, "u").test(norm(text))) return `Son «${each[0]}»: ${each[3]} en cada uno. Escríbelo igual.`;
  if (/\bmensajeria\b/.test(norm(text)) && !/\bmensajeri/.test(norm(line)) && /\bmensajes?\b/.test(norm(line))) return "«Mensajería» es otro oficio. Di «mensajes», como la línea.";
  return "";
}
