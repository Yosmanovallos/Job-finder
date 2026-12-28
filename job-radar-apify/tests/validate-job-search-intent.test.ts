import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import type { Job } from "../src/sources/types.js";
import { applyJobFilters } from "../src/lib/job-filters.js";
import { DEFAULT_ROLES_200 } from "../src/queue/scheduler.js";
import { interpretSearch } from "../src/lib/job-search-query.js";
import { buildSearchPlan, planIndexQuery, searchWordsSchemaSql, roleTitleFilter, likeMatches, searchTitleText, titleMatchesFamilies } from "../src/lib/job-search-intent.js";
import { SEARCH_FAMILIES } from "../src/lib/job-search-families.js";

// Real titles/companies/locations from the production corpus (2026-10-31
// sample). Before family search, "AI Engineer" returned "Ingeniero Residente
// de Obra", "UX" every "Auxiliar ..." and "IA" anything located in
// "Colombia".
const rows: Array<[string, string, string]> = [
  ["Senior AI Engineer / Technical Lead", "Gorilla Logic", "Colombia"],
  ["Ingeniero(a) de IA", "Tuya S.A.", "Medellín"],
  ["Ingeniero/a de Inteligencia Artificial", "TECH Global University", "Colombia"],
  ["Senior Machine Learning Engineer", "Nu Colombia", "Bogotá"],
  ["LLM Engineer (Remote, Cali)", "Blacksmith Agency", "Cali"],
  ["Ingeniero/a MLOps y Machine Learning", "Confidencial", "Bogotá"],
  ["Data Scientist SSR.", "Mercado Libre", "Bogotá"],
  ["Docente de Inteligencia Artificial (IA)", "Kuepa Edutech", "Bogotá"],
  ["INGENIERO RESIDENTE DE OBRA (MEDELLIN)", "Industrias Pintumel SAS", "Medellín"],
  ["Ingeniero eléctrico", "Soluciones de Infraestructura y Diseño SAS", "Bogotá"],
  ["asesor comercial ventas", "MarketingyVentas.AI", "Bogotá"],
  ["Client Service Assistant", "Torre.ai", "Colombia"],
  ["Aprendiz", "Air Liquide", "Bogotá"],
  ["Gerencia de Energía", "Celsia", "Cali"],
  ["auxiliar de cocina", "sandwich qbano", "Bogotá"],
  ["UX/UI Designer", "Confidencial", "Bogotá"],
  ["Diseñador(a) ui/ux senior.", "MICHAEL PAGE INTERNATIONAL", "Bogotá"],
  ["QA Engineer - AMS", "Amadeus", "Bogotá"],
  ["Asistente Comercial y Administrativa", "QAP INGENIERIA SAS", "Bogotá"],
  ["Analista de calidad", "Stefanini LATAM", "Cundinamarca"],
  ["Lead Data Engineer - Advertising", "Truelogic", "Bogotá"],
  ["Ingeniero de Datos", "CINTE Colombia", "Bogotá"],
  ["Associate Director - Structural Engineering (Data Centers)", "AECOM", "Medellín"],
  ["Auxiliar de Enfermería Bogotá", "Health & Life Ips", "Bogotá"],
  ["Enfermera Jefa", "Clínica Nieves", "Bogotá"],
  ["Analista de Recursos Humanos", "VEOLIA COLOMBIA", "Bogotá"],
  ["Power Platform Developer SSR/Senior", "Consultora de Recursos Humanos Karina Frossasco", "Bogotá"],
  ["Desarrollador Frontend Remoto", "Mainsoft LTDA", "Remoto"],
  ["Recepcionista Front Desk", "Hotel Estelar", "Cartagena"],
  ["Ingeniero(a) de sistemas – Líder TIC", "SALUD Y BIENESTAR DEL CARIBE IPS", "Barranquilla"],
  ["Senior Circuit Design Engineer", "Cisco Systems", "Armenia"],
  ["Agente de Clasificación Arancelaria", "DHL", "Bogotá"],
  ["Asesor de ventas Tienda de Moda", "MANUFACTURAS ELIOT S.A.S", "Medellín, Antioquia"],
  ["Desarrollador Senior Java", "Bancolombia", "Medellín"]
];

