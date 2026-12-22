import { IncomingMessage, ServerResponse } from "node:http";
import { Socket } from "node:net";
import { Duplex } from "node:stream";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { renderDocsPage } from "../src/partner-api/docs-page.js";
import { DOCS_DESCRIPTION, DOCS_HEADING, DOCS_PATH, DOCS_TITLE } from "../src/partner-api/docs-seo.js";
import { DOCS_CSP } from "../src/partner-api/docs-style.js";
import { ENDPOINTS } from "../src/partner-api/endpoints.js";
import { PartnerError } from "../src/partner-api/errors.js";
import { JOB_FILTERS } from "../src/partner-api/job-filters.js";
import { generateKey, hashKey, isLiveKeyShape, keyHint, SANDBOX_KEY } from "../src/partner-api/keys.js";
import { ClientConcurrency, delivered, Gate, IpWindow, RateLimiter } from "../src/partner-api/limits.js";
import { buildOpenApi } from "../src/partner-api/openapi.js";
import { decodeCursor, encodeCursor, parseParams } from "../src/partner-api/params.js";
import { bogotaDay, dayResetsAt, effectivePlan, parseOverrides, periodFor, periodResetsAt, PLANS } from "../src/partner-api/plans.js";
import { buildSalaries } from "../src/partner-api/refresh.js";
import { COMPONENT_SCHEMAS } from "../src/partner-api/schemas.js";
import { SandboxStore } from "../src/partner-api/store-sandbox.js";
import { stripContacts, transformJobs, type RawJob } from "../src/partner-api/transform.js";
import { PARTNER_DOCS_PATH } from "../src/config.js";
import { publicJobsMaxDepth } from "../src/lib/public-job-paging.js";
import { schemaErrors } from "./partner-api-schema.js";

const codeOf = (fn: () => unknown): string => {
  try {
    fn();
  } catch (error) {
    if (error instanceof PartnerError) return error.code;
    throw error;
  }
  return "ok";
};

const raw = (over: Partial<RawJob> = {}): RawJob => ({
  id: "11111111-1111-4111-8111-111111111111", title: "Contador Público", company: "ACME S.A.S.", company_key: "acme", location: "Bogotá, D.C.",
  country: "CO", url: "https://example.com/1", source: "Elempleo", sources: ["Elempleo", "Computrabajo"], published_at: "2026-12-01T10:00:00.123Z",
  created_at: "2026-12-01T11:00:00Z", valid_through: null, description: null, requirements: [], technologies: [], employment_type: null,
  salary_min: null, salary_max: null, salary_currency: null, salary_raw: null, remote_type: null, vacancy_key: "k", content_hash: "h", ...over
});

test("contacts are removed and amounts, dates and references are not", () => {
  for (const contact of ["ana.perez@empresa.com.co", "ana(at)empresa.com", "3001234567", "300 123 4567", "+57 300-123-4567", "(601) 234 5678", "0414-1234567", "+58 412 123 45 67", "https://wa.me/573001234567", "310.123.45.67"]) {
    const out = stripContacts(`Escribe a ${contact} hoy`);
    assert.equal(out, "Escribe a [contacto omitido] hoy", contact);
  }
  for (const safe of ["Salario $3.500.000 a $4.200.000", "$ 3,500,000", "Ref. 123456789012", "Lunes 8:00 a 17:00", "2026-12-21", "NIT 900.123.456-7", "Ley 1581 de 2012", "Bono de 2.450.000,50"]) {
    assert.equal(stripContacts(safe), safe);
  }
});

test("a vacancy keeps every row, names what is missing and never guesses", () => {
  const [job] = transformJobs([raw()]);
  assert.deepEqual(schemaErrors(COMPONENT_SCHEMAS.Job!, job!.payload), []);
  assert.equal(job!.payload.salary, null);
  assert.equal(job!.payload.location.city, "Bogotá");
  assert.ok(job!.payload.roles.includes("Contador Público"));
  assert.deepEqual(job!.payload.missing_fields, ["workplace_type", "employment_type", "salary", "description", "requirements", "technologies"]);
  assert.equal(job!.published_at, "2026-12-01T10:00:00.123Z");

  const [bare] = transformJobs([raw({ company: "Confidencial", company_key: "confidencial", location: null, country: null, sources: null })]);
  assert.deepEqual(bare!.payload.company, { id: null, name: null });
  assert.ok(bare!.payload.missing_fields.includes("location"));

  const [noCurrency] = transformJobs([raw({ salary_min: "2000", salary_raw: "2000 al mes" })]);
  assert.deepEqual(noCurrency!.payload.salary, { min: null, max: null, currency: null, raw: "2000 al mes" });
  const [zero] = transformJobs([raw({ salary_min: "0", salary_max: "3000000", salary_currency: "COP" })]);
  assert.deepEqual(zero!.payload.salary, { min: null, max: 3_000_000, currency: "COP", raw: null });
  const [off] = transformJobs([raw()], ["Computrabajo"]);
  assert.deepEqual(off!.payload.source.all, ["Elempleo"]);
  // An unreliable employment type is not passed on (employment-type-trust.ts).
  assert.equal(transformJobs([raw({ source: "Magneto", employment_type: "FULL_TIME" })])[0]!.payload.employment_type, null);
});

