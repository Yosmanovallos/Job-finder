// "Para empezar" dashboard filter (src/lib/job-entry-level.ts): offline
// checks of the in-memory classifier, the request whitelist and
// applyJobFilters(). SQL parity runs in validate-intent-pages.ts.
import { test } from "node:test";
import assert from "node:assert/strict";
import { experienceFilterFromParam, isParaEmpezar, sqlParaEmpezar } from "../src/lib/job-entry-level.js";
import { applyJobFilters } from "../src/lib/job-filters.js";
import type { Job } from "../src/sources/types.js";
import { ENTRY_LEVEL_CASES } from "./fixtures/entry-level-cases.js";

test("isParaEmpezar matches the shared fixture", () => {
  for (const c of ENTRY_LEVEL_CASES) {
    assert.equal(isParaEmpezar({ title: c.title, description: c.description }), c.paraEmpezar, c.note);
  }
});

test("only the whitelisted value reaches the filter", () => {
  assert.equal(experienceFilterFromParam("para-empezar"), "para-empezar");
  for (const value of [null, undefined, "", "PARA-EMPEZAR", "sin-experiencia", "' OR 1=1 --"]) {
    assert.equal(experienceFilterFromParam(value), undefined, String(value));
  }
});

test("the SQL predicate is constants only", () => {
  const sql = sqlParaEmpezar("title", "description");
  assert.doesNotMatch(sql, /\$\d/);
  assert.match(sql, /LIKE ANY/);
});

test("applyJobFilters keeps only Para empezar jobs when asked", () => {
  const jobs = ENTRY_LEVEL_CASES.map((c, i) => ({
    jobId: `j${i}`,
    title: c.title,
    company: "Empresa",
    location: "Bogotá",
    url: `https://example.test/${i}`,
    source: "Test",
    description: c.description ?? undefined
  })) as unknown as Job[];
  const kept = applyJobFilters(jobs, { experienceLevel: "para-empezar" });
  assert.equal(kept.length, ENTRY_LEVEL_CASES.filter((c) => c.paraEmpezar).length);
  assert.equal(applyJobFilters(jobs, {}).length, jobs.length);
});