const jobs: Job[] = rows.map(([title, company, location], i) => ({
  jobId: `job-${i}`,
  title,
  company,
  location,
  url: `https://example.invalid/${i}`,
  dateText: "Hace 1 hora",
  source: "LinkedIn",
  publishedAt: new Date(Date.UTC(2026, 9, 31) - i * 3_600_000).toISOString()
}));

const search = (query: string) => applyJobFilters(jobs, { search: query }).map((job) => job.title);

test("AI Engineer returns AI roles, exact role first, never generic engineers", () => {
  const titles = search("AI Engineer");
  assert.deepEqual(titles.slice(0, 3), [
    "Senior AI Engineer / Technical Lead",
    "Ingeniero(a) de IA",
    "Ingeniero/a de Inteligencia Artificial"
  ]);
  for (const related of ["Senior Machine Learning Engineer", "LLM Engineer (Remote, Cali)", "Data Scientist SSR."]) {
    assert.ok(titles.includes(related), `${related} should be listed as related`);
  }
  // Same family + role type (ML Engineer) ranks above the family alone
  // (Docente de IA) and related families (Data Scientist).
  assert.ok(titles.indexOf("Senior Machine Learning Engineer") < titles.indexOf("Docente de Inteligencia Artificial (IA)"));
  assert.ok(titles.indexOf("LLM Engineer (Remote, Cali)") < titles.indexOf("Data Scientist SSR."));
  for (const junk of ["INGENIERO RESIDENTE DE OBRA (MEDELLIN)", "Ingeniero eléctrico", "Client Service Assistant", "asesor comercial ventas"]) {
    assert.ok(!titles.includes(junk), `${junk} must not match AI Engineer`);
  }
});

test("AI and IA match the title, not companies ending in .AI nor letters inside words", () => {
  for (const query of ["AI", "IA", "ia"]) {
    const titles = search(query);
    assert.ok(titles.includes("Ingeniero(a) de IA"));
    for (const junk of ["Client Service Assistant", "Aprendiz", "Gerencia de Energía", "asesor comercial ventas", "Enfermera Jefa"]) {
      assert.ok(!titles.includes(junk), `${query} must not match ${junk}`);
    }
  }
});

test("short role words match whole words only", () => {
  assert.deepEqual(search("UX"), ["UX/UI Designer", "Diseñador(a) ui/ux senior."]);
  assert.ok(!search("QA").includes("Asistente Comercial y Administrativa"));
  assert.equal(search("QA")[0], "QA Engineer - AMS");
  // Quality roles were listed for "QA" before family search; they stay, last.
  assert.ok(search("QA").includes("Analista de calidad"));
});

test("data engineer excludes data centers and ranks the role first", () => {
  const titles = search("data engineer");
  assert.deepEqual(titles.slice(0, 2), ["Lead Data Engineer - Advertising", "Ingeniero de Datos"]);
  assert.ok(!titles.includes("Associate Director - Structural Engineering (Data Centers)"));
});

test("family searches gain related titles across Spanish and English", () => {
  assert.deepEqual(search("enfermera").sort(), ["Auxiliar de Enfermería Bogotá", "Enfermera Jefa"].sort());
  assert.deepEqual(search("recursos humanos"), ["Analista de Recursos Humanos"]);
  const sistemas = search("ingeniero de sistemas");
  assert.equal(sistemas[0], "Ingeniero(a) de sistemas – Líder TIC");
  assert.ok(sistemas.includes("Desarrollador Frontend Remoto"), "software roles are related to sistemas");
  assert.ok(!sistemas.includes("Senior Circuit Design Engineer"), "Cisco Systems is a company, not the role");
  assert.deepEqual(search("frontend"), ["Desarrollador Frontend Remoto"]);
});

test("leftover words keep the literal search, spelled as typed", () => {
  assert.deepEqual(search("AI medellín"), ["Ingeniero(a) de IA"]);
  assert.deepEqual(search("ventas medellín"), ["Asesor de ventas Tienda de Moda"]);
});

test("employer names containing a family word still find the employer", () => {
  assert.deepEqual(search("Torre.ai"), ["Client Service Assistant"]);
  assert.ok(search("Consultora de Recursos Humanos Karina Frossasco").includes("Power Platform Developer SSR/Senior"));
});

