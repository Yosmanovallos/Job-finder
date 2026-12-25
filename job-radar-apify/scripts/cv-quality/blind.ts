import { detectLanguage } from "../../src/cv-tailor/text.js";

/** Mismo aspecto para los dos, sin tocar lo que dicen: que los títulos, las fechas o las mayúsculas no digan cuál es cuál. */
const SECTIONS: [RegExp, string][] = [
  [/^(perfil( profesional| laboral)?|resumen( profesional)?|sobre mi|acerca de mi|summary|profile|about( me)?|professional summary|experiencia clave para el cargo|relevant experience for this role)$/, ""],
  [/^(experiencia( laboral| profesional)?|esperiencia( laboral)?|trayectoria( profesional)?|trabajos|(work |professional )?experience|employment history)$/, "[Experiencia]"],
  [/^(educacion|estudios?|formacion( academica)?|education)$/, "[Estudios]"],
  [/^(cursos( y certificaciones)?|certificaciones|certifications?|courses|courses and certifications|licencias y cursos)$/, "[Cursos, licencias y certificados]"],
  [/^(habilidades|conocimientos|herramientas|skills|tools|competencias|software|sistemas|stack)$/, "[Habilidades]"],
  [/^(idiomas?|languages?)$/, "[Idiomas]"],
  [/^(informacion adicional|otros( datos)?|additional information|other)$/, "[Otros]"]
];
const MONTH = "ene(?:ro)?|jan(?:uary)?|feb(?:rero|ruary)?|mar(?:zo|ch)?|abr(?:il)?|apr(?:il)?|mayo?|jun(?:io|e)?|jul(?:io|y)?|ago(?:sto)?|aug(?:ust)?|sep(?:t|tiembre|tember)?|oct(?:ubre|ober)?|nov(?:iembre|ember)?|dic(?:iembre)?|dec(?:ember)?";
const ORDER = ["ene|jan", "feb", "mar", "abr|apr", "may", "jun", "jul", "ago|aug", "sep", "oct", "nov", "dic|dec"].map((m) => new RegExp(`^(?:${m})`, "i"));
const same = (text: string) =>
  text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•·▪–]|\d+[.)])\s+/, "- ").replace(/\s+/g, " ").trim()).flatMap((l) => {
    const bare = l.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[:.\s]+$/, "");
    const title = SECTIONS.find(([re]) => re.test(bare));
    if (title) return title[1] ? [title[1]] : [];
    const letters = l.replace(/[^\p{L}]/gu, "");
    const calm = letters.length > 6 && letters === letters.toUpperCase() ? l.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()) : l;
    return [calm
      .replace(new RegExp(`\\b(${MONTH})\\b\\.?( ?(?:[-–—]|a|to) ?(?:${MONTH})\\b\\.?(?: de)? ((?:19|20)\\d\\d))`, "gi"), "$1 $3$2")
      .replace(new RegExp(`(?<!\\d de )\\b(${MONTH})\\b\\.?(?: de| del)?[ /-]((?:19|20)\\d\\d)`, "gi"), (_, m: string, y: string) => `${String(ORDER.findIndex((re) => re.test(m)) + 1).padStart(2, "0")}/${y}`)
      .replace(/\b(\d{1,2})[/-]((?:19|20)\d\d)\b/g, (_, m: string, y: string) => `${m.padStart(2, "0")}/${y}`)
      .replace(/(\d{4}) ?(?:[-–—]|a|al|to|hasta) ?(?=\d\d\/|\d{4}|(?:actualidad|actual|presente|present|la fecha|hoy)(?!\p{L}))/giu, "$1 - ")
      .replace(/(\d{4}) - (?:actualidad|actual|presente|present|la fecha|hoy)(?!\p{L})/giu, "$1 - actual")
      .replace(/\s*[|·—–]\s*/g, " | ")];
  }).filter(Boolean).join("\n");

/** Los títulos van en el idioma del CV: «Experiencia» encima de un texto en inglés parecía un descuido suyo. */
const TITLES: Record<string, string> = { "[Experiencia]": "[Experience]", "[Estudios]": "[Education]", "[Cursos, licencias y certificados]": "[Courses, licences and certificates]", "[Habilidades]": "[Skills]", "[Idiomas]": "[Languages]", "[Otros]": "[Other]" };
/** Mayúscula al comenzar un renglón, un nombre o una habilidad: en minúsculas solo estaba el original. */
const started = (text: string) => text.split("\n").map((l, i, all) => {
  const up = (t: string) => t.replace(/^\p{Ll}/u, (c) => (/^\S*[@/]/.test(t) ? c : c.toUpperCase())).replace(/^- \p{Ll}/u, (c) => c.toUpperCase());
  if (i === 0 && l === l.toLowerCase() && !/[\d@:]/.test(l)) return l.replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase());
  return all[i - 1] === "[Habilidades]" ? l.split(", ").map(up).join(", ") : l.split(" | ").map(up).join(" | ");
}).join("\n");
export const even = (text: string) => started(leveled(text)).split("\n").map((l) => (detectLanguage(text, 8) === "en" ? (TITLES[l] ?? l) : l)).join("\n");
const leveled = (text: string) => (detectLanguage(text, 8) === "en" ? same(text).split("\n").map((l) => l.replace(/(\d{4}) - actual(?= \||$)/, "$1 - present")).join("\n") : same(text));
