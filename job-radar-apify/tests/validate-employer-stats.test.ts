import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildStatsRows,
  createStatsFlusher,
  EmployerStatsUnavailableError,
  employerStatsEnabled,
  isLikelyBot,
  jobIdsIn,
  parseStatsBeacon,
  statsCategory,
  statsDay,
  StatsBuffer,
  STATS_MAX_FLUSH_FAILURES,
  type StatsJob,
  type StatsRow
} from "../src/lib/employer-stats.js";
import { resetStatsBeaconsForTest, sendStatsBeacon, statsBeaconFor } from "../src/lib/analytics.js";

const JOB_A = "11111111-2222-4333-8444-555555555555";
const JOB_B = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const CHROME = "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36";

test("flag is off unless explicitly on", () => {
  assert.equal(employerStatsEnabled({}), false);
  assert.equal(employerStatsEnabled({ EMPLOYER_STATS_ENABLED: "false" }), false);
  assert.equal(employerStatsEnabled({ EMPLOYER_STATS_ENABLED: "yes please" }), false);
  assert.equal(employerStatsEnabled({ EMPLOYER_STATS_ENABLED: "true" }), true);
  assert.equal(employerStatsEnabled({ EMPLOYER_STATS_ENABLED: " ON " }), true);
});

test("beacon parsing accepts only the two known shapes", () => {
  assert.deepEqual(parseStatsBeacon({ m: "job_view", j: JOB_A.toUpperCase() }), { metric: "job_view", jobId: JOB_A });
  assert.deepEqual(parseStatsBeacon({ m: "outbound_apply", j: JOB_B }), { metric: "outbound_apply", jobId: JOB_B });
  assert.deepEqual(parseStatsBeacon({ m: "company_page_view", c: "mercado-libre", k: "CO" }), {
    metric: "company_page_view",
    companySlug: "mercado-libre",
    country: "CO"
  });
  for (const bad of [
    null,
    [],
    "job_view",
    { m: "job_view", j: "unknown" },
    { m: "job_view", j: `${JOB_A}' OR 1=1` },
    { m: "sign_up", j: JOB_A },
    { m: "company_page_view", c: "Mercado Libre", k: "CO" },
    { m: "company_page_view", c: "mercado-libre", k: "US" },
    { m: "company_page_view", c: "a".repeat(121), k: "VE" },
    { m: "company_page_view", c: "", k: "CO" }
  ]) {
    assert.equal(parseStatsBeacon(bad), null, JSON.stringify(bad));
  }
});

test("bots and empty user agents are not counted", () => {
  assert.equal(isLikelyBot(CHROME), false);
  for (const ua of [undefined, "", "x", "Googlebot/2.1 (+http://www.google.com/bot.html)", "curl/8.4.0", "HeadlessChrome/120 Mozilla/5.0", "python-requests/2.31"]) {
    assert.equal(isLikelyBot(ua), true, String(ua));
  }
});

test("buffer is bounded and restores after a failed flush", () => {
  const buffer = new StatsBuffer(2);
  assert.equal(buffer.add({ metric: "job_view", jobId: JOB_A }), true);
  assert.equal(buffer.add({ metric: "job_view", jobId: JOB_A }), true);
  assert.equal(buffer.add({ metric: "outbound_apply", jobId: JOB_A }), true);
  assert.equal(buffer.add({ metric: "job_view", jobId: JOB_B }), false);
  assert.equal(buffer.size, 2);
  assert.equal(buffer.dropped, 1);
  const drained = buffer.drain();
  assert.equal(buffer.size, 0);
  assert.equal(drained.get(`job_view|j|${JOB_A}`), 2);
  assert.deepEqual(jobIdsIn(drained), [JOB_A]);
  buffer.add({ metric: "job_view", jobId: JOB_A });
  buffer.restore(drained);
  assert.equal(buffer.drain().get(`job_view|j|${JOB_A}`), 3);
});

test("day is the Bogotá calendar day", () => {
  assert.equal(statsDay(new Date("2026-12-06T04:30:00Z")), "2026-12-05");
  assert.equal(statsDay(new Date("2026-12-06T05:30:00Z")), "2026-12-06");
});

test("category uses the most specific role and falls back to otros", () => {
  assert.equal(statsCategory("Auxiliar Administrativo - Bogotá"), "auxiliar-administrativo");
  assert.equal(statsCategory(""), "otros");
  assert.equal(statsCategory(null), "otros");
  assert.equal(statsCategory("zzqx"), "otros");
});

test("rows aggregate per country, company, city and category; placeholders and purged ids skipped", () => {
  const counts = new Map<string, number>([
    [`job_view|j|${JOB_A}`, 3],
    [`outbound_apply|j|${JOB_A}`, 1],
    [`job_view|j|${JOB_B}`, 2],
    ["job_view|j|99999999-9999-4999-8999-999999999999", 5],
    ["company_page_view|c|VE|empresas-polar", 4]
  ]);
  const jobs = new Map<string, StatsJob>([
    [JOB_A, { id: JOB_A, title: "Auxiliar Administrativo", company: "Mercado Libre", location: "Bogotá, Colombia", country: "CO" }],
    [JOB_B, { id: JOB_B, title: "Auxiliar Administrativo", company: "Confidencial", location: null, country: "CO" }]
  ]);
  const rows = buildStatsRows("2026-12-05", counts, jobs);
  const get = (country: string, dimType: string, dimKey: string, metric: string) =>
    rows.find((r) => r.country === country && r.dimType === dimType && r.dimKey === dimKey && r.metric === metric)?.count;
  assert.equal(get("CO", "total", "all", "job_view"), 5);
  assert.equal(get("CO", "total", "all", "outbound_apply"), 1);
  assert.equal(get("CO", "company", "mercado-libre", "job_view"), 3);
  assert.equal(get("CO", "company", "confidencial", "job_view"), undefined);
  assert.equal(get("CO", "city", "bogota", "job_view"), 3);
  assert.equal(get("CO", "city", "sin-ciudad", "job_view"), 2);
  assert.equal(get("CO", "category", "auxiliar-administrativo", "job_view"), 5);
  assert.equal(get("VE", "company", "empresas-polar", "company_page_view"), 4);
  assert.ok(rows.every((r) => r.day === "2026-12-05" && r.count > 0));
});