test("queries naming no family match whole words of title, company or city", () => {
  assert.deepEqual(buildSearchPlan("Bancolombia")!.families, []);
  assert.deepEqual(buildSearchPlan("Senior")!.families, []);
  assert.equal(buildSearchPlan("de la"), null);
  assert.equal(buildSearchPlan("???"), null);
  assert.deepEqual(search("DHL"), ["Agente de Clasificación Arancelaria"]);
  assert.deepEqual(search("Bancolombia"), ["Desarrollador Senior Java"]);
  assert.equal(search("Medellín").length, 5);
});

test("every family phrase is a query trigger and matches a title containing it", () => {
  for (const family of SEARCH_FAMILIES) {
    for (const group of family.groups) {
      for (const phrase of group) {
        if (phrase.startsWith("~")) continue;
        const plan = buildSearchPlan(phrase.replace(/\*/g, ""));
        assert.ok(plan, `"${phrase}" (${family.id}) should be a query trigger`);
        const sample = `Cargo ${phrase.replace(/\*/g, "o")} senior`;
        assert.ok(
          plan.families.some((f) => titleMatchesFamilies({ ...plan, families: [f] }, sample)),
          `"${phrase}" (${family.id}) should match a title containing it`
        );
      }
    }
  }
});

test("title normalization and LIKE emulation", () => {
  assert.equal(searchTitleText("Ingeniero(a) de Sistemas – Líder TIC"), " ingeniero a de sistemas lider tic ");
  assert.equal(searchTitleText("Diseñador UX/UI"), " disenador ux ui ");
  assert.ok(likeMatches(" ingeniero a de sistemas ", "% ingenier% de sistemas %"));
  assert.ok(likeMatches("logística", "%l_g_st_c_%"));
  assert.ok(!likeMatches(" auxiliar ", "% ux %"));
  assert.ok(likeMatches("a.b", "a.b") && !likeMatches("axb", "a.b"));
});

// Families added from the uniform 9,761-title sample (2026-10-31).
const more: Array<[string, string]> = [
  ["Consultor SAP MM", "Accenture"],
  ["Automatización de Respuestas en Whatsapp", "J. C."],
  ["Diseño de Logo para Restaurante", "M. S."],
  ["Psicólogo Educativo", "Colegio bennett"],
  ["Gestor Comercial - Bogotá", "Cardif Colombia Seguros Generales S A"],
  ["Analista de Siniestros", "Confidencial"],
  ["Administrador Tienda - Neiva", "Tiendas Ara"],
  ["Desarrollo de Tienda Online con Shopify", "L. D."],
  ["IT Ops & Service Oversight Lead", "Confidencial"],
  ["Auxiliar de Facturación", "Clínica Norte"],
  ["Aprendiz SENA Logística", "Alpina"]
];
const moreJobs = more.map(([title, company], i) => ({ ...jobs[0], jobId: `more-${i}`, title, company }));
const searchMore = (query: string) => applyJobFilters(moreJobs, { search: query }).map((job) => job.title);

test("SAP and logo match whole words, not WhatsApp or psicólogo", () => {
  assert.deepEqual(searchMore("SAP"), ["Consultor SAP MM"]);
  assert.deepEqual(searchMore("logo"), ["Diseño de Logo para Restaurante"]);
});

test("industry families also match the employer, ranked after the title", () => {
  assert.deepEqual(searchMore("seguros"), ["Analista de Siniestros", "Gestor Comercial - Bogotá"]);
});

test("retail stores and online stores are different families", () => {
  assert.deepEqual(searchMore("tienda"), ["Administrador Tienda - Neiva"]);
  assert.deepEqual(searchMore("shopify"), ["Desarrollo de Tienda Online con Shopify"]);
});

test("new families: operations, billing, internships", () => {
  // Logistics is related to operations, so it is listed after.
  assert.deepEqual(searchMore("operaciones"), ["IT Ops & Service Oversight Lead", "Aprendiz SENA Logística"]);
  assert.deepEqual(searchMore("facturación"), ["Auxiliar de Facturación"]);
  assert.deepEqual(searchMore("practicante"), ["Aprendiz SENA Logística"]);
});

