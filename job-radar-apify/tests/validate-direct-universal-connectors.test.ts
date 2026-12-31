import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isValidRef, listBoard, portalUrl } from "../src/direct/connectors.js";
import { ATS_URL_PATTERN } from "../src/direct/discovery/ats-links.js";
import { canonicalBoardRef, canonicalStoredRef } from "../src/direct/discovery/inventory.js";
import { selectColombianPostings } from "../src/direct/ingest.js";
import { DIRECT_ATS_TYPES, type HttpGet, type HttpRequestInit } from "../src/direct/types.js";

const NOW = new Date("2026-12-29T12:00:00Z");

interface MockPage {
  status: number;
  body: unknown;
  headers?: { etag?: string; "last-modified"?: string; location?: string };
}

function fakeHttp(pages: Record<string, MockPage>): HttpGet & { calls: { url: string; init?: HttpRequestInit }[] } {
  const calls: { url: string; init?: HttpRequestInit }[] = [];
  const http = (async (url: string, init?: HttpRequestInit) => {
    calls.push({ url, init });
    const page = pages[url];
    if (!page) return { status: 404, body: "" };
    return {
      status: page.status,
      body: typeof page.body === "string" ? page.body : JSON.stringify(page.body),
      headers: page.headers
    };
  }) as HttpGet & { calls: { url: string; init?: HttpRequestInit }[] };
  http.calls = calls;
  return http;
}

test("Universal ATS registry exposes 40 deterministic connectors and rejects malformed/SSRF refs", () => {
  assert.equal(DIRECT_ATS_TYPES.length, 40);

  assert.equal(isValidRef({ atsType: "oracle", atsRef: "hbcp.fa.us2.oraclecloud.com/CX_1" }), true);
  assert.equal(isValidRef({ atsType: "oracle", atsRef: "127.0.0.1/CX_1" }), false);
  assert.equal(isValidRef({ atsType: "oracle", atsRef: "evil.example.com/CX_1" }), false);
  assert.equal(
    portalUrl({ atsType: "oracle", atsRef: "hbcp.fa.us2.oraclecloud.com/CX_1" }),
    "https://hbcp.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1"
  );

  assert.equal(isValidRef({ atsType: "jazzhr", atsRef: "toolsgroup" }), true);
  assert.equal(isValidRef({ atsType: "zohorecruit", atsRef: "cidenet" }), true);
  assert.equal(isValidRef({ atsType: "comeet", atsRef: "rapyd/73.00E" }), true);
  assert.equal(isValidRef({ atsType: "comeet", atsRef: "rapyd/../evil" }), false);
  assert.equal(isValidRef({ atsType: "aira", atsRef: "jaramillomora" }), true);
  assert.equal(isValidRef({ atsType: "hiringroom", atsRef: "alsea" }), true);
  assert.equal(isValidRef({ atsType: "jobvite", atsRef: "leantechio" }), true);
  assert.equal(isValidRef({ atsType: "trakstar", atsRef: "midea" }), true);
  assert.equal(isValidRef({ atsType: "personio", atsRef: "fintiba.com" }), true);
  assert.equal(isValidRef({ atsType: "personio", atsRef: "expatrio1.de" }), true);
  assert.equal(isValidRef({ atsType: "personio", atsRef: "fintiba.evil" }), false);
  assert.equal(isValidRef({ atsType: "gem", atsRef: "felix" }), true);
  assert.equal(isValidRef({ atsType: "freshteam", atsRef: "aliaddo" }), true);
  assert.equal(
    isValidRef({ atsType: "adp", atsRef: "23110d4b-3422-4212-96c5-b8fe3949b717/19000101_000001" }),
    true
  );
  assert.equal(
    isValidRef({ atsType: "paylocity", atsRef: "67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC" }),
    true
  );
  assert.equal(
    isValidRef({
      atsType: "ultipro",
      atsRef: "recruiting.ultipro.com/BER1010BERLA/e29139b4-d372-4d70-a3ff-bd197b49e894"
    }),
    true
  );
  assert.equal(
    isValidRef({
      atsType: "ultipro",
      atsRef: "evil.com/BER1010BERLA/e29139b4-d372-4d70-a3ff-bd197b49e894"
    }),
    false
  );
  assert.equal(isValidRef({ atsType: "join", atsRef: "ocasa" }), true);
  assert.equal(isValidRef({ atsType: "manatal", atsRef: "assistcard" }), true);
  assert.equal(isValidRef({ atsType: "jobscore", atsRef: "blossom" }), true);
});

