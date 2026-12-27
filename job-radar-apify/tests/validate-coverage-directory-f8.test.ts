import assert from "node:assert/strict";
import test from "node:test";
import { getOfficialCareersUrl } from "../src/data/official-careers-links.js";
import {
  collectAllOfficialCompanyPages,
  mergeOfficialCompaniesWithVerifiedCatalog,
  VERIFIED_OFFICIAL_PORTALS_CO
} from "../src/data/verified-official-directory.js";
import { evaluateDirectCoverageHealth } from "../src/direct/health-monitor.js";

test("F8 verified official directory holds 1,400+ non-agency portals and merges active + 0-vacancy portals safely", async () => {
  assert.ok(
    VERIFIED_OFFICIAL_PORTALS_CO.length >= 1400,
    `expected >= 1400 verified official portals, got ${VERIFIED_OFFICIAL_PORTALS_CO.length}`
  );
  for (const entry of VERIFIED_OFFICIAL_PORTALS_CO) {
    assert.ok(entry.portalUrl.startsWith("https://"), `non-https portalUrl on ${entry.company}: ${entry.portalUrl}`);
  }

  const merged = mergeOfficialCompaniesWithVerifiedCatalog(
    [
      { company: "Bancolombia", count: 42 },
      { company: "Electronic Arts", count: 5 }
    ],
    "",
    10,
    0
  );

  assert.equal(merged.activeOfficialTotal, 2);
  assert.equal(merged.companies[0].company, "Bancolombia");
  assert.equal(merged.companies[0].count, 42);
  assert.equal(merged.companies[0].portalMode, "active");
  assert.equal(merged.companies[1].company, "Electronic Arts");
  assert.equal(merged.companies[1].count, 5);
  // First alphabetical 0-vacancy verified portals follow immediately after active companies:
  assert.equal(merged.companies[2].count, 0);
  assert.ok(merged.companies[2].portalUrl?.startsWith("https://"));
  assert.ok(merged.total >= VERIFIED_OFFICIAL_PORTALS_CO.length);

  // Deduplication: Bancolombia and Electronic Arts must not reappear in the 0-vacancy tail.
  const eaFiltered = mergeOfficialCompaniesWithVerifiedCatalog(
    [{ company: "Electronic Arts Colombia SAS", count: 3 }],
    "Electronic Arts",
    20,
    0
  );
  assert.equal(eaFiltered.companies.length, 1);
  assert.equal(eaFiltered.companies[0].count, 3);

  // collectAllOfficialCompanyPages walks 100-row SQL pages up to total:
  const total345 = Array.from({ length: 345 }, (_, idx) => ({ company: `Official Co ${idx + 1}`, count: 345 - idx }));
  const collected = await collectAllOfficialCompanyPages(async (lim, off) => ({
    companies: total345.slice(off, off + lim),
    total: total345.length
  }));
  assert.equal(collected.length, 345);
});

test("F8 getOfficialCareersUrl covers unsupported/link_only employers (McKinsey, Stefanini) while keeping connector boards null", () => {
  assert.equal(getOfficialCareersUrl(["Bancolombia"]), null, "connector employer stays null");
  assert.equal(getOfficialCareersUrl(["Electronic Arts"]), null, "Avature connector employer stays null");
  assert.equal(
    getOfficialCareersUrl(["McKinsey & Company"]),
    "https://www.mckinsey.com/careers/search-jobs"
  );
  assert.equal(
    getOfficialCareersUrl(["Stefanini Latam", "Stefanini"]),
    "https://stefaninilatam.gupy.io/"
  );
});

test("F8 evaluateDirectCoverageHealth flags 4h28m schedule delays, Magneto 504 bursts, and Workday 429 spikes without PII", () => {
  const healthy = evaluateDirectCoverageHealth({
    tickRunTimestamps: [
      "2026-12-26T10:00:00Z",
      "2026-12-26T11:00:00Z",
      "2026-12-26T12:00:00Z"
    ],
    providers: [
      { atsType: "greenhouse", attempts: 50, failures: 1, http429Count: 0 },
      { atsType: "workday", attempts: 30, failures: 2, http429Count: 1 }
    ],
    boards: { enabledTotal: 497, staleOver6hCount: 20, neverSucceededCount: 0 },
    catalog: { supportedConnectorsTotal: 966, trackedInProdOrInventory: 966 }
  });
  assert.equal(healthy.status, "healthy");
  assert.equal(healthy.alerts.length, 0);

  const degradedProd = evaluateDirectCoverageHealth({
    tickRunTimestamps: [
      "2026-12-26T16:28:00Z",
      "2026-12-26T20:56:00Z" // 4h 28m = 268 minutes (> 240 critical threshold)
    ],
    providers: [
      { atsType: "magneto", attempts: 58, failures: 45, http429Count: 0 }, // 78% failure
      { atsType: "workday", attempts: 40, failures: 28, http429Count: 28 } // 28 HTTP 429s
    ],
    boards: { enabledTotal: 497, staleOver6hCount: 140, neverSucceededCount: 34 },
    catalog: { supportedConnectorsTotal: 966, trackedInProdOrInventory: 863 }
  });

  assert.equal(degradedProd.status, "critical");
  const codes = new Set(degradedProd.alerts.map((a) => `${a.code}:${a.provider}`));
  assert.ok(codes.has("TICK_CADENCE_GAP_CRITICAL:all"));
  assert.ok(codes.has("PROVIDER_FAILURE_RATE_CRITICAL:magneto"));
  assert.ok(codes.has("PROVIDER_HTTP_429_SPIKE:workday"));
  assert.ok(codes.has("STALE_BOARDS_OVER_6H:all"));
  assert.ok(codes.has("BOARDS_NEVER_SUCCEEDED:all"));
  assert.ok(codes.has("CATALOG_CONNECTORS_UNTRACKED:all"));
});
