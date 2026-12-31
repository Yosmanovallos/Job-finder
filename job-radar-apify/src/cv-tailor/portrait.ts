import { contentWords, norm } from "./text.js";
import type { Lang } from "./schema.js";
import type { SourceLine } from "./source.js";

// El perfil corto dice lo que las tareas de abajo no dicen: el recorrido completo y,
// si la persona viene de otro oficio, lo que ya hizo y le sirve en cualquiera.

const list = (items: string[], lang: Lang): string => {
  if (items.length < 2) return items[0] ?? "";
  const last = items[items.length - 1];
  return `${items.slice(0, -1).join(", ")} ${lang === "en" ? "and" : /^h?i(?!e)/i.test(norm(last)) ? "e" : "y"} ${last}`;
};
const ENGLISH = /\b(?:developer|manager|engineer|analyst|agent|assistant|designer|owner|tester|scrum|product|sales|support|specialist|officer|lead)\b/;
/** «Guarda de seguridad» y «Asesora Comercial» van en minúscula en medio de la frase; «QA Engineer» no. */
const inside = (role: string, lang: Lang): string => (lang === "en" || ENGLISH.test(norm(role)) ? role : role.replace(/(?<!\p{L})\p{Lu}\p{Ll}+(?!\p{L})/gu, (w) => w.toLowerCase()));
const article = (role: string) => `${/^[aeiou]/i.test(role) ? "an" : "a"} ${role}`;

export interface Trade { role: string; time: string; months: number; head: number[] }

/** Lo que un trabajo deja para otro oficio. Cada nombre necesita una línea que lo cuente; un nombre no sube de nivel lo que la línea dice. */
const CARRIED: [said: RegExp, es: string, en: string][] = [
  // Dar una charla de bienvenida no es enseñar, y a quien «le enseñaron» no enseñó.
  [/(?<!\b(?:me|nos|se) )\b(?:ensen|capacit)(?:e|o|a|aba|amos|abamos|ando) (?:.* )?(?:a|nuev\w+)\b|(?<!\b(?:was|were|been|got|be|is|am) )\btrain(?:ed)? .*\b(?:new|agents?|staff)\b|\bdict\w+ .*\b(?:grupos?|octavo|noveno|clases)\b/, "enseñanza a otras personas", "teaching other people"],
  [/\b(?:atend|atiend|escuch|llam|llev|busc|respond|contest|vend|visit|answer|call|talk|help|work|deal)\w* .*\b(?:clientes?|customers?|clients?)\b/, "trato con clientes", "work with clients"],
  // Digitar historias o archivar papeles de pacientes no es tratar con ellos.
  [/\b(?:atend|atiend|cuid|acompan|ban|curac|tom|control|administr|aplic|vacun|traslad|recib|llam|assist|car|help|bath|visit)\w* .*\b(?:pacientes?|patients?)\b/, "trato con pacientes", "work with patients"],
  // Compartir o enviar un informe no dice quién lo escribió.
  [/\b(?:escrib|redact|elabor|hac|hag|hic|prepar|wrote|write|prepared?)\w* .*\b(?:informes?|reportes?|resumen|reports?)\b/, "redacción de informes", "report writing"],
  [/\b(?:cobr|recib|recaud)\w+ .*\b(?:efectivo|plata|dinero|datafono)\b/, "cobros", "taking payments"],
  [/\bcon otr[oa]s \d+\b|\bcon \d+ (?:companer|obrer)/, "trabajo en equipo", "teamwork"]
];
const HELPED = /^\W*(?:le )?(?:apoy|ayud|colabor|asist[io]|observ|helped|assisted|supported|shadowed)/;

export function carried(lines: SourceLine[], posting: string, lang: Lang): { text: string; src: number[] } | null {
  const asked = norm(posting);
  const found = CARRIED.flatMap(([said, es, en], i) => {
    const at = lines.find((l) => said.test(norm(l.text)) && !HELPED.test(norm(l.text)));
    const name = lang === "es" ? es : en;
    return at ? [{ name, at: at.id, i, near: contentWords(name).some((w) => asked.includes(w)) }] : [];
  }).sort((a, b) => Number(b.near) - Number(a.near) || a.i - b.i).slice(0, 3);
  // Una sola cosa no alcanza para presentar a nadie.
  if (found.length < 2) return null;
  // «Trato con clientes y trato con pacientes» se dice una vez.
  const names = list(found.map((x) => x.name), lang).replace(/(trato con|work with) (clientes|clients),? (y|and) \1 /, "$1 $2 $3 ").replace(/(trato con|work with) (clientes|clients), \1 (pacientes|patients)/, (_, by: string, a: string, b: string) => `${by} ${a} ${lang === "es" ? "y" : "and"} ${b}`);
  return { text: lang === "es" ? `Experiencia en ${names}` : `Experience in ${names}`, src: [...new Set(found.map((x) => x.at))] };
}

/** «Mesera con 6 años de experiencia» + lo que hizo antes, si fueron dos años o más. */
export function journey(opening: string, others: Trade[], lang: Lang): string {
  const base = opening.replace(/\.$/, "");
  const before = others.find((t) => t.months >= 24);
  if (!before || !/(?:de experiencia|of experience)$/.test(base)) return opening;
  return `${base}; ${lang === "es" ? "antes," : "before that,"} ${before.time} ${lang === "es" ? `como ${inside(before.role, lang).replace(/,? y (?:promovid|ascendid)[oa] a /u, " y luego ")}` : `as ${article(before.role)}`}`;
}
