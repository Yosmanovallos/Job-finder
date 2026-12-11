// Staggered /guias release (adsense-readiness F3, owner decision 2026-11-14):
// 4 guides on the go-live day, then 2 every 7 days. Sets `publicada` and
// `actualizada` in content/guias/*.md for approved guides only. The server
// shows each guide from its date on (America/Bogota), so later dates need no
// redeploy. Run it on release day, with the real deploy date.
//
//   npx tsx scripts/schedule-guides.ts --start 2026-11-20            # dry run
//   npx tsx scripts/schedule-guides.ts --start 2026-11-20 --write    # edits files
//
// Second wave (F7, owner decision 2026-12-11): the twelve F7 guides go out
// 4 a week, from the day the first approved batch ships.
//
//   npx tsx scripts/schedule-guides.ts --wave f7 --start AAAA-MM-DD [--write]
import fs from "node:fs";
import path from "node:path";
import { GUIDES_CONTENT_DIR } from "../src/server/guides-store.js";
import { colombiaToday, isOwnerApproved, parseGuide } from "../src/lib/guides.js";

// Most time-sensitive and most searched first (f3-temas-propuestos.md).
export const RELEASE_ORDER = [
  "trabajo-de-temporada",
  "trabajo-sin-experiencia",
  "trabajo-remoto-colombia",
  "agencia-publica-de-empleo-sena",
  "medio-tiempo-fines-de-semana-por-dias",
  "ofertas-de-empleo-falsas",
  "prestaciones-sociales",
  "tipos-de-contrato-de-trabajo",
  "periodo-de-prueba",
  "liquidacion-del-contrato",
  "como-hacer-una-hoja-de-vida",
  "entrevista-de-trabajo"
];
export const FIRST_DAY_COUNT = 4;
export const PER_WEEK = 2;

// F7: seasonal and most searched first (f7-investigacion briefs).
export const F7_RELEASE_ORDER = [
  "horas-extra-y-recargos",
  "cesantias",
  "auxiliar-administrativo",
  "despido-sin-justa-causa",
  "descuentos-de-nomina",
  "salario-minimo-2027",
  "como-renunciar-a-un-trabajo",
  "contrato-de-aprendizaje-sena",
  "auxiliar-de-enfermeria",
  "trabajar-en-colombia-siendo-venezolano",
  "buscar-empleo-en-venezuela",
  "derechos-laborales-venezuela"
];
export const F7_PER_WEEK = 4;

/** F7 dates: `perWeek` guides on each 7-day step from `start`. */
export function weeklyDates(start: string, count: number, perWeek: number): string[] {
  const base = new Date(`${start}T12:00:00Z`);
  return Array.from({ length: count }, (_, index) => new Date(base.getTime() + Math.floor(index / perWeek) * 7 * 86_400_000).toISOString().slice(0, 10));
}

export function releaseDates(start: string, count: number): string[] {
  const dates: string[] = [];
  const base = new Date(`${start}T12:00:00Z`);
  for (let index = 0; index < count; index++) {
    const week = index < FIRST_DAY_COUNT ? 0 : 1 + Math.floor((index - FIRST_DAY_COUNT) / PER_WEEK);
    const day = new Date(base.getTime() + week * 7 * 86_400_000);
    dates.push(day.toISOString().slice(0, 10));
  }
  return dates;
}

function main(): void {
  const args = process.argv.slice(2);
  const start = args[args.indexOf("--start") + 1];
  const write = args.includes("--write");
  if (!args.includes("--start") || !start || !/^\d{4}-\d{2}-\d{2}$/.test(start)) {
    console.error("Uso: npx tsx scripts/schedule-guides.ts --start AAAA-MM-DD [--write]");
    process.exit(1);
  }
  if (start < colombiaToday()) {
    console.error(`--start ${start} es anterior a hoy en Colombia (${colombiaToday()}): no se publican fechas pasadas.`);
    process.exit(1);
  }
  const f7 = args.includes("--wave") && args[args.indexOf("--wave") + 1] === "f7";
  const order = f7 ? F7_RELEASE_ORDER : RELEASE_ORDER;
  const dates = f7 ? weeklyDates(start, order.length, F7_PER_WEEK) : releaseDates(start, order.length);
  let skipped = 0;
  for (const [index, slug] of order.entries()) {
    const file = path.join(GUIDES_CONTENT_DIR, `${slug}.md`);
    if (!fs.existsSync(file)) {
      console.log(`- ${slug}: todavía no existe, se omite`);
      skipped++;
      continue;
    }
    const source = fs.readFileSync(file, "utf-8");
    const guide = parseGuide(`${slug}.md`, source);
    if (!isOwnerApproved(guide.meta)) {
      console.log(`- ${slug}: sin aprobación del propietario, se omite`);
      skipped++;
      continue;
    }
    if (f7 && guide.meta.publicada) {
      // Batches are approved one after another: never move a date already set.
      console.log(`= ${slug}: ya programada para ${guide.meta.publicada}, no se toca`);
      skipped++;
      continue;
    }
    // F7: a guide that is missing, unapproved or already scheduled does not
    // hold a slot; the next approved one takes it.
    const date = dates[f7 ? index - skipped : index]!;
    console.log(`${date}  ${slug}`);
    if (write) {
      const next = source
        .replace(/^publicada:.*$/m, `publicada: ${date}`)
        .replace(/^actualizada:.*$/m, `actualizada: ${date}`);
      fs.writeFileSync(file, next);
    }
  }
  console.log(write ? "Fechas escritas." : "Simulación: no se cambió ningún archivo (usa --write).");
}

if (process.argv[1] && path.resolve(process.argv[1]).endsWith("schedule-guides.ts")) main();
