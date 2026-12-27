import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { isValidRef, listBoard, portalUrl } from "../src/direct/connectors.js";
import { selectColombianPostings } from "../src/direct/ingest.js";
import type { HttpGet } from "../src/direct/types.js";

const NOW = new Date("2026-12-26T12:00:00Z");

function fakeHttp(pages: Record<string, { status: number; body: unknown; headers?: { etag?: string } }>): HttpGet & {
  calls: string[];
} {
  const calls: string[] = [];
  const http = (async (url: string) => {
    calls.push(url);
    const page = pages[url];
    if (!page) return { status: 404, body: "" };
    return {
      status: page.status,
      body: typeof page.body === "string" ? page.body : JSON.stringify(page.body),
      headers: page.headers
    };
  }) as HttpGet & { calls: string[] };
  http.calls = calls;
  return http;
}

test("jsonld_site ref validation allows 0-2 clean path segments and blocks IPs, ports, and traversal", () => {
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "www.cfa.com.co/trabaja-con-nosotros" }), true);
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "unad.hoytrabajas.com/ofertas-empleo-colombia" }), true);
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "jobs.ecopetrol.com.co" }), true);
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "192.168.1.1/careers" }), false);
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "example.com:8443/careers" }), false);
  assert.equal(isValidRef({ atsType: "jsonld_site", atsRef: "example.com/../admin" }), false);
  assert.equal(
    portalUrl({ atsType: "jsonld_site", atsRef: "www.cfa.com.co/trabaja-con-nosotros" }),
    "https://www.cfa.com.co/trabaja-con-nosotros/"
  );
});

test("jsonld_site extracts inline ItemList / @graph JobPosting JSON-LD and honors strict TELECOMMUTE rules", async () => {
  const http = fakeHttp({
    "https://www.cfa.com.co/robots.txt": { status: 200, body: "User-agent: *\nAllow: /\n" },
    "https://www.cfa.com.co/trabaja-con-nosotros/": {
      status: 200,
      headers: { etag: '"cfa-v1"' },
      body: `<!doctype html><html><head>
        <script type="application/ld+json">${JSON.stringify({
          "@context": "https://schema.org",
          "@type": "ItemList",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              item: {
                "@type": "JobPosting",
                identifier: { "@type": "PropertyValue", value: "CFA-101" },
                title: "Analista de Crédito Microfinanzas",
                description: "&lt;p&gt;Evaluación crediticia en Antioquia.&lt;/p&gt;",
                datePosted: "2026-12-22",
                validThrough: "2027-01-31",
                employmentType: "FULL_TIME",
                hiringOrganization: { "@type": "Organization", name: "CFA Cooperativa Financiera" },
                jobLocation: {
                  "@type": "Place",
                  address: {
                    "@type": "PostalAddress",
                    addressLocality: "Medellín",
                    addressRegion: "Antioquia",
                    addressCountry: "CO"
                  }
                },
                // Physical jobLocation present -> TELECOMMUTE must NOT force remote!
                jobLocationType: "TELECOMMUTE",
                url: "https://www.cfa.com.co/trabaja-con-nosotros/analista-credito-101"
              }
            },
            {
              "@type": "ListItem",
              position: 2,
              item: {
                "@type": "JobPosting",
                identifier: "CFA-REMOTE-CO",
                title: "Arquitecto Cloud Colombia",
                description: "<p>100% remoto desde Colombia.</p>",
                datePosted: "2026-12-23",
                hiringOrganization: { name: "CFA Cooperativa Financiera" },
                jobLocationType: "TELECOMMUTE",
                applicantLocationRequirements: { "@type": "Country", name: "Colombia" }
              }
            },
            {
              "@type": "ListItem",
              position: 3,
              item: {
                "@type": "JobPosting",
                identifier: "CFA-MADRID",
                title: "Representante Madrid",
                description: "<p>Oficina España.</p>",
                datePosted: "2026-12-23",
                jobLocation: {
                  address: { addressLocality: "Madrid", addressCountry: "ES" }
                }
              }
            }
          ]
        })}</script>
      </head><body></body></html>`
    }
  });

  const listing = await listBoard({ atsType: "jsonld_site", atsRef: "www.cfa.com.co/trabaja-con-nosotros" }, http);
  assert.equal(listing.kind, "complete");
  if (listing.kind !== "complete") return;
  assert.equal(listing.boardTotal, 3);
  assert.equal(listing.etag, '"cfa-v1"');

  const selected = selectColombianPostings(listing.postings, NOW);
  assert.deepEqual(
    selected.postings.map((p) => p.externalId).sort(),
    ["CFA-101", "CFA-REMOTE-CO"]
  );
  const medellin = selected.postings.find((p) => p.externalId === "CFA-101")!;
  assert.equal(medellin.city, "Medellín");
  assert.equal(medellin.workplace, null, "TELECOMMUTE alongside physical jobLocation must not be labeled remote");
  assert.equal(medellin.employmentType, "Tiempo completo");

  const remoteCo = selected.postings.find((p) => p.externalId === "CFA-REMOTE-CO")!;
  assert.equal(remoteCo.workplace, "remote");
});

