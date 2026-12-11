import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import type http from "node:http";
import { fileURLToPath } from "node:url";
import {
  GUIDE_TAGS,
  GuideParseError,
  colombiaToday,
  MIN_USEFUL_WORDS,
  guideTagsForHub,
  guideTagsForJob,
  isOfficialSourceUrl,
  parseGuide,
  publishedGuides,
  readSsrGuideLinks,
  relatedGuides,
  usefulWordCount,
  validateGuides,
  type Guide
} from "../src/lib/guides.js";
import { SEO_TITLE_MAX, guideSeoTitle, guideUrlsChangedSince } from "../src/lib/guides.js";
import { guideOutline, guidePayload, readingMinutes, renderGuideBodyHtml } from "../src/lib/guides.js";
import { guideArticleJsonLd, guideCountryOf, validateGuide } from "../src/lib/guides.js";
import { isMarkedAdEligible } from "../src/lib/ad-eligibility.js";
import {
  buildGuidesSitemapXml,
  guidesSitemapEntries,
  handleGuidesRoute,
  relatedGuidesSnippet,
  renderGuidePageHtml,
  renderGuidesIndexHtml
} from "../src/server/routes/guides.js";
import { GUIDES_CONTENT_DIR, getPublishedGuides, loadGuidesFrom } from "../src/server/guides-store.js";
import { GUIDES_ENABLED } from "../src/config.js";
import { buildLlmsTxt } from "../src/lib/agent-readiness.js";
import { F7_PER_WEEK, F7_RELEASE_ORDER, FIRST_DAY_COUNT, PER_WEEK, RELEASE_ORDER, releaseDates, weeklyDates } from "../scripts/schedule-guides.js";

