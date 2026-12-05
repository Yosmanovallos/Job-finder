import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { test } from "node:test";
import {
  companyProgramFor,
  companyProgramSlug,
  employerProgramsEnabled,
  loadEmployerPrograms,
  parseEmployerPrograms,
  PROGRAMS_FILE,
  resetEmployerProgramsForTest,
  withFeaturedFirst,
  type EmployerProgramRecord
} from "../src/lib/employer-programs.js";
import { buildCompanyPath } from "../src/lib/job-seo.js";

// B2B M4: dormant "Empresa verificada" + "Destacada por la empresa".

const COMPLETE = {
  slug: "acme-sas",
  country: "CO",
  verified_at: "2026-12-01",
  method: "Correo desde dominio acme.com.co + RUT revisado",
  verified_by: "Equipo BuscoTrabajo"
};
const FEATURED = { featured_job_id: "job-2", featured_from: "2026-12-01", featured_until: "2026-12-31" };
const DEC_10 = new Date("2026-12-10T15:00:00Z");

function programs(entries: unknown[]): Map<string, EmployerProgramRecord> {
  const map = new Map<string, EmployerProgramRecord>();
  for (const r of parseEmployerPrograms({ programs: entries }).records) map.set(`${r.country}|${r.slug}`, r);
  return map;
}

test("flag is off unless exactly true/1/on", () => {
  assert.equal(employerProgramsEnabled({}), false);
  assert.equal(employerProgramsEnabled({ EMPLOYER_PROGRAMS_ENABLED: "false" }), false);
  assert.equal(employerProgramsEnabled({ EMPLOYER_PROGRAMS_ENABLED: "yes" }), false);
  for (const v of ["true", "1", "on", " TRUE "]) assert.equal(employerProgramsEnabled({ EMPLOYER_PROGRAMS_ENABLED: v }), true);
});

test("the repo's record file parses and every record in it is complete", () => {
  // Gate for the reviewed records added later: an incomplete one fails CI
  // instead of silently showing nothing in production.
  const raw = JSON.parse(fs.readFileSync(PROGRAMS_FILE, "utf-8"));
  assert.deepEqual(parseEmployerPrograms(raw).skipped, []);
});

test("a record missing any verification field is skipped (no badge)", () => {
  for (const field of ["slug", "country", "verified_at", "method", "verified_by"]) {
    const entry: Record<string, unknown> = { ...COMPLETE };
    delete entry[field];
    const result = parseEmployerPrograms({ programs: [entry] });
    assert.equal(result.records.length, 0, field);
    assert.equal(result.skipped.length, 1, field);
  }
  assert.equal(parseEmployerPrograms({ programs: [{ ...COMPLETE, verified_at: "2026-13-45" }] }).records.length, 0);
  assert.equal(parseEmployerPrograms({ programs: [{ ...COMPLETE, verified_by: "   " }] }).records.length, 0);
  assert.equal(parseEmployerPrograms({ programs: [{ ...COMPLETE, slug: "Acme SAS" }] }).records.length, 0);
});

test("a duplicate record is ignored, the first one wins", () => {
  const result = parseEmployerPrograms({ programs: [COMPLETE, { ...COMPLETE, method: "otro" }] });
  assert.equal(result.records.length, 1);
  assert.equal(result.records[0].method, COMPLETE.method);
});

test("an incomplete featured block leaves the company only verified", () => {
  const result = parseEmployerPrograms({ programs: [{ ...COMPLETE, featured_job_id: "job-2", featured_from: "2026-12-01" }] });
  assert.equal(result.records[0].featuredJobId, null);
  assert.equal(result.skipped.length, 1);
  const backwards = parseEmployerPrograms({ programs: [{ ...COMPLETE, ...FEATURED, featured_from: "2027-01-01" }] });
  assert.equal(backwards.records[0].featuredJobId, null);
});

test("a file that isn't the expected shape throws", () => {
  assert.throws(() => parseEmployerPrograms(null));
  assert.throws(() => parseEmployerPrograms([]));
  assert.throws(() => parseEmployerPrograms({ programs: "x" }));
});

