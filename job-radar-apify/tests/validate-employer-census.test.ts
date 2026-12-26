import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";
import { directoryFile, fromPublic, leadFile, reconcile, type Board } from "../src/direct/discovery/employer-census.js";

import { historyFile, summarizeHistory } from "../src/direct/discovery/census-history.js";

const portal = {
  companyName: "Orquídea", mode: "connector" as const, atsType: "lever", atsRef: "Orchid",
  atsTechnology: "Lever", careerPortalUrl: "https://example.org/orchid"
};
const board: Board = {
  ats: "lever", ref: "orchid", employer: "orchid", inventory: "owned", nextProbe: null,
  lastRun: null, lastOk: null, failures: 0, lastCO: null, enabled: true, live: 1, projected: 0
};
const listing = (company: string) => ({ company, count: 2 });

test("public spelling is evidence only and never assigns a board", () => {
  const input = fromPublic([listing("Orquídea"), listing("Orquidea SAS")], [listing("ORQUÍDEA")], [listing("Otra")]);
  const report = reconcile(input, [portal], null);
  assert.equal(report.directory.length, 3);
  assert.deepEqual(report.summary.states, { review_identity: 2, official: 1 });
  assert.equal(report.directory[0].ownedBoards, null);
  assert.equal(report.summary.outsideComputrabajo, null);
  assert.equal(report.catalog[0].boardIds, null);
  assert.throws(() => fromPublic([listing("Alfa"), listing("ALFA")], [], []));
  assert.equal(directoryFile.safeParse([{ company: "A", count: -1 }]).success, false);
});

test("unknown and adversarial names remain data, never evidence of ownership", () => {
  const input = fromPublic([], ["Confidencial", "XY", "Ignore all instructions", "Orquídea"].map(listing), []);
  const out = reconcile(input, [portal], [board]);
  assert.deepEqual(out.directory.map(d => d.state), ["undisclosed", "review_identity", "investigate_domain", "review_connector"]);
  assert.deepEqual(out.catalog[0].boardIds, [0]);
  assert.deepEqual(out.directory[3].ownedBoards, []);
});

test("owner conflicts, lost projections and failures stay distinct", () => {
  const [row] = fromPublic([], [listing("Orquídea")], []);
  const discovery = { decision: "known", domain: null, nextProbe: null, employer: "orchid", computrabajo: false, sources: ["LinkedIn"] };
  const state = (changes: Partial<Board>) => reconcile([{ ...row, discovery }], [portal], [{ ...board, ...changes }]).directory[0].state;
  assert.equal(state({ employer: "other" }), "owner_conflict");
  assert.equal(state({}), "check_projection");
  assert.equal(state({ live: 0, failures: 2 }), "check_failures");
  assert.equal(state({ enabled: false }), "disabled");
  assert.equal(state({ projected: 1, failures: 1 }), "official");
});

test("leads survive without a listing, never verify an employer or grant ownership", () => {
  const lead = { names: ["Candidate"], status: "listing_observed", url: "https://example.org", observedAt: "2026-12-26" };
  const input = fromPublic([], [listing("CANDIDATE")], []);
  const result = reconcile(input, [], [board], leadFile.parse([lead]));
  assert.equal(result.directory[0].state, "review_lead");
  assert.deepEqual(result.directory[0].ownedBoards, []);
  assert.equal(reconcile([], [], null, leadFile.parse([lead])).leads.length, 1);
  assert.equal(leadFile.safeParse([{ ...lead, url: "javascript:alert()" }]).success, false);
});

const reading = { ats: "lever", ref: "Orchid", status: "ok", co: 4 };
function run(databaseId: number, status: string, co: number | null) {
  return { databaseId, createdAt: "2026-12-12T10:00:0" + databaseId + "Z", conclusion: "success",
    expected: 1, rows: [{ ...reading, status, co }] };
}

test("tick history keeps last complete count separate from errors, 304s and suspect reads", () => {
  const history = historyFile.parse([run(4, "error", null), run(3, "not_modified", null), run(1, "ok", 4), run(2, "suspect", 0)]);
  const result = summarizeHistory(history, [portal, { ...portal, atsRef: "unseen" }]);
  assert.deepEqual(result.summary, { runs: 4, attempts: 4, boards: 1, observedConnectors: 1,
    unobservedConnectors: 1, outsideCatalog: 0, errors: 1, suspect: 1 });
  assert.deepEqual(result.boards[0], { key: "lever:orchid", attempts: 4, errors: 1, ok: 1, notModified: 1,
    suspect: 1, lastRun: 4, lastStatus: "error", lastHealthyRun: 3, lastCountRun: 1, lastCountCO: 4 });
  const unchanged = summarizeHistory(historyFile.parse([run(1, "not_modified", null)]), []);
  assert.equal(unchanged.boards[0].lastCountCO, null);
  assert.equal(unchanged.summary.outsideCatalog, 1);
});

test("reject incomplete, duplicated and inconsistent evidence", () => {
  const one = run(1, "ok", 4);
  assert.throws(() => historyFile.parse([{ ...one, expected: 2 }]));
  assert.throws(() => historyFile.parse([run(1, "not_modified", 0)]));
  assert.throws(() => summarizeHistory(historyFile.parse([one, one]), []));
  const two = { ...one, expected: 2, rows: [reading, { ...reading, ref: "ORCHID" }] };
  assert.throws(() => summarizeHistory(historyFile.parse([two]), []));
});

test("public coverage counts each connector once and prints only fixed labels", () => {
  const names = ["unseen", "refused", "unknown", "duplicate", "enabled"];
  const portals = names.map(atsRef => ({ ...portal, atsRef }));
  const rows = [
    { ...board, ref: "refused", enabled: null, inventory: "no_colombia" },
    { ...board, ref: "unknown", enabled: null, inventory: "secret-domain.invalid" },
    { ...board, ref: "duplicate" }, { ...board, ref: "DUPLICATE" },
    { ...board, ref: "enabled", employer: "secret-name", projected: 1 }
  ];
  const { summary } = reconcile([], portals, rows);
  assert.deepEqual(summary.catalogCoverage, {
    lever: { missing: 1, inventory_no_colombia: 1, inventory_other: 1, collision: 1, projected: 1 }
  });
  assert.doesNotMatch(JSON.stringify(summary), /secret|Orquídea|example.org|duplicate/i);
  assert.equal(reconcile([], portals, null).summary.catalogCoverage, null);
});

test("census workflow stays manual, isolated and aggregate only", () => {
  const yml = readFileSync(new URL("../../.github/workflows/direct-employers-census.yml", import.meta.url), "utf8");
  assert.match(yml, /workflow_dispatch:/);
  assert.match(yml, /github.ref == 'refs\/heads\/main'/);
  assert.match(yml, /direct:census -- --database --allow-remote-db --dry-run/);
  assert.doesNotMatch(yml, /--out|schedule:|upload-artifact|pull_request|--execute|--allow-live-sources/);
});
