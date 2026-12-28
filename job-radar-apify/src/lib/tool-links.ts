// Links to /herramientas from Colombian job pages and hubs. Static text and
// no query; kept apart from tools-content.ts so those pages never download
// the calculators' copy. tests/validate-tools-pages.test.ts checks each path.

export const TOOL_LINKS_HEADING = "Haz cuentas antes de aceptar";

export const JOB_TOOL_LINKS: ReadonlyArray<{ label: string; path: string }> = [
  { label: "Calcula tu salario neto", path: "/herramientas/calculadora-salario-neto" },
  { label: "Salario mínimo 2027 y auxilio de transporte", path: "/herramientas/salario-minimo-2027" },
  { label: "Calcula tu liquidación", path: "/herramientas/calculadora-de-liquidacion" }
];

/** The norms are Colombian: nothing on Venezuelan pages. */
export function showsToolLinks(country: string | null | undefined): boolean {
  return country === "CO";
}

export function renderToolLinksHtml(country: string | null | undefined): string {
  if (!showsToolLinks(country)) return "";
  const items = JOB_TOOL_LINKS.map((link) => `<li><a href="${link.path}">${link.label}</a></li>`).join("");
  return `<nav data-tool-links aria-label="${TOOL_LINKS_HEADING}"><h2>${TOOL_LINKS_HEADING}</h2><ul>${items}</ul></nav>`;
}
