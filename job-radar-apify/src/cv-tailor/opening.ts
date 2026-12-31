import { readCv } from "./source.js";
import { norm } from "./text.js";

const HEADING = /^(?:mi )?(?:perfil|sobre mi|about(?: me)?|resumen|objetivo|e[xs]peri?encia|estudios?|formacion|educacion|habilidades|conocimientos|datos|trabajos?|hoja de vida|summary|profile|objective|experience|education|skills)\b.{0,24}$/;
/** Datos sueltos del encabezado: ni saludan ni cuentan nada. */
const LABELLED = /^(?:ciudad|city|direccion|lugar|location)\b/;

/** Lo primero que decía el CV original, para ponerlo junto a lo primero que dice el nuevo. Sin datos personales. */
export function openingOf(original: string): string {
  const { lines, city } = readCv(original);
  const said = lines.map((l) => l.text).filter((t) => !HEADING.test(norm(t).replace(/:$/, "")) && !LABELLED.test(norm(t)) && !(city && t.length < 32 && norm(t).startsWith(norm(city))));
  // «honesta», «puntual»: pedazos de una misma frase se vuelven a unir con coma.
  const words = said.slice(0, 5).reduce((all, t) => (all ? `${all.replace(/[.,;:]$/, "")}${/^\p{Ll}/u.test(t) ? "," : "."} ${t}` : t), "").split(/\s+/);
  return words.length > 26 ? `${words.slice(0, 26).join(" ").replace(/[.,;:]$/, "")}…` : words.join(" ");
}
