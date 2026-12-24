import "./require-isolated-database.js";
import { spawn, type ChildProcess } from "child_process";
import { z } from "zod";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { saveJobs } from "../src/db/job-repository.js";
import { pool } from "../src/db/client.js";
import type { Job } from "../src/sources/types.js";

dotenv.config();

const companySearchResponseSchema = z.object({
  companies: z.array(z.object({ company: z.string(), count: z.number().int().nonnegative() })),
  total: z.number().int().nonnegative(),
  hasMore: z.boolean()
});

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const TEST_PORT = Number(process.env.TEST_HTTP_PORT);
const BASE_URL = `http://127.0.0.1:${TEST_PORT}`;
// "Zz" prefix keeps this test's companies sorted away from real ones. Real
// cleanup is scoped by URL prefix (below), not by this company name prefix
// — the two placeholder-exclusion test rows deliberately use company =
// "Confidencial"/"Empresa confidencial", which wouldn't match a
// `company LIKE 'ZzTest%'` cleanup query.
const COMPANY_MANY = "ZzTest Corp Cinco";
const COMPANY_FEW = "ZzTest Corp Dos";
const COMPANY_ONE = "ZzTest Corp Uno";
// All count=1, same as COMPANY_ONE — exercises the alphabetical tiebreak
// (entries.sort's `|| a[0].localeCompare(b[0])`) and pagination together:
// without a stable tiebreak, two consecutive offset requests could
// reshuffle these four and silently duplicate or skip one across the
// page boundary.
const COMPANY_TIE_A = "ZzTest Corp Tie A";
const COMPANY_TIE_B = "ZzTest Corp Tie B";
const COMPANY_TIE_C = "ZzTest Corp Tie C";
const TEST_URL_PREFIX = "https://www.example.com/job/companies-search-";
const MERGE_DISPLAY = "ZzMerge Holdings S.A.S";
const SITEMAP_COMPANY = "Qwsitemap Diez";
const MERGE_CAPS = "ZZMERGE HOLDINGS SAS";
const MERGE_COUNTRY = "ZzMerge Holdings Colombia";
const DUP_COMPANY_A = "ZzDup Corp";
const DUP_COMPANY_B = "ZzDup Corp S.A.S.";
const COUNTRY_COMPANY = "ZzCountry Corp";
const OFFICIAL_COMPANY = "ZzOfficial Portal S.A.S.";
const PLACEHOLDER_VARIANTS = [
  "Empresa Confidencial",
  "CONFIDENCIAL",
  "-Confidencial-",
  "Confidencial USQ",
  "Confidential Careers",
  "Empresa Reservada"
];

async function cleanupTestJobs(): Promise<void> {
  await pool.query(`DELETE FROM jobs WHERE url LIKE $1`, [`${TEST_URL_PREFIX}%`]);
}

// maxAttempts bumped 40->80 (2026-08-12): same cold-tsx-startup fix as
// validate-seo-job-pages.ts — see that file's comment for the measurement.
async function waitForServer(server: ChildProcess, maxAttempts = 80, delayMs = 250): Promise<void> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    if (server.exitCode !== null) throw new Error(`El servidor de prueba terminó con código ${server.exitCode}.`);
    try {
      const res = await fetch(`${BASE_URL}/api/health`);
      if (res.ok) return;
    } catch {
      // not up yet
    }
    await new Promise((r) => setTimeout(r, delayMs));
  }
  throw new Error(`El servidor no respondió en ${maxAttempts * delayMs}ms`);
}

function startServer(): ChildProcess {
  const serverPath = path.join(__dirname, "..", "src", "server.ts");
  return spawn(process.execPath, [...process.execArgv, serverPath], {
    cwd: process.cwd(),
    shell: false,
    detached: false,
    stdio: "inherit",
    env: { ...process.env, PORT: String(TEST_PORT) }
  });
}

function killServerTree(server: ChildProcess): void {
  if (server.pid) {
    try {
      server.kill("SIGTERM");
    } catch {
      // Group may already be gone.
    }
  }
}

