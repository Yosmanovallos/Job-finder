/**
 * R4e — writes the PDF and DOCX of one evaluated pair, with the app's real template
 * and DOCX builder, to cross-check them in an external ATS parser.
 *
 *   npx tsx scripts/eval-resume-ats-export.ts <details.json> <pair> <output path without extension>
 *
 * details.json is the --out file of eval-resume-ats.ts (it holds CV text: keep it out of the repo).
 */
import { readFileSync, writeFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { ResumeTemplate } from "../src/components/resume/ResumeTemplate.js";
import { buildResumeDocx } from "../src/resume-studio/docx.js";

async function main() {
  const [details, pair, out] = process.argv.slice(2);
  if (!details || !pair || !out) throw new Error("uso: <details.json> <par> <salida sin extensión>");
  const row = (JSON.parse(readFileSync(details, "utf8")) as { pair: string; finalFacts: any }[]).find((r) => r.pair === pair);
  if (!row) throw new Error(`no existe el par ${pair}`);
  const { chromium } = await import("playwright");
  const browser = await chromium.launch();
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"></head><body>${renderToStaticMarkup(createElement(ResumeTemplate, { facts: row.finalFacts, templateId: "clasica" }))}</body></html>`);
  writeFileSync(`${out}.pdf`, await page.pdf({ format: "A4", printBackground: true }));
  await browser.close();
  writeFileSync(`${out}.docx`, buildResumeDocx(row.finalFacts, "clasica"));
  console.log(`listo: ${out}.pdf y ${out}.docx`);
}

main().catch((error) => {
  console.error("[eval-resume-ats-export]", (error as Error).message);
  process.exit(1);
});
