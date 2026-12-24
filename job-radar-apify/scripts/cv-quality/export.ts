/** Exporta una variante a PDF, DOCX y texto esperado para read_back.py. npx tsx scripts/cv-quality/export.ts --split held --variant X */
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { chromium } from "playwright";
import { blockText, cvBlocks, cvDocx, cvHtml } from "../../src/cv-tailor/export.js";
import { arg, WORK_DIR } from "./common.js";

const from = join(WORK_DIR, "runs", arg("split", "dev"), arg("variant"));
const to = join(WORK_DIR, "files", arg("split", "dev"), arg("variant"));
mkdirSync(to, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ javaScriptEnabled: false });
for (const file of readdirSync(from)) {
  const { pair, cv } = JSON.parse(readFileSync(join(from, file), "utf8"));
  if (!cv) continue;
  await page.setContent(cvHtml(cv));
  writeFileSync(join(to, `${pair}.pdf`), await page.pdf({ preferCSSPageSize: true, tagged: true }));
  writeFileSync(join(to, `${pair}.docx`), cvDocx(cv));
  writeFileSync(join(to, `${pair}.txt`), cvBlocks(cv).map(blockText).join("\n"));
}
await browser.close();
console.log(to);
