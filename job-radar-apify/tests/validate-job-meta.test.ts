/**
 * Job page <title> and meta description (F5, contract §5) — pure, offline.
 * JMT-001 pins hashes computed on origin/main (4459862) before the change.
 * 2026-11-02 (job-modality.ts): the visible body no longer prints
 * "Modalidad: Presencial" for a job without modality evidence; that line is
 * the only difference in the re-pinned hashes (JobPosting, payload and
 * sitemap hashed separately were byte-identical before and after).
 */
import { decodeSpanishEntities } from "../src/lib/spanish-entities.js";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import {
  JOB_META_DESCRIPTION_MAX,
  JOB_TITLE_TAG_MAX,
  buildCompanyMeta,
  buildJobMeta,
  jobApplicationAnswers,
  buildJobTitleTag,
  buildJobPageBody,
  buildJobPagePayload,
  buildJobPosting,
  buildJobSitemapEntry,
  buildJobUrl,
  clipAtWord,
  firstSourceSentence,
  injectJobHeadMeta,
  isGoogleEligiblePage
} from "../src/lib/job-seo.js";
import { ROUTE_META, companiesDirectoryMeta, dashboardDescription } from "../src/lib/page-meta.js";
import {
  FIXTURE_NOW,
  META_FIXTURES,
  bareJob,
  boardJob,
  confidentialJob,
  fullJob,
  longTitleJob,
  messyJob,
  noCityJob,
  noCompanyJob,
  officialJob,
  remoteJob
} from "./fixtures/job-meta.js";

// buildJobPosting() reads the wall clock (job-freshness.ts); freeze it at
// FIXTURE_NOW so the fixed-date fixtures never age out of the 30-day window.
test.beforeEach(() => {
  test.mock.timers.enable({ apis: ["Date"], now: FIXTURE_NOW });
});
test.afterEach(() => {
  test.mock.timers.reset();
});

const sha = (value: unknown) =>
  createHash("sha256").update(typeof value === "string" ? value : JSON.stringify(value)).digest("hex");
const length = (text: string) => Array.from(text).length;

const UNCHANGED: Record<string, string> = {
  "aaaaaaaa-1111-4111-8111-111111111111": "b7b224a07792445fe59ffe93bc8d0898b5d404c20fa0eea8874670953ca07684",
  "bbbbbbbb-2222-4222-8222-222222222222": "09dfd5223a1357ca5a512e406ef31ee1e7757288560b70f93146574f2c1db867",
  "cccccccc-3333-4333-8333-333333333333": "149fa7b3ff08674348fc4e549b3efd31b8344c2ce8cca4158993fce18d553a47",
  "dddddddd-4444-4444-8444-444444444444": "e42c0979b918c6cccfe2457f92e9c74fe4f7e819d22e6ffde1b2c1add49a856e",
  "eeeeeeee-5555-4555-8555-555555555555": "4af8e998bb4e4f2b268518a5ea6a1ddbf78b987f4f26102dbbbc5978d3cc0447",
  "ffffffff-6666-4666-8666-666666666666": "e30ede55c0fce7b93c5950a525ee88fe60a63ee1dd20bc9a4d1b4e4c6f9843ad",
  "abababab-7777-4777-8777-777777777777": "177744d1b0260147e3cc4c2c1cadca697740ed7eae77844b1fc25c7b321acb9d",
  "cdcdcdcd-8888-4888-8888-888888888888": "c1aea3ef3ef4549fa317fe921bfe7d624548e1ac6128e4b0b9cfa57d18880f78",
  "efefefef-9999-4999-8999-999999999999": "805c3093a7ee901cb3f001a43a99dbd1f644c52b54856d0c28497e598369e268",
  "fafafafa-0000-4000-8000-000000000000": "6db90cbf42db58a18a81619d2b70e6d285e623d31037a7fdf03d0b6a1d0a18be"
};
// 2026-11-02 (/opiniones): ROUTE_META gained the "/opiniones" entry. Without
// that key the hash is still 306fc945…6f03e, so every existing page's meta is
// byte-identical; only the new entry changes it.
// 2026-11-06 (Bing "meta descriptions too short"): the company page and
// /empresas directory descriptions were lengthened on purpose (job-seo.ts
// buildCompanyMeta, page-meta.ts companiesDirectoryMeta). Before that change
// the hash was 86bb8fd1…c4ce2; titles, hub and dashboard meta are unchanged.
// 2026-12-05 (B2B M3): ROUTE_META gained "/para-empresas". Without that key
// the hash is still 52ead194…3ba49, so every existing page's meta is
// byte-identical; only the new entry changes it.
const OTHER_PAGES_UNCHANGED = "0f06bae823c0f96916db667163bcf28014f1219bebc84085e8a282dc2a90f960";

