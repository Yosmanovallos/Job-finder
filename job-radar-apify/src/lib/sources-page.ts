import { SOURCES_BY_COUNTRY } from "../countries/index.js";

export const SOURCES_PAGE_PATH = "/fuentes";
export const SOURCES_PAGE_TITLE = "Fuentes de vacantes: Elempleo y más | BuscoTrabajo";
export const SOURCES_PAGE_DESCRIPTION =
  "Conoce las fuentes de vacantes que rastrea BuscoTrabajo en Colombia, cómo atribuimos cada oferta y dónde se completa la postulación.";
export const SOURCES_PAGE_HEADING = "Fuentes de vacantes de empleo que rastrea BuscoTrabajo";
export const SOURCES_PAGE_INTRO =
  "BuscoTrabajo reúne vacantes públicas de distintos portales para que puedas compararlas en un solo lugar, identificar publicaciones repetidas y visitar la oferta original antes de postularte.";

export const SOURCES_PAGE_DISCLOSURES = [
  "Cada vacante conserva el nombre de la fuente donde fue encontrada y un enlace a la publicación original cuando está disponible.",
  "La postulación se completa en el portal o sitio de origen. BuscoTrabajo no envía solicitudes de empleo automáticamente.",
  "La mención de Elempleo, LinkedIn Jobs, Computrabajo u otro portal describe la procedencia de las vacantes y no implica afiliación, alianza, patrocinio ni respaldo comercial."
] as const;

// Two kinds of origin (facts from /metodologia, agent-readiness.ts). Shared by
// the React page and the server HTML (adsense-readiness TX-1).
export const SOURCES_PAGE_ORIGINS_HEADING = "Dos tipos de fuente";
export const SOURCES_PAGE_ORIGINS = [
  "Portales de empleo públicos, como los de la lista anterior, donde muchas empresas publican sus ofertas a la vez.",
  "Portales de selección de las propias empresas, donde cada una publica sus vacantes directamente. Estas vacantes se marcan como «Portal oficial» y, cuando la misma oferta aparece también en un portal de empleo, la versión oficial tiene prioridad.",
  "Sea cual sea la fuente, ninguna vacante se muestra más de 30 días después de publicada, y la que se retira deja de estar disponible en BuscoTrabajo."
] as const;

export const SOURCES_PAGE_PROBLEMS_HEADING = "Buscar empleo hoy es un trabajo de tiempo completo";
export const SOURCES_PAGE_PROBLEMS = [
  {
    title: "Diez pestañas abiertas",
    description:
      "Cada portal tiene su propio buscador, sus propios filtros y una forma distinta de mostrar la fecha de publicación."
  },
  {
    title: "La misma vacante cuatro veces",
    description:
      "Una misma oportunidad puede aparecer en varias fuentes. Sin una vista unificada, es fácil revisarla o postularse más de una vez."
  },
  {
    title: "Ofertas que ya no existen",
    description:
      "Publicaciones cerradas hace semanas que siguen apareciendo como si estuvieran abiertas. Descubres el error al hacer clic."
  }
] as const;

export const SOURCES_PAGE_LINKS = [
  { href: "/dashboard", label: "Explorar vacantes" },
  { href: "/como-funciona", label: "Cómo verificamos y deduplicamos" },
  { href: "/empresas", label: "Ver empresas con vacantes activas" }
] as const;

export function getSourcesPageSources(country = "CO"): readonly string[] {
  return SOURCES_BY_COUNTRY[country] || SOURCES_BY_COUNTRY.CO;
}

function sourceDirectorySlug(source: string): string {
  return source
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

// These paths are historical/misclassified source pages, not employer
// profiles. Consolidating them into /fuentes preserves any existing search
// signal without publishing thin doorway pages or implying a relationship
// with the named portals.
export const SOURCE_DIRECTORY_SLUGS = new Set(SOURCES_BY_COUNTRY.CO.map(sourceDirectorySlug));
