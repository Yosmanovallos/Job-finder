import assert from "node:assert/strict";
import test from "node:test";
import { listBoard, isValidRef, portalUrl } from "../src/direct/connectors.js";
import { atsLinkFromUrl } from "../src/direct/discovery/ats-links.js";
import type { HttpGet, HttpResponse } from "../src/direct/types.js";

function routes(pages: Record<string, HttpResponse>): HttpGet {
  return async (url) => pages[url] ?? { status: 404, body: "" };
}

test("Workable ref validation and URL link extraction", () => {
  assert.equal(isValidRef({ atsType: "workable", atsRef: "platzi" }), true);
  assert.equal(isValidRef({ atsType: "workable", atsRef: "geeks-on-site" }), true);
  assert.equal(isValidRef({ atsType: "workable", atsRef: "-bad" }), false);
  assert.equal(isValidRef({ atsType: "workable", atsRef: "has/slash" }), false);

  assert.deepEqual(atsLinkFromUrl("https://apply.workable.com/platzi/"), {
    atsType: "workable",
    atsRef: "platzi",
    url: "https://apply.workable.com/platzi/"
  });
  assert.deepEqual(atsLinkFromUrl("https://apply.workable.com/api/v1/widget/accounts/nuvei"), {
    atsType: "workable",
    atsRef: "nuvei",
    url: "https://apply.workable.com/api/v1/widget/accounts/nuvei"
  });
  assert.equal(atsLinkFromUrl("https://apply.workable.com/jobs/123"), null);
});

test("Workable: complete listing, delta detail fetch within budget, and HTTP 304", async () => {
  const seenHeaders: Array<{ ifNoneMatch?: string; ifModifiedSince?: string }> = [];
  const http: HttpGet = async (url, init) => {
    seenHeaders.push({ ifNoneMatch: init?.ifNoneMatch, ifModifiedSince: init?.ifModifiedSince });
    if (url === "https://apply.workable.com/api/v1/widget/accounts/acme") {
      if (init?.ifNoneMatch === '"etag-1"') {
        return { status: 304, body: "", headers: { etag: '"etag-1"' } };
      }
      return {
        status: 200,
        headers: { etag: '"etag-1"', "last-modified": "Sun, 06 Dec 2026 12:00:00 GMT" },
        body: JSON.stringify({
          name: "Acme",
          jobs: [
            {
              shortcode: "KNOWN1",
              title: "Backend Engineer",
              city: "Bogotá",
              country: "Colombia",
              country_code: "CO",
              telecommuting: true,
              employment_type: "Full-time",
              department: "Engineering",
              published_on: "2026-12-01T10:00:00Z",
              url: "https://apply.workable.com/acme/j/KNOWN1/"
            },
            {
              shortcode: "NEW1",
              title: "QA Engineer",
              city: "Medellín",
              country: "Colombia",
              country_code: "CO",
              telecommuting: false,
              employment_type: "Full-time",
              department: "QA",
              published_on: "2026-12-03T10:00:00Z",
              url: "https://apply.workable.com/acme/j/NEW1/"
            },
            {
              shortcode: "US1",
              title: "US Sales",
              city: "Austin",
              country: "United States",
              country_code: "US",
              published_on: "2026-12-03T10:00:00Z",
              url: "https://apply.workable.com/acme/j/US1/"
            }
          ]
        })
      };
    }
    if (url === "https://apply.workable.com/api/v2/accounts/acme/jobs/NEW1") {
      return {
        status: 200,
        body: JSON.stringify({
          description: "<p>Pruebas automatizadas en Colombia</p>",
          requirements: "<ul><li>3 años con Playwright</li></ul>",
          benefits: "<p>Seguro médico</p>",
          workplace: "hybrid"
        })
      };
    }
    return { status: 404, body: "" };
  };

  const listing = await listBoard(
    { atsType: "workable", atsRef: "acme" },
    http,
    { knownIds: new Set(["KNOWN1"]), detailBudget: 1 }
  );
  assert.equal(listing.kind, "complete");
  if (listing.kind !== "complete") return;
  assert.equal(listing.boardTotal, 3);
  assert.equal(listing.etag, '"etag-1"');
  assert.equal(listing.lastModified, "Sun, 06 Dec 2026 12:00:00 GMT");

  const known = listing.postings.find((p) => p.externalId === "KNOWN1");
  const added = listing.postings.find((p) => p.externalId === "NEW1");
  const foreign = listing.postings.find((p) => p.externalId === "US1");
  assert.equal(known?.partial, true);
  assert.equal(known?.descriptionText, null);
  assert.equal(known?.workplace, "remote");
  assert.equal(added?.partial, false);
  assert.equal(
    added?.descriptionText,
    "Pruebas automatizadas en Colombia\n\n- 3 años con Playwright\n\nSeguro médico"
  );
  assert.equal(added?.workplace, "hybrid");
  assert.equal(foreign?.structuredCity, null);

  // Conditional 304 path
  const notMod = await listBoard(
    { atsType: "workable", atsRef: "acme" },
    http,
    { ifNoneMatch: '"etag-1"' }
  );
  assert.equal(notMod.kind, "not_modified");
  assert.equal(notMod.kind === "not_modified" ? notMod.etag : null, '"etag-1"');
});

