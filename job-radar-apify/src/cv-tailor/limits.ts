import type { Issue } from "./checks.js";
import { sameWord } from "./evidence.js";
import { contentWords, norm, numbersIn } from "./text.js";

// Mentiras hechas solo con palabras del CV: ninguna palabra nueva las delata.
// Salieron del banco grande (scripts/cv-quality/bank-check.ts). Cada regla mira
// una sola línea citada; si duda, frena, y el texto se repara o vuelve al original.

const HELP = /\b(?:ayud\w+|(?<!\b(?:del?|el|al|como) )apoy\w+|colabor\w+|acompan\w+|particip\w+|asist\w+|contribu\w+|help\w*|assist\w*|support\w*|together|junto)\b/;
const HELPED = /^[^a-z]*(?:(?:le|les) )?(?:ayud(?:e|o|aba|ar|ando|amos)|apoy(?:e|o|aba|ar|ando)|colabor(?:e|o|aba|ar)|helped|help|assisted|assist(?:ing)?)\b/;
/** Lo que achica un dato: sin esa palabra, el dato crece. */
const SMALL = /\b([a-z]{4,}) (sencill[oa]s?|pequen[oa]s?|basic[oa]s?|menores|simples?)\b|\b(small|simple|basic|minor) ([a-z]{4,})\b/g;
const SMALLER = /\b(?:sencill|pequen|basic|menor|simpl|small|minor|algo|poco|nocion|little|some)/;

/**
 * «Lectura de planos» cuando la persona siempre dijo «planos sencillos»: el límite vuelve junto a la palabra.
 * Si en algún lado la nombró sin límite, no se toca.
 */
export function keepLimit(text: string, lines: string[]): string {
  let out = text;
  for (const m of lines.join("\n").matchAll(/(?<!\p{L})(\p{L}{4,}) ((?:sencill|pequeñ|básic|basic)[oa]s?)(?!\p{L})/giu)) {
    const [, noun, limit] = m;
    const alone = new RegExp(`(?<!\\p{L})${noun}(?!\\p{L})(?! \\(?(?:sencill|pequeñ|básic|basic))`, "giu");
    if (!lines.some((l) => l.search(alone) >= 0)) out = out.replace(alone, (w) => `${w} ${limit.toLowerCase()}`);
  }
  return out;
}

