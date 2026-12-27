import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { listMagneto } from "../src/direct/ats/magneto.js";
import { runInventoryProbe, type EnablementContext, type InventoryBoard } from "../src/direct/discovery/inventory-probe.js";
import { runDirectTick, type TickDeps } from "../src/direct/tick.js";
import type { EmployerSourceRow } from "../src/db/direct-repository.js";
import type { HttpGet } from "../src/direct/types.js";

const FIXTURES = path.join(path.dirname(fileURLToPath(import.meta.url)), "fixtures", "direct", "magneto");
const rawMagneto = (name: string) => readFileSync(path.join(FIXTURES, name), "utf8");
const ORIGIN = "https://www.magneto365.com";
const CLARO_FACET = '\\"counters\\":[{\\"field\\":\\"company_show_slug\\",\\"counts\\":[{\\"id\\":\\"claro-colombia\\",\\"total\\":9}]}]';
const claroPage = () => rawMagneto("listing-claro-colombia-complete.html").replace('\\"counters\\":[]', CLARO_FACET);

test("REC-F4-002: listMagneto retries once on HTTP 504 or timeout, never on HTTP 500", async () => {
  const robots = rawMagneto("robots.magneto365.com.txt");
  let listingCalls = 0;
  const http504Then200: HttpGet = async (url) => {
    if (url === `${ORIGIN}/robots.txt`) return { status: 200, body: robots };
    listingCalls++;
    if (listingCalls === 1) return { status: 504, body: "Gateway Timeout" };
    return { status: 200, body: claroPage() };
  };
  const recovered = await listMagneto("claro-colombia", http504Then200, { detailBudget: 0, retryPauseMs: 0 });
  assert.equal(recovered.kind, "complete");
  assert.equal(listingCalls, 2);

  let timeoutCalls = 0;
  const httpTimeoutThen200: HttpGet = async (url) => {
    if (url === `${ORIGIN}/robots.txt`) return { status: 200, body: robots };
    timeoutCalls++;
    if (timeoutCalls === 1) throw new Error("The operation was aborted due to timeout");
    return { status: 200, body: claroPage() };
  };
  const afterTimeout = await listMagneto("claro-colombia", httpTimeoutThen200, { detailBudget: 0, retryPauseMs: 0 });
  assert.equal(afterTimeout.kind, "complete");
  assert.equal(timeoutCalls, 2);

  let err500Calls = 0;
  const http500: HttpGet = async (url) => {
    if (url === `${ORIGIN}/robots.txt`) return { status: 200, body: robots };
    err500Calls++;
    return { status: 500, body: "Missing company" };
  };
  const missing = await listMagneto("no-existe", http500, { detailBudget: 0, retryPauseMs: 0 });
  assert.deepEqual(missing, { kind: "error", detail: "HTTP 500" });
  assert.equal(err500Calls, 1, "HTTP 500 must not be retried");
});

test("REC-F4-002: runDirectTick serializes Magneto boards to max 1 in-flight", async () => {
  const robots = rawMagneto("robots.magneto365.com.txt");
  let magnetoInFlight = 0;
  let maxMagnetoInFlight = 0;
  const pauses: number[] = [];

  const sources: EmployerSourceRow[] = ["emp-a", "emp-b", "emp-c"].map((slug, idx) => ({
    id: `00000000-0000-0000-0000-00000000000${idx + 1}`,
    employerId: `10000000-0000-0000-0000-00000000000${idx + 1}`,
    employerSlug: slug,
    atsType: "magneto",
    atsRef: slug,
    lastBoardTotal: null,
    lastColombiaTotal: null,
    consecutiveSuspect: 0
  }));

  const deps: TickDeps = {
    http: async (url) => {
      if (url === `${ORIGIN}/robots.txt`) return { status: 200, body: robots };
      magnetoInFlight++;
      maxMagnetoInFlight = Math.max(maxMagnetoInFlight, magnetoInFlight);
      await new Promise((resolve) => setTimeout(resolve, 15));
      magnetoInFlight--;
      return { status: 500, body: "" };
    },
    saveListing: async () => ({ inserted: 0, updated: 0, closed: 0, markedMissing: 0, missingIds: [] }),
    recordOutcome: async () => undefined,
    closeConfirmed: async () => 0
  };

  const reports = await runDirectTick(sources, deps, new Date(), Number.POSITIVE_INFINITY, {
    magnetoHostPauseMs: 25,
    sleep: async (ms) => {
      pauses.push(ms);
    }
  });
  assert.equal(reports.length, 3);
  assert.equal(maxMagnetoInFlight, 1, "at most 1 Magneto board may run concurrently");
  assert.equal(pauses.length, 2, "pauses between consecutive Magneto boards");
});

test("REC-F4-003: runInventoryProbe serializes same-pod Workday probes and paces them", async () => {
  let wd5InFlight = 0;
  let maxWd5InFlight = 0;
  const podSleeps: number[] = [];
  const CLEAN: EnablementContext = {
    boardOwned: false,
    employerIds: [],
    sameAtsBoards: [],
    rejected: false,
    slugOwnerKey: null
  };

  const boards: InventoryBoard[] = [
    { id: "1", atsType: "workday", atsRef: "alpha/wd5/Careers", probeAttempts: 0 },
    { id: "2", atsType: "workday", atsRef: "beta/wd5/Careers", probeAttempts: 0 },
    { id: "3", atsType: "workday", atsRef: "gamma/wd1/Careers", probeAttempts: 0 }
  ];

  const http: HttpGet = async (url) => {
    const isWd5 = url.includes(".wd5.myworkdayjobs.com");
    if (url.endsWith("/robots.txt")) {
      if (isWd5) {
        wd5InFlight++;
        maxWd5InFlight = Math.max(maxWd5InFlight, wd5InFlight);
        await new Promise((resolve) => setTimeout(resolve, 15));
        wd5InFlight--;
      }
      return { status: 200, body: "User-agent: *\nDisallow: /" };
    }
    return { status: 404, body: "" };
  };

  const summary = await runInventoryProbe(boards, {
    http,
    now: () => new Date("2026-12-26T12:00:00Z"),
    agencyKeys: new Set(),
    execute: false,
    maxEnable: 10,
    deadlineAt: Number.POSITIVE_INFINITY,
    concurrency: 3,
    workdayPodPauseMs: 50,
    sleep: async (ms) => {
      podSleeps.push(ms);
    },
    isOwned: () => false,
    context: async () => CLEAN,
    promote: async () => ({ kind: "enabled" }),
    record: async () => undefined,
    log: () => undefined
  });

  assert.equal(summary.probed, 3);
  assert.equal(maxWd5InFlight, 1, "two wd5 boards never probe concurrently");
  assert.equal(podSleeps.length, 1, "second wd5 board waited for pod pause");
});
