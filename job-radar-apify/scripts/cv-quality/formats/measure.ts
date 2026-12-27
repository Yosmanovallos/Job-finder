import { readFileSync, readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseCvFile } from "../../../src/cv-studio/cv-file/cv-file-import.js";
import { CvFileError } from "../../../src/cv-studio/cv-file/cv-file-types.js";
import { readCv } from "../../../src/cv-tailor/source.js";

// Compara lo que lee la página con lo que dice cada CV inventado. Sin IA y sin red.
//   npx tsx scripts/cv-quality/formats/measure.ts CARPETA [--only texto] [--texts OTRA] [--detail] [--json]
// --texts: usa los .txt de otra herramienta (mismo nombre) en vez del lector de la página.

interface Job { title: string; company: string; dates: string; bullets: string[] }
interface Person {
  name: string; headline: string; city: string; phone: string; email: string; link: string; profile: string;
  h: Record<string, string>; jobs: Job[]; edu: { title: string; place: string; dates: string }[]; skills: string[]; langs: string[]; certs: string[];
}
type Kind = "headline" | "profile" | "job" | "company" | "dates" | "bullet" | "edu" | "list";
interface Fact { kind: Kind; text: string; job: number; section: string }

const here = dirname(fileURLToPath(import.meta.url));
export const PEOPLE = JSON.parse(readFileSync(join(here, "content.json"), "utf8")) as Record<string, Person>;

/** Sin espacios, mayúsculas ni signo de rayas: esos cambios no dañan la lectura. Las tildes sí cuentan. */
const squash = (s: string): string => s.toLowerCase().replace(/[\s\u00a0]+/g, "").replace(/[–—‐‑−]/g, "-").replace(/-+/g, "-");

function facts(p: Person): Fact[] {
  const f = (kind: Kind, text: string, section: string, job = -1): Fact => ({ kind, text, section, job });
  return [
    f("headline", p.headline, ""),
    f("profile", p.profile, "profile"),
    ...p.jobs.flatMap((j, i) => [f("job", j.title, "jobs", i), f("company", j.company, "jobs", i), f("dates", j.dates, "jobs", i), ...j.bullets.map((b) => f("bullet", b, "jobs", i))]),
    ...p.edu.map((e) => f("edu", e.title, "edu")),
    ...(["skills", "langs", "certs"] as const).flatMap((k) => p[k].map((x) => f("list", x, k)))
  ];
}

/** El CV como debería leerse: una idea por renglón. Es el control. */
export const ideal = (p: Person): string => [
  p.name, p.headline, `${p.city}, Colombia`, p.phone, p.email, p.link, p.h.profile, p.profile, p.h.jobs,
  ...p.jobs.flatMap((j) => [j.title, j.company, j.dates, ...j.bullets.map((b) => `• ${b}`)]), p.h.edu, ...p.edu.flatMap((e) => [e.title, e.place, e.dates]),
  ...(["skills", "langs", "certs"] as const).flatMap((k) => [p.h[k], ...p[k]])
].join("\n");

export interface Reading { lost: string[]; broken: string[]; joined: string[]; misplaced: string[]; repeated: string[]; contact: string[]; extra: string[] }