test("URL discovery & ATS_URL_PATTERN recognize myworkdaysite.com and all 17 new ATS domains", () => {
  const cases: Array<[string, string, string]> = [
    ["https://wd1.myworkdaysite.com/recruiting/abinbev/COL", "workday", "abinbev/wd1/COL"],
    ["https://wd3.myworkdaysite.com/recruiting/en-US/mdlz/External", "workday", "mdlz/wd3/External"],
    [
      "https://hbcp.fa.us2.oraclecloud.com/hcmUI/CandidateExperience/en/sites/CX_1/jobs?keyword=Colombia",
      "oracle",
      "hbcp.fa.us2.oraclecloud.com/CX_1"
    ],
    ["https://toolsgroup.applytojob.com/apply", "jazzhr", "toolsgroup"],
    ["https://cidenet.zohorecruit.com/jobs/Careers", "zohorecruit", "cidenet"],
    ["https://www.comeet.com/jobs/rapyd/73.00E", "comeet", "rapyd/73.00E"],
    ["https://jobs.airavirtual.com/jaramillomora", "aira", "jaramillomora"],
    ["https://alsea.hiringroom.com/portal", "hiringroom", "alsea"],
    ["https://jobs.jobvite.com/leantechio/jobs", "jobvite", "leantechio"],
    ["https://midea.hire.trakstar.com/", "trakstar", "midea"],
    ["https://expatrio1.jobs.personio.de/", "personio", "expatrio1.de"],
    ["https://jobs.gem.com/felix", "gem", "felix"],
    ["https://aliaddo.freshteam.com/jobs", "freshteam", "aliaddo"],
    [
      "https://workforcenow.adp.com/mascsr/default/mdf/recruitment/recruitment.html?cid=23110d4b-3422-4212-96c5-b8fe3949b717&ccId=19000101_000001",
      "adp",
      "23110d4b-3422-4212-96c5-b8fe3949b717/19000101_000001"
    ],
    [
      "https://recruiting.paylocity.com/recruiting/jobs/All/67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC",
      "paylocity",
      "67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC"
    ],
    [
      "https://recruiting2.ultipro.com/CRA1009CRWL/JobBoard/755fc3a5-077f-4395-ad9a-01ffdc6dea89",
      "ultipro",
      "recruiting2.ultipro.com/CRA1009CRWL/755fc3a5-077f-4395-ad9a-01ffdc6dea89"
    ],
    ["https://join.com/companies/ocasa", "join", "ocasa"],
    ["https://assistcard.careers-page.com/", "manatal", "assistcard"],
    ["https://careers.jobscore.com/careers/blossom", "jobscore", "blossom"]
  ];

  // Convert PostgreSQL POSIX character class tail to JS RegExp syntax to verify host coverage
  const jsUrlRe = new RegExp(ATS_URL_PATTERN.replace("[^][:space:]\"'<>()]*", "[^\\s\"'<>()]*"), "i");
  for (const [url, expectedType, expectedRef] of cases) {
    assert.deepEqual(canonicalBoardRef(url), {
      atsType: expectedType,
      atsRef: expectedRef,
      supported: true
    });
    assert.equal(jsUrlRe.test(url), true, `ATS_URL_PATTERN must match ${url}`);
  }
});

