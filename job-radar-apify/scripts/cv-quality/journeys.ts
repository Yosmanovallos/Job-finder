/**
 * El recorrido completo, muchas veces seguidas, en celular y escritorio, con
 * lo que le pasa a la gente: internet que se va, archivos dañados y páginas
 * recargadas. Usa la vista previa local (base desechable y datos inventados).
 *
 *   npx tsx scripts/cv-quality/journeys.ts --url http://127.0.0.1:PUERTO --rounds 20 [--parallel 4] [--job archivo.txt --cv archivo.txt]
 *
 * No comprueba la calidad del CV: con la vista previa normal, la IA es de mentira.
 */
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { createRequire } from "node:module";
import type * as Playwright from "playwright";
import type { Browser, BrowserContextOptions, Page } from "playwright";
import { makeDocx } from "../../tests/fixtures/cv-files.js";
import { DEV_PAIRS } from "../../tests/fixtures/cv-quality/index.js";
import { extractDocxText } from "../../src/cv-studio/cv-file/cv-docx.js";
import { extractPdfText } from "../../src/cv-studio/cv-file/cv-pdf.js";
import { arg, OUT_DIR } from "./common.js";

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE ?? "playwright") as typeof Playwright;
const url = arg("url");
assert.match(url, /^http:\/\/127\.0\.0\.1:\d+$/, "solo contra la vista previa local");
const rounds = Number(arg("rounds", "20"));
const parallel = Number(arg("parallel", "4"));
const { job, cv } = DEV_PAIRS.find((p) => p.id === "D01")!;
const jobText = `${job.title}\n${job.company}\n${job.text}`;
const DEVICES: Record<string, BrowserContextOptions> = {
  celular: { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 },
  escritorio: { viewport: { width: 1440, height: 900 } }
};
const CASES = ["normal", "archivo dañado", "recarga a mitad", "se va internet", "falla al empezar"] as const;
const file = (name: string, buffer: Buffer) => ({ name, mimeType: "application/octet-stream", buffer });

async function walk(page: Page, what: (typeof CASES)[number]): Promise<number> {
  await page.goto(`${url}/adaptar-cv`);
  await page.getByRole("button", { name: "Pegar el texto de la vacante" }).click();
  await page.locator("#cvs-link").fill(jobText);
  const picker = page.locator("#cvs-file");
  if (what === "archivo dañado") {
    await picker.setInputFiles(file("cv.pdf", Buffer.from("%PDF-1.7\nesto no es un pdf de verdad")));
    await page.getByRole("alert").waitFor();
    await picker.setInputFiles(file("cv.zip", Buffer.from("cualquier cosa")));
    await page.getByRole("alert").waitFor();
  }
  await picker.setInputFiles(file("mi cv.docx", makeDocx({ lines: cv.split("\n") })));
  await page.getByText("Leído completo").waitFor();
  if (what === "falla al empezar") await page.route("**/api/cv/runs", (r) => (r.request().method() === "POST" ? r.abort() : r.fallback()), { times: 1 });
  const go = page.getByRole("button", { name: "Adaptar mi CV" });
  let began = Date.now();
  await go.click();
  if (what === "falla al empezar") {
    await page.getByRole("alert").waitFor();
    began = Date.now();
    await go.click();
  }
  if (what === "recarga a mitad") {
    await page.waitForTimeout(5_000);
    await page.reload();
  }
  if (what === "se va internet") {
    await page.waitForTimeout(4_000);
    await page.context().setOffline(true);
    await page.waitForTimeout(4_000);
    await page.context().setOffline(false);
  }
  await page.getByRole("heading", { name: "Qué cambié y de dónde salió" }).waitFor({ timeout: 90_000 });
  const took = (Date.now() - began) / 1000;
  for (const [label, read] of [["Descargar PDF", extractPdfText], ["Word", extractDocxText]] as const) {
    const [download] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: label }).filter({ visible: true }).first().click()]);
    const { text } = await read(new Uint8Array(readFileSync(await download.path())));
    assert.match(text, /Jose Armando Peñuela Ruiz[\s\S]*Distribuciones El Roble Andino[\s\S]*Bachiller/i, `${label}: el archivo no trae el CV completo`);
  }
  assert.ok((await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0, "la página se desborda a lo ancho");
  // También se sale del resultado: ahí la página llegó a quedar en blanco.
  await page.getByRole("button", { name: "Borrar ahora" }).click();
  await page.getByRole("button", { name: "Borrar", exact: true }).click();
  await page.getByRole("button", { name: "Adaptar mi CV" }).waitFor();
  return took;
}

async function journey(browser: Browser, round: number, device: string) {
  const what = CASES[round % CASES.length];
  const context = await browser.newContext({ ...DEVICES[device], extraHTTPHeaders: { "cf-connecting-ip": `203.0.113.${(round * 2 + (device === "celular" ? 1 : 2)) % 250}` } });
  await context.route((u) => u.hostname !== "127.0.0.1", (r) => r.abort());
  const page = await context.newPage();
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const row = { round: round + 1, device, what, ok: false, seconds: 0, problem: "" };
  try {
    row.seconds = Math.round((await walk(page, what)) * 10) / 10;
    assert.deepEqual(errors, [], "errores de la página");
    row.ok = true;
  } catch (error) {
    row.problem = (error as Error).message.split("\n")[0];
    await page.screenshot({ path: join(OUT_DIR, `recorrido-${round + 1}-${device}.png`) }).catch(() => undefined);
  }
  await context.close();
  console.log(`${row.ok ? "✔" : "✘"} ${row.round} ${device} ${what} ${row.seconds} s ${row.problem}`);
  return row;
}

mkdirSync(OUT_DIR, { recursive: true });
const browser = await chromium.launch();
const todo = Array.from({ length: rounds }, (_, i) => Object.keys(DEVICES).map((d) => [i, d] as const)).flat();
const rows: Awaited<ReturnType<typeof journey>>[] = [];
await Promise.all(Array.from({ length: parallel }, async () => {
  for (let next = todo.shift(); next; next = todo.shift()) rows.push(await journey(browser, ...next));
}));
await browser.close();
const bad = rows.filter((r) => !r.ok).length;
const times = rows.filter((r) => r.ok).map((r) => r.seconds).sort((a, b) => a - b);
console.log(`${rows.length - bad} de ${rows.length} recorridos completos. Mediana ${times[times.length >> 1]} s, máximo ${times[times.length - 1]} s.`);
writeFileSync(join(OUT_DIR, "journeys.json"), JSON.stringify(rows, null, 2));
process.exit(bad ? 1 : 0);
