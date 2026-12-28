import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { renderContentMarkdown } from "../src/lib/agent-readiness.js";
import { LABOR_VALUES } from "../src/lib/labor-values.js";
import { solidarityRate } from "../src/lib/labor-calculators.js";
import { bracketRate, compareReform, computeYear, incomeTaxStartsAt, incomeTaxUvt, type ReformComparison, type WorkerType } from "../src/lib/tax-reform-calculator.js";
import { TAX_REFORM_TOOL } from "../src/lib/tax-reform-content.js";
import { RULES_2026, RULES_2027, SOLIDARITY_CURRENT, SOLIDARITY_FROM_APRIL_2027, type SalaryTaxRules } from "../src/lib/tax-reform-values.js";
import { toolLinksForGuide, toolPublicContent } from "../src/lib/tools-content.js";
import { renderToolPageHtml } from "../src/server/routes/tools.js";

// /herramientas/reforma-tributaria-2027. Offline: no database, no network.
const root = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf-8");

function ok(pay: number, type: WorkerType, rules?: SalaryTaxRules): ReformComparison {
  const result = compareReform(pay, type, rules);
  assert.ok(!("error" in result), "error" in result ? result.error : "");
  return result;
}

test("employee, $6.000.000: solved by hand", () => {
  const { current, reform, monthlyChange, annualChange } = ok(6_000_000, "empleado");
  // 2026: 66.240.000 × 75 % = 49.680.000 ÷ 52.374 = 948,56 UVT, below 1.090: no tax.
  assert.deepEqual([current.health, current.pension, current.solidarity, current.annualTax, current.net], [240_000, 240_000, 0, 0, 5_520_000]);
  // 2027: 3,11 wages → 4,5 %. 65.880.000 × 75 % = 49.410.000 ÷ 55.673 = 887,50 UVT; (887,50 − 720) × 9 % × 55.673.
  assert.deepEqual([reform.health, reform.pension, reform.solidarity, reform.annualTax, reform.monthlyTax, reform.net], [270_000, 240_000, 0, 839_290, 69_941, 5_420_059]);
  assert.deepEqual([monthlyChange, annualChange], [-99_941, -1_199_290]);
});

test("independent, $8.000.000: base 40 %, full contributions", () => {
  const { current, reform } = ok(8_000_000, "independiente");
  assert.deepEqual([current.base, current.health, current.pension, current.annualTax, current.net], [3_200_000, 400_000, 512_000, 1_273_825, 6_981_848]);
  // (1.145,83 − 1.090) × 19 % + 33 = 43,61 UVT
  assert.deepEqual([reform.health, reform.pension, reform.annualTax, reform.net], [400_000, 512_000, 2_427_811, 6_885_682]);
});

test("salario integral, $26.000.000: base 70 %, exempt income at its cap", () => {
  const { current, reform } = ok(26_000_000, "integral");
  assert.deepEqual([current.base, current.solidarity, current.exemptIncome, current.annualTax, current.net], [18_200_000, 182_000, 790 * 52_374, 53_228_308, 19_926_308]);
  assert.deepEqual([reform.health, reform.solidarity, reform.exemptIncome, reform.annualTax, reform.net], [1_001_000, 327_600, 630 * 55_673, 53_623_411, 19_474_782]);
});

test("health brackets: the upper limit belongs to the lower rate", () => {
  const w = RULES_2027.minimumWage;
  const employee = (base: number) => bracketRate(base, w, RULES_2027.healthEmployee);
  const independent = (base: number) => bracketRate(base, w, RULES_2027.healthIndependent);
  assert.deepEqual([1, 3, 4, 10, 20, 25].map((n) => employee(n * w)), [0.04, 0.04, 0.045, 0.055, 0.06, 0.065]);
  assert.deepEqual([3, 4, 10, 20].map((n) => employee(n * w + 1)), [0.045, 0.055, 0.06, 0.065]);
  assert.deepEqual([1, 3, 4, 10, 25].map((n) => independent(n * w)), [0.125, 0.125, 0.13, 0.135, 0.14]);
  assert.deepEqual([3, 4, 10].map((n) => independent(n * w + 1)), [0.13, 0.135, 0.14]);
});

test("solidarity brackets: lower limit included, exactly 20 wages is not «superior a 20»", () => {
  const w = RULES_2027.minimumWage;
  const april = (base: number) => bracketRate(base, w, SOLIDARITY_FROM_APRIL_2027);
  assert.deepEqual([4 * w - 1, 4 * w, 7 * w, 11 * w, 19 * w, 20 * w, 20 * w + 1].map(april), [0, 0.015, 0.018, 0.025, 0.028, 0.028, 0.03]);
  for (let n = 1; n <= 25; n += 0.25) {
    const base = Math.round(n * LABOR_VALUES.minimumWage);
    assert.equal(bracketRate(base, LABOR_VALUES.minimumWage, SOLIDARITY_CURRENT), solidarityRate(base, LABOR_VALUES.minimumWage), `same rule as the net salary calculator at ${n} wages`);
  }
  assert.equal(RULES_2026.minimumWage, LABOR_VALUES.minimumWage, "one 2026 minimum wage across the site");
});

