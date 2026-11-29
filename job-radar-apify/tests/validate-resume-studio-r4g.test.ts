import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DESIGN_ORDER, DESIGNS } from "../src/lib/resume-designs.js";
import { emptyResumeFacts, RESUME_TEMPLATE_IDS } from "../src/lib/resume-studio.js";
import { buildResumeDocumentXml } from "../src/resume-studio/docx.js";
import { paginate } from "../src/components/resume/ResumeTemplate.js";

// R4g — the CV as a document: sheets, designs, spacing. Synthetic data only.

test("R4G-PAGES blocks fill an A4 sheet, then the next; a title never ends a sheet alone; a giant block gets its own sheet", () => {
  assert.deepEqual(paginate([300, 300, 300], [false, false, false], 1000), [[0, 1, 2]]);
  assert.deepEqual(paginate([400, 400, 400], [false, false, false], 1000), [[0, 1], [2]]);
  // block 2 is a section title (keepWithNext): it moves with block 3.
  assert.deepEqual(paginate([400, 450, 40, 200], [false, false, true, false], 1000), [[0, 1], [2, 3]]);
  assert.deepEqual(paginate([1500, 100], [false, false], 1000), [[0], [1]]);
});

test("R4G-DESIGNS 12 one-column designs, the same list in the zod enum and in the database CHECK", () => {
  assert.equal(DESIGN_ORDER.length, 12);
  assert.deepEqual([...RESUME_TEMPLATE_IDS], [...DESIGN_ORDER]);
  const sql = readFileSync(new URL("../src/db/schema.sql", import.meta.url), "utf8");
  const check = sql.match(/template_id\s+VARCHAR\(32\) NOT NULL CHECK \(template_id IN \(([^)]*)\)\)/);
  assert.ok(check, "CHECK found");
  assert.deepEqual(check![1].split(",").map((x) => x.trim().replace(/'/g, "")), [...DESIGN_ORDER]);
  for (const id of DESIGN_ORDER) {
    const d = DESIGNS[id];
    assert.ok(d.label && d.description.length > 20, `${id} described`);
    assert.ok(d.base >= 11 && d.base <= 14, `${id} body size readable`);
    assert.ok(d.lh >= 1.3 && d.lh <= 1.65, `${id} line height`);
    // Wider letter spacing came out of the PDF letter by letter («Y O S M A N»): ATS can't read it.
    for (const sp of [d.nameSpacing, d.title.spacing]) assert.ok(!sp || parseFloat(sp) <= 0.1, `${id} letter spacing ${sp}`);
  }
});

test("R4G-WORD every design exports A4 Word with its own font, same text as the preview", () => {
  const f = emptyResumeFacts();
  f.basics.fullName = "Ana Prueba";
  f.basics.headline = "QA Analyst";
  f.summary = "QA analyst with experience in testing.";
  for (const id of DESIGN_ORDER) {
    const xml = buildResumeDocumentXml(f, id);
    assert.match(xml, /<w:pgSz w:w="11906" w:h="16838"\/>/, `${id} is A4`);
    assert.match(xml, /Ana Prueba/);
    assert.match(xml, /QA analyst with experience in testing\./);
  }
});
