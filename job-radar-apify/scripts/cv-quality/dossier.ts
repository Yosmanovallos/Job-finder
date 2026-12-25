/**
 * Deja una corrida lista para que la revise alguien que no conoce el motor.
 *   npx tsx scripts/cv-quality/dossier.ts --split held --final --variant X
 * verdad/ID.md: vacante, CV original con sus líneas numeradas y todo lo que se le muestra a la persona.
 * a-ciegas/ID.md: la vacante y dos CV sin decir cuál es el original. clave.json lo dice; no se abre antes de votar.
 */
import { randomInt } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainText } from "../../src/cv-tailor/export.js";
import { arg, OUT_DIR, pairsOf } from "./common.js";

const split = arg("split", "dev");
const variant = arg("variant").replace(/[^a-z0-9.-]+/gi, "_");
const from = join(OUT_DIR, "runs", split, variant);
const to = join(OUT_DIR, "revision", split, variant);
if (existsSync(join(to, "clave.json"))) throw new Error(`Ya existe ${to}: repetirlo cambiaría el orden a ciegas.`);
for (const dir of ["verdad", "a-ciegas"]) mkdirSync(join(to, dir), { recursive: true });

/** Mismo aspecto para los dos, sin tocar lo que dicen: que los títulos, las fechas o las mayúsculas no digan cuál es cuál. */
const SECTIONS: [RegExp, string][] = [
  [/^(perfil( profesional| laboral)?|resumen( profesional)?|sobre mi|acerca de mi|summary|profile|about( me)?|professional summary|experiencia clave para el cargo|relevant experience for this role)$/, ""],
  [/^(experiencia( laboral| profesional)?|esperiencia( laboral)?|trayectoria( profesional)?|trabajos|(work |professional )?experience|employment history)$/, "[Experiencia]"],
  [/^(educacion|estudios?|formacion( academica)?|education)$/, "[Estudios]"],
  [/^(cursos( y certificaciones)?|certificaciones|certifications?|courses|courses and certifications|licencias y cursos)$/, "[Cursos]"],
  [/^(habilidades|conocimientos|herramientas|skills|tools|competencias|software|sistemas|stack)$/, "[Habilidades]"],
  [/^(idiomas?|languages?)$/, "[Idiomas]"],
  [/^(informacion adicional|otros( datos)?|additional information|other)$/, "[Otros]"]
];
const MONTH = "ene(?:ro)?|jan(?:uary)?|feb(?:rero|ruary)?|mar(?:zo|ch)?|abr(?:il)?|apr(?:il)?|mayo?|jun(?:io|e)?|jul(?:io|y)?|ago(?:sto)?|aug(?:ust)?|sep(?:t|tiembre|tember)?|oct(?:ubre|ober)?|nov(?:iembre|ember)?|dic(?:iembre)?|dec(?:ember)?";
const ORDER = ["ene|jan", "feb", "mar", "abr|apr", "may", "jun", "jul", "ago|aug", "sep", "oct", "nov", "dic|dec"].map((m) => new RegExp(`^(?:${m})`, "i"));
const even = (text: string) =>
  text.split(/\r?\n/).map((l) => l.replace(/^\s*(?:[-*•·▪–]|\d+[.)])\s+/, "- ").replace(/\s+/g, " ").trim()).flatMap((l) => {
    const bare = l.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[:.\s]+$/, "");
    const title = SECTIONS.find(([re]) => re.test(bare));
    if (title) return title[1] ? [title[1]] : [];
    const letters = l.replace(/[^\p{L}]/gu, "");
    const calm = letters.length > 6 && letters === letters.toUpperCase() ? l.toLowerCase().replace(/(^|\s)\p{L}/gu, (c) => c.toUpperCase()) : l;
    return [calm
      .replace(new RegExp(`\\b(${MONTH})\\b\\.?( ?(?:[-–—]|a|to) ?(?:${MONTH})\\b\\.?(?: de)? ((?:19|20)\\d\\d))`, "gi"), "$1 $3$2")
      .replace(new RegExp(`\\b(${MONTH})\\b\\.?(?: de| del)?[ /-]((?:19|20)\\d\\d)`, "gi"), (_, m: string, y: string) => `${String(ORDER.findIndex((re) => re.test(m)) + 1).padStart(2, "0")}/${y}`)
      .replace(/\b(\d{1,2})[/-]((?:19|20)\d\d)\b/g, (_, m: string, y: string) => `${m.padStart(2, "0")}/${y}`)
      .replace(/(\d{4}) ?(?:[-–—]|a|al|to|hasta) ?(?=\d\d\/|\d{4}|actual|presente?|la fecha|hoy)/gi, "$1 - ")
      .replace(/- (?:actualidad|actual|presente|present|la fecha|hoy)\b/gi, "- actual")
      .replace(/\s*[|·—–]\s*/g, " | ").replace(/\.$/, "")];
  }).filter(Boolean).join("\n");
const list = (items: string[]) => (items.length ? items.map((i) => `- ${i}`).join("\n") : "- (nada)");
const key: Record<string, { original: number; adaptado: number }> = {};
const failed: string[] = [];

for (const pair of pairsOf(split)) {
  const file = join(from, `${pair.id}.json`);
  const r = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : { error: "no se corrió" };
  const job = `## Vacante\n\n${pair.job.title}\n\n${pair.job.text}`;
  if (!r.cv) {
    failed.push(pair.id);
    writeFileSync(join(to, "verdad", `${pair.id}.md`), `# ${pair.id}\n\nNo se entregó CV: ${r.error}\n`);
    continue;
  }
  const numbered = pair.cv.split(/\r?\n/).map((l, i) => `${String(i + 1).padStart(3)}  ${l}`).join("\n");
  writeFileSync(
    join(to, "verdad", `${pair.id}.md`),
    `# ${pair.id}\n\n${job}\n\n## CV original (líneas numeradas)\n\n${numbered}\n\n## CV entregado\n\n${plainText(r.cv)}\n\n## Lo demás que lee la persona\n\nEncaje: ${r.fit}. ${r.fitReason}\n\nYa lo cumple:\n${list(r.covered.map((c: { term: string; quote: string }) => `${c.term}: «${c.quote}»`))}\n\nLo que pide la vacante y su CV no dice:\n${list(r.missing.map((m: { term: string }) => m.term))}\n\nTiene algo cercano:\n${list(r.near.map((n: { term: string; quote: string; note?: string }) => `${n.term}: «${n.quote}»${n.note ? ` (${n.note})` : ""}`))}\n\nPara confirmar:\n${list(r.confirm)}\n\nQuedó fuera:\n${list(r.leftOut)}\n\nDatos personales y referencias que no se envían a la IA ni van en el CV:\n${list(r.removedFromCv)}\n`
  );
  const original = randomInt(2) + 1;
  key[pair.id] = { original, adaptado: 3 - original };
  const [one, two] = original === 1 ? [pair.cv, plainText(r.cv)] : [plainText(r.cv), pair.cv];
  writeFileSync(join(to, "a-ciegas", `${pair.id}.md`), `# ${pair.id}\n\n${job}\n\n## CV 1\n\n${even(one)}\n\n## CV 2\n\n${even(two)}\n`);
}
writeFileSync(join(to, "clave.json"), JSON.stringify(key, null, 2));
console.log(`${Object.keys(key).length} casos en ${to}${failed.length ? `. Sin CV: ${failed.join(", ")}` : ""}`);