test("income tax tables: edges, and fixed amounts that match the previous bracket", () => {
  assert.equal(incomeTaxUvt(1_090, RULES_2026.incomeTax), 0);
  assert.equal(incomeTaxUvt(720, RULES_2027.incomeTax), 0);
  assert.ok(Math.abs(incomeTaxUvt(1_090, RULES_2027.incomeTax) - 33.3) < 1e-9);
  for (const table of [RULES_2026.incomeTax, RULES_2027.incomeTax]) {
    for (let i = 1; i < table.length; i += 1) {
      const reached = incomeTaxUvt(table[i]!.fromUvt, table);
      // The law prints whole UVT, so a typo in a rate or limit shows up as a gap over 1 UVT.
      assert.ok(Math.abs(reached - table[i]!.baseUvt) <= 1, `${table[i]!.fromUvt} UVT: ${reached} vs ${table[i]!.baseUvt}`);
    }
  }
});

test("limits: base capped at 25 wages, floor of 1, legal minimums and bad input", () => {
  assert.equal(ok(60_000_000, "empleado").reform.base, 25 * RULES_2027.minimumWage);
  assert.equal(ok(2_500_000, "independiente").current.base, RULES_2026.minimumWage);
  const minimum = ok(RULES_2026.minimumWage, "empleado");
  assert.equal(minimum.raisedToMinimum, true);
  assert.equal(minimum.reform.pay, RULES_2027.minimumWage, "2027 cannot pay less than its own minimum");
  assert.equal(minimum.reform.annualTax, 0);
  assert.equal(ok(13 * RULES_2026.minimumWage, "integral").reform.pay, 13 * RULES_2027.minimumWage);
  const bad: Array<[number, WorkerType]> = [[Number.NaN, "empleado"], [0, "empleado"], [-1, "empleado"], [1_750_904, "empleado"], [13 * RULES_2026.minimumWage - 1, "integral"], [1_800_000, "independiente"]];
  for (const [pay, type] of bad) assert.ok("error" in compareReform(pay, type), `${type} ${pay}`);
  assert.ok("error" in compareReform(6_000_000, "empleado", { ...RULES_2027, uvt: Number.NaN }), "an emptied UVT field is an error, not NaN on screen");
});

test("only the reform: with 2026 UVT and minimum wage up to 3 wages nothing changes in contributions", () => {
  const rules = { ...RULES_2027, uvt: RULES_2026.uvt, minimumWage: RULES_2026.minimumWage, solidarity: SOLIDARITY_CURRENT };
  assert.equal(ok(3_000_000, "empleado", rules).monthlyChange, 0);
  assert.ok(ok(6_000_000, "empleado", rules).monthlyChange < 0);
});

test("the salary where income tax starts", () => {
  for (const rules of [RULES_2026, RULES_2027]) {
    const start = incomeTaxStartsAt("empleado", rules);
    assert.ok(computeYear(start, "empleado", rules).annualTax > 0);
    assert.equal(computeYear(start - 1_000, "empleado", rules).annualTax, 0);
  }
});

test("page: status, tables, sources and links in the raw HTML; only the decreed 2027 wage is called official", () => {
  const html = renderToolPageHtml(indexHtml, TAX_REFORM_TOOL, []);
  assert.equal(html.match(/<h1[ >]/g)?.length, 1);
  for (const text of ["Falta la sanción del presidente", "proyección", "no reemplaza a un contador", "$5.420.059", "$55.673", "$1.927.746", "2027 (proyectado)", "no podrían aplicarse a 2027", "Decreto 1985"]) assert.ok(html.includes(text), text);
  // Four content tables plus the direct-answer facts table.
  assert.equal(html.match(/<table>/g)?.length, 5);
  assert.match(html, /<th scope="row">\$6\.000\.000<\/th><td>\$5\.520\.000<\/td><td>\$5\.420\.059<\/td><td>−\$99\.941<\/td>/);
  for (const heading of TAX_REFORM_TOOL.collapsedSections!) assert.ok(TAX_REFORM_TOOL.sections.some((section) => section.heading === heading), heading);
  assert.match(renderContentMarkdown(toolPublicContent(TAX_REFORM_TOOL)), /\| Sueldo mensual \| Te queda en 2026 \|/);
  assert.ok(toolLinksForGuide("descuentos-de-nomina").some((tool) => tool.path === TAX_REFORM_TOOL.path));
  assert.ok(fs.readFileSync(path.join(root, "static/sitemap.xml"), "utf-8").includes(`<loc>https://buscotrabajo.co${TAX_REFORM_TOOL.path}</loc>`));
  assert.ok(fs.readFileSync(path.join(root, "src/App.tsx"), "utf-8").includes(`path="${TAX_REFORM_TOOL.path}"`));
});