test("parameters: strict, clear and typed", () => {
  const specs = ENDPOINTS.find((endpoint) => endpoint.path === "/jobs")!.params;
  const parse = (query: string) => parseParams(specs, new URLSearchParams(query));
  assert.deepEqual(parse("city=bogota&limit=10"), { city: "Bogotá", limit: 10 });
  assert.equal(parse("").limit, 50);
  assert.equal(parse("published_from=2026-12-01").published_from, "2026-12-01T00:00:00.000Z");
  for (const bad of ["ciudad=Cali", "limit=0", "limit=501", "limit=1.5", "limit=1&limit=2", "city=Atlantis", "country=US", "has_salary=si", "published_from=2026-02-31", "published_from=ayer", "q=", `q=${"a".repeat(121)}`, "q=a%00b"]) {
    assert.equal(codeOf(() => parse(bad)), "invalid_parameter", bad);
  }
});

test("cursors only work with the route and filters that made them", () => {
  const cursor = encodeCursor("jobs", [1, 2], { country: "CO" });
  assert.deepEqual(decodeCursor("jobs", cursor, ["number", "number"], { country: "CO", limit: 5 }), [1, 2]);
  assert.equal(codeOf(() => decodeCursor("jobs", cursor, ["number", "number"], { country: "VE" })), "invalid_cursor");
  assert.equal(codeOf(() => decodeCursor("changes", cursor, ["number"])), "invalid_cursor");
  for (const bad of ["x", "e30", Buffer.from('["jobs","",-1,2]').toString("base64url")]) assert.equal(codeOf(() => decodeCursor("jobs", bad, ["number", "number"])), "invalid_cursor");
});

test("plans: periods follow Bogotá and overrides are checked", () => {
  const lastNight = new Date("2027-01-01T04:59:59Z"); // still Dec 31 in Bogotá
  assert.equal(bogotaDay(lastNight), "2026-12-31");
  assert.equal(periodFor(PLANS.pro, lastNight), 202612);
  assert.equal(periodFor(PLANS.prueba, lastNight), 0);
  assert.equal(periodResetsAt(PLANS.pro, lastNight), "2027-01-01T05:00:00.000Z");
  assert.equal(dayResetsAt(lastNight).toISOString(), "2027-01-01T05:00:00.000Z");
  assert.equal(effectivePlan("basico", { requests_per_day: 7 }).requests_per_day, 7);
  for (const bad of [{ price: 1 }, { requests_per_day: 0 }, { requests_per_day: 1.5 }, { requests_per_day: "5" }, { __proto__x: 1 }, []]) assert.throws(() => parseOverrides(bad));
});

test("keys are random, recognisable and stored only as a hash", () => {
  const key = generateKey();
  assert.ok(isLiveKeyShape(key));
  assert.notEqual(key, generateKey());
  assert.equal(hashKey(key).length, 64);
  assert.ok(!keyHint(key).includes(key.slice(14, 40)));
  assert.ok(!isLiveKeyShape(SANDBOX_KEY));
});

test("limiters: rate, concurrency, queue and bad keys per IP", async () => {
  const rate = new RateLimiter();
  for (let i = 0; i < 4; i++) rate.take(1, 2, 1_000);
  assert.equal(codeOf(() => rate.take(1, 2, 1_000)), "rate_limit_exceeded");
  rate.take(2, 2, 1_000);
  rate.take(1, 2, 1_500);

  const clients = new ClientConcurrency();
  const leave = clients.enter(1, 1);
  assert.equal(codeOf(() => clients.enter(1, 1)), "too_many_concurrent_requests");
  leave();
  leave();
  clients.enter(1, 1);

  const gate = new Gate(1, 1, 30);
  const first = await gate.enter();
  const second = gate.enter();
  await assert.rejects(gate.enter(), { code: "server_busy" });
  first();
  const leaveSecond = await second;
  await assert.rejects(gate.enter(), { code: "server_busy" }); // waited 30 ms
  leaveSecond();
  (await gate.enter())();

  const ips = new IpWindow(2, 1_000, 2);
  ips.add("a", 0);
  assert.equal(ips.blocked("a", 1), false);
  ips.add("a", 1);
  assert.equal(ips.blocked("a", 2), true);
  assert.equal(ips.blocked("a", 1_001), false);
});

test("salary groups need 30 vacancies", () => {
  const rows = Array.from({ length: 30 }, (_, i) => ({ city: i < 29 ? "Cali" : null, roles: [], salary_low: String(1_000 + i), salary_top: String(1_000 + i), salary_currency: "COP" }));
  assert.deepEqual(buildSalaries(rows), [{ city: null, role: null, currency: "COP", sample: 30, p25: 1_007, median: 1_015, p75: 1_022 }]);
});