test("jsonld_site discovers job pages from robots.txt Sitemap, filters stale <lastmod>, skips cross-origin URLs, and honors detailBudget", async () => {
  const http = fakeHttp({
    "https://careers.example.co/robots.txt": {
      status: 200,
      body: "User-agent: *\nAllow: /\nDisallow: /empleos/privado\nSitemap: https://careers.example.co/jobs-sitemap.xml\n"
    },
    "https://careers.example.co/": {
      status: 200,
      body: "<html><body><h1>Trabaja con nosotros</h1></body></html>"
    },
    "https://careers.example.co/jobs-sitemap.xml": {
      status: 200,
      body: `<?xml version="1.0" encoding="UTF-8"?>
        <urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
          <url><loc>https://careers.example.co/empleos/ingeniero-datos-bogota</loc><lastmod>2026-12-24</lastmod></url>
          <url><loc>https://careers.example.co/empleos/antigua-2025</loc><lastmod>2025-05-01</lastmod></url>
          <url><loc>https://careers.example.co/empleos/privado</loc><lastmod>2026-12-24</lastmod></url>
          <url><loc>https://evil.attacker.com/empleos/trampa</loc><lastmod>2026-12-24</lastmod></url>
          <url><loc>https://careers.example.co/empleos/diferida-sin-presupuesto</loc><lastmod>2026-12-24</lastmod></url>
        </urlset>`
    },
    "https://careers.example.co/empleos/ingeniero-datos-bogota": {
      status: 200,
      body: `<html><head><script type="application/ld+json">${JSON.stringify({
        "@context": "https://schema.org",
        "@type": "JobPosting",
        title: "Ingeniero de Datos Senior",
        description: "<p>Pipeline de datos en Bogotá.</p>",
        datePosted: "2026-12-24",
        hiringOrganization: { name: "Example Colombia SAS" },
        jobLocation: { address: { addressLocality: "Bogotá", addressCountry: "Colombia" } }
      })}</script></head><body></body></html>`
    }
  });

  const listing = await listBoard({ atsType: "jsonld_site", atsRef: "careers.example.co" }, http, { detailBudget: 1 });
  assert.equal(listing.kind, "complete");
  if (listing.kind !== "complete") return;
  assert.equal(listing.deferred, 1, "second unseen sitemap URL must be deferred when detailBudget=1");
  assert.equal(
    http.calls.some((u) => u.includes("antigua-2025") || u.includes("privado") || u.includes("attacker.com")),
    false,
    "stale lastmod, robots-disallowed, and cross-origin URLs must never be fetched"
  );
  const co = selectColombianPostings(listing.postings, NOW).postings;
  assert.equal(co.length, 1);
  assert.equal(co[0].city, "Bogotá");
  assert.equal(co[0].title, "Ingeniero de Datos Senior");

  const catalog = JSON.parse(
    readFileSync(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8")
  ) as {
    portals: Array<{ companyName: string; atsType: string | null; atsRef: string | null; mode: string }>;
  };
  const cfa = catalog.portals.find((p) => p.companyName === "CFA Cooperativa Financiera");
  assert.ok(cfa);
  assert.equal(cfa.mode, "connector");
  assert.equal(cfa.atsType, "jsonld_site");
  assert.equal(cfa.atsRef, "www.cfa.com.co/trabaja-con-nosotros");
});
