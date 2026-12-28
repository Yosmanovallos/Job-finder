import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  allocateDiscoveryQueue,
  FOCUS_PRESETS,
  FOCUS_SOURCES,
  focusFromArgs,
  isDueInQueue,
  parseFocusSources,
  resolveScheduledFocusSlot,
  SCHEDULED_ROTATION_SEQUENCE,
  sourcesForFocusSlot,
  summarizeSourceCensus
} from "../src/direct/discovery/source-focus.js";
import type { SourceCoverageRow } from "../src/db/direct-discovery-repository.js";

test("focus sources are validated, de-duplicated and never free text", () => {
  assert.deepEqual(parseFocusSources(" Indeed,Glassdoor,Indeed "), ["Indeed", "Glassdoor"]);
  assert.throws(() => parseFocusSources("Indeed,Glasdoor"), /desconocida: Glasdoor/);
  assert.throws(() => parseFocusSources("Indeed'; DROP TABLE jobs;--"), /desconocida/);
  assert.throws(() => parseFocusSources(" , "), /vacío/);
  assert.deepEqual(FOCUS_PRESETS["browser-boards"], ["Indeed", "Glassdoor"]);
  assert.deepEqual(FOCUS_PRESETS["professional-boards"], ["LinkedIn", "Torre"]);
  assert.deepEqual(FOCUS_PRESETS["regional-boards"], ["Elempleo", "Magneto", "Jooble"]);
});

test("focus flags are mutually exclusive and require the live directory", () => {
  assert.equal(focusFromArgs(["--limit", "10"]), null, "no flag = all job boards");
  assert.deepEqual(focusFromArgs(["--focus-computrabajo"]), ["Computrabajo"]);
  assert.deepEqual(focusFromArgs(["--focus-sources", "Indeed,Glassdoor", "--dry-run"]), ["Indeed", "Glassdoor"]);
  assert.deepEqual(focusFromArgs(["--focus-preset", "professional-boards"]), ["LinkedIn", "Torre"]);
  assert.equal(focusFromArgs(["--focus-preset", "all"]), null);
  assert.throws(() => focusFromArgs(["--focus-computrabajo", "--focus-sources", "Indeed"]), /excluyentes/);
  assert.throws(() => focusFromArgs(["--focus-preset", "rotate", "--focus-computrabajo"]), /excluyentes/);
  assert.throws(() => focusFromArgs(["--focus-sources", "Indeed", "--candidates-file", "x.json"]), /directorio vivo/);
  assert.throws(() => focusFromArgs(["--focus-computrabajo", "--candidates-file", "x.json"]), /directorio vivo/);
  assert.throws(() => focusFromArgs(["--focus-preset", "rotate", "--candidates-file", "x.json"]), /directorio vivo/);
  assert.throws(() => focusFromArgs(["--focus-sources", "--dry-run"]), /requiere una lista/);
  assert.throws(() => focusFromArgs(["--focus-preset"]), /requiere un nombre/);
  assert.throws(() => focusFromArgs(["--focus-preset", "inventado"]), /desconocido/);
});

test("scheduled rotation covers every job board across six 8-hour UTC slots and supports instant rollback", () => {
  const seenSources = new Set<string>();
  let sawAllSlot = false;
  const baseMs = Date.UTC(2026, 11, 26, 0, 0, 0);
  for (let i = 0; i < SCHEDULED_ROTATION_SEQUENCE.length; i++) {
    const at = new Date(baseMs + i * 8 * 3_600_000);
    const slot = resolveScheduledFocusSlot(at);
    const sources = sourcesForFocusSlot(slot);
    if (sources === null) sawAllSlot = true;
    else for (const src of sources) seenSources.add(src);
  }
  assert.equal(sawAllSlot, true, "rotation includes an unfocused all-boards slot");
  assert.deepEqual([...seenSources].sort(), [...FOCUS_SOURCES].sort(), "every supported job board is visited");

  // Instant rollback via repository variable without code changes.
  assert.deepEqual(
    focusFromArgs(["--focus-preset", "rotate"], {
      now: new Date(baseMs + 8 * 3_600_000),
      scheduleOverride: "computrabajo"
    }),
    ["Computrabajo"]
  );
});

test("allocateDiscoveryQueue reserves 20% interleaved capacity for 1-4 vacancy long-tail employers", () => {
  const pool = [
    ...Array.from({ length: 20 }, (_, i) => ({ companyKey: `big${i}`, directoryCount: 50 - i })),
    ...Array.from({ length: 10 }, (_, i) => ({ companyKey: `small${i}`, directoryCount: (i % 4) + 1 }))
  ];
  const allocated = allocateDiscoveryQueue(pool, 10, 0.2, 4);
  assert.equal(allocated.length, 10);
  const smallPicked = allocated.filter((item) => item.directoryCount <= 4);
  const bigPicked = allocated.filter((item) => item.directoryCount > 4);
  assert.equal(smallPicked.length, 2, "20% of 10 reserved for long-tail 1-4 vacancy employers");
  assert.equal(bigPicked.length, 8);
  // Early deadline after 5 items must already include at least 1 long-tail employer.
  assert.ok(allocated.slice(0, 5).some((item) => item.directoryCount <= 4));
  // Zero tail share keeps strict head order.
  assert.ok(allocateDiscoveryQueue(pool, 10, 0, 4).every((item) => item.directoryCount > 4));
});