test("OpenAPI and the docs page come from the registry", async () => {
  const spec = buildOpenApi() as { paths: Record<string, { get: { parameters: { name: string }[] } }> };
  assert.deepEqual(Object.keys(spec.paths), ENDPOINTS.map((endpoint) => endpoint.path));
  assert.equal(new Set(ENDPOINTS.map((endpoint) => endpoint.operationId)).size, ENDPOINTS.length);
  for (const [, name] of JSON.stringify(spec).matchAll(/#\/components\/schemas\/(\w+)/g)) assert.ok(COMPONENT_SCHEMAS[name!], name);
  const html = await renderDocsPage();
  // The policy lets exactly this script run.
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)![1]!;
  assert.ok(DOCS_CSP.includes(createHash("sha256").update(script).digest("base64")), "hash del script");
  assert.equal(html.replace(/<script type="application\/ld\+json">/g, "").split("<script").length, 2);
  assert.ok(!/ on\w+="/.test(html), "sin eventos en línea");
  for (const endpoint of ENDPOINTS) assert.ok(html.includes(`id="${endpoint.operationId}"`), endpoint.path);
  for (const name of Object.keys(JOB_FILTERS)) {
    assert.ok(spec.paths["/jobs"]!.get.parameters.some((param) => param.name === name), name);
    assert.ok(html.includes(`<code>${name}</code>`), name);
  }
  for (const [, anchor] of html.matchAll(/href="#([\w-]+)"/g)) assert.ok(html.includes(`id="${anchor}"`), `ancla ${anchor}`);
  assert.ok(!/undefined|\[object/.test(html));
  assert.ok(!/COP \d|\$\s?\d{2,}/.test(html), "sin precios");
});

test("the docs page is ready for search engines", async () => {
  const html = await renderDocsPage();
  assert.ok(DOCS_TITLE.length <= 60 && DOCS_DESCRIPTION.length <= 155, `${DOCS_TITLE.length} / ${DOCS_DESCRIPTION.length}`);
  for (const tag of [`<title>${DOCS_TITLE}</title>`, `<link rel="canonical" href="https://buscotrabajo.co/partner/docs">`, `<h1>${DOCS_HEADING}</h1>`, `<meta name="description" content="${DOCS_DESCRIPTION}">`]) {
    assert.equal(html.split(tag).length, 2, tag);
  }
  assert.equal(html.split("<h1").length, 2);
  assert.ok(!/noindex/.test(html));
  const [article, trail] = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(([, body]) => JSON.parse(body!));
  assert.equal(article["@type"], "TechArticle");
  assert.equal(trail.itemListElement.at(-1).item, "https://buscotrabajo.co/partner/docs");
  assert.equal(PARTNER_DOCS_PATH, DOCS_PATH, "el enlace del sitio");
});

test("sandbox records have the live shape", async () => {
  const store = new SandboxStore();
  const jobs = await store.listJobs({}, 99, null, 100);
  assert.equal(jobs.length, (await store.state()).catalog_total);
  for (const job of jobs) assert.deepEqual(schemaErrors(COMPONENT_SCHEMAS.Job!, job.payload), []);
  assert.equal((await store.listJobs({ city: "Bogotá" }, 99, null, 100)).length, 2);
  assert.equal((await store.listJobs({ country: "VE" }, 99, null, 100)).length, 2, "incluye la remota sin país");
  assert.equal((await store.listJobs({ salary_min: 4_000_000 }, 99, null, 100)).length, 1);
});

test("the depth of the site list is optional and validated", () => {
  assert.deepEqual([undefined, "", "abc", "-1", "0", "24", "2400"].map((value) => publicJobsMaxDepth(value)), [Infinity, Infinity, Infinity, Infinity, Infinity, Infinity, 2400]);
});

test("the public agent surface does not mention the partner API", () => {
  for (const file of ["../src/lib/agent-readiness.ts", "../src/server/routes/agent-readiness.ts"]) {
    assert.ok(!readFileSync(new URL(file, import.meta.url), "utf8").includes("/partner"), file);
  }
});

test("an answer nobody reads keeps its slot and is cut", async () => {
  const answer = (accepts: boolean) => {
    // A socket whose writes never complete: what Linux does when the client does not read.
    const socket = new Duplex({ read: () => undefined, write: (_chunk, _encoding, done) => void (accepts && done()) });
    const res = new ServerResponse(new IncomingMessage(new Socket()));
    res.assignSocket(socket as unknown as Socket);
    res.end("x".repeat(100_000));
    return res;
  };
  await delivered(answer(true), 5_000);
  const stalled = answer(false);
  let done = false;
  const wait = delivered(stalled, 150).then(() => (done = true));
  await new Promise((resolve) => setTimeout(resolve, 50));
  assert.equal(done, false, "sigue ocupando su lugar");
  await wait;
  assert.equal(stalled.destroyed, true, "se corta al cumplirse el plazo");
});