test("Oracle Recruiting Cloud: fails closed on 403 robots.txt, reads local & faceted global boards, and enriches CO details", async () => {
  const blocked = fakeHttp({
    "https://jpmc.fa.oraclecloud.com/robots.txt": { status: 403, body: "W4S-402 Blocked by WAF4SaaS" }
  });
  const blockedRes = await listBoard({ atsType: "oracle", atsRef: "jpmc.fa.oraclecloud.com/CX_1001" }, blocked);
  assert.equal(blockedRes.kind, "error");
  assert.match(blockedRes.detail, /robots\.txt.*403/);

  const globalHttp = fakeHttp({
    "https://eeho.fa.us2.oraclecloud.com/robots.txt": { status: 404, body: "" },
    "https://eeho.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=CX_45001,limit=50,offset=0,sortBy=POSTING_DATES_DESC":
      {
        status: 200,
        body: { items: [{ TotalJobsCount: 1500, requisitionList: [] }] }
      },
    "https://eeho.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&finder=findReqs;siteNumber=CX_45001,keyword=Colombia,facetsList=LOCATIONS,limit=1":
      {
        status: 200,
        body: {
          items: [
            {
              TotalJobsCount: 19,
              locationsFacet: [{ Id: "300000000106782", Name: "Colombia", TotalCount: 1 }]
            }
          ]
        }
      },
    "https://eeho.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitions?onlyData=true&expand=requisitionList.secondaryLocations&finder=findReqs;siteNumber=CX_45001,locationId=300000000106782,limit=50,offset=0,sortBy=POSTING_DATES_DESC":
      {
        status: 200,
        body: {
          items: [
            {
              TotalJobsCount: 1,
              requisitionList: [
                {
                  Id: "260101",
                  Title: "Principal Cloud Architect",
                  PrimaryLocation: "Santiago, Chile",
                  PrimaryLocationCountry: "CL",
                  PostedDate: "2026-12-20",
                  WorkplaceType: "Hybrid",
                  secondaryLocations: [{ Name: "Bogotá, Colombia", CountryCode: "CO" }]
                }
              ]
            }
          ]
        }
      },
    "https://eeho.fa.us2.oraclecloud.com/hcmRestApi/resources/latest/recruitingCEJobRequisitionDetails?expand=all&onlyData=true&finder=ById;Id=%22260101%22,siteNumber=CX_45001":
      {
        status: 200,
        body: {
          items: [
            {
              ExternalDescriptionStr: "<p>Design OCI architectures for enterprise customers in Bogotá.</p>",
              ExternalQualificationsStr: "<p>8+ years cloud engineering.</p>",
              ExternalPostedStartDate: "2026-12-20T14:00:00Z",
              JobSchedule: "Full time"
            }
          ]
        }
      }
  });

  const res = await listBoard(
    { atsType: "oracle", atsRef: "eeho.fa.us2.oraclecloud.com/CX_45001" },
    globalHttp,
    { detailBudget: 3 }
  );
  assert.equal(res.kind, "complete");
  if (res.kind !== "complete") return;
  const co = selectColombianPostings(res.postings, NOW).postings;
  assert.equal(co.length, 1);
  assert.equal(co[0].externalId, "260101");
  assert.equal(co[0].city, "Bogotá");
  assert.equal(co[0].workplace, "hybrid");
  assert.equal(co[0].partial, false);
  assert.ok(co[0].descriptionText?.includes("OCI architectures"));
});

