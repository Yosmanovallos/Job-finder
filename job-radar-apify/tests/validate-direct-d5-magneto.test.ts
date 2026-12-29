import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { flightStream, magnetoDetail, objectAfter, parseCompanyPage } from "../src/direct/ats/magneto.js";
import { isValidRef, listBoard, portalUrl } from "../src/direct/connectors.js";
import { selectColombianPostings } from "../src/direct/ingest.js";
import type { HttpGet } from "../src/direct/types.js";

/**
 * Magneto as a company's official portal (owner decision 2026-10-20,
 * docs/source-catalog/magneto-official.md) — offline contract tests over
 * REAL company pages captured on 2026-10-20 (tests/fixtures/direct/magneto/).
 * The researcher's trimmed Claro page dropped the facet counters; the test
 * puts back the company_show_slug facet exactly as the live page showed it
 * the same day (`{"field":"company_show_slug","counts":[{"id":"claro-colombia","total":9}]}`).
 */

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "direct", "magneto");
const raw = (name: string) => readFileSync(path.join(FIXTURES, name), "utf8");
const NOW = new Date("2026-10-20T18:00:00Z");
const ORIGIN = "https://www.magneto365.com";
const CLARO_FACET = '\\"counters\\":[{\\"field\\":\\"company_show_slug\\",\\"counts\\":[{\\"id\\":\\"claro-colombia\\",\\"total\\":9}]}]';
const claroPage = () => raw("listing-claro-colombia-complete.html").replace('\\"counters\\":[]', CLARO_FACET);

function fakeHttp(routes: Record<string, { status: number; body: string }>): HttpGet & { calls: string[] } {
  const calls: string[] = [];
  const http = (async (url: string) => {
    calls.push(url);
    return routes[url] ?? { status: 404, body: "" };
  }) as HttpGet & { calls: string[] };
  http.calls = calls;
  return http;
}

test("Magneto: refs are a company slug; the portal is the company's job page", () => {
  assert.ok(isValidRef({ atsType: "magneto", atsRef: "claro-colombia" }));
  assert.equal(isValidRef({ atsType: "magneto", atsRef: "../x" }), false);
  assert.equal(isValidRef({ atsType: "magneto", atsRef: "Claro" }), false);
  assert.equal(portalUrl({ atsType: "magneto", atsRef: "vanti" }), `${ORIGIN}/co/empresas/vanti/empleos`);
});

test("Magneto: the flight data is read with strings respected", () => {
  const stream = flightStream(claroPage());
  const search = objectAfter(stream, "searchResponse") as { totalRows: number; rows: unknown[] };
  assert.equal(search.totalRows, 9);
  assert.equal(search.rows.length, 9);
  assert.deepEqual(objectAfter('{"a":{"b":"}{\\"]","c":[1,{"d":2}]}}', "a"), { b: '}{"]', c: [1, { d: 2 }] });
});

test("Magneto: complete only when rows, totalRows, totalHits, the company facet and the ItemList all agree", () => {
  const claro = parseCompanyPage(claroPage(), "claro-colombia");
  assert.ok(!("error" in claro) && claro.total === 9);
  assert.match((parseCompanyPage(raw("listing-claro-colombia-complete.html"), "claro-colombia") as { error: string }).error, /faceta —/, "no facet, no proof");
  assert.match((parseCompanyPage(raw("listing-vanti-incomplete.html"), "vanti") as { error: string }).error, /^listado incompleto/);
  assert.match((parseCompanyPage(raw("listing-grupo-exito-incomplete.html"), "grupo-exito") as { error: string }).error, /^listado incompleto/);
  assert.deepEqual(parseCompanyPage(claroPage(), "vanti"), { error: "la página no está filtrada por esta empresa" });
  assert.deepEqual(parseCompanyPage("<html></html>", "claro-colombia"), { error: "no se halló searchResponse en la página" });
});

