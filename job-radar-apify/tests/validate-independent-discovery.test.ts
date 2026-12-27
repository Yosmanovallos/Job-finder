import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parseAgencyKeys } from "../src/direct/discovery/candidates.js";
import { companyKey } from "../src/direct/discovery/company-key.js";
import {
  augmentCuratedDomainsWithSeeds,
  mergeOffBoardDiscoveryCandidates,
  parseIndependentSeeds,
  planIndependentDiscovery
} from "../src/direct/discovery/independent-discovery.js";
import { inventoryKey } from "../src/direct/discovery/inventory.js";

const agenciesJson = JSON.parse(
  readFileSync(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8")
);
const seedsJson = JSON.parse(
  readFileSync(new URL("../data/independent-multinational-seeds.json", import.meta.url), "utf8")
);
const agencyKeys = parseAgencyKeys(agenciesJson);

test("independent-multinational-seeds.json validates 70+ non-agency employers including EA, McKinsey, and Stefanini", () => {
  const seeds = parseIndependentSeeds(seedsJson, agencyKeys);
  assert.ok(seeds.length >= 70, `expected >= 70 independent seeds, got ${seeds.length}`);

  const byKey = new Map(seeds.map((s) => [s.companyKey, s]));
  const ea = byKey.get(companyKey("Electronic Arts"));
  assert.ok(ea, "Electronic Arts must be in independent seeds");
  assert.equal(ea.websiteDomain, "ea.com");
  assert.deepEqual(ea.resolvedBoard, {
    atsType: "avature",
    atsRef: "jobs.ea.com/en_US/careers",
    supported: true
  });

  const mckinsey = byKey.get(companyKey("McKinsey & Company"));
  assert.ok(mckinsey, "McKinsey & Company must be in independent seeds");
  assert.equal(mckinsey.websiteDomain, "mckinsey.com");

  const stefanini = byKey.get(companyKey("Stefanini"));
  assert.ok(stefanini, "Stefanini must be in independent seeds");
  assert.equal(stefanini.websiteDomain, "stefanini.com");
  assert.equal(stefanini.resolvedBoard?.atsType, "gupy");
  assert.equal(stefanini.resolvedBoard?.supported, false, "Gupy remains tracked as unsupported_ats until authorized");
});

test("parseIndependentSeeds rejects staffing agencies, weak keys, private hosts, and duplicate companyKeys", () => {
  assert.throws(
    () =>
      parseIndependentSeeds(
        {
          version: "2026-12-27",
          seeds: [
            {
              companyName: "Acme Staffing Services",
              sector: "consulting_services",
              websiteDomain: "acmestaffing.com",
              careerPortalUrl: null,
              knownBoard: null
            }
          ]
        },
        agencyKeys
      ),
    /agencia de empleo/
  );

  assert.throws(
    () =>
      parseIndependentSeeds({
        version: "2026-12-27",
        seeds: [
          {
            companyName: "Electronic Arts",
            sector: "tech_gaming",
            websiteDomain: "127.0.0.1",
            careerPortalUrl: null,
            knownBoard: null
          }
        ]
      }),
    /websiteDomain inválido/
  );

  assert.throws(
    () =>
      parseIndependentSeeds({
        version: "2026-12-27",
        seeds: [
          {
            companyName: "Electronic Arts",
            sector: "tech_gaming",
            websiteDomain: "ea.com",
            careerPortalUrl: null,
            knownBoard: null
          },
          {
            companyName: "Electronic Arts Colombia SAS",
            sector: "tech_gaming",
            websiteDomain: "ea.com",
            careerPortalUrl: null,
            knownBoard: null
          }
        ]
      }),
    /duplicado/
  );
});

test("augmentCuratedDomainsWithSeeds and mergeOffBoardDiscoveryCandidates inject off-board employers cleanly", () => {
  const seeds = parseIndependentSeeds(seedsJson, agencyKeys);
  const baseDomains = new Map<string, string>([[companyKey("Electronic Arts"), "custom-ea.example.com"]]);
  const augmented = augmentCuratedDomainsWithSeeds(baseDomains, seeds);

  assert.equal(
    augmented.get(companyKey("Electronic Arts"))?.domain,
    "custom-ea.example.com",
    "must not overwrite an existing primary curated domain"
  );
  assert.equal(augmented.get(companyKey("McKinsey & Company"))?.domain, "mckinsey.com");
  assert.equal(augmented.get(companyKey("McKinsey & Company"))?.origin, "curated_independent_seed");
  assert.equal(augmented.get(companyKey("Ubisoft"))?.domain, "ubisoft.com");

  const inBoard = [
    {
      companyKey: companyKey("Bancolombia"),
      companyName: "Bancolombia",
      directoryCount: 45,
      websiteDomain: "bancolombia.com",
      isAgency: false
    }
  ];
  const merged = mergeOffBoardDiscoveryCandidates(inBoard, seeds, augmented);
  assert.equal(merged.filter((c) => c.companyKey === companyKey("Bancolombia")).length, 1, "no duplicate in-board row");
  const offBoardMck = merged.find((c) => c.companyKey === companyKey("McKinsey & Company"));
  assert.ok(offBoardMck);
  assert.equal(offBoardMck.directoryCount, 0);
  assert.equal(offBoardMck.websiteDomain, "mckinsey.com");
});

test("planIndependentDiscovery classifies owned, inventoried, supported pending, and tracked unsupported boards", () => {
  const seeds = parseIndependentSeeds(seedsJson, agencyKeys);
  const owned = new Set([inventoryKey("successfactors", "empleo.grupobancolombia.com/bancolombia")]);
  const existingInv = new Set([inventoryKey("avature", "jobs.siemens.com/en_US/externaljobs")]);
  const inBoard = new Set([companyKey("Bancolombia")]);

  const plan = planIndependentDiscovery(seeds, {
    ownedBoardKeys: owned,
    existingInventoryKeys: existingInv,
    inBoardCompanyKeys: inBoard
  });

  assert.equal(plan.boards.alreadyOwned.length, 1);
  assert.equal(plan.boards.alreadyInventoried.length, 1);
  assert.ok(
    plan.boards.newSupportedPending.some((b) => b.atsType === "avature" && b.atsRef === "jobs.ea.com/en_US/careers"),
    "Electronic Arts Avature board must be planned as newSupportedPending when not yet owned/inventoried"
  );
  assert.ok(
    plan.boards.newUnsupportedTracked.some((b) => b.atsType === "gupy" && b.atsRef === "stefaninilatam"),
    "Stefanini Gupy board must be tracked as unsupported_ats without scraping"
  );
  assert.equal(plan.offBoardDiscoveryCandidates.length, seeds.length - 1);
});