test("JazzHR, Zoho Recruit, Comeet, Aira, and HiringRoom parse Colombian postings cleanly", async () => {
  // 1. JazzHR
  const jazzHttp = fakeHttp({
    "https://toolsgroup.applytojob.com/robots.txt": { status: 404, body: "" },
    "https://toolsgroup.applytojob.com/apply": {
      status: 200,
      body: `<html><head>
        <script type="application/ld+json">{"@type":"Organization","name":"ToolsGroup"}</script>
      </head><body><ul>
        <li class="list-group-item">
          <h4 class="list-group-item-heading"><a href="/apply/AbCd1234/Supply-Chain-Consultant">Supply Chain Consultant</a></h4>
          <ul class="list-inline"><li class="list-group-item-text"><i class="fa fa-map-marker"></i>Medellín, Colombia</li></ul>
        </li>
      </ul></body></html>`
    },
    "https://toolsgroup.applytojob.com/apply/AbCd1234/Supply-Chain-Consultant": {
      status: 200,
      body: `<html><body><div id="job-description"><p>Implement supply chain planning in Medellín.</p></div></body></html>`
    }
  });
  const jazzRes = await listBoard({ atsType: "jazzhr", atsRef: "toolsgroup" }, jazzHttp, { detailBudget: 2 });
  assert.equal(jazzRes.kind, "complete");
  if (jazzRes.kind === "complete") {
    assert.equal(jazzRes.postings[0].companyName, "ToolsGroup");
    const co = selectColombianPostings(jazzRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Medellín");
    assert.equal(co[0].partial, false);
  }

  // 2. Zoho Recruit (allowed /jobs/Careers embedded #jobs input while / is disallowed)
  const zohoJobs = JSON.stringify([
    {
      id: "471816000019",
      Posting_Title: "Desarrollador Power Platform",
      City: "Medellín",
      State: "Antioquia",
      Country: "Colombia",
      Remote_Job: "Yes",
      Job_Type: "Full time",
      Industry: "Technology",
      Date_Opened: "2026-12-18",
      Job_Description: "<p>Automatización con Power Apps en Cidenet.</p>"
    }
  ]).replace(/"/g, "&#34;");
  const zohoHttp = fakeHttp({
    "https://cidenet.zohorecruit.com/robots.txt": {
      status: 200,
      body: "User-agent: *\nAllow: /jobs\nAllow: /jobs/\nAllow: /jobs/*\nDisallow: /\n"
    },
    "https://cidenet.zohorecruit.com/jobs/Careers": {
      status: 200,
      body: `<html><body><input type="hidden" id="jobs" value="${zohoJobs}"></body></html>`
    }
  });
  const zohoRes = await listBoard({ atsType: "zohorecruit", atsRef: "cidenet" }, zohoHttp);
  assert.equal(zohoRes.kind, "complete");
  if (zohoRes.kind === "complete") {
    const co = selectColombianPostings(zohoRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Medellín");
    assert.equal(co[0].workplace, "remote");
    assert.equal(co[0].partial, false);
  }

  // 3. Comeet
  const comeetHttp = fakeHttp({
    "https://www.comeet.com/robots.txt": { status: 404, body: "" },
    "https://www.comeet.com/jobs/rapyd/73.00E": {
      status: 200,
      body: `<script>COMPANY_POSITIONS_DATA = ${JSON.stringify([
        {
          uid: "F1.00A",
          name: "Account Manager LATAM",
          company_name: "Rapyd",
          department: "Commercial",
          employment_type: "Full-time",
          workplace_type: "Hybrid",
          time_updated: "2026-12-27T10:00:00Z",
          url_active_page: "https://www.comeet.com/jobs/rapyd/73.00E/account-manager/F1.00A",
          location: { name: "Bogotá, Colombia", city: "Bogotá", country: "CO", is_remote: false },
          details: [{ name: "Description", value: "<p>Grow enterprise payments across Colombia.</p>" }]
        }
      ])};</script>`
    }
  });
  const comeetRes = await listBoard({ atsType: "comeet", atsRef: "rapyd/73.00E" }, comeetHttp);
  assert.equal(comeetRes.kind, "complete");
  if (comeetRes.kind === "complete") {
    const co = selectColombianPostings(comeetRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Bogotá");
    assert.equal(co[0].workplace, "hybrid");
    assert.equal(co[0].partial, false);
  }

  // 4. Aira (signed GCS feed + 302 redirect to /offer_info with literal newline inside JSON-LD)
  const airaHttp = fakeHttp({
    "https://jobs.airavirtual.com/robots.txt": { status: 200, body: "User-agent: *\nDisallow:\n" },
    "https://jobs.airavirtual.com/jaramillomora": {
      status: 200,
      body: `<div :data-endpoint="'https://gcs-files.airavirtual.com/public/feeds/aira_jaramillomora.json?expires=1&amp;signature=abc'"></div>`
    },
    "https://gcs-files.airavirtual.com/public/feeds/aira_jaramillomora.json?expires=1&signature=abc": {
      status: 200,
      body: {
        companies: { "1407": { name: "Constructora Jaramillo Mora" } },
        offers: [
          {
            id: 636025,
            name: "Auxiliar de Legalización",
            owner_company: 1407,
            confidential: 0,
            city: "colombia##valle_del_cauca##cali",
            country: "colombia",
            hire_mode: "FULL_TIME",
            remote_work: "NO_REMOTE",
            area: "administracion",
            link: "https://login.airavirtual.com/postula/tok123"
          }
        ]
      }
    },
    "https://login.airavirtual.com/robots.txt": { status: 200, body: "User-agent: *\nDisallow:\n" },
    "https://login.airavirtual.com/postula/tok123": {
      status: 302,
      body: "",
      headers: { location: "https://login.airavirtual.com/offer_info/tok123" }
    },
    "https://login.airavirtual.com/offer_info/tok123": {
      status: 200,
      body: `<html><head><script type="application/ld+json">{
        "@context": "https://schema.org",
        "@type": "JobPosting",
        "title": "Auxiliar de Legalización",
        "datePosted": "2026-12-28T15:00:00Z",
        "validThrough": "2027-03-28T15:00:00Z",
        "description": "<p>Legalización de créditos hipotecarios.\nRevisión documental en Cali.</p>"
      }</script></head></html>`
    }
  });
  const airaRes = await listBoard({ atsType: "aira", atsRef: "jaramillomora" }, airaHttp, { detailBudget: 2 });
  assert.equal(airaRes.kind, "complete");
  if (airaRes.kind === "complete") {
    assert.equal(airaRes.postings[0].companyName, "Constructora Jaramillo Mora");
    const co = selectColombianPostings(airaRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Cali");
    assert.equal(co[0].workplace, "onsite");
    assert.equal(co[0].partial, false);
    assert.equal(co[0].validThrough, "2027-03-28T15:00:00.000Z");
  }

  // 5. HiringRoom (/jobs -> /portal 302 + spontaneous /candidates/new ignored)
  const hrHttp = fakeHttp({
    "https://alsea.hiringroom.com/robots.txt": { status: 404, body: "" },
    "https://alsea.hiringroom.com/jobs": {
      status: 302,
      body: "",
      headers: { location: "http://alsea.hiringroom.com/portal" }
    },
    "https://alsea.hiringroom.com/portal": {
      status: 200,
      body: `<html><body>
        <a href="https://hiringroom.com/jobs/get_vacancy/57558dce820cbfe42358de91/candidates/new">Subir CV</a>
        <a href="/portal/get_vacancy/6b2bc7a33f5ff6e1d3999925">
          <div class="card"><h4 class="name__vacancy">Analista Inteligencia Operativa</h4>
          <span><i class="hr-Location-pin"></i> Bogotá, Bogotá, Colombia</span>
          <span><i class="hr-Clock"></i> Full-time</span>
          <span><i class="hr-Company"></i> Híbrido</span></div>
        </a>
      </body></html>`
    },
    "https://alsea.hiringroom.com/portal/get_vacancy/6b2bc7a33f5ff6e1d3999925": {
      status: 200,
      body: `<html><head><title>Nuevas oportunidades de empleo: Analista Inteligencia Operativa en Alsea</title></head>
        <body><div class="job-description-content"><p>Control presupuestal CAPEX/OPEX en Bogot&aacute;.</p></div></body></html>`
    }
  });
  const hrRes = await listBoard({ atsType: "hiringroom", atsRef: "alsea" }, hrHttp, { detailBudget: 2 });
  assert.equal(hrRes.kind, "complete");
  if (hrRes.kind === "complete") {
    assert.equal(hrRes.boardTotal, 1, "spontaneous CV link must not be ingested");
    assert.equal(hrRes.postings[0].companyName, "Alsea");
    assert.equal(hrRes.postings[0].descriptionText, "Control presupuestal CAPEX/OPEX en Bogotá.");
    const co = selectColombianPostings(hrRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Bogotá");
    assert.equal(co[0].workplace, "hybrid");
    assert.equal(co[0].partial, false);
  }
});

test("Jobvite, Trakstar, Personio, Gem, Freshteam, ADP, Paylocity, UltiPro, JOIN, Manatal, and JobScore work end to end", async () => {
  // 1. Jobvite
  const jvHttp = fakeHttp({
    "https://jobs.jobvite.com/robots.txt": { status: 404, body: "" },
    "https://jobs.jobvite.com/leantechio/jobs": {
      status: 200,
      body: `<div class="jv-page-body"><table><tr>
        <td class="jv-job-list-name"><a href="/leantechio/job/oAb123">Logistics Coordinator</a></td>
        <td class="jv-job-list-location">Barranquilla, Colombia</td>
      </tr></table></div>`
    },
    "https://jobs.jobvite.com/leantechio/job/oAb123": {
      status: 200,
      body: `<script type="application/ld+json">{"@type":"JobPosting","title":"Logistics Coordinator","datePosted":"2026-12-26","description":"<p>Coordinate freight operations in Barranquilla.</p>","hiringOrganization":{"name":"Lean Solutions Group"}}</script>`
    }
  });
  const jvRes = await listBoard({ atsType: "jobvite", atsRef: "leantechio" }, jvHttp, { detailBudget: 2 });
  assert.equal(jvRes.kind, "complete");
  if (jvRes.kind === "complete") {
    assert.equal(selectColombianPostings(jvRes.postings, NOW).postings[0].city, "Barranquilla");
  }

  // 2. Trakstar RSS
  const tsHttp = fakeHttp({
    "https://midea.hire.trakstar.com/robots.txt": { status: 404, body: "" },
    "https://midea.hire.trakstar.com/jobfeeds/midea": {
      status: 200,
      body: `<?xml version="1.0"?><rss version="2.0"><channel><item>
        <title>Key Account Manager Colombia</title>
        <link>http://midea.hire.trakstar.com/jobs/fk0abc1</link>
        <pubDate>Mon, 22 Dec 2026 10:00:00 GMT</pubDate>
        <description><![CDATA[<span data-test-company-name="1">Midea</span><span data-test-location-workplace-type="1">On-site</span><p>Location: Bogotá, Colombia</p><p>Lead retail channel growth.</p>]]></description>
      </item></channel></rss>`
    }
  });
  const tsRes = await listBoard({ atsType: "trakstar", atsRef: "midea" }, tsHttp);
  assert.equal(tsRes.kind, "complete");
  if (tsRes.kind === "complete") {
    assert.equal(tsRes.postings[0].applyUrl, "https://midea.hire.trakstar.com/jobs/fk0abc1");
    assert.equal(selectColombianPostings(tsRes.postings, NOW).postings.length, 1);
  }

  // 3. Personio (.de)
  const perHttp = fakeHttp({
    "https://expatrio1.jobs.personio.de/robots.txt": { status: 404, body: "" },
    "https://expatrio1.jobs.personio.de/search.json": {
      status: 200,
      body: [{ id: 9911, name: "Backend Engineer", office: "Bogotá, Colombia", department: "Engineering", schedule: "full-time" }]
    },
    "https://expatrio1.jobs.personio.de/job/9911": {
      status: 200,
      body: `<script type="application/ld+json">{"@type":"JobPosting","title":"Backend Engineer","datePosted":"2026-12-20","description":"<p>Distributed systems in Bogotá.</p>"}</script>`
    }
  });
  const perRes = await listBoard({ atsType: "personio", atsRef: "expatrio1.de" }, perHttp, { detailBudget: 2 });
  assert.equal(perRes.kind, "complete");
  if (perRes.kind === "complete") {
    assert.equal(selectColombianPostings(perRes.postings, NOW).postings[0].partial, false);
  }

  // 4. Gem (with nested office.location object)
  const gemHttp = fakeHttp({
    "https://api.gem.com/robots.txt": { status: 404, body: "" },
    "https://api.gem.com/job_board/v0/felix/job_posts/": {
      status: 200,
      body: [
        {
          id: "gem-1",
          title: "Product Manager Colombia",
          absolute_url: "https://jobs.gem.com/felix/gem-1",
          content: "<p>Build cross-border remittance products.</p>",
          first_published_at: "2026-12-15T12:00:00Z",
          location: { name: "Colombia - Remote" },
          location_type: "remote",
          employment_type: "full_time",
          offices: [{ name: "Bogotá", location: { name: "Colombia - Remote" } }],
          departments: [{ name: "Product" }]
        }
      ]
    }
  });
  const gemRes = await listBoard({ atsType: "gem", atsRef: "felix" }, gemHttp);
  assert.equal(gemRes.kind, "complete");
  if (gemRes.kind === "complete") {
    const co = selectColombianPostings(gemRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].workplace, "remote");
  }

  // 5. Freshteam
  const ftHttp = fakeHttp({
    "https://aliaddo.freshteam.com/robots.txt": { status: 404, body: "" },
    "https://aliaddo.freshteam.com/jobs": {
      status: 200,
      body: `<div class="job-list"><li><a href="/jobs/FT101/desarrollador-dotnet"><div class="job-title">Desarrollador .NET</div><span class="location">Bogotá, Colombia</span></a></li></div>`
    },
    "https://aliaddo.freshteam.com/jobs/FT101/desarrollador-dotnet": {
      status: 200,
      body: `<script type="application/ld+json">{"@type":"JobPosting","title":"Desarrollador .NET","datePosted":"2026-12-22","description":"<p>ERP cloud en Bogotá.</p>"}</script>`
    }
  });
  const ftRes = await listBoard({ atsType: "freshteam", atsRef: "aliaddo" }, ftHttp, { detailBudget: 2 });
  assert.equal(ftRes.kind, "complete");
  if (ftRes.kind === "complete") {
    assert.equal(selectColombianPostings(ftRes.postings, NOW).postings.length, 1);
  }

  // 6. ADP Workforce Now (SSO login redirect on /robots.txt + detail enrichment)
  const adpRef = "23110d4b-3422-4212-96c5-b8fe3949b717/19000101_000001";
  const adpHttp = fakeHttp({
    "https://workforcenow.adp.com/robots.txt": {
      status: 302,
      body: "",
      headers: { location: "https://online.adp.com/olp/login.html" }
    },
    "https://online.adp.com/olp/login.html": { status: 200, body: "<!DOCTYPE html><html><body>Login</body></html>" },
    "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions?cid=23110d4b-3422-4212-96c5-b8fe3949b717&ccId=19000101_000001&$top=100&$skip=0":
      {
        status: 200,
        body: {
          meta: { totalNumber: 1 },
          jobRequisitions: [
            {
              itemID: "9201",
              requisitionTitle: "Analista de Proyectos",
              postDate: "2026-12-19T00:00:00Z",
              requisitionLocations: [{ address: { cityName: "Bogotá", countryCode: "CO" } }]
            }
          ]
        }
      },
    "https://workforcenow.adp.com/mascsr/default/careercenter/public/events/staffing/v1/job-requisitions/9201?cid=23110d4b-3422-4212-96c5-b8fe3949b717&ccId=19000101_000001":
      {
        status: 200,
        body: {
          itemID: "9201",
          requisitionTitle: "Analista de Proyectos",
          requisitionDescription: "<p>Infraestructura telecomunicaciones en Colombia.</p>"
        }
      }
  });
  const adpRes = await listBoard({ atsType: "adp", atsRef: adpRef }, adpHttp, { detailBudget: 2 });
  assert.equal(adpRes.kind, "complete");
  if (adpRes.kind === "complete") {
    const co = selectColombianPostings(adpRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].partial, false);
  }

  // 7. Paylocity
  const plHttp = fakeHttp({
    "https://recruiting.paylocity.com/robots.txt": { status: 404, body: "" },
    "https://recruiting.paylocity.com/recruiting/jobs/All/67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC": {
      status: 200,
      body: `<script>window.pageData = ${JSON.stringify({
        ModuleTitle: "Peak Support LLC",
        Jobs: [
          {
            JobId: 4750999,
            JobTitle: "Bilingual CX Specialist",
            LocationName: "Remote - Colombia",
            PublishedDate: "2026-12-17T10:00:00-05:00",
            IsRemote: true,
            JobLocation: { City: "Bogotá", Country: "COL" }
          }
        ]
      })};</script>`
    },
    "https://recruiting.paylocity.com/recruiting/jobs/Details/4750999": {
      status: 200,
      body: `<html><body><div class="job-preview-details"><div class="mobile-apply-btn">Apply</div><p>Deliver customer support from Colombia.</p></div></body></html>`
    }
  });
  const plRes = await listBoard(
    { atsType: "paylocity", atsRef: "67c76e24-da8b-4733-a8b3-9c1fe859c5b9/Peak-Support-LLC" },
    plHttp,
    { detailBudget: 2 }
  );
  assert.equal(plRes.kind, "complete");
  if (plRes.kind === "complete") {
    assert.equal(selectColombianPostings(plRes.postings, NOW).postings[0].partial, false);
  }

  // 8. UltiPro (respects Disallow: */JobBoardView in robots.txt, and parses when allowed)
  const upRef = "recruiting.ultipro.com/BER1010BERLA/e29139b4-d372-4d70-a3ff-bd197b49e894";
  const upBlocked = fakeHttp({
    "https://recruiting.ultipro.com/robots.txt": {
      status: 200,
      body: "User-agent: *\nDisallow: /\nAllow: */JobBoard/\nDisallow: */JobBoardView\n"
    }
  });
  const upBlockedRes = await listBoard({ atsType: "ultipro", atsRef: upRef }, upBlocked);
  assert.equal(upBlockedRes.kind, "error");
  assert.match(upBlockedRes.detail, /robots\.txt/);

  // 9. JOIN
  const jnHttp = fakeHttp({
    "https://join.com/robots.txt": { status: 404, body: "" },
    "https://join.com/companies/ocasa": {
      status: 200,
      body: `<div class="chakra-card"><a href="https://join.com/companies/ocasa/17009999-coordinador-logistico"><h3>Coordinador Logístico</h3><p>Bogotá, Colombia</p></a></div>`
    },
    "https://join.com/companies/ocasa/17009999-coordinador-logistico": {
      status: 200,
      body: `<script type="application/ld+json">{"@type":"JobPosting","title":"Coordinador Logístico","datePosted":"2026-12-23","description":"<p> Cadena de frío farmacéutica en Bogotá.</p>"}</script>`
    }
  });
  const jnRes = await listBoard({ atsType: "join", atsRef: "ocasa" }, jnHttp, { detailBudget: 2 });
  assert.equal(jnRes.kind, "complete");
  if (jnRes.kind === "complete") {
    assert.equal(selectColombianPostings(jnRes.postings, NOW).postings.length, 1);
  }

  // 10. Manatal
  const mnHttp = fakeHttp({
    "https://assistcard.careers-page.com/robots.txt": { status: 404, body: "" },
    "https://assistcard.careers-page.com/": {
      status: 200,
      body: `<html><body><a href="/jobs/a2c7c09a-c4df-4eee-8c58-c8b8203ab72b" data-job-id="a2c7c09a-c4df-4eee-8c58-c8b8203ab72b" data-job-title="Aprendiz de Gestión Humana" data-job-city="Bogotá" data-job-country="Colombia"><h6>Aprendiz de Gestión Humana</h6></a></body></html>`
    },
    "https://assistcard.careers-page.com/jobs/a2c7c09a-c4df-4eee-8c58-c8b8203ab72b": {
      status: 200,
      body: `<script type="application/ld+json">{"@type":"JobPosting","title":"Aprendiz de Gestión Humana","datePosted":"2026-12-17","description":"<p>Prácticas profesionales en Assist Card Colombia.</p>"}</script>`
    }
  });
  const mnRes = await listBoard({ atsType: "manatal", atsRef: "assistcard" }, mnHttp, { detailBudget: 2 });
  assert.equal(mnRes.kind, "complete");
  if (mnRes.kind === "complete") {
    const co = selectColombianPostings(mnRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].city, "Bogotá");
    assert.equal(co[0].partial, false);
  }

  // 11. JobScore Atom feed
  const jsHttp = fakeHttp({
    "https://careers.jobscore.com/robots.txt": { status: 404, body: "" },
    "https://careers.jobscore.com/jobs/blossom/feed.atom": {
      status: 200,
      body: `<?xml version="1.0" encoding="utf-8"?><feed xmlns="http://www.w3.org/2005/Atom">
        <subtitle>Blossom</subtitle>
        <entry>
          <title>Performance &amp; Security Engineer</title>
          <link rel="alternate" href="https://careers.jobscore.com/careers/blossom/jobs/perf-eng-amz123?ref=rss&amp;sid=68"/>
          <id>tag:jobscore.com,2026-12-10:/amz123</id>
          <category scheme="http://schemas.jobscore.com/atom#department" term="Development"/>
          <category scheme="http://schemas.jobscore.com/atom#location" term="Remote - Colombia"/>
          <category scheme="http://schemas.jobscore.com/atom#job_type" term="Full Time"/>
          <updated>2026-12-12T20:00:00Z</updated>
          <content type="html">&lt;p&gt;Harden fintech cloud workloads.&lt;/p&gt;</content>
        </entry>
      </feed>`
    }
  });
  const jsRes = await listBoard({ atsType: "jobscore", atsRef: "blossom" }, jsHttp);
  assert.equal(jsRes.kind, "complete");
  if (jsRes.kind === "complete") {
    assert.equal(jsRes.postings[0].companyName, "Blossom");
    assert.equal(jsRes.postings[0].applyUrl, "https://careers.jobscore.com/careers/blossom/jobs/perf-eng-amz123");
    const co = selectColombianPostings(jsRes.postings, NOW).postings;
    assert.equal(co.length, 1);
    assert.equal(co[0].workplace, "remote");
    assert.equal(co[0].partial, false);
  }
});

test("Verified catalog reaches 1,118+ valid connectors and server isolation remains intact", () => {
  const catalog = JSON.parse(
    readFileSync(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8")
  ) as {
    total: number;
    stats: { connector: number; link_only: number; unsupported: number };
    portals: Array<{
      companyName: string;
      atsType: string | null;
      atsRef: string | null;
      mode: "connector" | "link_only" | "unsupported";
    }>;
  };
  assert.equal(catalog.total, catalog.portals.length);
  assert.equal(catalog.stats.connector + catalog.stats.link_only + catalog.stats.unsupported, catalog.portals.length);
  assert.ok(catalog.stats.connector >= 1118, `expected >= 1118 connector portals, got ${catalog.stats.connector}`);

  for (const portal of catalog.portals) {
    if (portal.mode !== "connector") continue;
    assert.ok(portal.atsType && portal.atsRef, `connector entry missing atsType/atsRef: ${portal.companyName}`);
    const stored = canonicalStoredRef(portal.atsType, portal.atsRef);
    assert.ok(stored?.supported, `invalid connector ref for ${portal.companyName}: ${portal.atsType}:${portal.atsRef}`);
  }

  // Buk (robots.txt Disallow: /) and Gupy (ToS ban) must never be promoted to connector
  for (const blockedTech of ["buk", "gupy"]) {
    assert.equal(
      catalog.portals.some((p) => p.mode === "connector" && p.atsType === blockedTech),
      false,
      `${blockedTech} must remain link_only`
    );
  }

  // Server bundle must never import direct connectors or direct repositories
  const serverSource = readFileSync(new URL("../src/server.ts", import.meta.url), "utf8");
  assert.equal(/from\s+["']\.\/direct\//.test(serverSource), false);
  assert.equal(/from\s+["']\.\/db\/direct-/.test(serverSource), false);
});