test("Magneto: postings carry the declared dates, cities and country id; robots forbids query URLs", async () => {
  const robots = raw("robots.magneto365.com.txt");
  const http = fakeHttp({
    [`${ORIGIN}/robots.txt`]: { status: 200, body: robots },
    [`${ORIGIN}/co/empresas/claro-colombia/empleos`]: { status: 200, body: claroPage() }
  });
  const listing = await listBoard({ atsType: "magneto", atsRef: "claro-colombia" }, http, { detailBudget: 0 });
  assert.equal(listing.kind, "complete");
  if (listing.kind !== "complete") return;
  assert.equal(listing.deferred, 9, "no budget: all new postings wait");
  const known = await listBoard({ atsType: "magneto", atsRef: "claro-colombia" }, http, {
    knownIds: new Set(["1106351", "1096080", "1092514", "1091983", "1091841", "1089731", "1089502", "1088647", "1065946"])
  });
  assert.ok(known.kind === "complete");
  if (known.kind !== "complete") return;
  const first = known.postings.find((posting) => posting.externalId === "1106351")!;
  assert.equal(first.publishedAt, "2026-10-20T15:09:56.749Z");
  assert.equal(first.validThrough, "2026-10-31T05:00:00.000Z");
  assert.deepEqual(first.countryCodes, ["CO"]);
  assert.equal(first.workplace, null, "isRemote:false is not on-site");
  // isRemote:true is Magneto's "Remoto / híbrido en" checkbox: never evidence of remote.
  const flagged = await listBoard(
    { atsType: "magneto", atsRef: "claro-colombia" },
    fakeHttp({
      [`${ORIGIN}/robots.txt`]: { status: 200, body: robots },
      [`${ORIGIN}/co/empresas/claro-colombia/empleos`]: { status: 200, body: claroPage().replaceAll('\\"isRemote\\":false', '\\"isRemote\\":true') }
    }),
    { knownIds: new Set(["1106351"]) }
  );
  assert.ok(flagged.kind === "complete" && flagged.postings.length > 0);
  if (flagged.kind === "complete") assert.ok(flagged.postings.every((posting) => posting.workplace === null));
  assert.equal(first.applyUrl, `${ORIGIN}/co/empresas/claro-colombia/empleos/consultor-a-comercial-contenido-1106351`);
  const { postings } = selectColombianPostings(known.postings, NOW);
  assert.equal(postings.find((posting) => posting.externalId === "1106351")?.city, "Bogotá");
  const vanti = await listBoard(
    { atsType: "magneto", atsRef: "vanti" },
    fakeHttp({ [`${ORIGIN}/robots.txt`]: { status: 200, body: robots }, [`${ORIGIN}/co/empresas/vanti/empleos`]: { status: 200, body: raw("listing-vanti-incomplete.html") } }),
    {}
  );
  assert.equal(vanti.kind, "error", "Vanti lists 20 of 25: nothing stored, nothing closed");
  const missing = await listBoard({ atsType: "magneto", atsRef: "no-existe" }, fakeHttp({ [`${ORIGIN}/robots.txt`]: { status: 200, body: robots }, [`${ORIGIN}/co/empresas/no-existe/empleos`]: { status: 500, body: "" } }), {});
  assert.deepEqual(missing, { kind: "error", detail: "HTTP 500" }, "a 500 is never 'not found'");
});