test("Workable: 404 returns not_found cleanly", async () => {
  const listing = await listBoard(
    { atsType: "workable", atsRef: "missing-co" },
    routes({})
  );
  assert.equal(listing.kind, "not_found");
});

test("Workable public company (<hash>): ref, portalUrl, pagination, 304, and MAX_PAGES guard", async () => {
  const hash = "bUvMhorvzzb9HBos8bM6n8";
  const ref = `company/${hash}`;
  assert.equal(isValidRef({ atsType: "workable", atsRef: ref }), true);
  assert.equal(isValidRef({ atsType: "workable", atsRef: "company/short" }), false);
  assert.equal(portalUrl({ atsType: "workable", atsRef: ref }), `https://jobs.workable.com/${ref}`);
  assert.deepEqual(atsLinkFromUrl(`https://jobs.workable.com/${ref}/jobs-at-360dialog-gmbh`), {
    atsType: "workable",
    atsRef: ref,
    url: `https://jobs.workable.com/${ref}/jobs-at-360dialog-gmbh`
  });

  const http: HttpGet = async (url, init) => {
    if (url === `https://jobs.workable.com/api/v1/companies/${hash}`) {
      if (init?.ifNoneMatch === '"pub-etag"') return { status: 304, body: "", headers: { etag: '"pub-etag"' } };
      return {
        status: 200,
        headers: { etag: '"pub-etag"' },
        body: JSON.stringify({
          title: "360dialog GmbH",
          totalSize: 2,
          nextPageToken: "tok/2==",
          jobs: [
            {
              id: "j1",
              title: "Support Specialist",
              state: "published",
              url: "https://jobs.workable.com/view/abc/support",
              description: "<p>Soporte técnico SaaS</p>",
              requirementsSection: "<ul><li>Inglés C1</li></ul>",
              benefitsSection: null,
              employmentType: "Full-time",
              department: ["CS LATAM"],
              workplace: "remote",
              created: "2026-12-01T16:35:27.150Z",
              location: { city: "Bogotá", subregion: "Bogotá", countryName: "Colombia" },
              locations: ["TELECOMMUTE", "Colombia"],
              company: { title: "360dialog GmbH" }
            }
          ]
        })
      };
    }
    if (url === `https://jobs.workable.com/api/v1/companies/${hash}?pageToken=tok%2F2%3D%3D`) {
      return {
        status: 200,
        body: JSON.stringify({
          title: "360dialog GmbH",
          totalSize: 2,
          nextPageToken: null,
          jobs: [
            {
              id: "j2",
              title: "Senior Engineer",
              state: "published",
              url: "https://jobs.workable.com/view/def/senior",
              description: "<p>Full stack</p>",
              workplace: "hybrid",
              created: "2026-12-02T10:00:00.000Z",
              location: { city: "Medellín", countryName: "Colombia" }
            },
            {
              id: "j-draft",
              title: "Draft Role",
              state: "draft",
              url: "https://jobs.workable.com/view/ghi/draft",
              location: { countryName: "Colombia" }
            }
          ]
        })
      };
    }
    return { status: 404, body: "" };
  };

  const listing = await listBoard({ atsType: "workable", atsRef: ref }, http, {});
  assert.equal(listing.kind, "complete");
  if (listing.kind !== "complete") return;
  assert.equal(listing.boardTotal, 2);
  assert.equal(listing.etag, '"pub-etag"');
  const first = listing.postings.find((p) => p.externalId === "j1")!;
  const second = listing.postings.find((p) => p.externalId === "j2")!;
  assert.equal(first.partial, false);
  assert.equal(first.descriptionText, "Soporte técnico SaaS\n\n- Inglés C1");
  assert.equal(first.structuredCity, "Bogotá");
  assert.deepEqual(first.countryCodes, ["CO"]);
  assert.equal(first.workplace, "remote");
  assert.equal(first.department, "CS LATAM");
  assert.equal(second.structuredCity, "Medellín");
  assert.equal(second.workplace, "hybrid");

  const notMod = await listBoard({ atsType: "workable", atsRef: ref }, http, { ifNoneMatch: '"pub-etag"' });
  assert.equal(notMod.kind, "not_modified");

  const repeatedToken = await listBoard(
    { atsType: "workable", atsRef: ref },
    async () => ({ status: 200, body: JSON.stringify({ title: "X", nextPageToken: "loop", jobs: [] }) }),
    {}
  );
  assert.equal(repeatedToken.kind, "error");
});