test("JMT-001 visible body, JobPosting, payload, canonical, robots verdict, sitemap and other pages' meta are unchanged", () => {
  for (const job of META_FIXTURES) {
    const actual = sha({
      body: buildJobPageBody(job),
      posting: buildJobPosting(job),
      payload: buildJobPagePayload(job),
      url: buildJobUrl(job),
      eligible: isGoogleEligiblePage(job),
      sitemap: buildJobSitemapEntry(job as Parameters<typeof buildJobSitemapEntry>[0])
    });
    assert.equal(actual, UNCHANGED[job.jobId], job.jobId);
    assert.equal(buildJobMeta(job).canonicalUrl, buildJobUrl(job));
  }
  // 2026-12-25: "/adaptar-cv" is new (noindex, behind CV_STUDIO_ENABLED). It is checked on its own
  // and left out here, so the hash of every existing page stays the one above.
  const { "/adaptar-cv": studio, ...existing } = ROUTE_META;
  assert.equal(studio.noindex, true);
  const other = sha({
    ROUTE_META: existing,
    dir: companiesDirectoryMeta("Colombia"),
    dash: dashboardDescription("CO", "Colombia"),
    company: buildCompanyMeta("Accenture Colombia", 12, "CO")
  });
  assert.equal(other, OTHER_PAGES_UNCHANGED, "hub, dashboard and company titles are untouched");
});

test("Spanish accents agree across visible text, snippet and JobPosting without expanding markup", () => {
  assert.equal(decodeSpanishEntities("&iquest;&Aacute;&Ntilde;&Uuml;? &amp; &lt;script&gt;"), "¿ÁÑÜ? &amp; &lt;script&gt;");
  const job = {
    ...fullJob,
    description: "Buscamos Contador P&uacute;blico para el equipo de Revisor&iacute;a fiscal.\n<script> &lt;script&gt;",
    requirements: ["Un a&ntilde;o de experiencia"]
  };
  const body = buildJobPageBody(job);
  const description = buildJobPosting(job)?.description;
  assert.ok(typeof description === "string" && body.includes(description));
  assert.match(description, /Contador Público/);
  assert.match(description, /Un año de experiencia/);
  assert.match(description, /&lt;script&gt; &amp;lt;script&amp;gt;/);
  assert.match(buildJobMeta(job).description, /Contador Público/);
});

test("JMT-002 full vacancy: title with city and company, description with type and the first real sentence", () => {
  const meta = buildJobMeta(fullJob);
  assert.equal(meta.title, "Oracle DBA en Bogota – Amaris Consulting | BuscoTrabajo");
  assert.equal(
    meta.description,
    "Oracle DBA en Amaris Consulting, Bogota, D.C., Capital District, Colombia. Tiempo completo. Únete a Amaris Consulting como Administrador de Bases de Datos…"
  );
});