function makeJob(
  id: string,
  company: string,
  overrides: { title?: string; location?: string } = {}
): Job {
  return {
    jobId: id,
    title: overrides.title ?? `Vacante de prueba ${id}`,
    company,
    location: overrides.location ?? "Bogotá, Colombia",
    url: `${TEST_URL_PREFIX}${id}`,
    dateText: "Hace 1 día",
    source: "LinkedIn",
    publishedAt: new Date(Date.now() - 24 * 3600000).toISOString()
  };
}

async function runCompaniesSearchValidation() {
  console.log(`\n==================================================`);
  console.log(`🧪 SUITE DE VALIDACIÓN DE GET /api/companies/search (Fase E4)`);
  console.log(`==================================================\n`);

  // Scoped cleanup only (never clearRepository() — ver docs/SESSION-NOTES.md,
  // este repo apunta a la base de datos real).
  await cleanupTestJobs();

  const jobs: Job[] = [
    ...Array.from({ length: 5 }, (_, i) => makeJob(`csearch_many_${i}`, COMPANY_MANY)),
    ...Array.from({ length: 2 }, (_, i) => makeJob(`csearch_few_${i}`, COMPANY_FEW)),
    makeJob("csearch_one_0", COMPANY_ONE),
    makeJob("csearch_tie_a_0", COMPANY_TIE_A),
    makeJob("csearch_tie_b_0", COMPANY_TIE_B),
    makeJob("csearch_tie_c_0", COMPANY_TIE_C),
    makeJob("csearch_confidencial_0", "Confidencial"),
    makeJob("csearch_empresa_confidencial_0", "Empresa confidencial"),
    // Prod spellings of undisclosed employers (2026-10-05: "Empresa
    // Confidencial" alone was listed as a 247-vacancy company).
    ...PLACEHOLDER_VARIANTS.map((name, i) => makeJob(`csearch_placeholder_${i}`, name)),
    // One employer, three source spellings -> one directory entry (count 6).
    ...Array.from({ length: 3 }, (_, i) => makeJob(`csearch_merge_sas_${i}`, MERGE_DISPLAY)),
    ...Array.from({ length: 2 }, (_, i) => makeJob(`csearch_merge_caps_${i}`, MERGE_CAPS)),
    makeJob("csearch_merge_country_0", MERGE_COUNTRY),
    // The same vacancy from two sources (different employer spelling AND
    // location format) is one vacancy; the same title in another city is
    // a different vacancy.
    makeJob("csearch_dup_glassdoor", DUP_COMPANY_A, { title: "Analista ZzDup", location: "Medellín" }),
    makeJob("csearch_dup_linkedin", DUP_COMPANY_B, {
      title: "Analista ZzDup",
      location: "Medellin, Antioquia, Colombia"
    }),
    makeJob("csearch_dup_other_city", DUP_COMPANY_A, { title: "Analista ZzDup", location: "Cali, Valle del Cauca" }),
    // Country-only duplicate: one source dropped the city. Dropped only when
    // the same title exists in a real city; a lone country-only posting and
    // a remote one stay.
    makeJob("csearch_country_only_dup", COUNTRY_COMPANY, { title: "Analista ZzCountry", location: "Colombia" }),
    makeJob("csearch_country_city", COUNTRY_COMPANY, { title: "Analista ZzCountry", location: "Bogotá, D.C." }),
    makeJob("csearch_country_remote", COUNTRY_COMPANY, { title: "Analista ZzCountry", location: "Remoto" }),
    makeJob("csearch_country_alone", COUNTRY_COMPANY, { title: "Gerente ZzCountry", location: "Colombia" }),
    ...Array.from({ length: 10 }, (_, i) => ({ ...makeJob(`csearch_sitemap_${i}`, SITEMAP_COMPANY), country: "CO" })),
    ...Array.from({ length: 10 }, (_, i) => makeJob(`csearch_initials_${i}`, "Q. Z.")),
    makeJob("csearch_official_0", OFFICIAL_COMPANY, { title: "Ingeniero Oficial Zz", location: "Bogotá" })
  ];
  await saveJobs(jobs, "Test Companies Search");
  await pool.query(
    `UPDATE jobs SET direct_job_id = id, source = 'Portal oficial' WHERE url = $1`,
    [`${TEST_URL_PREFIX}csearch_official_0`]
  );

  console.log(`🚀 [Test] Levantando servidor real en ${BASE_URL}...`);
  const server = startServer();

  // process.exit() inside a try skips its finally entirely — see the same
  // fix/comment in validate-company-reviews.ts. Every failure below is now
  // a thrown Error so cleanup + killServerTree always run before the outer
  // .catch() exits non-zero.
  try {
    await waitForServer(server);
    console.log(`✅ [Test] Servidor arriba.`);

    // Test 1: substring match, case-insensitive
    console.log(`\n🔍 [Test 1] q="zztest corp" hace match por substring, insensible a mayúsculas...`);
    const res1 = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp`);
    const body1 = companySearchResponseSchema.parse(await res1.json());
    const names1 = body1.companies.map((c) => c.company);
    if (!names1.includes(COMPANY_MANY) || !names1.includes(COMPANY_FEW) || !names1.includes(COMPANY_ONE)) {
      throw new Error(`[Test 1] Esperaba las 3 empresas ZzTest en el resultado. Body: ${JSON.stringify(body1)}`);
    }
    console.log(`✅ [PASSED] Substring case-insensitive funciona.`);

    // Test 2: no spelling of an undisclosed employer is ever listed as a
    // company. The old exact, case-sensitive exclusion let "Empresa
    // Confidencial" (capital C) through as prod's 247-vacancy "company".
    console.log(`\n🔍 [Test 2] Ninguna variante de "confidencial" aparece como empresa...`);
    const res2 = await fetch(`${BASE_URL}/api/companies/search?q=confidencial&limit=50`);
    const body2 = companySearchResponseSchema.parse(await res2.json());
    if (body2.companies.length !== 0) {
      throw new Error(`[Test 2] Los placeholders no deben aparecer nunca. Body: ${JSON.stringify(body2)}`);
    }
    console.log(`✅ [PASSED] Todas las variantes de placeholder están excluidas.`);

    // Test 3: ordered by count descending
    console.log(`\n🔍 [Test 3] Orden por conteo de vacantes descendente...`);
    const res3 = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp`);
    const body3 = companySearchResponseSchema.parse(await res3.json());
    const order3 = body3.companies.map((c) => c.company);
    const idxMany = order3.indexOf(COMPANY_MANY);
    const idxFew = order3.indexOf(COMPANY_FEW);
    const idxOne = order3.indexOf(COMPANY_ONE);
    if (!(idxMany < idxFew && idxFew < idxOne)) {
      throw new Error(`[Test 3] Esperaba orden Cinco(5) > Dos(2) > Uno(1). Body: ${JSON.stringify(body3.companies)}`);
    }
    const countMany = body3.companies.find((c) => c.company === COMPANY_MANY)?.count;
    if (countMany !== 5) {
      throw new Error(`[Test 3] ${COMPANY_MANY} debía tener count=5, llegó ${countMany}.`);
    }
    console.log(`✅ [PASSED] Orden descendente por conteo correcto, conteos exactos.`);

    // Test 4: limit cap
    console.log(`\n🔍 [Test 4] limit respeta el tope (y el tope máximo de 100)...`);
    const res4 = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp&limit=2`);
    const body4 = companySearchResponseSchema.parse(await res4.json());
    if (body4.companies.length !== 2) {
      throw new Error(`[Test 4] Con limit=2 esperaba 2 resultados, llegaron ${body4.companies.length}.`);
    }
    const res4b = await fetch(`${BASE_URL}/api/companies/search?limit=9999`);
    const body4b = companySearchResponseSchema.parse(await res4b.json());
    if (body4b.companies.length > 100) {
      throw new Error(`[Test 4] limit debe capearse en 100, llegaron ${body4b.companies.length}.`);
    }
    console.log(`✅ [PASSED] limit se respeta y se capea en 100.`);

    // Test 5: q vacío o de 1 char devuelve sugerencias top-N globales (no vacío)
    console.log(`\n🔍 [Test 5] q vacío devuelve sugerencias (top-N global), no un array vacío...`);
    const res5 = await fetch(`${BASE_URL}/api/companies/search?limit=5`);
    const body5 = companySearchResponseSchema.parse(await res5.json());
    if (!Array.isArray(body5.companies) || body5.companies.length === 0) {
      throw new Error(`[Test 5] q vacío debía devolver sugerencias top-N, llegó: ${JSON.stringify(body5)}`);
    }
    console.log(`✅ [PASSED] q vacío devuelve top-N global (${body5.companies.length} resultados).`);

    // Test 6: stable alphabetical tiebreak on equal counts + offset paging
    // — Cinco(5), Dos(2), then the 4 count=1 companies in alphabetical
    // order (Tie A, Tie B, Tie C, Uno). Fetched two ways: one request for
    // all 6, and two paged requests (limit=3 offset=0, limit=3 offset=3)
    // — both must produce the exact same sequence, proving no company is
    // duplicated or skipped across the page boundary.
    console.log(`\n🔍 [Test 6] Tiebreak alfabético estable + paginación por offset...`);
    const expectedOrder = [
      COMPANY_MANY,
      COMPANY_FEW,
      COMPANY_TIE_A,
      COMPANY_TIE_B,
      COMPANY_TIE_C,
      COMPANY_ONE
    ];
    const resFull = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp&limit=6`);
    const bodyFull = companySearchResponseSchema.parse(await resFull.json());
    const orderFull = bodyFull.companies.map((c) => c.company);
    if (JSON.stringify(orderFull) !== JSON.stringify(expectedOrder)) {
      throw new Error(
        `[Test 6] Orden esperado ${JSON.stringify(expectedOrder)}, llegó ${JSON.stringify(orderFull)}.`
      );
    }

    const resPage1 = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp&limit=3&offset=0`);
    const bodyPage1 = companySearchResponseSchema.parse(await resPage1.json());
    const resPage2 = await fetch(`${BASE_URL}/api/companies/search?q=zztest%20corp&limit=3&offset=3`);
    const bodyPage2 = companySearchResponseSchema.parse(await resPage2.json());
    const pagedOrder = [
      ...bodyPage1.companies.map((c) => c.company),
      ...bodyPage2.companies.map((c) => c.company)
    ];
    if (JSON.stringify(pagedOrder) !== JSON.stringify(expectedOrder)) {
      throw new Error(
        `[Test 6] Paginado por offset debía coincidir con el orden completo. Esperado ${JSON.stringify(expectedOrder)}, llegó ${JSON.stringify(pagedOrder)}.`
      );
    }
    if (bodyPage1.total !== 6 || bodyPage2.total !== 6) {
      throw new Error(`[Test 6] total debía ser 6 en ambas páginas. Llegó ${bodyPage1.total} / ${bodyPage2.total}.`);
    }
    if (bodyPage1.hasMore !== true || bodyPage2.hasMore !== false) {
      throw new Error(
        `[Test 6] hasMore debía ser true en la página 1 y false en la página 2. Llegó ${bodyPage1.hasMore} / ${bodyPage2.hasMore}.`
      );
    }
    console.log(`✅ [PASSED] Tiebreak alfabético estable y paginación sin duplicados ni huecos.`);

    // Test 7: spellings of one employer are one directory entry.
    console.log(`\n🔍 [Test 7] Variantes de nombre (S.A.S, MAYÚSCULAS, "Colombia") = una sola empresa...`);
    const res7 = await fetch(`${BASE_URL}/api/companies/search?q=zzmerge`);
    const body7 = companySearchResponseSchema.parse(await res7.json());
    if (body7.companies.length !== 1 || body7.companies[0].company !== MERGE_DISPLAY || body7.companies[0].count !== 6) {
      throw new Error(
        `[Test 7] Esperaba una sola entrada "${MERGE_DISPLAY}" con count=6. Body: ${JSON.stringify(body7)}`
      );
    }
    console.log(`✅ [PASSED] Una entrada, nombre estable (mixto, más corto), conteo sumado (6).`);

    // Test 8: a query matching only one spelling still returns the whole
    // group's count, not just that spelling's rows.
    console.log(`\n🔍 [Test 8] Buscar por una sola variante devuelve el conteo completo del grupo...`);
    const res8 = await fetch(`${BASE_URL}/api/companies/search?q=holdings%20colombia`);
    const body8 = companySearchResponseSchema.parse(await res8.json());
    const merged8 = body8.companies.find((c) => c.company === MERGE_DISPLAY);
    if (!merged8 || merged8.count !== 6) {
      throw new Error(`[Test 8] Esperaba ${MERGE_DISPLAY} con count=6. Body: ${JSON.stringify(body8)}`);
    }
    console.log(`✅ [PASSED] La búsqueda no recorta el conteo del grupo.`);

    // Test 9: the company page agrees with its directory card from any
    // variant slug — same name, same total.
    console.log(`\n🔍 [Test 9] /api/companies/:slug desde cualquier variante = mismo nombre y total que el directorio...`);
    for (const slug of ["zzmerge-holdings-colombia", "zzmerge-holdings-sas", "zzmerge-holdings-s-a-s"]) {
      const res9 = await fetch(`${BASE_URL}/api/companies/${slug}?country=CO`);
      if (res9.status !== 200) throw new Error(`[Test 9] ${slug} respondió ${res9.status}.`);
      const body9 = (await res9.json()) as { companyName: string; total: number; jobs: unknown[] };
      if (body9.companyName !== MERGE_DISPLAY || body9.total !== 6 || body9.jobs.length !== 6) {
        throw new Error(
          `[Test 9] ${slug}: esperaba ${MERGE_DISPLAY} con total=6, llegó ${body9.companyName} total=${body9.total} jobs=${body9.jobs.length}.`
        );
      }
    }
    console.log(`✅ [PASSED] Página de empresa y directorio coinciden desde cualquier variante.`);

    // Test 10: same vacancy from two sources (employer spelling + location
    // format differ) is listed once; same title in another city stays.
    console.log(`\n🔍 [Test 10] La misma vacante de dos fuentes cuenta una vez; otra ciudad cuenta aparte...`);
    const res10 = await fetch(`${BASE_URL}/api/companies/search?q=zzdup`);
    const body10 = companySearchResponseSchema.parse(await res10.json());
    if (body10.companies.length !== 1 || body10.companies[0].count !== 2) {
      throw new Error(`[Test 10] Esperaba una empresa ZzDup con count=2 (Medellín + Cali). Body: ${JSON.stringify(body10)}`);
    }
    const res10b = await fetch(`${BASE_URL}/api/jobs?company=${encodeURIComponent(DUP_COMPANY_B)}&country=CO&limit=50`);
    const body10b = (await res10b.json()) as { jobs: Array<{ title: string; location: string }>; total: number };
    if (body10b.total !== 2 || body10b.jobs.length !== 2) {
      throw new Error(`[Test 10] El filtro de empresa debía devolver 2 vacantes, llegó ${JSON.stringify(body10b)}.`);
    }
    console.log(`✅ [PASSED] Duplicado entre fuentes colapsado; ciudades distintas se conservan.`);

    // Test 11: "Colombia" + "Bogotá" for the same title = one vacancy; the
    // remote one and a lone "Colombia" posting are kept.
    console.log(`\n🔍 [Test 11] Duplicado solo-país se descarta si existe la misma vacante en una ciudad...`);
    const res11 = await fetch(`${BASE_URL}/api/jobs?company=${encodeURIComponent(COUNTRY_COMPANY)}&country=CO&limit=50`);
    const body11 = (await res11.json()) as { jobs: Array<{ jobId: string }>; total: number };
    const res11b = await fetch(`${BASE_URL}/api/companies/search?q=zzcountry`);
    const body11b = companySearchResponseSchema.parse(await res11b.json());
    if (body11.total !== 3 || body11b.companies[0]?.count !== 3) {
      throw new Error(
        `[Test 11] Esperaba 3 vacantes (Bogotá, Remoto, Gerente@Colombia). jobs total=${body11.total}, directorio=${JSON.stringify(body11b)}.`
      );
    }
    console.log(`✅ [PASSED] Solo-país duplicado descartado; remoto y solo-país único conservados.`);

    // Test 12: the company page is cached whole (server.ts's
    // companyPageCache). Cached answers must keep every rule of the cold
    // path: unknown and placeholder slugs stay 404 on a repeat, a repeat
    // is identical, and the SSR page agrees with the API. (Country scoping
    // can't be checked here: these rows have no country, which by design
    // lists them in both countries.)
    console.log(`\n🔍 [Test 12] Página de empresa en caché: mismas reglas y mismo resultado que en frío...`);
    for (let pass = 1; pass <= 2; pass++) {
      for (const [label, url] of [
        ["desconocida", `/api/companies/zztest-no-existe?country=CO`],
        ["placeholder", `/api/companies/empresa-confidencial?country=CO`]
      ] as const) {
        const res12 = await fetch(`${BASE_URL}${url}`);
        if (res12.status !== 404) throw new Error(`[Test 12] ${label} (pasada ${pass}) respondió ${res12.status}, esperaba 404.`);
      }
    }
    const first12 = await (await fetch(`${BASE_URL}/api/companies/zzmerge-holdings-sas?country=CO`)).text();
    const second12 = await (await fetch(`${BASE_URL}/api/companies/zzmerge-holdings-sas?country=CO`)).text();
    if (first12 !== second12) throw new Error(`[Test 12] Dos lecturas seguidas de la misma empresa no coinciden.`);
    const ssr12 = await fetch(`${BASE_URL}/empresas/zzmerge-holdings-sas`);
    const ssrHtml12 = await ssr12.text();
    if (ssr12.status !== 200 || !ssrHtml12.includes(MERGE_DISPLAY) || !ssrHtml12.includes('"total":6')) {
      throw new Error(`[Test 12] /empresas/zzmerge-holdings-sas debía responder 200 con ${MERGE_DISPLAY} y total 6 (status ${ssr12.status}).`);
    }
    console.log(`✅ [PASSED] El caché conserva los 404 y la coherencia entre API y SSR.`);

    // Test 13: onlyOfficial=true returns ONLY employers with direct_job_id IS NOT NULL
    // and /empresas-oficiales SSR renders the official directory (404 on subpaths).
    console.log(`\n🔍 [Test 13] onlyOfficial=true y SSR /empresas-oficiales...`);
    const res13 = await fetch(`${BASE_URL}/api/companies/search?onlyOfficial=true&country=CO&limit=50`);
    const body13 = companySearchResponseSchema.parse(await res13.json());
    const officialNames13 = body13.companies.map((c) => c.company);
    if (!officialNames13.includes(OFFICIAL_COMPANY) || officialNames13.includes(COMPANY_MANY) || officialNames13.includes(MERGE_DISPLAY)) {
      throw new Error(`[Test 13] Esperaba solo ${OFFICIAL_COMPANY} y nunca bolsas. Body: ${JSON.stringify(body13)}`);
    }
    const res13q = await fetch(`${BASE_URL}/api/companies/search?onlyOfficial=true&q=zztest&country=CO`);
    const body13q = companySearchResponseSchema.parse(await res13q.json());
    if (body13q.companies.length !== 0 || body13q.total !== 0) {
      throw new Error(`[Test 13] ZzTest (solo bolsa) no debía aparecer en onlyOfficial=true. Body: ${JSON.stringify(body13q)}`);
    }
    const ssrOfficial = await fetch(`${BASE_URL}/empresas-oficiales`);
    const ssrOfficialHtml = await ssrOfficial.text();
    if (
      ssrOfficial.status !== 200 ||
      !ssrOfficialHtml.includes(OFFICIAL_COMPANY) ||
      !ssrOfficialHtml.includes('"onlyOfficial":true') ||
      !ssrOfficialHtml.includes('href="https://buscotrabajo.co/empresas-oficiales"')
    ) {
      throw new Error(`[Test 13] /empresas-oficiales SSR inválido (status ${ssrOfficial.status}).`);
    }
    const ssrOfficial404 = await fetch(`${BASE_URL}/empresas-oficiales/no-existe`);
    if (ssrOfficial404.status !== 404) {
      throw new Error(`[Test 13] /empresas-oficiales/no-existe respondió ${ssrOfficial404.status}, esperaba 404.`);
    }
    console.log(`✅ [PASSED] onlyOfficial=true y /empresas-oficiales SSR + 404 verificados.`);

    // Test 14 (openspec/changes/company-page-content): facts block, useful
    // 404 and the sitemap of companies with 10 or more live vacancies.
    console.log(`\n🔍 [Test 14] Datos de empresa, 404 útil y sitemap-companies.xml...`);
    const facts14 = await (await fetch(`${BASE_URL}/empresas/qwsitemap-diez`)).text();
    for (const expected of ["data-company-facts", 'href="/empleos/bogota"', '"BreadcrumbList"']) {
      if (!facts14.includes(expected)) throw new Error(`[Test 14] La página de empresa no trae ${expected}.`);
    }
    for (const [slug, prefix] of [["empresas/zztest-no-existe", ""], ["ve/empresas/zztest-no-existe", "/ve"]] as const) {
      const res14 = await fetch(`${BASE_URL}/${slug}`);
      const html14 = await res14.text();
      if (res14.status !== 404 || !/name="robots" content="noindex"/.test(html14) || /rel="canonical"/.test(html14) || !html14.includes(`href="${prefix}/empresas"`)) {
        throw new Error(`[Test 14] /${slug} debía ser un 404 noindex, sin canonical y con enlaces (status ${res14.status}).`);
      }
    }
    const sitemap14 = await fetch(`${BASE_URL}/sitemap-companies.xml`);
    const locs14 = [...(await sitemap14.text()).matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
    // The database is shared with the pagination fixtures, so other synthetic
    // companies may be listed: 10 vacancies in, 6 out, initials out, no repeats.
    const listed14 = (slug: string) => locs14.filter((loc) => loc.endsWith(`/empresas/${slug}`)).length;
    if (
      sitemap14.status !== 200 ||
      listed14("qwsitemap-diez") !== 1 ||
      !locs14.includes("https://buscotrabajo.co/empresas/qwsitemap-diez") ||
      locs14.some((loc) => loc.includes("zzmerge") || loc.endsWith("/q-z")) ||
      new Set(locs14).size !== locs14.length
    ) {
      throw new Error(`[Test 14] sitemap-companies.xml: status ${sitemap14.status}, ${JSON.stringify(locs14)}.`);
    }
    const index14 = await (await fetch(`${BASE_URL}/sitemap.xml`)).text();
    if (!index14.includes("https://buscotrabajo.co/sitemap-companies.xml")) throw new Error("[Test 14] El índice no lista sitemap-companies.xml.");
    console.log(`✅ [PASSED] Bloque de datos, 404 y sitemap de empresas verificados.`);

    console.log(`\n==================================================`);
    console.log(`🎉 [TEST SUITE PASSED] GET /api/companies/search (Fase E4) verificado contra el servidor HTTP real.`);
    console.log(`==================================================\n`);
  } finally {
    killServerTree(server);
    await cleanupTestJobs();
  }

  process.exit(0);
}

runCompaniesSearchValidation().catch((err) => {
  console.error("❌ [FAILED]", err?.message || err);
  process.exit(1);
});