test("each trade lists only its own postings", () => {
  const trades = ["Pintor productos industriales", "Soldador armador TIG", "Plomero redes hidráulicas"]
    .map((title, i) => ({ ...jobs[0], jobId: `trade-${i}`, title }));
  const titles = applyJobFilters(trades, { search: "soldador" }).map((job) => job.title);
  assert.deepEqual(titles, ["Soldador armador TIG"]);
});

// 2026-12-23: "TI" returned 15,082 jobs because it named no family and was
// searched as letters. Real titles it used to return, and IT titles it must.
const NOT_IT = [
  "Coordinador logistico e inventarios (mosquera-madrid)", "Auxiliar de Salud", "Profesional en Gestión Normativa y Atención a Requerimientos ARL",
  "Senior Provider Relations & Contracting Analyst - Healthcare", "Mobile Application Architect (Temporary)", "Jefe financiero y administrativo",
  "Auxiliar de Enfermería Hospitalaria", "Community Manager Redes Sociales", "Desarrollador Comercial - Canal Premium", "Programador de cirugía",
  "Analista de Cartera", "Esta vacante es para ti: mesero"
];
const IT = [
  "Líder de TI", "IT Support Specialist", "Técnico de sistemas", "Ingeniero de Sistemas", "Desarrollador Full Stack", "Analista de datos",
  "Senior QA Automation (C#)", "Cloud Engineer", "Analista de ciberseguridad", "Mesa de ayuda nivel 1", "Administrador de redes", "Java Developer"
];
const titlesOnly = (titles: string[], company = "Confidencial") => titles.map((title, i) => ({ ...jobs[0], jobId: `t-${i}`, title, company, location: "Bogotá" }));

test("TI and every way of saying it list the IT area and nothing else", () => {
  const corpus = titlesOnly([...NOT_IT, ...IT]);
  for (const query of ["TI", "ti", "IT", "TIC", "tecnología", "tecnologia", "informática", "sistemas", "tecnologías de la información"]) {
    const found = applyJobFilters(corpus, { search: query }).map((job) => job.title);
    for (const title of IT) assert.ok(found.includes(title), `${query} should list ${title}`);
    for (const title of NOT_IT.filter((t) => !t.startsWith("Mobile Application"))) assert.ok(!found.includes(title), `${query} must not list ${title}`);
  }
  const first = applyJobFilters(corpus, { search: "TI" })[0].title;
  assert.equal(first, "Líder de TI");
});

test("jobs that sell or teach technology are listed after the IT jobs", () => {
  const found = applyJobFilters(titlesOnly(["Ejecutivo Comercial Soluciones TI", "Docente de Sistemas TI", "Desarrollador Java", "Coordinador TI"]), { search: "TI" });
  assert.deepEqual(found.map((job) => job.title), ["Coordinador TI", "Desarrollador Java", "Ejecutivo Comercial Soluciones TI", "Docente de Sistemas TI"]);
});

test("no search matches letters inside a word", () => {
  const corpus = titlesOnly(["Analista de Cartera", "Docente de Arte", "Guía turístico", "Auxiliar de Calidad", "Administrador", "Vendedor"], "Roca");
  const found = (search: string) => applyJobFilters(corpus, { search }).map((job) => job.title);
  assert.deepEqual(found("arte"), ["Docente de Arte"]);
  assert.deepEqual(found("guia"), ["Guía turístico"]);
  assert.deepEqual(found("cali"), []);
  assert.deepEqual(found("oca"), []);
  assert.equal(found("roca").length, 6);
  // Typing: a word of 5 or more letters also matches the words it starts.
  assert.deepEqual(found("carte"), ["Analista de Cartera"]);
});

test("a role word alone searches that role in both languages, typed form first", () => {
  const corpus = titlesOnly(["Store Manager", "Gerente de tienda", "Auxiliar de bodega", "Desarrollador comercial", "Software Developer", "Arquitecto de software", "Arquitecto residente"]);
  const found = (search: string) => applyJobFilters(corpus, { search }).map((job) => job.title);
  assert.deepEqual(found("gerente"), ["Gerente de tienda", "Store Manager"]);
  assert.deepEqual(found("desarrollador"), ["Software Developer", "Arquitecto de software"]);
  assert.deepEqual(found("arquitecto"), ["Arquitecto residente"]);
});

