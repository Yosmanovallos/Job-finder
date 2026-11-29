import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { DESIGN_ORDER, DESIGNS } from "../src/lib/resume-designs.js";
import { emptyResumeFacts, RESUME_TEMPLATE_IDS } from "../src/lib/resume-studio.js";
import { buildResumeDocumentXml } from "../src/resume-studio/docx.js";
import { paginate } from "../src/components/resume/ResumeTemplate.js";
import { applyEdit, applyEdits } from "../src/lib/resume-tailor/edits.js";
import { analyzeJob } from "../src/lib/resume-tailor/requirements.js";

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

function cv() {
  const f = emptyResumeFacts();
  f.basics.fullName = "Ana Prueba";
  f.experience = [
    {
      id: "e1", source: "user", sourceSpan: null, role: "QA Analyst", company: "Demo", city: "", startDate: "2021-01", endDate: "", current: true,
      bullets: [
        { id: "b1", source: "user", sourceSpan: null, text: "Tested the payments API." },
        { id: "b2", source: "user", sourceSpan: null, text: "Designed test cases with Postman." },
        { id: "b3", source: "user", sourceSpan: null, text: "Reported bugs in Jira." }
      ]
    }
  ] as any;
  return f;
}

test("R4G-EDIT rewrite, delete and move a bullet on the sheet; texts are trimmed and capped; a missing target changes nothing", () => {
  const base = cv();
  const texts = (f: any) => f.experience[0].bullets.map((b: any) => b.text);
  const rewritten = applyEdit(base, { type: "bullet", experienceId: "e1", from: "Reported bugs in Jira.", text: "  Reported   and tracked bugs in Jira. " });
  assert.deepEqual(texts(rewritten), ["Tested the payments API.", "Designed test cases with Postman.", "Reported and tracked bugs in Jira."]);
  assert.equal(rewritten.experience[0].bullets[2].source, "user");
  const removed = applyEdit(base, { type: "bullet", experienceId: "e1", from: "Tested the payments API.", text: "" });
  assert.deepEqual(texts(removed), ["Designed test cases with Postman.", "Reported bugs in Jira."]);
  const moved = applyEdit(base, { type: "move", experienceId: "e1", bullet: "Reported bugs in Jira.", dir: -1 });
  assert.deepEqual(texts(moved), ["Tested the payments API.", "Reported bugs in Jira.", "Designed test cases with Postman."]);
  assert.equal(applyEdit(base, { type: "move", experienceId: "e1", bullet: "Tested the payments API.", dir: -1 }), base, "already first");
  assert.equal(applyEdit(base, { type: "bullet", experienceId: "e1", from: "Not there", text: "x" }), base);
  assert.equal(applyEdit(base, { type: "item", field: "role", experienceId: "nope", text: "x" }), base);
  assert.equal(applyEdit(base, { type: "field", field: "fullName", text: "x".repeat(500) }).basics.fullName.length, 120);
  assert.equal(base.experience[0].bullets.length, 3, "the input is never mutated");
});

test("R4G-EDIT-REPLAY an edit finds its bullet by text, so it survives the automatic changes being replayed with new ids", () => {
  const base = cv();
  const replayed = structuredClone(base);
  replayed.experience[0].bullets = replayed.experience[0].bullets.map((b: any, i: number) => ({ ...b, id: `new-${i}` }));
  const out = applyEdits(replayed, [{ type: "bullet", experienceId: "e1", from: "Designed test cases with Postman.", text: "Designed API test cases with Postman." }]);
  assert.equal(out.experience[0].bullets[1].text, "Designed API test cases with Postman.");
});

test("R4G-DRAG a dragged bullet lands before the target position, in the same job or another one", () => {
  const base = cv();
  base.experience.push({ id: "e2", source: "user", sourceSpan: null, role: "Tester", company: "Otra", city: "", startDate: "", endDate: "", current: false, bullets: [{ id: "c1", source: "user", sourceSpan: null, text: "Ran smoke tests." }] } as any);
  const texts = (f: any, i = 0) => f.experience[i].bullets.map((b: any) => b.text);
  const down = applyEdit(base, { type: "place", experienceId: "e1", bullet: "Tested the payments API.", toExperienceId: "e1", toIndex: 2 });
  assert.deepEqual(texts(down), ["Designed test cases with Postman.", "Tested the payments API.", "Reported bugs in Jira."]);
  const other = applyEdit(base, { type: "place", experienceId: "e1", bullet: "Reported bugs in Jira.", toExperienceId: "e2", toIndex: 0 });
  assert.deepEqual(texts(other, 1), ["Reported bugs in Jira.", "Ran smoke tests."]);
  assert.equal(texts(other).length, 2);
  assert.equal(applyEdit(base, { type: "place", experienceId: "e1", bullet: "Tested the payments API.", toExperienceId: "zz", toIndex: 0 }), base);
});

test("R4G-EN-HEADINGS English postings with «What You Bring» / «What You Will Build» headings are read (live case: 0 requirements before)", () => {
  const job = analyzeJob({
    title: "AI Developer",
    description: "About The Role\nWe build agents.\n\nWhat You Will Build\n- Agents with tool use on Anthropic and OpenAI.\n\nWhat You Bring\n- 2+ years building production software in Python or TypeScript / Node.js.\n- REST APIs, webhooks and cloud deployment.\n\nNot a fit if\n- You freelance for other clients.\n\nHow To Apply\nApply in two minutes."
  });
  const texts = job.requirements.map((r) => r.text);
  assert.ok(texts.some((t) => /Python or TypeScript/.test(t)), "a «What You Bring» line is a requirement");
  assert.ok(texts.some((t) => /REST APIs/.test(t)));
  assert.ok(!texts.some((t) => /freelance|Apply in two/.test(t)), "«Not a fit if» and «How To Apply» are not requirements");
});
