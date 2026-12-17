import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import type { IncomingMessage, ServerResponse } from "node:http";
import { test } from "node:test";
import {
  buildHiringBadgeEmbed,
  escapeSvgText,
  isEmbeddableOfficialCompany,
  parseHiringBadgeCountry,
  parseHiringBadgePath,
  renderHiringBadgeSectionHtml,
  renderHiringBadgeSvg
} from "../src/lib/hiring-badge.js";
import { handleHiringBadgeRoute } from "../src/server/routes/hiring-badge.js";

const ATTACKS = [
  `</text><script>alert(1)</script>`,
  `"><img src=x onerror=alert(1)>`,
  `&<>"'`,
  "javascript:alert(1)",
  "]]>",
  "line1\nline2\u0000tail",
  "Empresa <b>Ñandú</b> & Cía"
];

function assertSafeSvg(svg: string, attack: string): void {
  assert.match(svg, /^<svg xmlns="http:\/\/www\.w3\.org\/2000\/svg" /);
  assert.match(svg, /<\/svg>$/);
  assert.match(svg, /Contratando en BuscoTrabajo\.co/);
  assert.doesNotMatch(svg, /<script/i);
  assert.doesNotMatch(svg, /foreignObject/i);
  assert.doesNotMatch(svg, /<!\[CDATA\[/);
  if (/[<>&"']/.test(attack)) assert.equal(svg.includes(attack), false, attack);
  const leftovers = svg.replace(/<\/?(?:svg|title|rect|text)\b[^>]*>/g, "");
  assert.equal(leftovers.includes("<"), false, leftovers);
  assert.equal(leftovers.includes(">"), false, leftovers);
}

test("SVG text escapes every character that can break markup", () => {
  assert.equal(escapeSvgText(`&<>"'`), "&amp;&lt;&gt;&quot;&#39;");
  assert.equal(escapeSvgText("a\u0000b\nc"), "abc");
  for (const attack of ATTACKS) {
    const svg = renderHiringBadgeSvg({ companyName: attack, activeJobs: 12 });
    assertSafeSvg(svg, attack);
    assert.match(svg, /12 vacantes activas/);
  }
  assert.match(renderHiringBadgeSvg({ companyName: "Bancolombia", activeJobs: 1 }), /1 vacante activa/);
  assert.match(renderHiringBadgeSvg({ companyName: "Bancolombia", activeJobs: 1000 }), /1\.000 vacantes activas/);
  assert.doesNotMatch(renderHiringBadgeSvg({ companyName: "Bancolombia", activeJobs: Number.NaN }), /NaN/);
});

test("embed snippet links the official profile and escapes the company name", () => {
  const embed = buildHiringBadgeEmbed({
    companyName: `Bancolombia <script>`,
    country: "CO",
    activeJobs: 4
  });
  assert.match(embed.html, /^<a href="https:\/\/buscotrabajo\.co\/empresas\/bancolombia-script" rel="noopener">/);
  assert.match(embed.html, /src="https:\/\/buscotrabajo\.co\/api\/badge\/empresa\/bancolombia-script\.svg"/);
  assert.doesNotMatch(embed.html, /<script/);
  assert.match(embed.html, /&lt;script&gt;/);
  assert.equal(embed.imagePath, "/api/badge/empresa/bancolombia-script.svg");
  const ve = buildHiringBadgeEmbed({ companyName: "Empresas Polar", country: "VE", activeJobs: 2 });
  assert.match(ve.profileUrl, /\/ve\/empresas\/empresas-polar$/);
  assert.match(ve.imageUrl, /\?country=VE$/);
  const section = renderHiringBadgeSectionHtml({ companyName: `A & B`, country: "CO", activeJobs: 3 });
  assert.match(section, /<h2>Insignia para tu sitio web<\/h2>/);
  assert.match(section, /&amp;/);
  assert.doesNotMatch(section, /<script/);
});

test("only an official careers link or a Portal oficial job can embed the badge", () => {
  assert.equal(isEmbeddableOfficialCompany({ officialCareersUrl: null, jobSources: ["Computrabajo"] }), false);
  assert.equal(isEmbeddableOfficialCompany({ officialCareersUrl: "https://example.com/jobs", jobSources: [] }), true);
  assert.equal(isEmbeddableOfficialCompany({ officialCareersUrl: null, jobSources: ["Portal oficial"] }), true);
  assert.equal(parseHiringBadgePath("/api/badge/empresa/bancolombia.svg")?.slug, "bancolombia");
  assert.equal(parseHiringBadgePath("/api/badge/empresa/../etc.svg"), null);
  assert.equal(parseHiringBadgePath("/api/badge/empresa/Bancolombia.svg"), null);
  assert.equal(parseHiringBadgePath("/api/badge/empresa/a.svg.svg"), null);
  assert.equal(parseHiringBadgeCountry(null), "CO");
  assert.equal(parseHiringBadgeCountry("VE"), "VE");
  assert.equal(parseHiringBadgeCountry("US"), null);
});

function mockResponse(): {
  res: ServerResponse;
  status: () => number;
  headers: () => Record<string, string>;
  body: () => string;
} {
  const captured = { status: 0, headers: {} as Record<string, string>, body: "" };
  const res = new EventEmitter() as ServerResponse;
  res.writeHead = ((status: number, headers?: Record<string, string>) => {
    captured.status = status;
    captured.headers = headers ?? {};
    return res;
  }) as unknown as ServerResponse["writeHead"];
  res.end = ((body?: string) => {
    captured.body = body ?? "";
    return res;
  }) as unknown as ServerResponse["end"];
  return {
    res,
    status: () => captured.status,
    headers: () => captured.headers,
    body: () => captured.body
  };
}

test("badge endpoint returns a cacheable SVG only for an official company", async () => {
  const load = async (slug: string) => {
    if (slug === "bancolombia") return { companyName: `Banco </svg><script>alert(1)</script>`, activeJobs: 8 };
    if (slug === "acme") return { companyName: "Acme", activeJobs: 3 };
    return null;
  };
  const official = mockResponse();
  assert.equal(
    await handleHiringBadgeRoute({} as IncomingMessage, official.res, {
      pathname: "/api/badge/empresa/bancolombia.svg",
      method: "GET",
      country: null,
      loadOfficialCompany: async (slug) => (slug === "bancolombia" ? load(slug) : null)
    }),
    true
  );
  assert.equal(official.status(), 200);
  assert.equal(official.headers()["Content-Type"], "image/svg+xml");
  assert.equal(official.headers()["Cache-Control"], "public, max-age=3600");
  assertSafeSvg(official.body(), `</svg><script>alert(1)</script>`);
  assert.match(official.body(), /8 vacantes activas/);

  const missing = mockResponse();
  await handleHiringBadgeRoute({} as IncomingMessage, missing.res, {
    pathname: "/api/badge/empresa/no-existe.svg",
    method: "GET",
    country: "CO",
    loadOfficialCompany: async () => null
  });
  assert.equal(missing.status(), 404);
  assert.equal(missing.body(), "Not found");
  assert.equal(missing.body().includes("no-existe"), false);

  const foreign = mockResponse();
  await handleHiringBadgeRoute({} as IncomingMessage, foreign.res, {
    pathname: "/api/badge/empresa/acme.svg",
    method: "GET",
    country: "US",
    loadOfficialCompany: async () => {
      throw new Error("should not load");
    }
  });
  assert.equal(foreign.status(), 404);

  const down = mockResponse();
  await handleHiringBadgeRoute({} as IncomingMessage, down.res, {
    pathname: "/api/badge/empresa/acme.svg",
    method: "GET",
    country: "CO",
    loadOfficialCompany: async () => {
      throw new Error("db");
    }
  });
  assert.equal(down.status(), 503);
  assert.equal(down.headers()["Cache-Control"], "no-store");
  assert.equal(down.body().includes("db"), false);

  const head = mockResponse();
  await handleHiringBadgeRoute({} as IncomingMessage, head.res, {
    pathname: "/api/badge/empresa/bancolombia.svg",
    method: "HEAD",
    country: "CO",
    loadOfficialCompany: async () => ({ companyName: "Bancolombia", activeJobs: 2 })
  });
  assert.equal(head.status(), 200);
  assert.equal(head.body(), "");
  assert.equal(head.headers()["Content-Type"], "image/svg+xml");
});