// openspec/changes/adsense-readiness — F3, requirement ADS-040 (CX-1, CX-3,
// AV-4, SP-11). Offline: fixtures are built here, never in content/guias.
const here = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(here, "..");
const indexHtml = fs.readFileSync(path.join(root, "index.html"), "utf-8");
const appHtml = (html: string) => /<div id="app">([\s\S]*?)<\/div>\s*<script/.exec(html)?.[1] ?? "";
const visibleWords = (html: string) =>
  html.replace(/<script[\s\S]*?<\/script>/g, " ").replace(/<[^>]+>/g, " ").replace(/&[a-z#0-9]+;/g, " ").split(/\s+/).filter(Boolean).length;

// Digit-free unique filler: "seed" picks a distinct vocabulary per guide so
// two fixture guides never share a paragraph by accident.
function word(n: number, seed: string): string {
  let out = "";
  let value = n + 1;
  while (value > 0) {
    out = String.fromCharCode(97 + (value % 26)) + out;
    value = Math.floor(value / 26);
  }
  return `${seed}${out}`;
}
function paragraphs(seed: string, count: number, wordsEach = 50): string[] {
  return Array.from({ length: count }, (_, p) => Array.from({ length: wordsEach }, (_, w) => word(p * wordsEach + w, seed)).join(" ") + ".");
}

interface FixtureOptions {
  slug?: string;
  seed?: string;
  approved?: boolean;
  omit?: string[];
  extraBody?: string;
  paragraphCount?: number;
  corpus?: boolean;
  tags?: string;
}

function fixtureSource(options: FixtureOptions = {}): string {
  const slug = options.slug ?? "guia-de-prueba";
  const approved = options.approved ?? true;
  const meta: Record<string, string> = {
    slug,
    titulo: "Guía de prueba sobre el periodo de prueba",
    descripcion: "Una guía de prueba con fuente oficial, dato propio del corpus y revisión del propietario para las pruebas.",
    autor: "Equipo de prueba",
    autor_tipo: "Organization",
    publicada: approved ? "2026-11-20" : "",
    actualizada: approved ? "2026-11-21" : "",
    etiquetas: options.tags ?? `${GUIDE_TAGS.contracts}, ${GUIDE_TAGS.firstJob}`,
    revision_propietario: approved ? "aprobada" : "pendiente",
    revisado_por: approved ? "Propietario de prueba" : "",
    fecha_revision: approved ? "2026-11-19" : ""
  };
  for (const key of options.omit ?? []) delete meta[key];
  const front = Object.entries(meta).map(([key, value]) => `${key}: ${value}`).join("\n");
  const filler = paragraphs(options.seed ?? "zq", options.paragraphCount ?? 17).join("\n\n");
  const corpus = options.corpus ?? true;
  return `---\n${front}\n---\n## Qué dice la norma\n\nEl periodo de prueba no puede exceder dos meses según el artículo del código.[^cst]\n\n` +
    (corpus ? `Al corte había 120 vacantes activas que lo mencionan.[^bt]\n\n` : "") +
    `${filler}\n\n${options.extraBody ?? ""}\n\n` +
    `[^cst]: [Código Sustantivo del Trabajo, artículo 78](https://www.secretariasenado.gov.co/senado/basedoc/codigo_sustantivo_trabajo_pr002.html) — consultado el 2026-11-14\n` +
    (corpus ? `[^bt]: [BuscoTrabajo, API pública](https://buscotrabajo.co/api/v1/jobs?country=CO&search=periodo%20de%20prueba&limit=1) — corte 2026-11-14\n` : "");
}

const guide = (options: FixtureOptions = {}): Guide => parseGuide(`${options.slug ?? "guia-de-prueba"}.md`, fixtureSource(options));
const errorsOf = (...guides: Guide[]) => validateGuides(guides).map((result) => result.errors);

test("ADS-040 a complete, approved guide validates and publishes", () => {
  const valid = guide();
  assert.ok(usefulWordCount(valid) >= MIN_USEFUL_WORDS, `${usefulWordCount(valid)} useful words`);
  assert.deepEqual(errorsOf(valid), [[]]);
  assert.equal(publishedGuides([valid]).length, 1);
});

test("ADS-040 a guide without the owner's approval does not publish", () => {
  const pending = guide({ approved: false });
  assert.deepEqual(errorsOf(pending), [[]], "a pending draft is otherwise valid");
  assert.equal(publishedGuides([pending]).length, 0);
});

test("ADS-040 an approved guide waits for its real go-live date", () => {
  const signed = parseGuide("guia-de-prueba.md", fixtureSource().replace("publicada: 2026-11-20", "publicada:").replace("actualizada: 2026-11-21", "actualizada:"));
  assert.deepEqual(errorsOf(signed), [[]], "approved without a date is valid");
  assert.equal(publishedGuides([signed]).length, 0, "but not published until the release sets publicada");
});

test("ADS-040 sources are numbered in order of first citation", () => {
  const html = renderGuidePageHtml(indexHtml, guide());
  assert.match(html, /<li id="fuente-1"><a href="https:\/\/www\.secretariasenado/);
  assert.match(html, /<li id="fuente-2"><a href="https:\/\/buscotrabajo\.co/);
});

test("ADS-040 the owner-review fields are mandatory", () => {
  for (const key of ["revision_propietario", "revisado_por", "fecha_revision"]) {
    const [errors] = errorsOf(guide({ omit: [key] }));
    assert.ok(errors!.some((error) => error.includes(`'${key}'`)), `${key}: ${errors!.join("; ")}`);
  }
  assert.equal(publishedGuides([guide({ omit: ["revision_propietario"] })]).length, 0);
});

test("ADS-040 a figure or a norm without an official source fails", () => {
  const cases = [
    "El salario mínimo subió un 9 % este año.",
    "Lo establece el artículo sobre jornada.",
    "La ley obliga a pagar la prima.",
    "El 40 % de los casos sale de un blog.[^blog]\n\n[^blog]: [Un blog](https://example.com/blog) — consultado el 2026-11-14"
  ];
  for (const extra of cases) {
    const [errors] = errorsOf(guide({ extraBody: extra }));
    assert.ok(errors!.some((error) => /^(cifra|norma) sin fuente oficial/.test(error)), `${extra}: ${errors!.join("; ")}`);
  }
  const [backed] = errorsOf(guide({ extraBody: "El periodo de prueba se pacta por escrito según el artículo citado.[^cst]" }));
  assert.deepEqual(backed, []);
  const [normOnCorpus] = errorsOf(guide({ extraBody: "El artículo sobre jornada lo confirma.[^bt]" }));
  assert.ok(normOnCorpus!.some((error) => error.startsWith("norma sin fuente oficial")), "a norm cannot rest on our own corpus");
  const [figureOnCorpus] = errorsOf(guide({ extraBody: "Hoy hay 300 vacantes de ese cargo.[^bt]" }));
  assert.deepEqual(figureOnCorpus, [], "a corpus figure with its cut-off date is its own source");
});

test("ADS-040 a list inherits the source of the sentence that introduces it with ':'", () => {
  const [inherited] = errorsOf(guide({ extraBody: "El calendario es este:[^cst]\n\n- desde 2025, un 80 %;\n- desde 2026, un 90 %." }));
  assert.deepEqual(inherited, []);
  const [notIntroduced] = errorsOf(guide({ extraBody: "El calendario es este.[^cst]\n\n- desde 2025, un 80 %;\n- desde 2026, un 90 %." }));
  assert.ok(notIntroduced!.some((error) => error.startsWith("cifra sin fuente oficial")), "a list after a sentence ending in '.' cites on its own");
});

test("ADS-040 official sources are Colombian state domains and SENA, over https", () => {
  assert.ok(isOfficialSourceUrl("https://www.mintrabajo.gov.co/x"));
  assert.ok(isOfficialSourceUrl("https://www.dane.gov.co/x"));
  assert.ok(isOfficialSourceUrl("https://www.secretariasenado.gov.co/x"));
  assert.ok(isOfficialSourceUrl("https://www.funcionpublica.gov.co/x"));
  assert.ok(isOfficialSourceUrl("https://agenciapublicadeempleo.sena.edu.co/x"));
  assert.equal(isOfficialSourceUrl("http://www.mintrabajo.gov.co/x"), false);
  assert.equal(isOfficialSourceUrl("https://gov.co.example.com/x"), false);
  assert.equal(isOfficialSourceUrl("https://buscotrabajo.co/x"), false);
});

test("ADS-040 each guide carries a BuscoTrabajo corpus fact with a cut-off date", () => {
  const [errors] = errorsOf(guide({ corpus: false }));
  assert.ok(errors!.some((error) => error.includes("dato propio del corpus")), errors!.join("; "));
  const noCutoff = fixtureSource().replace("— corte 2026-11-14", "— sin fecha");
  const [errors2] = errorsOf(parseGuide("guia-de-prueba.md", noCutoff));
  assert.ok(errors2!.some((error) => error.includes("sin 'corte AAAA-MM-DD'")), errors2!.join("; "));
});

test("ADS-040 fewer than 800 useful words fails", () => {
  const short = guide({ paragraphCount: 8 });
  assert.ok(usefulWordCount(short) < MIN_USEFUL_WORDS);
  const [errors] = errorsOf(short);
  assert.ok(errors!.some((error) => error.includes("palabras útiles")), errors!.join("; "));
});

test("ADS-040 no paragraph over 40 words repeats across guides", () => {
  const shared = paragraphs("wx", 1, 45)[0]!;
  const a = guide({ slug: "guia-a", seed: "aa", extraBody: shared });
  const b = guide({ slug: "guia-b", seed: "bb", extraBody: shared });
  const [errorsA, errorsB] = errorsOf(a, b);
  assert.deepEqual(errorsA, []);
  assert.ok(errorsB!.some((error) => error.includes("repetido en guia-a.md")), errorsB!.join("; "));
  assert.equal(publishedGuides([a, b]).length, 1, "the duplicate does not publish");

  const shortShared = paragraphs("vy", 1, 30)[0]!;
  assert.deepEqual(errorsOf(guide({ slug: "guia-a", seed: "aa", extraBody: shortShared }), guide({ slug: "guia-b", seed: "bb", extraBody: shortShared })), [[], []]);
});

test("ADS-040 raw HTML, images and h1 in the body are rejected", () => {
  for (const extra of ["<script>alert(1)</script>", "![x](https://example.com/x.png)", "# Otro título"]) {
    assert.throws(() => guide({ extraBody: extra }), GuideParseError, extra);
  }
});

test("ADS-040 published guide page: full text, byline, Article JSON-LD and the ad marker", () => {
  const valid = guide();
  const html = renderGuidePageHtml(indexHtml, valid);
  const app = appHtml(html);
  assert.match(app, /<h1>Guía de prueba sobre el periodo de prueba<\/h1>/);
  assert.ok(visibleWords(app) >= MIN_USEFUL_WORDS, `${visibleWords(app)} words in the raw HTML`);
  assert.match(app, /Por Equipo de prueba/);
  assert.match(app, /Revisada por Propietario de prueba/);
  assert.match(app, /<h2 id="guia-fuentes">Fuentes<\/h2>/);
  assert.match(app, /href="https:\/\/www\.secretariasenado\.gov\.co\//);
  assert.match(app, /<sup><a href="#fuente-1"/);
  assert.match(html, /<link rel="canonical" href="https:\/\/buscotrabajo\.co\/guias\/guia-de-prueba" \/>/);
  const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));
  const article = ld.find((item) => item["@type"] === "Article");
  assert.ok(article, "Article JSON-LD");
  assert.equal(article.author.name, "Equipo de prueba");
  assert.equal(article.datePublished, "2026-11-20");
  assert.equal(article.dateModified, "2026-11-21");
  assert.equal(article.citation.length, 2);
  assert.ok(isMarkedAdEligible(html), "a published guide carries the ad marker");
});

test("ADS-040 the index lists every published guide and carries no ads", () => {
  const guides = [guide({ slug: "guia-a", seed: "aa" }), guide({ slug: "guia-b", seed: "bb" })];
  const html = renderGuidesIndexHtml(indexHtml, guides);
  for (const slug of ["guia-a", "guia-b"]) assert.match(appHtml(html), new RegExp(`href="/guias/${slug}"`));
  assert.equal(isMarkedAdEligible(html), false, "a list of links is a navigation screen (PP-3)");
});

test("ADS-040 sitemap lists /guias and each guide only when there are guides", () => {
  assert.deepEqual(guidesSitemapEntries([]), []);
  const xml = buildGuidesSitemapXml([guide()]);
  assert.match(xml, /<loc>https:\/\/buscotrabajo\.co\/guias<\/loc>/);
  assert.match(xml, /<loc>https:\/\/buscotrabajo\.co\/guias\/guia-de-prueba<\/loc>\s*<lastmod>2026-11-21<\/lastmod>/);
  assert.deepEqual(guidesSitemapEntries([guide()]), ["https://buscotrabajo.co/sitemap-guides.xml"]);
});

async function call(pathname: string, guides: Guide[], accept = "text/html") {
  let sent: { status: number; headers: http.OutgoingHttpHeaders; body: string } | null = null;
  const handled = await handleGuidesRoute({ headers: { accept } } as http.IncomingMessage, {} as http.ServerResponse, {
    pathname,
    method: "GET",
    guides,
    loadIndexHtml: async () => indexHtml,
    sendBody: async (_req, _res, status, headers, body) => {
      sent = { status, headers, body: String(body) };
    }
  });
  return { handled, sent: sent as unknown as { status: number; headers: http.OutgoingHttpHeaders; body: string } };
}

test("ADS-040 switch off or nothing approved: every /guias path is a real 404", async () => {
  assert.deepEqual(getPublishedGuides(false), []);
  for (const pathname of ["/guias", "/guias/guia-de-prueba", "/api/guias", "/api/guias/guia-de-prueba", "/sitemap-guides.xml"]) {
    const { handled, sent } = await call(pathname, []);
    assert.equal(handled, true, pathname);
    assert.equal(sent.status, 404, pathname);
  }
  const markdown = await call("/guias", [], "text/markdown");
  assert.equal(markdown.sent.status, 404);
  assert.match(String(markdown.sent.headers["Content-Type"]), /text\/markdown/);
  assert.equal((await call("/dashboard", [])).handled, false, "other paths are untouched");
});

test("ADS-040 routes serve HTML, Markdown and JSON for published guides; unknown slugs 404", async () => {
  const guides = [guide()];
  const page = await call("/guias/guia-de-prueba", guides);
  assert.equal(page.sent.status, 200);
  assert.match(page.sent.body, /data-guide="guia-de-prueba"/);
  assert.equal(page.sent.headers.Vary, "Accept");
  const markdown = await call("/guias/guia-de-prueba", guides, "text/markdown");
  assert.equal(markdown.sent.status, 200);
  assert.match(markdown.sent.body, /^# Guía de prueba sobre el periodo de prueba/);
  const api = await call("/api/guias/guia-de-prueba", guides);
  assert.equal(JSON.parse(api.sent.body).slug, "guia-de-prueba");
  assert.equal((await call("/guias/no-existe", guides)).sent.status, 404);
  assert.equal((await call("/api/guias/no-existe", guides)).sent.status, 404);
  assert.equal((await call("/guias", guides)).sent.status, 200);
  assert.equal((await call("/sitemap-guides.xml", guides)).sent.status, 200);
});

test("ADS-040 hubs and jobs link at most three related published guides", () => {
  const guides = publishedGuides([
    guide({ slug: "guia-a", seed: "aa", tags: GUIDE_TAGS.firstJob }),
    guide({ slug: "guia-b", seed: "bb", tags: GUIDE_TAGS.resume }),
    guide({ slug: "guia-c", seed: "cc", tags: GUIDE_TAGS.publicService }),
    guide({ slug: "guia-d", seed: "dd", tags: GUIDE_TAGS.firstJob }),
    guide({ slug: "guia-e", seed: "ee", tags: GUIDE_TAGS.remote, approved: false })
  ]);
  const links = relatedGuides(guides, guideTagsForHub({ kind: "intencion", intent: "sin-experiencia" }));
  assert.equal(links.length, 3);
  assert.ok(links.every((link) => link.path.startsWith("/guias/")));
  assert.deepEqual(relatedGuides(guides, guideTagsForJob({ modality: "presencial" })).map((link) => link.slug), ["guia-b"]);
  assert.deepEqual(relatedGuides(guides, guideTagsForJob({ modality: "remoto" })), [], "the unapproved remote guide is never linked");
  const snippet = relatedGuidesSnippet(guides, guideTagsForHub({ kind: "ciudad" }), "/empleos/bogota");
  assert.match(snippet.html, /aria-label="Guías relacionadas"/);
  assert.match(snippet.head, /window\.__SSR_GUIDE_LINKS__=/);
  assert.deepEqual(relatedGuidesSnippet([], guideTagsForHub({ kind: "ciudad" }), "/empleos/bogota"), { html: "", head: "" });
});

test("ADS-040 the client trusts guide links only for its own page", () => {
  const links = relatedGuides(publishedGuides([guide()]), [GUIDE_TAGS.contracts]);
  assert.equal(readSsrGuideLinks({ path: "/empleos/bogota", links }, "/empleos/bogota").length, 1);
  assert.deepEqual(readSsrGuideLinks({ path: "/empleos/cali", links }, "/empleos/bogota"), []);
  assert.deepEqual(readSsrGuideLinks({ path: "/empleos/bogota", links: [{ ...links[0], path: "https://evil.example" }] }, "/empleos/bogota"), []);
});

test("ADS-040 every guide in content/guias parses and passes validation", () => {
  const files = fs.existsSync(GUIDES_CONTENT_DIR) ? fs.readdirSync(GUIDES_CONTENT_DIR).filter((name) => name.endsWith(".md") && name !== "README.md") : [];
  const guides = loadGuidesFrom(GUIDES_CONTENT_DIR);
  assert.equal(guides.length, files.length, "no guide file fails to parse");
  for (const result of validateGuides(guides)) assert.deepEqual(result.errors, [], result.file);
});

test("ADS-040 the switch never exposes an empty /guias: menu and footer follow GUIDES_ENABLED", () => {
  if (GUIDES_ENABLED) {
    assert.ok(getPublishedGuides(true, colombiaToday()).length > 0, "GUIDES_ENABLED needs at least one owner-approved guide live today");
  }
  const header = fs.readFileSync(path.join(root, "src/sections/Header.tsx"), "utf-8");
  const footer = fs.readFileSync(path.join(root, "src/sections/Footer.tsx"), "utf-8");
  assert.match(header, /GUIDES_ENABLED \? \[\{ label: "Guías", to: "\/guias" \}\]/);
  assert.match(footer, /GUIDES_ENABLED\s*\?\s*\[\{ label: "Guías", href: "\/guias"/);
});

test("ADS-040 a guide scheduled for a later day stays hidden until that day (Colombia time)", () => {
  const scheduled = guide();
  assert.equal(publishedGuides([scheduled], "2026-11-19").length, 0, "the day before publicada");
  assert.equal(publishedGuides([scheduled], "2026-11-20").length, 1, "on publicada");
  assert.equal(colombiaToday(new Date("2026-11-21T03:00:00Z")), "2026-11-20", "10 p. m. in Bogotá is still the 20th");
});

test("ADS-040 staggered release: four on day one, then two a week, covering all twelve guides", () => {
  const dates = releaseDates("2026-11-20", RELEASE_ORDER.length);
  assert.equal(RELEASE_ORDER.length, 12);
  assert.equal(new Set(RELEASE_ORDER).size, 12);
  for (const slug of RELEASE_ORDER) assert.ok(fs.existsSync(path.join(GUIDES_CONTENT_DIR, `${slug}.md`)), slug);
  assert.equal(dates.filter((date) => date === "2026-11-20").length, FIRST_DAY_COUNT);
  assert.equal(dates.filter((date) => date === "2026-11-27").length, PER_WEEK);
  assert.equal(dates.at(-1), "2026-12-18");
});

test("ADS-040 llms.txt lists /guias only while the section is switched on", () => {
  assert.doesNotMatch(buildLlmsTxt(false), /\/guias/);
  assert.match(buildLlmsTxt(true), /\[Guías\]\(https:\/\/buscotrabajo\.co\/guias\)/);
});

// SEO polish before the switch-on (2026-11-18): breadcrumbs, ItemList,
// titles that fit in a results page, IndexNow for guides.
const jsonLd = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]!));

test("ADS-040 guide page carries a BreadcrumbList Inicio > Guías > guía", () => {
  const ld = jsonLd(renderGuidePageHtml(indexHtml, guide()));
  const crumbs = ld.find((item) => item["@type"] === "BreadcrumbList");
  assert.ok(crumbs, "BreadcrumbList JSON-LD");
  assert.deepEqual(crumbs.itemListElement.map((item: { name: string }) => item.name), ["Inicio", "Guías", "Guía de prueba sobre el periodo de prueba"]);
  assert.deepEqual(crumbs.itemListElement.map((item: { position: number }) => item.position), [1, 2, 3]);
  assert.equal(crumbs.itemListElement[2].item, "https://buscotrabajo.co/guias/guia-de-prueba");
});

test("ADS-040 the index carries an ItemList of the published guides and a BreadcrumbList", () => {
  const guides = [guide({ slug: "guia-a", seed: "aa" }), guide({ slug: "guia-b", seed: "bb" })];
  const ld = jsonLd(renderGuidesIndexHtml(indexHtml, guides));
  const list = ld.find((item) => item["@type"] === "ItemList");
  assert.ok(list, "ItemList JSON-LD");
  assert.equal(list.numberOfItems, 2);
  assert.deepEqual(list.itemListElement.map((item: { url: string }) => item.url), ["https://buscotrabajo.co/guias/guia-a", "https://buscotrabajo.co/guias/guia-b"]);
  const crumbs = ld.find((item) => item["@type"] === "BreadcrumbList");
  assert.deepEqual(crumbs.itemListElement.map((item: { name: string }) => item.name), ["Inicio", "Guías"]);
});

test("ADS-040 <title> fits in 60 characters; the H1 keeps the full title", () => {
  const short = guide();
  assert.equal(guideSeoTitle(short.meta), "Guía de prueba sobre el periodo de prueba | BuscoTrabajo");
  const longTitle = "Periodo de prueba en Colombia: duración, reglas y qué pasa si te despiden";
  const long = parseGuide("guia-de-prueba.md", fixtureSource().replace(/^titulo: .*$/m, `titulo: ${longTitle}`));
  assert.ok(validateGuides([long])[0]!.errors.some((error) => error.includes("titulo_seo")), "a long title without titulo_seo fails");
  const fixed = parseGuide("guia-de-prueba.md", fixtureSource().replace(/^titulo: .*$/m, `titulo: ${longTitle}
titulo_seo: Periodo de prueba en Colombia: duración`));
  assert.deepEqual(validateGuides([fixed])[0]!.errors, []);
  const html = renderGuidePageHtml(indexHtml, fixed);
  assert.match(html, /<title>Periodo de prueba en Colombia: duración \| BuscoTrabajo<\/title>/);
  assert.match(appHtml(html), new RegExp(`<h1>${longTitle}</h1>`));
  const tooLong = parseGuide("guia-de-prueba.md", fixtureSource().replace(/^titulo: .*$/m, `titulo: ${longTitle}
titulo_seo: ${longTitle}`));
  assert.ok(validateGuides([tooLong])[0]!.errors.some((error) => error.includes("'titulo_seo'")));
});

test("ADS-040 every real guide's <title> fits in the results page", () => {
  for (const real of loadGuidesFrom(GUIDES_CONTENT_DIR)) {
    const title = guideSeoTitle(real.meta);
    assert.ok(title.length <= SEO_TITLE_MAX, `${real.meta.slug}: ${title.length} caracteres`);
  }
});

test("ADS-040 IndexNow gets the guides that went live or changed in the window, plus the index", () => {
  const live = guide({ slug: "guia-a", seed: "aa" }); // publicada 2026-11-20, actualizada 2026-11-21
  assert.deepEqual(guideUrlsChangedSince([live], "2026-11-21", "https://buscotrabajo.co"), ["https://buscotrabajo.co/guias", "https://buscotrabajo.co/guias/guia-a"]);
  assert.deepEqual(guideUrlsChangedSince([live], "2026-11-22", "https://buscotrabajo.co"), []);
  assert.deepEqual(guideUrlsChangedSince([], "2026-11-01", "https://buscotrabajo.co"), []);
  const script = fs.readFileSync(path.join(root, "scripts", "indexnow-submit.ts"), "utf-8");
  assert.match(script, /getPublishedGuides\(\)/, "the script reads the live guides (empty while the switch is off)");
});

test("ADS-040 related guides never cross countries: CO pages get CO guides, VE pages only VE guides", () => {
  assert.deepEqual(guideTagsForHub({ kind: "ciudad", country: "VE" }), ["venezuela"]);
  assert.deepEqual(guideTagsForHub({ kind: "intencion", intent: "remoto", country: "VE" }), ["venezuela"]);
  assert.deepEqual(guideTagsForJob({ modality: "remoto", country: "VE" }), ["venezuela"]);
  assert.ok(guideTagsForHub({ kind: "ciudad", country: "CO" }).length > 0);
  assert.ok(guideTagsForJob({ modality: "remoto", country: "CO" }).length > 0);
  assert.equal(guideCountryOf("VE"), "VE");
  assert.equal(guideCountryOf("CO"), "CO");
  assert.equal(guideCountryOf(null), "CO");

  const co = parseGuide("guia-co.md", fixtureSource({ slug: "guia-co" }).replace(/^etiquetas:.*$/m, "etiquetas: venezuela, contratos"));
  const ve = parseGuide("guia-ve.md", fixtureSource({ slug: "guia-ve" }).replace(/^etiquetas:.*$/m, "etiquetas: venezuela, contratos").replace(/^slug:.*$/m, "slug: guia-ve\npais: VE"));
  assert.equal(co.meta.pais, "CO");
  assert.equal(ve.meta.pais, "VE");
  assert.deepEqual(relatedGuides([co, ve], ["venezuela"], undefined, "VE").map((item) => item.slug), ["guia-ve"]);
  assert.deepEqual(relatedGuides([co, ve], ["contratos"]).map((item) => item.slug), ["guia-co"]);
  assert.match(JSON.stringify(guideArticleJsonLd(ve, "https://buscotrabajo.co")), /"inLanguage":"es-VE"/);
});

test("F7 'pais' accepts CO or VE, and a VE guide may point its vacancies box at a /ve hub", () => {
  const bad = parseGuide("guia-de-prueba.md", fixtureSource().replace(/^slug:.*$/m, "slug: guia-de-prueba\npais: MX"));
  assert.ok(validateGuide(bad).some((error) => error.includes("'pais'")));
  const ve = parseGuide("guia-de-prueba.md", fixtureSource().replace(/^slug:.*$/m, "slug: guia-de-prueba\npais: VE\ncta_vacantes: /ve/empleos/remoto\ncta_texto: Vacantes remotas en Venezuela"));
  assert.ok(!validateGuide(ve).some((error) => error.includes("'pais'") || error.includes("cta_vacantes")));
});

// ---- F7 design (openspec/changes/adsense-readiness, f7-investigacion) ----

test("F7 a pipe table renders escaped, counts its words and cites like a list", () => {
  const table = "Los recargos son estos:[^cst]\n\n| Concepto | Recargo |\n| --- | ---: |\n| Hora extra diurna | 25 % |\n| Hora extra nocturna | 75 % |";
  const withTable = guide({ extraBody: table });
  assert.deepEqual(errorsOf(withTable), [[]]);
  const block = withTable.blocks.find((item) => item.type === "table");
  assert.ok(block && block.type === "table" && block.rows.length === 2);
  const html = renderGuideBodyHtml(withTable);
  assert.match(html, /<div class="guide-table" role="region"[^>]*><table><thead><tr><th scope="col">Concepto<\/th>/);
  assert.match(html, /<td>Hora extra nocturna<\/td><td>75 %<\/td>/);
  assert.ok(usefulWordCount(withTable) > usefulWordCount(guide()), "table rows count as useful words");
  const [uncited] = errorsOf(guide({ extraBody: "Los recargos son estos.\n\n| Concepto | Recargo |\n| --- | --- |\n| Hora extra | 25 % |" }));
  assert.ok(uncited!.some((error) => error.startsWith("cifra sin fuente oficial")), uncited!.join("; "));
});

test("F7 malformed tables and boxes are rejected", () => {
  for (const extra of [
    "| A | B |\n| A | B |",
    "| A | B |\n| --- | --- |",
    "| A | B |\n| --- | --- |\n| solo una |",
    ":::resumen\nTexto sin cierre.",
    ":::\nCierre suelto.",
    ":::nota\nTexto.\n:::",
    ":::resumen\n:::ojo\nTexto.\n:::\n:::"
  ]) {
    assert.throws(() => guide({ extraBody: extra }), GuideParseError, extra);
  }
});

test("F7 boxes wrap ordinary blocks that keep every source rule", () => {
  const box = ":::resumen\nLa prueba dura poco y se pacta por escrito.\n\n- Va por escrito.\n- No se repite.\n:::";
  const boxed = guide({ extraBody: box });
  assert.deepEqual(errorsOf(boxed), [[]]);
  const html = renderGuideBodyHtml(boxed);
  assert.match(html, /<aside class="guide-callout" data-callout="resumen"><p class="guide-callout-title">En resumen<\/p>\n<p>La prueba dura poco/);
  assert.match(html, /<li>No se repite\.<\/li><\/ul>\n<\/aside>/);
  const [uncited] = errorsOf(guide({ extraBody: ":::ejemplo\nCon un salario de dos millones la cuenta cambia.\n\nSon 5 días.\n:::" }));
  assert.ok(uncited!.some((error) => error.startsWith("cifra sin fuente oficial")), uncited!.join("; "));
});

test("F7 sections get unique anchors and a table of contents from three on", () => {
  const extra = "## Cuánto dura\n\nTexto.\n\n## Cuánto dura\n\nOtro texto.\n\n## Fuentes y más\n\nMás.";
  const outlined = guide({ extraBody: extra });
  assert.deepEqual(guideOutline(outlined).map((item) => item.id), ["que-dice-la-norma", "cuanto-dura", "cuanto-dura-2", "fuentes-y-mas"]);
  const html = renderGuideBodyHtml(outlined);
  assert.match(html, /^<details class="guide-toc"><summary id="guia-indice">En esta guía<\/summary><nav aria-labelledby="guia-indice"><ol><li><a href="#que-dice-la-norma">/);
  assert.match(html, /<h2 id="cuanto-dura-2">Cuánto dura<\/h2>/);
  assert.doesNotMatch(renderGuideBodyHtml(guide()), /guide-toc/, "one section: no table of contents");
});

test("F7 reading time and the optional vacancies box", () => {
  const plain = guide();
  assert.equal(readingMinutes(plain), Math.max(1, Math.round(usefulWordCount(plain) / 200)));
  assert.equal(guidePayload(plain).cta, null);
  const withCta = fixtureSource().replace("fecha_revision: 2026-11-19", "fecha_revision: 2026-11-19\ncta_vacantes: /empleos/auxiliar-administrativo\ncta_texto: Vacantes de auxiliar administrativo hoy");
  const parsed = parseGuide("guia-de-prueba.md", withCta);
  assert.deepEqual(errorsOf(parsed), [[]]);
  assert.deepEqual(guidePayload(parsed).cta, { path: "/empleos/auxiliar-administrativo", text: "Vacantes de auxiliar administrativo hoy" });
  const page = appHtml(renderGuidePageHtml(indexHtml, parsed));
  assert.match(page, /<aside class="guide-cta" data-guide-cta><p>Vacantes de auxiliar administrativo hoy<\/p><a href="\/empleos\/auxiliar-administrativo">Ver vacantes<\/a><\/aside>/);
  assert.match(page, /min de lectura<\/p>/);
  const bad = parseGuide("guia-de-prueba.md", withCta.replace("/empleos/auxiliar-administrativo", "https://example.com"));
  assert.ok(errorsOf(bad)[0]!.some((error) => error.includes("'cta_vacantes'")));
});

test("F7 official Venezuelan sources are an explicit list of state hosts over https", () => {
  assert.ok(isOfficialSourceUrl("https://www.asambleanacional.gob.ve/leyes/x"));
  assert.ok(isOfficialSourceUrl("https://www.ivss.gov.ve/x"));
  assert.ok(isOfficialSourceUrl("https://www.bcv.org.ve/x"));
  assert.ok(isOfficialSourceUrl("https://siic.saime.gob.ve/x"));
  assert.equal(isOfficialSourceUrl("http://www.asambleanacional.gob.ve/x"), false, "https only");
  assert.equal(isOfficialSourceUrl("https://www.tsj.gob.ve/x"), false, "not on the verified list");
  assert.equal(isOfficialSourceUrl("https://pandectasdigital.blogspot.com/x"), false);
  assert.equal(isOfficialSourceUrl("https://bcv.org.ve.example.com/x"), false);
});

test("F7 second wave: twelve new guides, four a week, none repeating the first wave", () => {
  assert.equal(F7_RELEASE_ORDER.length, 12);
  assert.equal(new Set(F7_RELEASE_ORDER).size, 12);
  assert.ok(F7_RELEASE_ORDER.every((slug) => !RELEASE_ORDER.includes(slug)));
  assert.equal(F7_PER_WEEK, 4);
  const dates = weeklyDates("2026-12-15", F7_RELEASE_ORDER.length, F7_PER_WEEK);
  assert.deepEqual([...new Set(dates)], ["2026-12-15", "2026-12-22", "2026-12-29"]);
  assert.ok([...new Set(dates)].every((day) => dates.filter((date) => date === day).length === F7_PER_WEEK));
});
