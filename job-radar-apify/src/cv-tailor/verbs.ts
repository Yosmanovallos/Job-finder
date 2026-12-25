import { sameWord } from "./evidence.js";
import { contentWords, detectLanguage, norm } from "./text.js";

// La acción es lo que más se infla en un CV: «atiendo» que pasa a «resuelvo»,
// «coordino» a «dirijo», «usado por 40 gerentes» a «permití a 40 gerentes». En
// vez de una regla por cada exageración, el verbo tiene que ser el de la
// persona, uno que diga lo mismo, o uno que no afirme nada.

/** Principios de palabra que cuentan la misma acción. Lo que no está aquí no se da por igual. */
const SAME = [
  "reduj reduz reduc baj disminu recort acort cut lower", "aument sub increment elev increas grew grow rais",
  "elabor prepar hice hago hacer redact escrib gener arm cre produj prepar", "registr document anot diligenci log record entr",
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
  "desplieg despleg desplieg deploy", "ajust optimiz tun adjust", "limpi un clean join", "resum sintetiz summar", "marc senal flag", "bana ban", "mezcl mix", "cubr cobert cover", "maneg run ran manag"
].map((c) => c.split(" "));

/** Verbos que solo dicen que se trabajó en algo. */
const PLAIN = /^(hice|hago|tuve|tengo|trabaj[eo]|use|uso|utilic|utiliz|particip|brind|di$|doy$|fui$|soy$|estuv|estoy|elabor|llev[eo]$|realic|realizo|efectu|perform|work|use[ds]?$|handl|did$|do$|carried|complet|had$|have$|was$|served)/;

const share = (a: string, b: string) => {
  let n = 0;
  while (n < Math.min(a.length, b.length) && a[n] === b[n]) n++;
  return n >= 4 && n >= Math.min(a.length, b.length) - 3 ? true : a === b;
};

/** El verbo que el CV no respalda, o null. Con otro idioma decide el verificador: aquí no se adivina. */
export function strangeVerb(text: string, lines: string): string | null {
  const [mine, theirs] = [detectLanguage(text, 1), detectLanguage(lines, 1)];
  if (mine && theirs && mine !== theirs) return null;
  const source = [...new Set([...norm(lines).split(/[^a-z0-9]+/).filter((w) => w.length > 1), ...contentWords(lines)])];
  const first = /^\p{L}+/u.exec(text)?.[0] ?? "";
  // También los verbos unidos: «Atendí llamadas y resolví casos».
  const joined = [...text.matchAll(/(?:,| y| e) (\p{L}{3,}[éí])(?![\p{L}])/gu)].map((m) => m[1]);
  for (const raw of [first, ...joined]) {
    const verb = norm(raw);
    if (!verb || PLAIN.test(verb) || source.some((w) => sameWord(verb, w) || share(verb, w) || (verb.length <= 5 && verb.length >= 4 && w.startsWith(verb.slice(0, -1))))) continue;
    if (SAME.some((c) => c.some((p) => verb.startsWith(p)) && source.some((w) => c.some((p) => w.startsWith(p))))) continue;
    return raw;
  }
  return null;
}