test("different jobs of one family are not mixed", () => {
  const corpus = titlesOnly(["Cajero", "Asesor punto de venta", "Mesero", "Cocinero", "Conductor C2", "Mensajero con moto", "Enfermera domiciliaria", "Consultor SAP", "Salesforce Developer"]);
  const found = (search: string) => applyJobFilters(corpus, { search }).map((job) => job.title);
  assert.deepEqual(found("cajera"), ["Cajero"]);
  assert.deepEqual(found("cocinera"), ["Cocinero"]);
  assert.deepEqual(found("chofer"), ["Conductor C2"]);
  assert.deepEqual(found("domiciliario"), ["Mensajero con moto"]);
  assert.deepEqual(found("sap"), ["Consultor SAP"]);
});

test("the role filter keeps the role, not every title sharing a word with it", () => {
  const corpus = titlesOnly([
    "Médico especialista endocrinólogo", "Analista de Marketing Digital", "Especialista de servicio digital", "Director administrativo",
    "Auxiliar administrativo", "Auxiliar de Enfermería", "Enfermera Jefe", "Mecánico master", "Scrum Master", "Desarrollador Node.js"
  ]);
  const found = (role: string) => applyJobFilters(corpus, { roleTitles: [role] }).map((job) => job.title);
  assert.deepEqual(found("Especialista en Marketing Digital"), ["Analista de Marketing Digital"]);
  assert.deepEqual(found("Auxiliar Administrativo"), ["Auxiliar administrativo"]);
  assert.deepEqual(found("Auxiliar de Enfermería"), ["Auxiliar de Enfermería"]);
  assert.deepEqual(found("Scrum Master"), ["Scrum Master"]);
  assert.deepEqual(found("Desarrollador Node.js"), ["Desarrollador Node.js"]);
});

test("every tracked role has a family, so its filter never falls back to loose words", () => {
  for (const role of DEFAULT_ROLES_200) assert.ok(roleTitleFilter(role), role);
});

test("words that only say 'I want a job' never narrow a search", () => {
  const titles = (search: string) => applyJobFilters([["Analista de Ciberseguridad", "ACME", "Cali"], ["Dibujante de planos", "ACME", "Cali"], ["Trabajador social", "ACME", "Cali"]].map(([title, company, location]) => ({ ...jobs[0], title, company, location })), { search }).map((job) => job.title);
  assert.deepEqual(titles("empleo ciberseguridad"), ["Analista de Ciberseguridad"]);
  assert.deepEqual(titles("busco trabajo de dibujante"), ["Dibujante de planos"]);
  // Still the name of a profession.
  assert.deepEqual(titles("trabajo social"), ["Trabajador social"]);
  assert.equal(titles("vacantes en cali").length, 3);
  assert.equal(titles("busco trabajo").length, 3);
});

test("a condition typed in the search becomes the dashboard's filter", () => {
  assert.deepEqual(interpretSearch({ search: "Community Manager remoto" }), { search: "Community Manager", modality: "remoto" });
  assert.deepEqual(interpretSearch({ search: "trabajo medio tiempo", country: "CO" }), { search: undefined, country: "CO", schedule: "medio-tiempo" });
  assert.deepEqual(interpretSearch({ search: "auxiliar contable sin experiencia" }), { search: "auxiliar contable", experienceLevel: "para-empezar" });
  // What the visitor set by hand wins, and a plain search is left alone.
  assert.deepEqual(interpretSearch({ search: "cajero remoto", modality: "presencial" }), { search: "cajero remoto", modality: "presencial" });
  const plain = { search: "Diseñador gráfico" };
  assert.equal(interpretSearch(plain), plain);
});

test("schema.sql holds the word index the search reads", () => {
  const schema = readFileSync(new URL("../src/db/schema.sql", import.meta.url), "utf8").replace(/\r\n/g, "\n");
  assert.ok(schema.includes(searchWordsSchemaSql()));
  // A large area is split; every group is an OR of tsqueries.
  assert.ok(planIndexQuery(buildSearchPlan("TI")!)[0].length > 1);
  assert.deepEqual(planIndexQuery(buildSearchPlan("cali")!), [["('cali')"]]);
});
