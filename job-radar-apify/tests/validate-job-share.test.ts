import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { channelLabel } from "../src/lib/admin-channels.js";
import { jobAnalyticsParams, statsBeaconFor, trackEvent } from "../src/lib/analytics.js";
import { buildFirstTouch, classifyLandingPath, classifySource } from "../src/lib/first-touch.js";
import { buildJobMeta } from "../src/lib/job-seo.js";
import { buildJobShareMessage, buildJobShareUrl, buildJobWhatsAppHref } from "../src/lib/job-share.js";

const JOB = {
  jobId: "1f8570d8-1aef-4f3a-a115-1971f550c05f",
  title: "Analista de Riesgo",
  company: "Empresa Demo S.A.S.",
  location: "Bogotá, D.C., Colombia",
  source: "Magneto",
  url: "https://external.example/oferta?token=abc"
};
const UTM = "?utm_source=whatsapp&utm_medium=share&utm_campaign=vacante";
const textOf = (href: string) => new URL(href).searchParams.get("text");
const originalWindow = globalThis.window;
afterEach(() => {
  Object.defineProperty(globalThis, "window", { configurable: true, value: originalWindow });
});

test("message has title, company, city and our canonical link, never the source's", () => {
  const href = buildJobWhatsAppHref(JOB);
  assert.ok(href.startsWith("https://wa.me/?text="));
  assert.equal(
    textOf(href),
    `Mira esta vacante: Analista de Riesgo\nEmpresa Demo S.A.S. · Bogotá\n${buildJobMeta(JOB as never).canonicalUrl}${UTM}`
  );
  assert.doesNotMatch(decodeURIComponent(href), /external\.example|token/);
});

test("missing or placeholder facts are left out, never replaced", () => {
  const line = (over: object) => buildJobShareMessage({ ...JOB, ...over }).split("\n").slice(1, -1);
  assert.deepEqual(line({ company: null, location: "" }), []);
  assert.deepEqual(line({ company: "Confidential Careers" }), ["Bogotá"]);
  assert.deepEqual(line({ location: null }), ["Empresa Demo S.A.S."]);
  assert.deepEqual(line({ location: "Colombia" }), ["Empresa Demo S.A.S."]);
  assert.deepEqual(line({ location: "Remoto" }), ["Empresa Demo S.A.S. · Remoto"]);
  // Workana's location is the client's country.
  assert.deepEqual(line({ source: "Workana", location: "España" }), ["Empresa Demo S.A.S."]);
});

test("reserved characters in the title survive the round trip", () => {
  const title = "Líder I&D #1 100% remoto + bono ¿sí?";
  const text = textOf(buildJobWhatsAppHref({ ...JOB, title }))!;
  assert.equal(text.split("\n")[0], `Mira esta vacante: ${title}`);
  assert.ok(text.endsWith(UTM));
});

test("the shared link is attributed to WhatsApp on a vacancy landing", () => {
  const url = new URL(buildJobShareUrl(JOB));
  const touch = buildFirstTouch({
    pathname: url.pathname,
    search: url.search,
    referrer: "",
    ownHost: "buscotrabajo.co",
    now: new Date("2026-12-22T12:00:00Z")
  })!;
  assert.deepEqual([touch.utmSource, touch.utmMedium, touch.utmCampaign], ["whatsapp", "share", "vacante"]);
  assert.equal(classifySource(touch), "whatsapp");
  assert.equal(classifyLandingPath(touch.landingPath), "vacante");
  assert.equal(
    channelLabel({ path: touch.landingPath, referrer_host: null, utm_source: touch.utmSource, utm_medium: touch.utmMedium }),
    "whatsapp"
  );
});

test("the share event carries public job facts only and no employer counter", () => {
  const calls: unknown[][] = [];
  Object.defineProperty(globalThis, "window", {
    configurable: true,
    value: {
      location: { pathname: `/empleos/${JOB.jobId}/x`, search: "?email=ana@example.com" },
      sessionStorage: { getItem: () => null, setItem: () => {} },
      gtag: (...args: unknown[]) => calls.push(args)
    }
  });
  const params = { ...jobAnalyticsParams(JOB, "job_page"), method: "whatsapp" as const };
  trackEvent("share", params);
  assert.deepEqual(calls, [
    [
      "event",
      "share",
      {
        page_path: `/empleos/${JOB.jobId}/x`,
        job_id: JOB.jobId,
        job_source: "Magneto",
        job_company: "Empresa Demo S.A.S.",
        job_city: "Bogotá",
        surface: "job_page",
        method: "whatsapp"
      }
    ]
  ]);
  assert.equal(statsBeaconFor("share", params), null);
});
