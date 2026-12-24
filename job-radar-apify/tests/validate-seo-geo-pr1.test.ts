import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { wantsMarkdown, insertMarkdownAlternate } from "../src/lib/agent-readiness.js";
import {
  isGa4ProductionHost,
  shouldLoadGa4Immediately,
  trackEvent
} from "../src/lib/analytics.js";
import { renderEmpleosHubMarkdown } from "../src/lib/empleos-markdown.js";
import { buildRelatedCityLinks, resolveCategorySlug } from "../src/lib/job-seo.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf-8");

test("GA4 only initializes on the production hostnames", () => {
  assert.equal(isGa4ProductionHost("buscotrabajo.co"), true);
  assert.equal(isGa4ProductionHost("www.buscotrabajo.co"), true);
  assert.equal(isGa4ProductionHost("WWW.BuscoTrabajo.co."), true);
  for (const host of ["localhost", "127.0.0.1", "::1", "job-radar-apify.onrender.com", "preview.buscotrabajo.co", "buscotrabajo.co.evil.com", ""]) {
    assert.equal(isGa4ProductionHost(host), false, host);
  }
  assert.match(indexHtml, /host !== "buscotrabajo\.co" && host !== "www\.buscotrabajo\.co"/);
  assert.match(indexHtml, /window\["ga-disable-G-QV1E0K4KZF"\] = true/);
  const configAt = indexHtml.indexOf('gtag("config", "G-QV1E0K4KZF"');
  const disableAt = indexHtml.indexOf('window["ga-disable-G-QV1E0K4KZF"] = true');
  assert.ok(disableAt >= 0 && disableAt < configAt, "non-production disable is decided before config");
});

test("GA4 loads immediately on /auth/callback and stays deferred everywhere else", () => {
  assert.equal(shouldLoadGa4Immediately("/auth/callback"), true);
  assert.equal(shouldLoadGa4Immediately("/auth/callback?code=secret"), true);
  assert.equal(shouldLoadGa4Immediately("/dashboard"), false);
  assert.equal(shouldLoadGa4Immediately("/empleos/cali"), false);
  const loaderAt = indexHtml.indexOf("function loadThirdParties");
  const callbackReturn = indexHtml.indexOf('if (window.location.pathname === "/auth/callback") return;');
  assert.ok(callbackReturn > 0 && callbackReturn < loaderAt, "the deferred loader skips /auth/callback");
  assert.match(indexHtml, /if \(authCallback\) config\.transport_type = "beacon"/);
  assert.match(indexHtml, /if \(!authCallback\) return;/);
  assert.match(indexHtml, /requestIdleCallback\(loadThirdParties, \{ timeout: 1500 \}\)/);
  assert.match(indexHtml, /}, 2500\)/);
  assert.match(indexHtml, /adsbygoogle\.js\?client=ca-pub-2247075733653451", true\);\s*\}, 600\)/);
});

test("auth callback events use beacon transport and other pages do not", () => {
  const calls: unknown[][] = [];
  const windowValue = {
    location: { pathname: "/auth/callback", search: "", origin: "https://buscotrabajo.co" },
    sessionStorage: { getItem: () => null, setItem: () => {} },
    gtag: (...args: unknown[]) => calls.push(args)
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: windowValue });
  trackEvent("login", { method: "google" });
  assert.equal(calls[0]?.[1], "login");
  assert.equal((calls[0]?.[2] as { transport_type?: string }).transport_type, "beacon");
  windowValue.location.pathname = "/empleos/bogota";
  trackEvent("search", { search_id: "s", search_term: "auxiliar" });
  assert.equal((calls[1]?.[2] as { transport_type?: string }).transport_type, undefined);
  Object.defineProperty(globalThis, "window", { configurable: true, value: undefined });
});

test("empleos hub markdown is the visible summary, jobs and canonical URL", () => {
  const markdown = renderEmpleosHubMarkdown({
    heading: "Empleos en Cali",
    summary: "Hoy hay 10 ofertas de empleo activas en Cali.",
    canonicalUrl: "https://buscotrabajo.co/empleos/cali",
    jobs: [
      { href: "/empleos/11111111-1111-4111-8111-111111111111/auxiliar", title: "Auxiliar [admin]", company: "Acme", location: "Cali" }
    ],
    links: [{ href: "/empleos/bogota", label: "Empleos en Bogotá" }],
    linksHeading: "Empleos en otras ciudades"
  });
  assert.match(markdown, /^# Empleos en Cali\n/);
  assert.match(markdown, /Hoy hay 10 ofertas de empleo activas en Cali\./);
  assert.match(markdown, /Canónica: https:\/\/buscotrabajo\.co\/empleos\/cali/);
  assert.match(markdown, /\[Auxiliar admin\]\(\/empleos\/11111111-1111-4111-8111-111111111111\/auxiliar\) — Acme · Cali/);
  assert.match(markdown, /## Empleos en otras ciudades\n\n- \[Empleos en Bogotá\]\(\/empleos\/bogota\)/);
  assert.doesNotMatch(markdown, /Auxiliar \[admin\]/);
});

test("markdown alternate points at the canonical URL and is not repeated", () => {
  const shell = '<head><link rel="canonical" href="https://buscotrabajo.co/empleos/cali" /></head>';
  const once = insertMarkdownAlternate(shell, "https://buscotrabajo.co/empleos/cali");
  assert.match(once, /<link rel="canonical" href="https:\/\/buscotrabajo\.co\/empleos\/cali" \/>\n\s*<link rel="alternate" type="text\/markdown" href="https:\/\/buscotrabajo\.co\/empleos\/cali" \/>/);
  assert.equal(insertMarkdownAlternate(once, "https://buscotrabajo.co/empleos/cali"), once);
});

test("a browser or Googlebot Accept header still prefers HTML", () => {
  assert.equal(wantsMarkdown("text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8"), false);
  assert.equal(wantsMarkdown("text/markdown"), true);
  assert.equal(wantsMarkdown(undefined), false);
});

test("Bogotá's city hub already cross-links Cali, and two Colombia guides do too", () => {
  const bogota = resolveCategorySlug("bogota", "CO");
  assert.ok(bogota);
  assert.ok(buildRelatedCityLinks(bogota).some((link) => link.href === "/empleos/cali"));
  const guides = ["auxiliar-administrativo.md", "auxiliar-de-enfermeria.md"];
  for (const file of guides) {
    const body = fs.readFileSync(path.join(root, "content/guias", file), "utf-8");
    assert.match(body, /\]\(\/empleos\/cali\)/, file);
  }
});
