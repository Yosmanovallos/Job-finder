import assert from "node:assert/strict";
import test from "node:test";
import { directoryFile, fromPublic, leadFile, reconcile, type Board } from "../src/direct/discovery/employer-census.js";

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