function row(companyKey: string, directoryCount: number, extra: Partial<SourceCoverageRow> = {}): SourceCoverageRow {
  return { companyKey, companyName: companyKey, directoryCount, decision: null, websiteDomain: null, enabledBoards: 0, liveOfficialJobs: 0, probeDue: null, ...extra };
}

test("the census separates boards, agencies, Computrabajo overlap, due rows and backoff", () => {
  const census = summarizeSourceCensus({
    sources: ["Indeed", "Glassdoor"],
    co: [
      row("covered", 9, { decision: "known", enabledBoards: 1, liveOfficialJobs: 4 }),
      row("adecco", 7),
      row("backoff", 5, { decision: "not_found", probeDue: false }),
      row("dueonct", 4, { decision: "pending", probeDue: true }),
      row("duenew", 3, { decision: "unsupported_ats", probeDue: true }),
      row("unsynced", 2),
      row("review", 1, { decision: "needs_review", probeDue: false })
    ],
    veCompanies: 6,
    noCountryCompanies: 1,
    agencies: new Set(["adecco"]),
    computrabajoKeys: new Set(["dueonct", "covered"])
  });
  assert.deepEqual(census.companies, { CO: 7, VE: 6, none: 1 });
  assert.equal(census.vacancies, 31);
  assert.equal(census.agencies, 1);
  assert.equal(census.withBoard, 1);
  assert.equal(census.withLiveOfficialJobs, 1);
  assert.equal(census.targets, 5);
  assert.equal(census.alsoOnComputrabajo, 1, "only targets count; a covered company is not overlap work");
  assert.deepEqual(census.byDecision, { not_found: 1, pending: 1, unsupported_ats: 1, sin_fila: 1, needs_review: 1 });
  assert.equal(census.dueNow, 3, "an unsynced company enters as pending; needs_review is human work, not the queue");
  assert.equal(census.inBackoff, 1);
  assert.equal(census.newDueNotOnComputrabajo, 2, "the Computrabajo focus already reaches the overlapping company");
});

test("scheduled discovery rotates across all board groups and keeps DISCOVERY_SCHEDULE_FOCUS rollback", () => {
  const workflow = readFileSync(new URL("../../.github/workflows/direct-employers-discovery.yml", import.meta.url), "utf8");
  assert.match(workflow, /FOCUS: \$\{\{ github\.event_name == 'schedule' && 'rotate' \|\| inputs\.focus \}\}/);
  assert.match(workflow, /DISCOVERY_SCHEDULE_FOCUS: \$\{\{ vars\.DISCOVERY_SCHEDULE_FOCUS \}\}/);
  assert.match(workflow, /professional-boards\) focus_arg="--focus-sources LinkedIn,Torre"/);
  assert.match(workflow, /browser-boards\)\s+focus_arg="--focus-sources Indeed,Glassdoor"/);
  assert.match(workflow, /regional-boards\)\s+focus_arg="--focus-sources Elempleo,Magneto,Jooble"/);
  const tick = readFileSync(new URL("../../.github/workflows/direct-employers-tick.yml", import.meta.url), "utf8");
  assert.match(tick, /browser-boards-coverage\) cmd="npx tsx scripts\/direct-source-coverage\.ts --sources Indeed,Glassdoor --allow-remote-db"/);
  assert.doesNotMatch(tick, /direct-source-coverage\.ts[^\n]*--execute/);
});

test("a focused dry-run probes only what the execute queue would pick", () => {
  assert.equal(isDueInQueue({ decision: null, probeDue: null }), true, "not synced yet: enters as pending");
  assert.equal(isDueInQueue({ decision: "pending", probeDue: true }), true);
  assert.equal(isDueInQueue({ decision: "not_found", probeDue: false }), false, "backoff is respected");
  for (const sticky of ["known", "verified", "rejected", "needs_review"]) {
    assert.equal(isDueInQueue({ decision: sticky, probeDue: false }), false, `${sticky} is never re-probed`);
  }
  const script = readFileSync(new URL("../scripts/discover-direct-employers.ts", import.meta.url), "utf8");
  assert.match(script, /focusRows\.filter\(\(row\) => !dryRun \|\| isDueInQueue\(row\)\)/);
});