export function compare(text: string, p: Person): Reading {
  const cv = readCv(text);
  const r: Reading = { lost: [], broken: [], joined: [], misplaced: [], repeated: [], contact: [], extra: [] };
  if (squash(cv.name) !== squash(p.name)) r.contact.push(`nombre: «${cv.name}»`);
  if (cv.email !== p.email) r.contact.push(`correo: «${cv.email}»`);
  if (cv.phone.replace(/\D/g, "").slice(-10) !== p.phone.replace(/\D/g, "").slice(-10)) r.contact.push(`teléfono: «${cv.phone}»`);
  if (cv.city !== p.city) r.contact.push(`ciudad: «${cv.city}»`);
  if (!cv.links.some((l) => l.replace(/\/$/, "").endsWith(p.link))) r.contact.push(`enlace: «${cv.links.join(" ")}»`);

  let flat = "";
  const owner: number[] = [];
  cv.lines.forEach((l, i) => { for (const ch of squash(l.text)) { flat += ch; for (let n = 0; n < ch.length; n++) owner.push(i); } });
  const all = facts(p);
  const used = new Array<boolean>(flat.length).fill(false);
  const place = new Map<Fact, number>();
  // Lo largo primero: «Montacargas» también está dentro de otras frases.
  for (const f of [...all].sort((a, b) => b.text.length - a.text.length || Number(a.kind === "headline") - Number(b.kind === "headline"))) {
    const q = squash(f.text);
    const spots: number[] = [];
    for (let at = flat.indexOf(q); at >= 0; at = flat.indexOf(q, at + 1)) if (!used.slice(at, at + q.length).some(Boolean)) spots.push(at);
    // Un texto que se repite en el CV (dos «Universidad…») se empareja en orden.
    const same = all.filter((x) => x.text === f.text).length + p.edu.filter((e) => e.place === f.text).length;
    if (!spots.length) {
      const words = f.text.toLowerCase().split(/\s+/).filter((w) => w.length > 3);
      const got = words.filter((w) => flat.includes(squash(w))).length;
      (got >= words.length * 0.8 && f.kind !== "list" && words.length > 2 ? r.broken : r.lost).push(f.text);
      continue;
    }
    if (spots.length > same) r.repeated.push(f.text);
    // El titular puede ser igual al último cargo: el cargo es el de más abajo.
    const at = f.kind === "job" && f.text === p.headline ? spots[spots.length - 1] : spots[0];
    for (const s of spots.length > same ? spots : [at]) used.fill(true, s, s + q.length);
    place.set(f, at);
    if (owner[at] !== owner[at + q.length - 1]) r.broken.push(f.text);
  }

  const heads = Object.entries(p.h).filter(([k]) => k !== "contact").flatMap(([k, h]) => cv.lines.flatMap((l, i) => (squash(l.text) === squash(h) ? [{ k, at: owner.indexOf(i) }] : [])));
  const titles = all.filter((f) => f.kind === "job" && place.has(f)).map((f) => ({ job: f.job, at: place.get(f)! })).sort((a, b) => a.at - b.at);
  for (const f of all) {
    const at = place.get(f);
    if (at === undefined) continue;
    if (f.kind === "bullet") {
      const before = titles.filter((t) => t.at < at).pop();
      if (before?.job !== f.job) r.misplaced.push(`en otro trabajo: ${f.text}`);
      const line = cv.lines[owner[at]].text;
      if (squash(line).length > squash(f.text).length + 6 && all.some((x) => x !== f && x.text.length > 5 && squash(line).includes(squash(x.text)) && !f.text.includes(x.text))) r.joined.push(f.text);
    } else if (f.kind === "dates") {
      // Entre la fecha y su cargo no puede haber otro cargo ni tareas de otro trabajo.
      const own = titles.find((t) => t.job === f.job);
      if (own) {
        const [a, b] = own.at < at ? [own.at, at] : [at, own.at];
        const between = (x: Fact): boolean => place.get(x)! > a && place.get(x)! < b;
        if (all.some((x) => (x.kind === "job" || x.kind === "bullet") && x.job !== f.job && between(x))) r.misplaced.push(`fecha lejos de su cargo: ${f.text}`);
      }
    }
    if (f.section && f.kind !== "company" && f.kind !== "dates") {
      const under = heads.filter((h) => h.at < at).sort((a, b) => a.at - b.at).pop();
      if (under && under.k !== f.section) r.misplaced.push(`bajo «${p.h[under.k]}»: ${f.text}`);
    }
  }
  for (const [k, h] of Object.entries(p.h)) if (k !== "contact" && !heads.some((x) => x.k === k)) r.lost.push(`título de sección: ${h}`);

  const known = [...all.map((f) => f.text), ...Object.values(p.h), p.name, p.city, "Colombia", ...p.edu.flatMap((e) => [e.place, e.dates])].map(squash);
  cv.lines.forEach((l) => { const q = squash(l.text); if (/\p{L}{2}|\d/u.test(q) && !known.some((k) => q.includes(k) || (q.length > 5 && k.includes(q)))) r.extra.push(l.text.slice(0, 70)); });
  return r;
}

const problems = (r: Reading): number => r.lost.length + r.broken.length + r.joined.length + r.misplaced.length + r.repeated.length + r.contact.length;

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const opt = (n: string): string | undefined => (args.includes(n) ? args[args.indexOf(n) + 1] : undefined);
  const [dir, only, texts] = [args[0], opt("--only") ?? "", opt("--texts")];
  if (args.includes("--detail")) for (const [who, p] of Object.entries(PEOPLE)) console.log(`control ${who}:`, JSON.stringify(compare(ideal(p), p)));
  const out: Record<string, unknown> = {};
  let clean = 0, refused = 0, total = 0;
  console.log("archivo".padEnd(52), "perd part unid lugar repe cont sobra");
  for (const file of readdirSync(dir).filter((f) => f.includes(only)).sort()) {
    const who = Object.keys(PEOPLE).find((k) => file.replace(/\.\w+$/, "").endsWith(k));
    if (!who) continue;
    total++;
    try {
      const text = texts ? readFileSync(join(texts, `${file}.txt`), "utf8") : (await parseCvFile(readFileSync(join(dir, file)), { firstPages: true })).text;
      const r = compare(text, PEOPLE[who]);
      out[file] = r;
      if (!problems(r)) clean++;
      console.log(file.padEnd(52), [r.lost, r.broken, r.joined, r.misplaced, r.repeated, r.contact, r.extra].map((x) => String(x.length || "·").padStart(4)).join(" "));
      if (args.includes("--detail")) for (const [k, v] of Object.entries(r)) if (v.length) console.log(`    ${k}: ${(v as string[]).join(" / ")}`);
    } catch (error) {
      refused++;
      const code = error instanceof CvFileError ? error.code : `error: ${(error as Error).message.slice(0, 60)}`;
      out[file] = code;
      console.log(file.padEnd(52), `no lo abre (${code})`);
    }
  }
  console.log(`\n${total} archivos: ${clean} leídos sin fallos, ${total - clean - refused} con fallos, ${refused} no abiertos`);
  if (args.includes("--json")) console.log(JSON.stringify(out));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) void main();