test("JMT-003 a missing city or company is left out, never filled", () => {
  assert.equal(buildJobMeta(noCityJob).title, "Oracle DBA – Amaris Consulting | BuscoTrabajo");
  assert.ok(buildJobMeta(noCityJob).description.startsWith("Oracle DBA en Amaris Consulting. Tiempo completo. "));
  for (const job of [confidentialJob, noCompanyJob]) {
    const meta = buildJobMeta(job);
    assert.equal(meta.title, "Oracle DBA en Bogota | BuscoTrabajo", job.jobId);
    assert.ok(meta.description.startsWith("Oracle DBA, Bogota, D.C., Capital District, Colombia. "), job.jobId);
    assert.doesNotMatch(`${meta.title} ${meta.description}`, /confidencial/i);
  }
  assert.equal(
    buildJobMeta({ ...fullJob, title: "Inspector de Calidad", company: "Ejemplo", location: "Cali" }).title,
    "Inspector de Calidad en Cali – Ejemplo | BuscoTrabajo",
    "a city inside another word is not 'already in the title'"
  );
  assert.equal(buildJobMeta(remoteJob).title, "Oracle DBA – Amaris Consulting | BuscoTrabajo", "a remote job gets no city");
  assert.equal(buildJobMeta(bareJob).description, "Oracle DBA en Amaris Consulting, Bogota, D.C., Capital District, Colombia.");
});

test("JMT-004 compact search titles preserve the locality and full source fields", () => {
  const compact = "Especialista Senior en Gestión de Riesgos… en Bogota";
  assert.equal(buildJobMeta(longTitleJob).title, compact);
  assert.ok(buildJobMeta({ ...longTitleJob, location: "" }).title.endsWith("…"));
  assert.equal(buildJobMeta({ ...longTitleJob, company: "" }).title, compact);
  assert.ok(buildJobPageBody(longTitleJob).includes(`<h1>${longTitleJob.title}</h1>`));
  assert.equal(buildJobPosting(longTitleJob)?.title, longTitleJob.title);
  // Brand before city or employer.
  assert.equal(buildJobMeta(boardJob).title, "Analista de Riesgo <Crédito> & Cartera en Bogotá");
  assert.equal(
    buildJobMeta({ ...fullJob, title: "Practicante Universitario de Compras", location: "Medellín" }).title,
    "Practicante Universitario de Compras en Medellín"
  );
  assert.equal(
    firstSourceSentence("Practicante de Compras (Gestión de Proveedores) Lleva tus conocimientos a la práctica.", "Practicante de Compras"),
    "Lleva tus conocimientos a la práctica."
  );
  for (const job of META_FIXTURES) {
    const { title, description } = buildJobMeta(job);
    assert.ok(title.includes(job.title) || (title.includes("…") && job.title.startsWith(title.split("…")[0]!)), job.jobId);
    assert.ok(length(title) <= JOB_TITLE_TAG_MAX, `${job.jobId}: ${title}`);
    assert.ok(description.startsWith(job.title), job.jobId);
    assert.ok(length(description) <= JOB_META_DESCRIPTION_MAX || !description.includes(". "), `${job.jobId}: ${description}`);
  }
});

test("JMT-011 the same vacancy in several cities gets one <title> per city (Ubersuggest audit 2026-11-15)", () => {
  // Real public title, cities and employer of the five pages the audit found
  // sharing one <title>. "{title} en {city}" is 69-71 characters: before, the
  // city was dropped and all five read the bare job title.
  const title = "Gestor(a) comercial - colocación de productos financieros";
  const cities = ["Medellín", "Bucaramanga", "Zipaquirá", "Ibagué", "Manizales"];
  const titles = cities.map(
    (location, index) =>
      buildJobMeta({ ...fullJob, jobId: `0000000${index}-aaaa-4aaa-8aaa-aaaaaaaaaaaa`, title, company: "JOBANDTALENT CO SAS", location }).title
  );
  titles.forEach((tag, i) => assert.ok(tag.startsWith("Gestor(a) comercial") && tag.endsWith(`… en ${cities[i]}`) && length(tag) <= 60));
  assert.equal(new Set(titles).size, cities.length);
  // The brand goes before the company, the company before the city.
  const medium = { ...fullJob, title: "Asesor comercial de ventas", company: "Ejemplo SAS", location: "Bucaramanga" };
  assert.equal(buildJobMeta(medium).title, "Asesor comercial de ventas en Bucaramanga – Ejemplo SAS");
  assert.equal(
    buildJobMeta({ ...medium, company: "Empresa de Servicios Temporales Ejemplo" }).title,
    "Asesor comercial de ventas en Bucaramanga | BuscoTrabajo"
  );
  assert.equal(
    buildJobMeta({ ...medium, title: "Asesor comercial de ventas de productos de consumo", company: "" }).title,
    "Asesor comercial de ventas de productos… en Bucaramanga"
  );
});

