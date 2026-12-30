import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  CURATED_DOMAIN_ORIGIN,
  curatedDomainsWithPortals,
  parseAgencyKeys,
  toCandidates
} from "../src/direct/discovery/candidates.js";
import { fromPublic, reconcile } from "../src/direct/discovery/employer-census.js";
import {
  CURATED_PORTAL_DOMAIN_ORIGIN,
  extractVerifiedCorporateDomain,
  parseCuratedEmployerAliases,
  verifiedPortalDomains
} from "../src/direct/discovery/employer-identity.js";

test("extractVerifiedCorporateDomain rejects shared ATS/board hosts, IPs and private addresses", () => {
  assert.equal(extractVerifiedCorporateDomain("https://www.homecenter.com.co/"), "homecenter.com.co");
  assert.equal(extractVerifiedCorporateDomain("https://empresa.corona.co/empleos"), "corona.co");
  assert.equal(extractVerifiedCorporateDomain("https://www.magneto365.com/co/empresas/corona"), null);
  assert.equal(extractVerifiedCorporateDomain("https://creyentes.buk.co/trabaja-con-nosotros"), null);
  assert.equal(extractVerifiedCorporateDomain("https://jobs.lever.co/acme"), null);
  assert.equal(extractVerifiedCorporateDomain("https://www.linkedin.com/company/acme"), null);
  assert.equal(extractVerifiedCorporateDomain("http://127.0.0.1:8080/"), null);
  assert.equal(extractVerifiedCorporateDomain("https://192.168.1.10/"), null);
  assert.equal(extractVerifiedCorporateDomain("javascript:alert(1)"), null);
  assert.equal(extractVerifiedCorporateDomain("https://about.google.com/", "google"), "google.com");
  assert.equal(extractVerifiedCorporateDomain("https://sites.google.com/view/acme", "acme"), null);
});

test("verifiedPortalDomains drops domain collisions, weak keys and agencies", () => {
  const agencies = new Set(["adecco"]);
  const map = verifiedPortalDomains(
    [
      { companyName: "Sempertex (Barranquilla)", website: "https://www.sempertex.com" },
      { companyName: "Adecco Colombia", website: "https://www.adecco.com.co" },
      { companyName: "Alfa SAS", website: "https://alfa.com.co" },
      { companyName: "Alfa Ltda", website: "https://alfa-otra.com" },
      { companyName: "XY", website: "https://xy.com" }
    ],
    agencies
  );
  assert.equal(map.get("sempertexbarranquilla"), "sempertex.com");
  assert.equal(map.get("sempertex"), "sempertex.com");
  assert.equal(map.has("adecco"), false);
  assert.equal(map.has("alfa"), false, "conflicting domains must never be guessed");
  assert.equal(map.has("xy"), false, "weak 2-char keys never auto-assign domains");
});

test("curatedDomainsWithPortals preserves logo domains and unlocks 900+ verified corporate domains", () => {
  const agencies = parseAgencyKeys(
    JSON.parse(readFileSync(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8"))
  );
  const portals = (
    JSON.parse(readFileSync(new URL("../data/verified-official-portals-co.json", import.meta.url), "utf8")) as {
      portals: Array<{ companyName: string; website?: string | null }>;
    }
  ).portals;

  const combined = curatedDomainsWithPortals(portals, agencies);
  assert.ok(combined.size >= 950, `expected >= 950 curated domains, got ${combined.size}`);
  assert.equal(combined.get("bancolombia")?.origin, CURATED_DOMAIN_ORIGIN);
  assert.equal(combined.get("bancolombia")?.domain, "bancolombia.com");

  const candidates = toCandidates(
    [
      { companyKey: "bancolombia", companyName: "Bancolombia", directoryCount: 10 },
      { companyKey: "sempertex", companyName: "Sempertex", directoryCount: 4 }
    ],
    agencies,
    combined
  );
  const byKey = new Map(candidates.map((c) => [c.companyKey, c]));
  assert.equal(byKey.get("bancolombia")?.domainOrigin, CURATED_DOMAIN_ORIGIN);
  assert.equal(byKey.get("sempertex")?.websiteDomain, "sempertex.com");
  assert.equal(byKey.get("sempertex")?.domainOrigin, CURATED_PORTAL_DOMAIN_ORIGIN);
});

test("data/curated-employer-aliases.json validates cleanly with zero key collisions or agencies", () => {
  const agencies = parseAgencyKeys(
    JSON.parse(readFileSync(new URL("../data/direct-discovery-agencies.json", import.meta.url), "utf8"))
  );
  const raw = JSON.parse(readFileSync(new URL("../data/curated-employer-aliases.json", import.meta.url), "utf8"));
  const entries = parseCuratedEmployerAliases(raw, agencies);
  for (const [ref, key] of [["banrep", "talentobanrep"], ["viva1a", "viva1acarrera16costanorte"]]) {
    const portal = entries.find(entry => entry.atsType === "magneto" && entry.atsRef === ref);
    assert.ok(portal?.keys.some(item => item.key === key), ref);
  }
  const agrario = entries.find(entry => entry.atsType === "magneto" && entry.atsRef === "banco-agrario");
  assert.deepEqual(agrario?.keys.map(({ key }) => key).sort(), ["bancoagrario", "bancoagrariodecolombia"]);
  const bolivar = entries.find((entry) => entry.atsType === "magneto" && entry.atsRef === "seguros-bolivar-y-servicios-bolivar");
  assert.ok(bolivar?.keys.some(({ key }) => key === "segurosbolivaryserviciosbolivar"));
  assert.ok(bolivar?.keys.some(({ key }) => key === "segurosbolivar"));
  assert.ok(entries.length >= 40, `expected >= 40 curated employer alias groups, got ${entries.length}`);

  assert.throws(
    () =>
      parseCuratedEmployerAliases(
        {
          employers: [
            { atsType: "lever", atsRef: "one", aliases: ["Empresa Unica"] },
            { atsType: "greenhouse", atsRef: "two", aliases: ["EMPRESA UNICA S.A.S."] }
          ]
        },
        agencies
      ),
    /Clave duplicada/
  );

  assert.throws(
    () =>
      parseCuratedEmployerAliases(
        {
          employers: [{ atsType: "lever", atsRef: "one", aliases: ["Adecco"] }]
        },
        agencies
      ),
    /agencia excluida/
  );
});

test("employer-census reconcile links curated brand aliases to their catalog portal", () => {
  const aliases = parseCuratedEmployerAliases({
    employers: [
      {
        atsType: "magneto",
        atsRef: "postobon",
        aliases: ["Postobón", "Gaseosas Posada Tobón"]
      }
    ]
  });
  const portals = [
    {
      companyName: "GASEOSAS POSADA TOBON S.A.",
      mode: "connector" as const,
      atsType: "magneto",
      atsRef: "postobon",
      atsTechnology: "Magneto (Enlace Corporativo Oficial)",
      careerPortalUrl: "https://www.magneto365.com/co/empresas/postobon/empleos"
    }
  ];
  const candidates = fromPublic([], [{ company: "Postobón", count: 18 }], []);
  const withoutAliases = reconcile(candidates, portals, null);
  assert.equal(withoutAliases.directory[0].state, "investigate_domain");

  const withAliases = reconcile(candidates, portals, null, [], aliases);
  assert.equal(withAliases.directory[0].state, "review_connector");
  assert.deepEqual(withAliases.directory[0].catalogHints, [0]);
});
