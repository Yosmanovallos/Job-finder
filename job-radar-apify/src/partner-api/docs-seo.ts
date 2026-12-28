import { PARTNER_BASE_PATH, PARTNER_PUBLIC_ORIGIN, partnerApiEnabled } from "./config.js";
import { esc } from "./docs-highlight.js";

// What search engines read of /partner/docs, the only indexable page of the
// partner API (docs/adr/0017-partner-api.md, amendment 1).

export const DOCS_PATH = `${PARTNER_BASE_PATH}/docs`;
export const DOCS_URL = `${PARTNER_PUBLIC_ORIGIN}${DOCS_PATH}`;
export const DOCS_TITLE = "API de empleos de Colombia y Venezuela | BuscoTrabajo.co";
export const DOCS_DESCRIPTION =
  "API REST con vacantes, empresas y salarios publicados de Colombia y Venezuela en JSON. Documentación, ejemplos de código y clave de prueba gratis.";
export const DOCS_HEADING = "API de empleos y vacantes de Colombia y Venezuela";
const PUBLISHED = "2026-12-22";
/** Change it when the text of the page changes. */
const UPDATED = "2026-12-22";
const IMAGE = `${PARTNER_PUBLIC_ORIGIN}/og-image.png`;

const organization = { "@type": "Organization", name: "BuscoTrabajo", url: PARTNER_PUBLIC_ORIGIN };

/** The same trail the page shows. */
export const DOCS_TRAIL = [
  { name: "Inicio", path: "/" },
  { name: "Para empresas", path: "/para-empresas" },
  { name: "API de empleos", path: DOCS_PATH }
] as const;

const JSON_LD = [
  {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: DOCS_HEADING,
    description: DOCS_DESCRIPTION,
    inLanguage: "es",
    url: DOCS_URL,
    mainEntityOfPage: { "@type": "WebPage", "@id": DOCS_URL },
    image: IMAGE,
    datePublished: PUBLISHED,
    dateModified: UPDATED,
    author: organization,
    publisher: organization
  },
  {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: DOCS_TRAIL.map(({ name, path }, index) => ({ "@type": "ListItem", position: index + 1, name, item: `${PARTNER_PUBLIC_ORIGIN}${path}` }))
  }
];

export function docsHead(): string {
  const social = { "og:type": "article", "og:site_name": "BuscoTrabajo.co", "og:locale": "es_CO", "og:title": DOCS_TITLE, "og:description": DOCS_DESCRIPTION, "og:url": DOCS_URL, "og:image": IMAGE };
  return [
    `<title>${esc(DOCS_TITLE)}</title>`,
    `<meta name="description" content="${esc(DOCS_DESCRIPTION)}">`,
    `<link rel="canonical" href="${DOCS_URL}">`,
    ...Object.entries(social).map(([name, value]) => `<meta property="${name}" content="${esc(value)}">`),
    `<meta name="twitter:card" content="summary_large_image">`,
    ...JSON_LD.map((item) => `<script type="application/ld+json">${JSON.stringify(item).replace(/</g, "\\u003c")}</script>`)
  ].join("\n");
}

/** Only while the API is on: the sitemap never lists a 404. */
export const partnerSitemapEntries = (): string[] => (partnerApiEnabled() ? [DOCS_PATH] : []);