test("JMT-005 description with markup, emoji, a repeated title and abbreviations", () => {
  const { title, description } = buildJobMeta(messyJob);
  assert.equal(title, "🎯Asesor(a) Comercial - Medellín📉 – Banco Ejemplo", "city already in the title is not repeated");
  const sentence = description.slice(`${messyJob.title} en Banco Ejemplo, Medellín, Antioquia. `.length);
  assert.equal(sentence, "¡Convierte cada interacción en una oportunidad $& de negocio $` con el Sr. Gómez!");
  assert.equal(
    firstSourceSentence("La Posición\nEstamos buscando un/a Controlling Sr. Analyst, con perfil financiero. Otra.", "X"),
    "Estamos buscando un/a Controlling Sr. Analyst, con perfil financiero."
  );
  assert.equal(firstSourceSentence("Envía tu hoja de vida a rrhh@example.invalid hoy mismo", "X"), null);
});

test("JMT-006 official portal vacancies follow the same rules", () => {
  const meta = buildJobMeta(officialJob);
  assert.equal(meta.title, "Ingeniero de Procesos en Sopó – Alpina | BuscoTrabajo");
  assert.equal(meta.description, "Ingeniero de Procesos en Alpina, Sopó, Cundinamarca. Tiempo completo. Diseñarás mejoras de proceso en planta.");
});

test("JMT-007 no boilerplate left in any description", () => {
  for (const job of META_FIXTURES) {
    assert.doesNotMatch(buildJobMeta(job).description, /Vacante agregada|en BuscoTrabajo —|portal oficial de empleo de/, job.jobId);
  }
});

test("JMT-008 the hydrated head equals the server one (built from the public payload)", () => {
  for (const job of META_FIXTURES) {
    assert.deepEqual(buildJobMeta(buildJobPagePayload(job).job), buildJobMeta(job), job.jobId);
  }
});

test("JMT-009 clipping never splits a word or a multibyte character", () => {
  assert.equal(clipAtWord("Únete a nuestro equipo de bodega", 20), "Únete a nuestro…");
  assert.equal(clipAtWord("corto", 20), "corto");
  assert.equal(clipAtWord("😀".repeat(30), 10), "", "no space to cut at: drop, never split");
  for (const job of META_FIXTURES) {
    assert.doesNotMatch(buildJobMeta(job).description, /[\uD800-\uDBFF](?![\uDC00-\uDFFF])/, job.jobId);
  }
});

test("JMT-010 injected head escapes source text and never expands $ patterns", () => {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const shell = fs.readFileSync(path.join(here, "..", "index.html"), "utf-8");
  const meta = { ...buildJobMeta(messyJob), title: `Cargo "<x>" $' $& $$ | BuscoTrabajo` };
  const html = injectJobHeadMeta(shell, meta);
  const escaped = /<meta name="description" content="([^"]*)"/.exec(html)?.[1] ?? "";
  assert.ok(escaped.includes("oportunidad $&amp; de negocio $` con"), escaped);
  assert.ok(html.includes(`<title>Cargo &quot;&lt;x&gt;&quot; $&#39; $&amp; $$ | BuscoTrabajo</title>`));
  assert.equal(html.match(/<title>/g)?.length, 1);
  assert.equal(html.match(/<meta name="description"/g)?.length, 1);
  for (const tag of ["og:title", "og:description", "twitter:title", "twitter:description"]) {
    assert.equal(html.match(new RegExp(`${tag}"`, "g"))?.length, 1, tag);
  }
  assert.ok(html.includes(`<meta property="og:description" content="${escaped}" />`));
  assert.ok(html.includes(`<link rel="canonical" href="${meta.canonicalUrl}" />`));
});

