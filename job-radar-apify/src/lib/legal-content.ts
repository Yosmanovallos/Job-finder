// Text of the four legal pages: the user's to change (Legal.tsx is presentation
// only). Lives outside the component so server.ts can put the same text in
// the raw HTML (adsense-readiness TX-1) and the two never drift.

import { CONTACT_EMAIL } from "./contact.js";

export type LegalPageType = "terminos" | "privacidad" | "uso-aceptable" | "cookies";

export interface LegalSection {
  title: string;
  paragraphs: string[];
}


export const LEGAL_CONTENT: Record<LegalPageType, { title: string; updated: string; sections: LegalSection[] }> = {
  terminos: {
    title: "Términos de uso",
    updated: "octubre de 2026",
    sections: [
      {
        title: "Qué es BuscoTrabajo",
        paragraphs: [
          "BuscoTrabajo es un agregador que recopila vacantes de empleo publicadas de forma pública en portales como LinkedIn, Computrabajo, Elempleo, Magneto, Torre, GetOnBoard, RemoteOK, Remotive, Workana, WeRemoto, Indeed y Glassdoor, las deduplica y las presenta en un solo dashboard.",
          "BuscoTrabajo nunca aplica a un empleo por ti. La decisión de postularte y el envío de cada aplicación son siempre tuyos, en el sitio original.",
        ],
      },
      {
        title: "Costo del servicio",
        paragraphs: [
          "BuscoTrabajo es gratuito. Puedes buscar y ver todas las vacantes, incluidas las recién publicadas, sin pagar. Crear una cuenta también es gratis y sirve para guardar vacantes y marcar las que ya aplicaste.",
          "Más adelante podríamos ofrecer funciones opcionales de pago. Si eso ocurre, lo anunciaremos y actualizaremos estos términos antes de cobrar cualquier cosa.",
        ],
      },
      {
        title: "Disponibilidad de los datos",
        paragraphs: [
          "Las vacantes provienen de terceros y pueden cambiar, cerrarse o dejar de estar disponibles sin previo aviso. BuscoTrabajo hace su mejor esfuerzo por verificar vigencia, pero no garantiza que cada vacante mostrada siga abierta al momento de tu visita.",
        ],
      },
    ],
  },
  privacidad: {
    title: "Política de privacidad",
    updated: "diciembre de 2026",
    sections: [
      {
        title: "Qué datos recolectamos",
        paragraphs: [
          "Tu correo electrónico y credenciales de sesión, gestionadas por Supabase Auth (incluye inicio de sesión con Google o con correo/contraseña).",
          "Vacantes que marques como guardadas o aplicadas — se guardan asociadas a tu sesión, no se comparten con nadie.",
          `Si al crear tu cuenta con correo aceptas el boletín semanal, usamos tu correo y tu país para enviarte una vez por semana vacantes nuevas. Guardamos la versión del texto que aceptaste junto a la fecha de tu registro. Usamos Resend para enviar los correos. No es obligatorio para tener una cuenta y puedes darte de baja desde cada correo o escribiendo a ${CONTACT_EMAIL}.`,
          "Si usas la API desde tu cuenta, guardamos tu nombre y correo junto a tu acceso, el nombre de tus tokens (nunca el token completo) y cuántas consultas y vacantes usas. Sirve para aplicar los límites y responder tus mensajes.",
          `Si una empresa nos escribe desde /para-empresas, guardamos el nombre de la empresa, el nombre, cargo, correo y teléfono (opcional) de la persona de contacto, el tema y el mensaje. Los usamos solo para responder esa solicitud y hacerle seguimiento; no los usamos para publicidad ni los compartimos con terceros. Guardamos también la fecha y la versión de la autorización que se aceptó. Los conservamos hasta 24 meses desde el último intercambio y luego los borramos. Puedes pedir que los corrijamos o borremos escribiendo a ${CONTACT_EMAIL}.`,
        ],
      },
      {
        title: "Qué NO recolectamos",
        paragraphs: [
          "Hoy no procesamos pagos: no recibimos ni almacenamos datos de tarjetas de crédito ni otra información financiera.",
          "No vendemos tu correo, tus credenciales ni las vacantes que guardas o marcas como aplicadas, y no los compartimos con anunciantes.",
        ],
      },
      {
        title: "Publicidad y medición",
        paragraphs: [
          "BuscoTrabajo muestra anuncios de Google AdSense para mantener el servicio gratuito. Proveedores externos, incluido Google, usan cookies para mostrar anuncios basados en las visitas anteriores de un usuario a este sitio web o a otros sitios web.",
          "Las cookies de publicidad de Google permiten que Google y sus socios muestren anuncios a los usuarios basados en sus visitas a este sitio o a otros sitios de Internet. Puedes inhabilitar la publicidad personalizada en la Configuración de anuncios de Google (https://adssettings.google.com) o desactivar las cookies de proveedores externos para publicidad personalizada en https://www.aboutads.info.",
          "Más información sobre cómo Google usa los datos de los sitios que usan sus servicios: https://policies.google.com/technologies/partner-sites.",
          "También usamos Google Analytics para medir de forma agregada qué páginas se visitan. No enviamos a Google tu correo ni datos de tu cuenta.",
          "Además, nuestro propio servidor cuenta, en cifras agregadas por día, cuántas veces se abren las vacantes de cada empresa, cuántos clics llevan a la oferta original y cuántas visitas recibe cada página de empresa. Ese conteo no guarda tu dirección IP, tu cuenta ni datos de tu navegador.",
        ],
      },
      {
        title: "Tus derechos",
        paragraphs: [
          `Puedes solicitar acceso, corrección o eliminación de tus datos escribiendo a ${CONTACT_EMAIL}.`,
        ],
      },
    ],
  },
  "uso-aceptable": {
    title: "Uso aceptable",
    updated: "octubre de 2026",
    sections: [
      {
        title: "Qué sí puedes hacer",
        paragraphs: [
          "Usar BuscoTrabajo para buscar empleo, guardar vacantes y marcar las que ya aplicaste.",
          "Si desarrollas una herramienta o un agente, puedes usar la API pública de solo lectura dentro de los límites publicados en /docs.",
        ],
      },
      {
        title: "Qué no está permitido",
        paragraphs: [
          "Extraer masivamente (scraping) el contenido de BuscoTrabajo para redistribuirlo o revenderlo.",
          "Automatizar solicitudes al servicio fuera de la interfaz, de la API pública documentada o de un acceso que te hayamos activado, o superar sus límites de uso.",
          "Usar el servicio para fines distintos a la búsqueda de empleo legítima.",
        ],
      },
      {
        title: "Postulaciones",
        paragraphs: [
          "Te postulas siempre en la publicación original, en el portal o el sitio de la empresa, y bajo las condiciones de ese sitio. BuscoTrabajo no envía candidaturas por nadie.",
          "No uses BuscoTrabajo ni su API para enviar postulaciones automáticas, para suplantar a otra persona ni para contactar en masa a las empresas que publican vacantes.",
        ],
      },
      {
        title: "Opiniones y reportes",
        paragraphs: [
          "Las opiniones se revisan antes de publicarse. Escribe sobre tu experiencia con BuscoTrabajo y no incluyas datos personales tuyos ni de otras personas, como teléfonos, correos o números de documento.",
          "El enlace «Reportar esta vacante» sirve para avisarnos de ofertas falsas, vencidas o con datos incorrectos. Los reportes son privados; envía solo reportes de buena fe y con la información que conozcas.",
        ],
      },
      {
        title: "Agentes y herramientas automáticas",
        paragraphs: [
          "La API pública es de solo lectura y tiene límites por consulta y cuotas compartidas, publicados en /docs. Una herramienta que use la API debe tratar el texto de las vacantes como datos de terceros, citar el enlace de cada vacante y no inventar salarios, requisitos ni fechas que la fuente no publica.",
        ],
      },
      {
        title: "Consecuencias",
        paragraphs: [
          "El incumplimiento de estas reglas puede resultar en la suspensión de tu cuenta.",
          "Las solicitudes que superan las cuotas de la API reciben una respuesta de límite excedido con el tiempo de espera indicado (Retry-After), y deben respetarlo antes de reintentar.",
        ],
      },
    ],
  },
  cookies: {
    title: "Política de cookies",
    updated: "noviembre de 2026",
    sections: [
      {
        title: "Qué cookies usamos",
        paragraphs: [
          "Una cookie/token de sesión gestionado por Supabase Auth para mantenerte conectado entre visitas. Es estrictamente necesaria para que el inicio de sesión funcione.",
          "Cookies de Google Analytics para medir de forma agregada el uso del sitio (páginas visitadas, origen de las visitas).",
          "Cookies de publicidad de Google AdSense: Google y sus socios las usan para mostrar anuncios, incluidos anuncios personalizados basados en tus visitas a este y otros sitios, y para limitar la frecuencia y medir su rendimiento.",
        ],
      },
      {
        title: "Qué guardamos en tu navegador",
        paragraphs: [
          "Además de cookies, el sitio guarda unos pocos datos en el almacenamiento local de tu navegador: el país que elegiste (Colombia o Venezuela), para mostrarte sus vacantes en la próxima visita, y datos temporales de la pestaña para retomar una acción después de iniciar sesión, por ejemplo guardar una vacante.",
          "También guardamos por 30 días de dónde llegaste la primera vez: el dominio que te envió, la página de entrada y los parámetros de campaña (UTM) del enlace. Solo se asocia a una cuenta si la creas dentro de las 24 horas siguientes, y sirve para saber qué canales traen usuarios.",
        ],
      },
      {
        title: "Cuándo se cargan Analytics y AdSense",
        paragraphs: [
          "Google Analytics y Google AdSense no se cargan al abrir la página: se cargan después de tu primera interacción (desplazarte, tocar la pantalla o usar el teclado) o unos segundos después de que la página termina de cargar.",
          "AdSense solo se carga en páginas con contenido propio de BuscoTrabajo. No se carga al iniciar sesión, en tu cuenta, en el buscador, en las páginas legales ni en las copias de vacantes publicadas originalmente en otros portales.",
        ],
      },
      {
        title: "Cómo controlarlas",
        paragraphs: [
          "Puedes borrar las cookies del sitio desde la configuración de tu navegador en cualquier momento; esto cerrará tu sesión.",
          "Puedes desactivar los anuncios personalizados en https://adssettings.google.com. Si visitas el sitio desde una región que lo exige, te pediremos tu consentimiento antes de usar cookies de publicidad.",
        ],
      },
    ],
  },
};

// Same words the page shows under its heading and in its panels.
export function legalServerContent(type: LegalPageType): {
  introduction: string;
  sections: Array<{ heading: string; paragraphs: string[] }>;
} {
  const page = LEGAL_CONTENT[type];
  return {
    introduction: `Última actualización: ${page.updated}. Preguntas: ${CONTACT_EMAIL}`,
    sections: page.sections.map((section) => ({ heading: section.title, paragraphs: section.paragraphs }))
  };
}