test("flusher: one upsert per flush, keeps counts on failure, disables itself without the table", async () => {
  const buffer = new StatsBuffer();
  const upserts: StatsRow[][] = [];
  let mode: "ok" | "fail" | "missing" = "ok";
  const logs: string[] = [];
  const flusher = createStatsFlusher({
    buffer,
    fetchJobs: async (ids) =>
      new Map(ids.map((id) => [id, { id, title: "Cajero", company: "Éxito", location: "Medellín", country: "CO" }])),
    upsert: async (rows) => {
      if (mode === "fail") throw new Error("connection reset");
      if (mode === "missing") throw new EmployerStatsUnavailableError();
      upserts.push(rows);
    },
    now: () => new Date("2026-12-05T15:00:00Z"),
    log: (m) => logs.push(m)
  });
  assert.equal(await flusher.flush(), 0);
  assert.equal(upserts.length, 0);

  buffer.add({ metric: "job_view", jobId: JOB_A });
  assert.ok((await flusher.flush()) > 0);
  assert.equal(upserts.length, 1);
  assert.equal(buffer.size, 0);

  mode = "fail";
  buffer.add({ metric: "job_view", jobId: JOB_A });
  assert.equal(await flusher.flush(), 0);
  assert.equal(buffer.size, 1);

  mode = "missing";
  assert.equal(await flusher.flush(), 0);
  assert.equal(flusher.disabled, true);
  buffer.add({ metric: "job_view", jobId: JOB_B });
  assert.equal(await flusher.flush(), 0);
  assert.equal(upserts.length, 1);
  assert.ok(logs.some((m) => m.includes("no existe")));
});

test("browser beacon only for counted job events with a real posting id", () => {
  assert.deepEqual(statsBeaconFor("view_job", { job_id: JOB_A }), { m: "job_view", j: JOB_A });
  assert.deepEqual(statsBeaconFor("select_job", { job_id: JOB_B.toUpperCase() }), { m: "job_view", j: JOB_B });
  assert.deepEqual(statsBeaconFor("outbound_apply", { job_id: JOB_A }), { m: "outbound_apply", j: JOB_A });
  assert.equal(statsBeaconFor("view_job", { job_id: "unknown" }), null);
  assert.equal(statsBeaconFor("search", { job_id: JOB_A }), null);
  assert.equal(statsBeaconFor("apply_gate_open", { job_id: JOB_A }), null);
});

test("company keys that only differ past the column limit merge into one row", () => {
  const prefix = "a".repeat(160);
  const counts = new Map<string, number>([
    [`company_page_view|c|CO|${prefix}-uno`, 1],
    [`company_page_view|c|CO|${prefix}-dos`, 2]
  ]);
  const rows = buildStatsRows("2026-12-05", counts, new Map());
  assert.equal(rows.length, 1);
  assert.equal(rows[0].dimKey.length, 160);
  assert.equal(rows[0].count, 3);
});

test("a batch that keeps failing is dropped after the retry cap", async () => {
  const buffer = new StatsBuffer();
  const logs: string[] = [];
  const flusher = createStatsFlusher({
    buffer,
    fetchJobs: async () => new Map(),
    upsert: async () => {
      throw new Error("deterministic failure");
    },
    log: (m) => logs.push(m)
  });
  buffer.add({ metric: "company_page_view", companySlug: "exito", country: "CO" });
  for (let i = 1; i < STATS_MAX_FLUSH_FAILURES; i++) {
    await flusher.flush();
    assert.equal(buffer.size, 1, `kept after failure ${i}`);
  }
  await flusher.flush();
  assert.equal(buffer.size, 0);
  assert.equal(flusher.disabled, false);
  assert.ok(logs.some((m) => m.includes("dropped")));
});

test("the browser sends each beacon once per tab", () => {
  const sent: unknown[] = [];
  const original = Object.getOwnPropertyDescriptor(globalThis, "navigator");
  Object.defineProperty(globalThis, "navigator", {
    configurable: true,
    value: { sendBeacon: (url: string, body: string) => (sent.push([url, body]), true) }
  });
  try {
    resetStatsBeaconsForTest();
    assert.equal(sendStatsBeacon({ m: "job_view", j: JOB_A }), true);
    assert.equal(sendStatsBeacon({ m: "job_view", j: JOB_A }), false);
    assert.equal(sendStatsBeacon({ m: "outbound_apply", j: JOB_A }), true);
    assert.equal(sent.length, 2);
    assert.deepEqual(sent[0], ["/api/metrics", JSON.stringify({ m: "job_view", j: JOB_A })]);
  } finally {
    if (original) Object.defineProperty(globalThis, "navigator", original);
    resetStatsBeaconsForTest();
  }
});
