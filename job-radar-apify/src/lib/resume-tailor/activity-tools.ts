import type { ResumeFacts } from "../resume-studio.js";
import { factTexts } from "./evidence.js";
import { findSkills } from "./skills.js";
import { normalizeText } from "./text.js";

// AI Resume Studio R4f — «¿con qué lo hiciste?»: the CV says an ACTIVITY
// («pruebas de performance», «automatización», «pruebas de API») but not the
// tool. Code never assumes the tool: it ASKS, with the usual options as chips,
// at the END of the automatic adaptation. Only a «Sí, con X» writes X.

export interface ActivityFamily {
  id: string;
  /** How the activity is said in a CV (normalized text, es + en). */
  pattern: RegExp;
  /** Short label for the question: «pruebas de performance». */
  label: string;
  /** Usual tools, in the catalog's spelling (findSkills names). */
  tools: string[];
}

export const ACTIVITY_FAMILIES: ActivityFamily[] = [
  { id: "performance", pattern: /\b(performance|carga|load|stress|estres|rendimiento)\b.{0,20}\b(test|testing|pruebas?)\b|\b(pruebas?|test|testing)\b.{0,20}\b(performance|carga|load|stress|estres|rendimiento)\b/, label: "pruebas de performance", tools: ["JMeter", "k6", "Gatling", "LoadRunner", "Locust"] },
  { id: "web_automation", pattern: /\b(automat\w*|automatiz\w*)\b.{0,40}\b(web|ui|e2e|end-to-end|frontend|navegador|browser)\b|\b(test|pruebas?)\b.{0,15}\b(automat\w*|automatiz\w*)\b/, label: "automatización de pruebas", tools: ["Selenium", "Playwright", "Cypress", "WebdriverIO"] },
  { id: "automation_language", pattern: /\b(automat\w*|automatiz\w*|scripts?)\b/, label: "automatización / scripts", tools: ["JavaScript", "TypeScript", "Python", "Java", "C#"] },
  { id: "api", pattern: /\b(api|apis|rest|servicios web|web services|endpoints?)\b/, label: "pruebas de API", tools: ["Postman", "Rest Assured", "SoapUI", "Insomnia"] },
  { id: "ci", pattern: /\b(ci\/cd|ci cd|pipelines?|integracion continua|continuous integration|despliegues?|deploy\w*)\b/, label: "integración y despliegue continuo", tools: ["Jenkins", "GitHub Actions", "GitLab CI", "Azure DevOps"] },
  { id: "tracking", pattern: /\b(bugs?|defectos?|defects?|incidencias|backlog|historias de usuario|user stories|sprints?)\b/, label: "gestión de defectos y tareas", tools: ["Jira", "Azure DevOps", "TestRail", "Xray"] },
  { id: "data", pattern: /\b(consultas|queries|base de datos|bases de datos|database\w*|sql)\b/, label: "consultas a bases de datos", tools: ["SQL", "PostgreSQL", "MySQL", "SQL Server", "MongoDB"] },
  { id: "bi", pattern: /\b(dashboards?|tableros?|reportes?|reports?|indicadores|kpis?)\b/, label: "reportes y tableros", tools: ["Power BI", "Excel", "Tableau", "Looker Studio"] }
];

export interface ActivityQuestion {
  id: string;
  /** «Hiciste pruebas de performance: ¿con qué herramienta?» */
  question: string;
  label: string;
  /** Tool chips, the ones the vacancy names first. Never one the CV already shows. */
  options: string[];
  /** The experience whose bullet says the activity (suggested place). */
  experienceId: string | null;
  /** The vacancy asks for one of these tools. */
  asked: boolean;
}

/**
 * Activities the CV shows without the tool, ranked so the ones the vacancy
 * cares about come first. Pure; same input → same questions.
 */
export function activityQuestions(facts: ResumeFacts, jobText: string, max = 4): ActivityQuestion[] {
  const texts = factTexts(facts);
  const cvSkills = new Set(findSkills(texts.map((t) => t.text).join("\n")));
  const jobSkills = new Set(findSkills(jobText));
  const out: ActivityQuestion[] = [];
  for (const fam of ACTIVITY_FAMILIES) {
    const hit = texts.find((t) => (t.section === "bullet" || t.section === "summary") && fam.pattern.test(normalizeText(t.text)));
    if (!hit) continue;
    // The CV already names a tool of this family: nothing to ask.
    if (fam.tools.some((tool) => cvSkills.has(tool))) continue;
    const options = [...fam.tools].sort((a, b) => Number(jobSkills.has(b)) - Number(jobSkills.has(a)));
    const asked = options.some((t) => jobSkills.has(t));
    out.push({
      id: `act-${fam.id}`,
      question: `Tu hoja de vida dice que hiciste ${fam.label}. ¿Con qué herramienta?`,
      label: fam.label,
      options,
      experienceId: hit.section === "bullet" ? (hit.parentId ?? null) : null,
      asked
    });
  }
  return out.sort((a, b) => Number(b.asked) - Number(a.asked)).slice(0, max);
}