test("flag off or no record: null, whatever the file says", () => {
  const map = programs([{ ...COMPLETE, ...FEATURED }]);
  assert.equal(companyProgramFor("acme-sas", "CO", ["job-1", "job-2"], { enabled: false, programs: map, now: DEC_10 }), null);
  assert.equal(companyProgramFor("otra", "CO", ["job-1"], { enabled: true, programs: map, now: DEC_10 }), null);
  // Same slug, other country: no badge (records are per country).
  assert.equal(companyProgramFor("acme-sas", "VE", ["job-2"], { enabled: true, programs: map, now: DEC_10 }), null);
});

test("verified and featured inside the dates when the job is on this page", () => {
  const map = programs([{ ...COMPLETE, ...FEATURED }]);
  assert.deepEqual(companyProgramFor("acme-sas", "CO", ["job-1", "job-2"], { enabled: true, programs: map, now: DEC_10 }), {
    verified: { verifiedAt: "2026-12-01", method: COMPLETE.method },
    featuredJobId: "job-2"
  });
});

test("featured fails closed: job not on the page, before or after the dates", () => {
  const map = programs([{ ...COMPLETE, ...FEATURED }]);
  const notListed = companyProgramFor("acme-sas", "CO", ["job-1"], { enabled: true, programs: map, now: DEC_10 });
  assert.equal(notListed?.featuredJobId, null);
  assert.ok(notListed?.verified, "still verified");
  const before = companyProgramFor("acme-sas", "CO", ["job-2"], { enabled: true, programs: map, now: new Date("2026-11-30T15:00:00Z") });
  assert.equal(before?.featuredJobId, null);
  // 2027-01-01 03:00 UTC is still Dec 31 in Bogotá: inside; 06:00 UTC is Jan 1: outside.
  const lastNight = companyProgramFor("acme-sas", "CO", ["job-2"], { enabled: true, programs: map, now: new Date("2027-01-01T03:00:00Z") });
  assert.equal(lastNight?.featuredJobId, "job-2");
  const after = companyProgramFor("acme-sas", "CO", ["job-2"], { enabled: true, programs: map, now: new Date("2027-01-01T06:00:00Z") });
  assert.equal(after?.featuredJobId, null);
});

test("withFeaturedFirst only moves the featured job and returns the same array otherwise", () => {
  const jobs = [{ jobId: "a" }, { jobId: "b" }, { jobId: "c" }];
  assert.equal(withFeaturedFirst(jobs, null), jobs);
  assert.equal(withFeaturedFirst(jobs, undefined), jobs);
  assert.equal(withFeaturedFirst(jobs, "a"), jobs);
  assert.equal(withFeaturedFirst(jobs, "zz"), jobs);
  assert.deepEqual(withFeaturedFirst(jobs, "c").map((j) => j.jobId), ["c", "a", "b"]);
  assert.deepEqual(jobs.map((j) => j.jobId), ["a", "b", "c"], "input not mutated");
});

test("records match the canonical /empresas slug", () => {
  for (const name of ["Acme SAS", "ACME S.A.S.", "Bancolombia"]) {
    assert.equal(`/empresas/${companyProgramSlug(name, "CO")}`, buildCompanyPath(name, "CO"));
    assert.equal(`/ve/empresas/${companyProgramSlug(name, "VE")}`, buildCompanyPath(name, "VE"));
  }
});

test("loadEmployerPrograms: missing file = empty, broken file = off and logged once, never throws", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "programs-"));
  const logs: string[] = [];
  try {
    resetEmployerProgramsForTest();
    assert.equal(loadEmployerPrograms(path.join(dir, "missing.json"), (m) => logs.push(m)).size, 0);
    assert.equal(logs.length, 0);

    const broken = path.join(dir, "broken.json");
    fs.writeFileSync(broken, "{ not json");
    resetEmployerProgramsForTest();
    assert.equal(loadEmployerPrograms(broken, (m) => logs.push(m)).size, 0);
    assert.equal(loadEmployerPrograms(broken, (m) => logs.push(m)).size, 0, "cached");
    assert.equal(logs.filter((m) => m.includes("archivo inválido")).length, 1);

    const good = path.join(dir, "good.json");
    fs.writeFileSync(good, JSON.stringify({ programs: [COMPLETE, { slug: "incompleta", country: "CO" }] }));
    resetEmployerProgramsForTest();
    const map = loadEmployerPrograms(good, (m) => logs.push(m));
    assert.deepEqual([...map.keys()], ["CO|acme-sas"]);
    assert.ok(logs.some((m) => m.includes("registro ignorado")));
  } finally {
    resetEmployerProgramsForTest();
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