test("Magneto: rows == totalRows < totalHits is complete, and >20 boards complete via /v1/vacancies/{slug} + JSON-LD detail", async () => {
  const robots = raw("robots.magneto365.com.txt");
  // Simulate airplan-like HTML where 9 unique rows == totalRows, while totalHits == 25 (sum of quotas).
  const multiQuotaHtml = claroPage().replace('\\"totalHits\\":9', '\\"totalHits\\":25').replace('\\"total\\":9', '\\"total\\":25');
  const parsedAirplan = parseCompanyPage(multiQuotaHtml, "claro-colombia");
  assert.ok(!("error" in parsedAirplan) && parsedAirplan.total === 9, "totalRows wins over totalHits when rows == totalRows");

  // Simulate >20 board (vanti fixture: 20 HTML rows, totalRows = 21) completed via public API + JSON-LD detail.
  const VANTI_FACET = '\\"counters\\":[{\\"field\\":\\"company_show_slug\\",\\"counts\\":[{\\"id\\":\\"vanti\\",\\"total\\":25}]}]';
  const vantiHtml = raw("listing-vanti-incomplete.html").replace('\\"counters\\":[]', VANTI_FACET);
  const detailHtml = `<html><script type="application/ld+json">${JSON.stringify({
    "@type": "JobPosting",
    datePosted: "2026-10-18",
    validThrough: "2026-11-18",
    employmentType: "FIXED_TERM",
    hiringOrganization: { name: "Vanti" },
    description: "<p>Coordinador de Proyectos en Ibagué</p>",
    jobLocation: { "@type": "Place", address: { addressLocality: ["Ibagué"], addressCountry: "CO" } }
  })}</script></html>`;

  const parsedDetail = magnetoDetail(detailHtml);
  assert.equal(parsedDetail?.cities[0], "Ibagué");
  assert.deepEqual(parsedDetail?.countryCodes, ["CO"]);

  const stream = flightStream(vantiHtml);
  const vantiSearch = objectAfter(stream, "searchResponse") as { totalRows: number; rows: Array<{ id: number; title: string; jobSlug: string }> };
  const vantiRowsIds = vantiSearch.rows.map((r) => r.id);
  const missingCount = vantiSearch.totalRows - vantiRowsIds.length;
  const apiFull = [
    ...vantiSearch.rows.map((r) => ({ id: r.id, title: r.title, slug: r.jobSlug })),
    ...Array.from({ length: missingCount }, (_, idx) => ({
      id: 999900 + idx,
      title: `Coordinador Extra ${idx + 1}`,
      slug: `coordinador-extra-${idx + 1}-${999900 + idx}`
    }))
  ];
  const extraId = String(999900 + missingCount - 1);
  const extraSlug = `coordinador-extra-${missingCount}-${999900 + missingCount - 1}`;

  const vantiComplete = await listBoard(
    { atsType: "magneto", atsRef: "vanti" },
    fakeHttp({
      [`${ORIGIN}/robots.txt`]: { status: 200, body: robots },
      [`${ORIGIN}/co/empresas/vanti/empleos`]: { status: 200, body: vantiHtml },
      [`https://api.magneto365.com/jobs/v1/vacancies/vanti`]: { status: 200, body: JSON.stringify(apiFull) },
      [`${ORIGIN}/co/empresas/vanti/empleos/${extraSlug}`]: { status: 200, body: detailHtml }
    }),
    { knownIds: new Set([...vantiRowsIds.map(String), ...apiFull.slice(vantiRowsIds.length, -1).map((r) => String(r.id))]), detailBudget: 5 }
  );
  assert.equal(vantiComplete.kind, "complete");
  if (vantiComplete.kind !== "complete") return;
  assert.equal(vantiComplete.boardTotal, vantiSearch.totalRows);
  const extra = vantiComplete.postings.find((p) => p.externalId === extraId);
  assert.ok(extra);
  assert.equal(extra.structuredCity, "Ibagué");
  assert.equal(extra.partial, false);

  // If API count mismatches totalRows (or returns 404), ADR 0018 falls back to partialBoard: true
  // so runSource stores verified postings with applyClosures = false (zero false closures).
  const vantiPartial = await listBoard(
    { atsType: "magneto", atsRef: "vanti" },
    fakeHttp({
      [`${ORIGIN}/robots.txt`]: { status: 200, body: robots },
      [`${ORIGIN}/co/empresas/vanti/empleos`]: { status: 200, body: vantiHtml },
      [`https://api.magneto365.com/jobs/v1/vacancies/vanti`]: { status: 200, body: JSON.stringify(apiFull.slice(0, 20)) }
    }),
    { knownIds: new Set(vantiRowsIds.map(String)), detailBudget: 0 }
  );
  assert.equal(vantiPartial.kind, "complete");
  if (vantiPartial.kind !== "complete") return;
  assert.equal(vantiPartial.partialBoard, true, "partial window flags partialBoard so unseen rows are never closed");
  assert.ok(vantiPartial.postings.length > 0);

  // Superset API response (Seguros SURA / KPMG pattern: API returns 23 rows including all 20 SSR IDs while SSR totalRows is 21):
  // ingests the extra API rows via JSON-LD detail while keeping partialBoard = true.
  const apiSuperset = [
    ...apiFull,
    { id: 999950, title: "Médico General Sura", slug: "medico-general-sura-999950" }
  ];
  const suraPattern = await listBoard(
    { atsType: "magneto", atsRef: "vanti" },
    fakeHttp({
      [`${ORIGIN}/robots.txt`]: { status: 200, body: robots },
      [`${ORIGIN}/co/empresas/vanti/empleos`]: { status: 200, body: vantiHtml },
      [`https://api.magneto365.com/jobs/v1/vacancies/vanti`]: { status: 200, body: JSON.stringify(apiSuperset) },
      [`${ORIGIN}/co/empresas/vanti/empleos/${extraSlug}`]: { status: 200, body: detailHtml },
      [`${ORIGIN}/co/empresas/vanti/empleos/medico-general-sura-999950`]: { status: 200, body: detailHtml }
    }),
    {
      knownIds: new Set([...vantiRowsIds.map(String), ...apiFull.slice(vantiRowsIds.length, -1).map((r) => String(r.id))]),
      detailBudget: 5
    }
  );
  assert.equal(suraPattern.kind, "complete");
  if (suraPattern.kind !== "complete") return;
  assert.equal(suraPattern.partialBoard, true);
  assert.ok(suraPattern.postings.some((p) => p.externalId === "999950"), "superset API rows are enriched via JSON-LD");
});