test("Truncated titles distinguish dates, places and public remote references", () => {
  const job = { ...longTitleJob, location: "Medellín Metropolitan Area", validThrough: "2027-01-27T02:30:00Z" };
  const title = buildJobTitleTag(job);
  assert.match(title, /Medellín · vence 26\/0?1$/);
  assert.ok(length(title) <= 60);
  assert.notEqual(title, buildJobTitleTag({ ...job, validThrough: "2027-01-27" }));
  const multi = { ...longTitleJob, source: "Magneto", location: "Girardota, Bello, Medellín" };
  assert.match(buildJobTitleTag(multi), /Girardota, Bello…$/);
  const remote = { ...remoteJob, title: longTitleJob.title, url: "https://apply.workable.com/j/123456789A?key=secret" };
  assert.match(buildJobTitleTag(remote), /ref\. 123456789A$/);
  assert.doesNotMatch(JSON.stringify(jobApplicationAnswers(remote)), /secret/);
  assert.doesNotMatch(buildJobTitleTag({ ...remote, url: remote.url.replace(".com", ".com.invalid") }), /123456789A/);
  assert.match(JSON.stringify(jobApplicationAnswers({ ...fullJob, description: "Salario: $123" })), /remuneración/);
  assert.match(JSON.stringify(jobApplicationAnswers({ ...fullJob, url: "https://jobs.lenovo.com/", description: "Req #\n\nWD12345678" })), /WD12345678/);
});

test("Same-grade roles keep their specialty when city and closing date coincide", () => {
  const base = { ...fullJob, location: "Bogotá, Colombia", validThrough: "2027-02-27T05:00:00Z" };
  for (const specialty of ["Análisis de Márgenes de Negocio", "Mesa de Distribución"]) {
    const job = { ...base, title: "Profesional Universitario (a) de " + specialty };
    const tag = buildJobTitleTag(job);
    assert.ok(tag.includes(specialty.split(" de Negocio")[0]));
    assert.ok(tag.endsWith(" en Bogotá") && length(tag) <= JOB_TITLE_TAG_MAX);
    assert.ok(buildJobPageBody(job).includes(job.title));
  }
});

test("Short anonymous titles only add a known deadline", () => {
  const job = { ...confidentialJob, title: "Cajero Ipiales", location: "Ipiales", validThrough: "2027-02-28" };
  assert.match(buildJobTitleTag(job), /^Cajero Ipiales · vence 28\/0?2 \| BuscoTrabajo$/);
  assert.equal(buildJobTitleTag({ ...job, validThrough: undefined }), "Cajero Ipiales | BuscoTrabajo");
  assert.doesNotMatch(buildJobTitleTag({ ...job, isLocked: true }), /vence/);
});

test("Job answers expose only the public host and a source-stated deadline", () => {
  const job = { ...fullJob, url: "https://example.invalid/path?test=hidden", validThrough: "2026-12-08T02:30:00Z" };
  const answers = jobApplicationAnswers(job);
  assert.match(answers[0]!.answer, /example\.invalid/);
  assert.doesNotMatch(answers[0]!.answer, /hidden/);
  assert.match(answers[1]!.answer, /7 de diciembre de 2026/);
  assert.equal(jobApplicationAnswers({ ...job, validThrough: undefined }).length, 1);
  for (const validThrough of ["2026-12-08", "2026-12-08T00:00:00.000Z"]) {
    const answer = jobApplicationAnswers({ ...job, validThrough })[1]!.answer;
    assert.match(answer, /8 de diciembre de 2026/);
    assert.doesNotMatch(answer, /\d:\d/);
  }
  for (const validThrough of ["2026-02-30", "invalid"]) {
    assert.equal(jobApplicationAnswers({ ...job, validThrough }).length, 1);
  }
  assert.match(jobApplicationAnswers({ ...job, country: "VE" })[1]!.answer, /hora de Caracas/);
  assert.deepEqual(jobApplicationAnswers({ ...job, isLocked: true }), []);
  assert.deepEqual(jobApplicationAnswers({ ...job, url: "javascript:alert(1)" }), []);
});