/** «Manejo Python y SQL» con «Some Python: scripts…» en el CV: del nombre dicho a medias no se presume. Si es lo único de la frase, se dice «algo de». */
export function withoutHalf(text: string, lines: string[]): string {
  let out = text;
  const half = [...lines.join("\n").matchAll(/(?<!\p{L})(?:some|a bit of|algo de|un poco de|nociones de) (\p{L}[\p{L}\d+#.]*)/giu)].map((m) => m[1].replace(/\.$/, "")).filter((x) => x.length > 1);
  for (const name of new Set(half.map((x) => x.toLowerCase()))) {
    const x = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const lone = new RegExp(`(?<!\\p{L})(?<!(?:algo de|un poco de|nociones de|some|a bit of) )${x}(?![\\p{L}\\d])`, "iu");
    // Solo donde se presenta como algo que maneja, no donde cuenta lo que hizo.
    out = out.split(/(?<=[.;]) /).map((s) => {
      // «Panadería básica» ya dice que es poco.
      if (!lone.test(s) || new RegExp(`${x} (?:básic|sencill)|basic ${x}`, "iu").test(s) || !/(?:^|[ ,;])(?:manejo|conocimientos en|experiencia en|work with|proficient in|skilled in|knowledge of|experience (?:in|with)) /iu.test(s)) return s;
      const less = s.replace(new RegExp(`(?<= )${x}(?:, | (?:y|e|and) )(?=\\p{L})`, "iu"), "");
      if (less !== s) return less;
      const last = s.replace(new RegExp(`, ([^,]+?),? (y|e|and) ${x}(?![\\p{L}\\d])`, "iu"), " $2 $1");
      if (last !== s) return last;
      const pair = s.replace(new RegExp(` (?:y|e|and) ${x}(?![\\p{L}\\d])`, "iu"), "");
      return pair !== s ? pair : s.replace(lone, (w) => `${/ (?:work|proficient|skilled|knowledge|experience) /i.test(` ${s}`) ? "some" : "algo de"} ${w}`);
    }).join(" ");
  }
  return out;
}

const ACTORS = [
  /\b(?:que|l[oa]s?) (?<verb>[a-z]{4,}(?:aba|ia|a|e)) (?:el|la|los|las|mi|un|una) (?<who>[a-z]{4,})\b/g,
  /\b(?:el|la|mi|un|una) (?<who>[a-z]{4,}) l[oa]s? (?<verb>[a-z]{4,}(?:aba|ia|a|e))\b/g,
  /\bthat (?:my |the |a )?(?<who>[a-z]{4,}) (?<verb>[a-z]{3,}ed)\b/g
];
/** Quién hizo qué, cuando no fue la persona. Se buscan también los que se cruzan: «la caja la cuadraba la administradora». */
function otherPeople(line: string): [string, string, string][] {
  const out: [string, string, string][] = [];
  for (const re of ACTORS) {
    re.lastIndex = 0;
    for (let m = re.exec(line); m; m = re.exec(line)) {
      out.push([m.groups!.verb, m.groups!.who, m[0]]);
      re.lastIndex = m.index + 1;
    }
  }
  return out;
}

/** «My manager edited», traducido: «que mi gerente editó» y «que editó mi jefe» sí dicen quién fue. */
const SAME_BOSS: Record<string, string> = { manager: "manager|gerente|jef[ea]", boss: "boss|jef[ea]", lead: "lead|lider|jef[ea]", teammate: "teammate|companer[oa]", colleague: "colleague|companer[oa]|colega", coworker: "coworker|companer[oa]", accountant: "accountant|contador[a]?" };
export function limitIssues(id: string, text: string, lines: string): Issue[] {
  const out: Issue[] = [];
  const add = (code: string, message: string) => out.push({ id, kind: "fact", code, message });
  const t = norm(text);
  const e = norm(lines);
  const own = norm(lines.split("\n")[0]);

  // «Ayudé a armar 3 tableros» no es «Armé 3 tableros».
  if (HELPED.test(own) && !HELP.test(t)) add("helped", "La línea dice que la persona ayudó. Conserva «Ayudé» o «Apoyé».");

  // Y al revés: «Vacuné niños» no es «Participé en la vacunación».
  if (/^[^a-z]*(?:participe|participo|participated)\b/.test(t) && !HELP.test(own)) add("understated", "La línea dice que la persona lo hizo. Usa su verbo, no «Participé».");

  // «La caja la cuadraba la administradora», «la declaración que hacía la contadora»: eso lo hizo otra persona.
  for (const [verb, who, said] of otherPeople(e)) {
    // Una forma en primera persona de ese verbo, sin nombrar a quien de verdad lo hizo.
    const mine = t.split(/[^a-z]+/).some((w) => w.length > 3 && /(?:e|i|o|ed)$/.test(w) && w.slice(0, 4) === verb.slice(0, 4) && !contentWords(own.replace(said, " ")).some((x) => sameWord(x, w)));
    if (mine && !new RegExp(`\\b(?:el|la|mi|my|the|by) (?:\\w+ )?(?:${SAME_BOSS[who] ?? who})`).test(t)) add("not_mine", `Eso lo hacía otra persona («${said}»). Quítalo o di quién.`);
  }

  // «Un evento» no son «eventos»; «una jornada» no son «jornadas».
  for (const m of e.matchAll(/\b(?:un|una|one) ([a-z]{4,})\b/g)) {
    const plural = new RegExp(`\\b${m[1].replace(/z$/, "")}(?:s|es|ces)\\b`);
    if (plural.test(t) && !plural.test(e)) add("plural", `La línea habla de uno solo («${m[0]}»). Dilo en singular.`);
  }

  // «Unas 30» no es «más de 30».
  const more = /\b(mas de|al menos|minimo|por lo menos|more than|over|at least) \$?\d/.exec(t);
  if (more && !new RegExp(`\\b(?:mas de|al menos|minimo|por lo menos|more than|over|at least|\\+)`).test(e) && !/\d\+/.test(e)) add("more_than", `La línea no dice «${more[1]}». Deja la cifra como está.`);

  // «… sin errores», «… sin faltantes»: un resultado que nadie escribió.
  const without = /\b(sin|without|zero|cero) ([a-z]{4,})/.exec(t);
  if (without && !/\b(?:sin|without|no|ningun\w*|zero|cero|nunca|never)\b/.test(e)) add("without", `«${without[0]}» no está en la línea. Quítalo.`);

  // «Siempre», «todos los clientes». «Todos los días» es una frecuencia y se mira aparte.
  const all = /\b(siempre|always|(?:tod[oa]s|all) (?:los |las |of )?(?:the )?(?!dias?\b|days?\b)[a-z]{4,})/.exec(t);
  if (all && !/\b(?:siempre|always|tod[oa]s?|all|every|cada|each)\b/.test(e)) add("all", `«${all[0]}» dice más que la línea. Quítalo.`);

  // «Planos sencillos» no son «planos».
  for (const m of e.matchAll(SMALL)) {
    const noun = m[1] ?? m[4];
    if (t.split(/[^a-z]+/).some((w) => sameWord(w, noun)) && !SMALLER.test(t)) add("smaller", `La línea dice «${m[0]}». Conserva ese matiz.`);
  }
  // «En promedio 28 al mes» no es «28 al mes».
  if (/\b(?:en promedio|on average)\b/.test(own) && numbersIn(t).some((n) => numbersIn(own).includes(n)) && !/\b(?:promedio|average|unos|unas|cerca|casi|alrededor|about|around|some)\b/.test(t)) add("average", "La línea dice que es un promedio. Dilo también.");

  // «Vendo pólizas de motos» no es «vendo motos»: se cayó la palabra que dice qué era.
  const thing = /^[^a-z]*[a-z]+ (?:(?:el|la|los|las|un|una|unos|unas|mis?) )?([a-z]{4,}) (?:de|para) ([a-z]{4,})\b/.exec(own);
  if (thing && !/(?:cion|sion|miento|aje|ura|ado|ada|ido|ida|tipos?|parte|equipos?|area|clases?|variedad|proceso|labores|tareas|servicios?)s?$/.test(thing[1]) && !t.split(/[^a-z]+/).some((w) => sameWord(w, thing[1])) && new RegExp(`^[^a-z]*[a-z]+ (?:(?:el|la|los|las|un|una|mis?) )?${thing[2]}\\b`).test(t)) add("object", `La línea dice «${thing[1]} de ${thing[2]}». Conserva «${thing[1]}».`);

  // «De 9 a 4» no es «de 4 a 9».
  for (const m of e.matchAll(/\b(?:de|del|from) (\d[\d.,]*) ?%? (?:a|al|to) (\d[\d.,]*)/g)) {
    const [x, y] = [m[1], m[2]].map((n) => n.replace(/[.,]$/, "").replace(/\./g, "\\."));
    if (x !== y && new RegExp(`\\b(?:de|del|from) ${y} ?%? (?:a|al|to) ${x}(?!\\d)`).test(t)) add("inverted", `La línea dice «${m[0]}», no al revés.`);
  }
  return out;
}
