// /para-empresas (B2B M3, docs/comercial/DIAGNOSTICO-B2B-2026-12.md): copy
// shared by the React page and the server HTML (adsense-readiness TX-1), and
// the rules of the optional lead form. No JSX here: server.ts imports it.
//
// Copy rules: only what the product does today. No prices, no featured or
// verified listings (M4 doesn't exist yet), no audience figures without a
// date window. The lead form stays off (EMPLOYER_LEADS_ENABLED) until the
// owner approves the privacy-policy paragraph for business contacts
// (docs/comercial/PRIVACIDAD-CONTACTOS-EMPRESAS-BORRADOR.md); until then
// the page offers the public contact email.

export const EMPLOYERS_PATH = "/para-empresas";
export const EMPLOYERS_API_HEADING = "Una API con estas vacantes";

export const EMPLOYERS_SECTIONS: ReadonlyArray<{ heading: string; paragraphs: readonly string[] }> = [
  {
    heading: "Tus vacantes ya pueden estar en BuscoTrabajo",
    paragraphs: [
      "BuscoTrabajo reúne vacantes publicadas en portales de empleo públicos y en los portales de selección de las propias empresas, en Colombia y Venezuela. Si tu empresa publica ofertas en alguno de ellos, es probable que ya aparezcan aquí, con un enlace directo a la oferta original.",
      "Quien busca empleo siempre se postula en la oferta original: BuscoTrabajo no recibe hojas de vida ni se postula por nadie, así que tu proceso de selección no cambia."
    ]
  },
  {
    heading: "La página de tu empresa",
    paragraphs: [
      "Cada empresa con vacantes activas tiene su propia página en el directorio de empresas, con sus ofertas abiertas. Cuando conocemos el portal oficial de empleo de la empresa, lo enlazamos, y si la misma vacante aparece en varios sitios, mostramos primero la versión de ese portal, marcada como «Portal oficial»."
    ]
  },
  {
    heading: "Qué medimos, sin datos personales",
    paragraphs: [
      "Contamos, en cifras agregadas por día, cuántas veces se abren las vacantes de cada empresa, cuántos clics llevan a la oferta original y cuántas visitas recibe la página de la empresa. Para esto no guardamos datos de las personas: ni nombres, ni correos, ni direcciones IP.",
      "Un clic hacia la oferta original no es una postulación confirmada: la postulación ocurre en el sitio de la empresa o del portal. Si nos escribes, te enviamos las cifras de tu empresa."
    ]
  },
  {
    heading: "Corrige o completa tu información",
    paragraphs: [
      "Si una vacante ya se cerró, aparece con el nombre de otra empresa o quieres que enlacemos tu portal oficial de empleo, escríbenos. También puedes usar «Reportar esta vacante» en la página de cada oferta."
    ]
  },
  {
    heading: EMPLOYERS_API_HEADING,
    paragraphs: [
      "Si tu plataforma, universidad o equipo de análisis necesita estos datos, nuestra API entrega las vacantes activas, las empresas y los salarios publicados de Colombia y Venezuela en JSON. La documentación es pública y trae una clave de prueba con datos ficticios."
    ]
  }
];

export function employersContactParagraph(email: string): string {
  return `Escribe a ${email} con el nombre de tu empresa, tu cargo y lo que necesitas: las cifras de tu empresa, una corrección o cualquier pregunta. Las respuestas salen de ese mismo correo.`;
}

export const EMPLOYERS_CONTACT_SUBJECT = "BuscoTrabajo para empresas";

// ---- Optional lead form (off by default) ----

export function employerLeadsEnabled(env: Record<string, string | undefined> = process.env): boolean {
  const value = (env.EMPLOYER_LEADS_ENABLED || "").trim().toLowerCase();
  return value === "true" || value === "1" || value === "on";
}

export const LEAD_INTERESTS = [
  { id: "informe", label: "Las cifras de mi empresa" },
  { id: "correccion", label: "Corregir o completar una vacante o la página de mi empresa" },
  { id: "portal-oficial", label: "Enlazar nuestro portal oficial de empleo" },
  { id: "otro", label: "Otra cosa" }
] as const;
export type LeadInterest = (typeof LEAD_INTERESTS)[number]["id"];

export const LEAD_LIMITS = { company: 120, name: 80, role: 80, email: 160, phone: 30, message: 1000 } as const;
export const LEAD_BODY_MAX_BYTES = 4 * 1024;
export const LEAD_RATE_LIMIT = 3;
export const LEAD_RATE_WINDOW_MS = 10 * 60 * 1000;
/** Bumped when the consent text changes; stored with each lead. */
export const LEAD_CONSENT_VERSION = "2026-12-05";

export interface LeadInput {
  company: string;
  contactName: string;
  contactRole: string | null;
  email: string;
  phone: string | null;
  interest: LeadInterest;
  message: string;
}

export type LeadValidation = { ok: true; value: LeadInput } | { ok: true; spam: true } | { ok: false; error: string };

function clean(value: unknown, max: number): string {
  if (typeof value !== "string") return "";
  // eslint-disable-next-line no-control-regex
  return value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, "").trim().slice(0, max);
}

const EMAIL = /^[^\s@<>()",;:]{1,64}@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
const PHONE = /^\+?[0-9 ()-]{7,30}$/;

export function validateLead(raw: unknown): LeadValidation {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return { ok: false, error: "Datos inválidos" };
  const body = raw as Record<string, unknown>;
  // Honeypot: a field people never see. Filled in → answer OK, store nothing.
  if (clean(body.website, 200)) return { ok: true, spam: true };
  if (body.consent !== true) return { ok: false, error: "Necesitamos tu autorización para guardar estos datos y responderte." };
  const company = clean(body.company, LEAD_LIMITS.company);
  const contactName = clean(body.contactName, LEAD_LIMITS.name);
  const email = clean(body.email, LEAD_LIMITS.email).toLowerCase();
  const phone = clean(body.phone, LEAD_LIMITS.phone);
  const interest = LEAD_INTERESTS.find((item) => item.id === body.interest)?.id;
  if (company.length < 2) return { ok: false, error: "Escribe el nombre de la empresa." };
  if (contactName.length < 2) return { ok: false, error: "Escribe tu nombre." };
  if (!EMAIL.test(email)) return { ok: false, error: "Revisa el correo." };
  if (phone && !PHONE.test(phone)) return { ok: false, error: "Revisa el teléfono o déjalo vacío." };
  if (!interest) return { ok: false, error: "Elige qué necesitas." };
  return {
    ok: true,
    value: {
      company,
      contactName,
      contactRole: clean(body.contactRole, LEAD_LIMITS.role) || null,
      email,
      phone: phone || null,
      interest,
      message: clean(body.message, LEAD_LIMITS.message)
    }
  };
}
