// Job-family vocabulary for the dashboard's free-text search
// (job-search-intent.ts). Built 2026-10-31 from a 4,281-title sample of the
// live corpus: before this, "AI Engineer" returned 2,185 jobs (Ingeniero
// Residente, Ingeniero Eléctrico...), "UX" 3,189 ("auxiliar"), "BI" 18,142
// and "IA" 26,718 ("Colombia"), because every query word was a substring
// match against title, company AND location.
//
// Deliberately separate from ai-role-agent.ts's TRANSLATION_MAP: that map
// drives scraper keyword generation, the role filter and the SEO
// category/city pages, which must not drift because search got smarter.
//
// Phrase syntax (everything already accent-free and lowercase):
// - words are matched on word boundaries, never as substrings;
// - a trailing "*" on a word is a prefix ("enfermer*" = enfermera/o/ía);
// - otherwise the last word also matches its plural (+s / +es);
// - connector words (de, en, y, a, o, ...) may appear between words, so
//   "ingeniero de sistemas" also matches "Ingeniero(a) de sistemas" and
//   "ingeniero sistemas";
// - a leading "~" makes the phrase a query trigger only, never a title
//   term ("movil" as a query means mobile development, but in a title it is
//   mostly telecom sales: "Asesor línea móvil").

export interface SearchFamily {
  id: string;
  // Each group is one set of interchangeable names. The group the user's
  // query hit ranks first; the rest of the family ranks after it.
  groups: string[][];
  // Title-only terms of the same family that are never query triggers by
  // themselves (technologies, ambiguous words).
  extra?: string[];
  // Neighbouring families shown after the family's own matches
  // ("AI Engineer" also lists Data Scientist postings, last).
  related?: string[];
  // A title containing one of these is not a match for this family
  // ("Structural Engineering (Data Centers)" is not a data job).
  exclude?: string[];
  // Industry families ("seguros", "inmobiliaria", "viajes"): a posting AT
  // such an employer also matches, ranked with the related families.
  matchCompany?: boolean;
  // The groups are different jobs, not names of one: "soldador" must not list
  // "plomero", nor "cajero" every shop vacancy. A query then matches only the
  // groups it names. "after-first": the first group names the whole family
  // ("logística" lists it all, "compras" only purchasing).
  separateGroups?: "all" | "after-first";
  // Area families ("TI", "salud"): every name of these families also belongs
  // to the area, ranked after the titles that name the area itself. Same idea
  // as LinkedIn's job functions or Computrabajo's categories.
  includes?: string[];
  // Titles of another trade that only mention this one ("Ejecutivo comercial
  // sector tecnología"): still listed, but last.
  demote?: string[];
}

// Someone who sells, teaches or recruits for technology does not work in it.
const NOT_A_TECH_JOB = [
  "comercial*", "ventas", "sales", "vendedor*", "seller", "closer", "account executive", "account manager",
  "docente*", "profesor*", "teacher", "tutor*", "reclutador*", "recruiter", "marketing", "mercadeo", "abogad*",
  "sector tecnolog*", "empresa* de tecnologia", "recursos humanos", "talento humano", "reclutamiento", "administrativ*", "conductor*", "contable", "practicante* tecnico*"
];

export const SEARCH_FAMILIES: SearchFamily[] = [
  // ---- Technology ----
  {
    // The whole IT area. Before 2026-12-23 "TI" named no family, so it was
    // searched as the letters "ti" inside any word (15,082 results:
    // "parTIme", "gesTIón", "logísTIca").
    id: "it-area",
    groups: [
      ["ti", "it", "tic", "tics", "tecnologia* de la informacion", "tecnologia* de informacion", "information technology", "informatic*", "tecnologia", "technology", "infraestructura tecnologic*", "servicio* tecnologic*", "solucion* tecnologic*", "desarrollo tecnologic*", "proyecto* tecnologic*", "soporte tecnologic*", "seguridad tecnologic*", "riesgo* tecnologic*", "innovacion tecnologic*", "~tech", "~computacion"],
      ["~sistemas", "ingenier* de sistemas", "ingenieria sistemas", "analista de sistemas", "auxiliar de sistemas", "tecnic* en sistemas", "tecnic* de sistemas", "tecnolog* en sistemas", "auditor* de sistemas", "coordinador* de sistemas", "jefe de sistemas", "lider de sistemas"]
    ],
    includes: [
      "software", "data", "data-science", "ai", "qa", "ux-ui", "devops-cloud", "frontend", "backend", "fullstack", "mobile",
      "cybersecurity", "it-support", "networks", "web-development", "agile",
      "tech-java", "tech-python", "tech-node", "tech-dotnet", "tech-php", "tech-react", "tech-angular", "tech-sql", "tech-javascript"
    ],
    extra: ["sap", "abap", "odoo", "salesforce", "oracle", "rpa", "systems engineer*", "system administrator", "application support", "soporte de aplicaciones"],
    exclude: [
      "para ti", "programacion quirurgic*", "programacion de cirugia*", "programador* de cirugia*", "programador* de mantenimiento", "programador* de planta", "programador* de produccion", "programador* de maquina*", "programador* planeador*", "centro mecanizado", "cnc", "redes sociales", "data entry", "entrada de datos", "proteccion de datos", "datos personales",
      "redes hidraulic*", "redes electric*", "redes de gas", "redes de acueducto", "redes contra incendio*", "redes humedas", "redes secas", "sistemas de gestion", "sistema de gestion",
      "sistemas integrados de gestion", "sistemas de acueducto", "tecnologia medica", "tecnologia en salud",
      "desarrollador* de negocio*", "desarrollo de negocio*", "desarrollador* comercial*", "desarrollador* de marca*", "desarrollador* de ventas", "desarrollador* de mercado*", "desarrollador* de producto*",
      "business developer", "business development", "security guard", "security officer", "seguridad fisica", "linea movil", "telefonia movil", "unidad movil"
    ],
    demote: NOT_A_TECH_JOB
  },
  {
    id: "ai",
    groups: [
      ["ai", "ia", "inteligencia artificial", "artificial intelligence", "ia generativa", "ai generativa", "generative ai", "genai", "gen ai", "agentic"],
      ["machine learning", "ml", "aprendizaje automatico", "deep learning", "aprendizaje profundo", "mlops", "ml ops", "ml engineer*"],
      ["llm", "large language model*", "nlp", "procesamiento de lenguaje natural", "natural language processing"],
      ["computer vision", "vision por computador*", "vision artificial"],
      ["prompt engineer*", "prompt engineering"]
    ],
    related: ["data scientist", "data science", "cientific* de datos", "ciencia de datos", "chatbot*"]
  },
  {
    id: "data-science",
    groups: [["data scientist", "data science", "cientific* de datos", "ciencia de datos"]],
    related: ["machine learning", "inteligencia artificial", "ai", "ia", "data analyst", "analista de datos", "analytics"]
  },
  {
    id: "data",
    groups: [
      ["data", "datos"],
      ["big data", "data lake", "data warehouse", "etl", "databricks"],
      ["analista de informacion", "gestion de informacion"],
      ["business intelligence", "inteligencia de negocio*", "bi", "power bi"],
      ["analytics", "analitica", "analitica de datos"]
    ],
    related: ["data scientist", "data science", "cientific* de datos", "ciencia de datos"],
    exclude: ["data center*", "centro de datos", "centros de datos", "data entry", "entrada de datos", "proteccion de datos", "datos personales"]
  },
  {
    id: "qa",
    groups: [
      ["qa", "quality assurance", "aseguramiento de calidad", "aseguramiento de la calidad de software"],
      ["tester", "testing", "sdet", "test automation", "automatizador de pruebas", "pruebas de software", "analista de pruebas", "qa automation"]
    ],
    // Before family search, "QA" also listed manufacturing/service quality
    // roles (TRANSLATION_MAP qa -> calidad); they stay, ranked last.
    related: ["calidad de software", "ingenier* de calidad", "calidad", "quality"],
    exclude: ["alta calidad", "air quality"]
  },
  {
    id: "ux-ui",
    groups: [
      ["ux", "ui", "user experience", "experiencia de usuario", "user interface", "interfaz de usuario"],
      ["product designer", "disenador de producto", "disenadora de producto"],
      ["ux writer", "ux research*", "investigador ux"]
    ],
    related: ["diseno web", "web designer", "disenador web", "disenadora web", "figma", "design system*", "disenador digital", "disenadora digital"]
  },
  {
    id: "graphic-design",
    groups: [
      ["diseno grafico", "disenador grafico", "disenadora grafica", "graphic design", "graphic designer"],
      ["diseno publicitario", "disenador publicitario", "disenadora publicitaria"],
      ["motion graphic*", "motion designer"],
      ["ilustrador*", "illustrator"],
      ["logo*", "logotipo*", "identidad visual", "manual de marca", "branding", "flyer*", "vectorizacion"]
    ],
    related: ["disenador*", "designer", "editor* de video", "video editor", "creativo", "creativa"],
    exclude: ["disenador* de moda*", "diseno de moda*", "disenador* de interiores", "disenador* industrial", "disenador* mecanic*", "disenador* electric*", "disenador* estructural*", "instructional designer"]
  },
  {
    id: "devops-cloud",
    groups: [
      ["devops", "dev ops", "devsecops"],
      ["sre", "site reliability"],
      ["cloud", "nube", "cloud engineer*"],
      ["aws", "azure", "gcp", "google cloud"],
      ["kubernetes", "terraform", "docker"],
      ["platform engineer*", "ingenier* de plataforma*"]
    ],
    related: ["infraestructura ti", "infraestructura tecnologica", "sysadmin", "administrador de servidores"]
  },
  {
    id: "frontend",
    groups: [["frontend", "front end"]],
    extra: ["react", "angular", "vue", "vuejs", "nextjs", "next js", "javascript", "typescript"],
    related: ["full stack", "fullstack", "web developer", "desarrollador* web", "maquetador*"],
    exclude: ["front desk", "front office"]
  },
  {
    id: "backend",
    groups: [["backend", "back end"]],
    extra: ["nodejs", "node js", "java", "python", "golang", "php", "django", "spring boot", "dotnet", "net core"],
    related: ["full stack", "fullstack", "software engineer*", "desarrollador* de software"]
  },
  {
    id: "fullstack",
    groups: [["full stack", "fullstack"]],
    related: ["frontend", "front end", "backend", "back end", "web developer", "desarrollador* web"]
  },
  {
    id: "mobile",
    groups: [
      ["mobile", "~movil", "~moviles", "desarrollador* movil", "desarrollo movil", "apps moviles", "aplicaciones moviles", "app movil"],
      ["android"],
      ["ios"],
      ["flutter"],
      ["react native"]
    ],
    extra: ["kotlin", "swift"],
    exclude: ["linea movil", "telefonia movil", "planes moviles", "unidad movil"]
  },
  {
    id: "software",
    groups: [
      ["software", "desarrollo de software", "software developer", "software engineer*"],
      ["arquitect* de software", "software architect*", "arquitect* de solucion*", "solution* architect*", "arquitectura de software"],
      ["programador*", "programmer", "programacion", "programming"],
      ["ingenier* de sistemas", "analista de sistemas", "auxiliar de sistemas", "tecnic* en sistemas", "tecnolog* en sistemas"]
    ],
    demote: NOT_A_TECH_JOB,
    extra: [
      "developer", "desarrollador*", "full stack", "fullstack", "frontend", "backend"
    ],
    // The rest of IT (support, networks, data) belongs to the it-area family.
    related: ["enterprise architect*", "arquitect* empresarial"],
    exclude: ["programacion quirurgic*", "programacion de cirugia*", "programador* de cirugia*", "programador* de mantenimiento", "programador* de planta", "programador* de produccion", "programador* de maquina*", "programador* planeador*", "centro mecanizado", "cnc", "desarrollador* comercial*", "desarrollador* de marca*", "desarrollador* de ventas", "desarrollador* de mercado*", "desarrollador* de producto*", "desarrollador* de negocio*", "desarrollo de negocio*", "business developer", "business development", "sistemas de gestion", "sistema de gestion", "sistemas integrados de gestion"]
  },
  // One technology is its own family: "java" lists Java postings, not every
  // backend posting. Aliases only.
  { id: "tech-java", groups: [["java", "spring boot", "springboot", "j2ee"]] },
  { id: "tech-python", groups: [["python", "django"]] },
  { id: "tech-node", groups: [["node js", "nodejs", "node", "nestjs", "nest js"]] },
  { id: "tech-dotnet", groups: [["net", "dotnet", "dot net", "asp net", "c#", "csharp"]] },
  { id: "tech-php", groups: [["php", "laravel"]] },
  { id: "tech-react", groups: [["react", "reactjs", "react js", "nextjs", "next js"]] },
  { id: "tech-angular", groups: [["angular", "angularjs", "angular js"]] },
  { id: "tech-javascript", groups: [["javascript", "typescript"]] },
  { id: "tech-sql", groups: [["sql", "pl sql", "plsql", "postgresql", "mysql", "sql server", "base* de datos", "dba"]] },
  {
    id: "cybersecurity",
    groups: [[
      "ciberseguridad", "cybersecurity", "cyber security", "seguridad informatica",
      "seguridad de la informacion", "information security", "infosec", "pentester", "pentest*", "ethical hack*"
    ]],
    // English postings write "Security Engineer"/"Security Analyst" for
    // cybersecurity; physical security is its own family.
    extra: ["siem", "soc analyst", "analista soc", "security"],
    exclude: ["security guard", "security officer", "seguridad fisica"]
  },
  {
    id: "it-support",
    groups: [[
      "soporte tecnico", "soporte ti", "soporte it", "mesa de ayuda", "help desk", "helpdesk",
      "service desk", "tecnic* de soporte", "soporte de sistemas", "soporte informatico"
    ]],
    extra: ["auxiliar de sistemas", "tecnic* en sistemas", "tecnolog* en sistemas", "mantenimiento de equipos de computo", "systems administration", "sysadmin"]
  },
  {
    id: "networks",
    groups: [["redes", "telecomunicaciones", "telecom", "networking", "network engineer*", "cableado estructurado", "fibra optica"]],
    exclude: ["redes sociales", "redes hidraulic*", "redes electric*", "redes de gas", "redes de acueducto", "redes contra incendio*", "redes humedas", "redes secas"]
  },
  {
    id: "business-analysis",
    groups: [
      ["business analyst", "analista de negocio*"],
      ["analista funcional", "functional analyst", "consultor* funcional"],
      ["analista* de procesos", "mejora de procesos", "transformacion de procesos", "excelencia operacional"]
    ],
    related: ["analista de procesos", "process analyst", "product owner", "business intelligence"]
  },
  {
    id: "project-management",
    groups: [[
      "project manager", "gerente de proyecto*", "lider de proyecto*", "jefe de proyecto*", "director* de proyecto*",
      "coordinador* de proyecto*", "project lead", "project management", "pmo"
    ]],
    related: ["scrum master", "product owner", "agile coach", "program manager", "delivery manager", "proyecto*"]
  },
  {
    id: "agile",
    groups: [["scrum master", "agile coach", "agilista"]],
    related: ["product owner", "project manager"]
  },
  {
    id: "product",
    groups: [["product owner", "product manager", "gerente de producto", "product lead", "head of product"]],
    related: ["scrum master", "business analyst"]
  },

  // ---- Business ----
  {
    id: "digital-marketing",
    groups: [
      ["marketing digital", "digital marketing", "mercadeo digital", "growth marketing", "performance marketing"],
      ["seo", "sem", "paid media", "media buyer", "trafficker", "google ads", "meta ads", "email marketing", "content marketing"]
    ],
    related: ["marketing", "mercadeo", "community manager", "social media", "redes sociales"]
  },
  {
    id: "social-media",
    groups: [
      ["community manager", "social media", "redes sociales", "social media manager"],
      ["creador* de contenido", "content creator", "creacion de contenido"]
    ],
    related: ["marketing digital", "mercadeo digital", "marketing", "mercadeo"]
  },
  {
    id: "marketing",
    groups: [["marketing", "mercadeo"], ["trade marketing", "brand manager", "publicidad", "publicista"]],
    related: ["marketing digital", "community manager", "social media"]
  },
  {
    id: "sales",
    groups: [
      ["vendedor*", "seller", "salesperson"],
      ["ventas", "sales"],
      ["comercial", "asesor* comercial", "ejecutiv* comercial", "representante comercial"],
      ["televentas", "telemercadeo", "telemarketing", "televendedor*"],
      ["preventista*", "tat", "venta directa", "ventas por catalogo", "venta por catalogo"],
      ["account executive", "account manager", "key account", "kam", "gerente de cuenta*", "ejecutiv* de cuenta*"],
      ["sdr", "bdr", "business development", "desarrollo de negocio*"],
      ["appointment setter", "setter", "closer", "cold caller", "captacion de clientes"]
    ],
    related: ["mercaderista*", "impulsador*", "preventa*"]
  },
  {
    id: "customer-service",
    groups: [
      ["servicio al cliente", "atencion al usuario", "servicio al usuario", "asesor* de servicio*", "customer care", "atencion al cliente", "customer service", "customer support", "soporte al cliente", "customer success"],
      ["call center", "contact center", "teleoperador*", "agente de call center"],
      ["experiencia del cliente", "customer experience", "cx", "posventa"]
    ],
    related: ["televentas", "telemercadeo", "recepcionista"],
    exclude: ["servicio a la mesa", "servicio de mesa"]
  },
  {
    id: "hr",
    separateGroups: "after-first",
    groups: [
      ["recursos humanos", "rrhh", "rr hh", "human resources", "hr", "talento humano", "gestion humana", "gestion del talento", "hrbp", "people partner"],
      ["reclutador*", "reclutamiento", "recruiter", "talent acquisition", "seleccion de personal", "analista de seleccion"],
      ["nomina", "payroll"],
      ["desarrollo humano", "relaciones laborales", "bienestar laboral"]
    ]
  },
  {
    id: "accounting",
    groups: [
      ["contador", "contadora", "contador publico", "contadora publica", "accountant", "contaduria"],
      ["contable", "contabilidad", "accounting"],
      ["impuestos", "tributari*", "tax"],
      ["revisor fiscal"]
    ],
    related: ["auditor*", "auditoria", "tesoreria", "facturacion", "cuentas por pagar", "costos", "presupuesto*"]
  },
  {
    id: "billing",
    separateGroups: "all",
    groups: [
      ["facturacion", "facturador*", "billing", "cuentas por pagar", "accounts payable", "cuentas por cobrar", "accounts receivable", "recaudo*"],
      ["costos", "presupuesto*"]
    ]
  },
  {
    id: "finance",
    separateGroups: "after-first",
    groups: [
      ["finanzas", "financiero", "financiera", "finance", "financial", "pricing"],
      ["tesoreria", "tesorero", "tesorera", "treasury"],
      ["cartera", "cobranza*", "collections"],
      ["credito", "creditos", "credit", "microcredito*", "microfinanz*"],
      ["bancari*", "banca", "banking"],
      ["inversiones", "patrimonial", "wealth", "medios de pago", "payments"]
    ],
    extra: ["fiduciari*"],
    related: ["riesgo*", "risk"]
  },
  {
    id: "legal",
    groups: [[
      "abogad*", "judicante*", "notaria*", "fiscalia", "lawyer", "attorney", "legal", "juridic*", "counsel",
      "paralegal", "litigio*", "litigante*", "derecho"
    ]]
  },
  {
    id: "logistics",
    separateGroups: "after-first",
    groups: [
      ["logistic*"],
      ["supply chain", "cadena de suministro", "cadena de abastecimiento", "abastecimiento", "demand planner", "planeacion de demanda"],
      ["bodeg*", "almacen", "almacenista", "warehouse", "inventario*"],
      ["comercio exterior", "importacion*", "exportacion*", "aduana*", "comex"],
      ["compras", "procurement", "purchasing", "comprador*"],
      ["distribucion", "almacenamiento", "cedi", "cargue*", "descargue*", "estibador*", "transporte", "trazabilidad"]
    ],
    related: ["montacarg*", "despach*", "picking", "alistamiento", "alistador*"]
  },
  {
    id: "admin",
    separateGroups: "all",
    groups: [
      ["administrativ*", "administrative"],
      ["secretari*"],
      ["recepcionista", "receptionist"],
      ["asistente de gerencia", "asistente ejecutiv*", "executive assistant"],
      ["asistente virtual", "virtual assistant"],
      ["admisiones", "admisionista*"],
      ["archivo", "gestion documental", "digitador*", "digitacion"],
      ["data entry", "entrada de datos", "transcripcion*", "mecanografia"],
      ["gerente de oficina", "office manager", "auxiliar de oficina", "jefe de oficina"]
    ]
  },

  // ---- Engineering & trades ----
  {
    id: "civil-construction",
    groups: [
      ["~civil", "ingenier* civil", "civil engineer*", "obra civil", "obras civiles"],
      ["residente de obra*", "residente de estructura*", "residente de acabados", "ingenier* residente", "director* de obra*", "maestro de obra*", "auxiliar de obra*", "inspector* de obra*"],
      ["construccion", "constructor*", "construction"],
      ["estructural*", "structural"],
      ["interventor*", "interventoria"],
      ["topograf*"]
    ],
    related: ["civil"]
  },
  {
    id: "industrial-engineering",
    groups: [["~industrial", "ingenier* industrial", "industrial engineer*"]],
    related: ["industrial", "mejora continua", "lean", "planeacion de la produccion", "analista de procesos"]
  },
  {
    id: "environmental",
    groups: [["ambiental", "ambientales", "environmental", "medio ambiente", "gestion ambiental", "sostenibilidad", "sustainability"]]
  },
  {
    id: "hse",
    groups: [["sst", "seguridad y salud en el trabajo", "salud ocupacional", "hse", "hseq", "sisoma", "seguridad industrial", "ehs", "prevencionista", "salud en el trabajo", "arl", "riesgos laborales"]]
  },
  {
    id: "electrical",
    groups: [["electric*", "electrical", "electronic*", "electronics", "electromecanic*"]]
  },
  {
    id: "mechanical-maintenance",
    groups: [
      ["mecanic*", "mechanical", "mecatronic*"],
      ["mantenimiento", "maintenance"]
    ]
  },
  {
    id: "quality",
    groups: [["calidad", "quality", "control de calidad", "inspector* de calidad"], ["metrolog*"]],
    related: ["qa", "aseguramiento de calidad", "hseq"]
  },
  {
    id: "production",
    groups: [
      ["operari*", "operador* de produccion", "operador* de maquina*", "ensamblador*"],
      ["produccion", "manufactura", "manufacturing"]
    ],
    exclude: ["produccion audiovisual", "produccion de contenido", "produccion de video*", "produccion musical"]
  },

  // ---- Health ----
  {
    id: "nursing",
    groups: [["enfermer*", "nurse", "nursing"]],
    related: ["cuidador*", "cuidadora*", "auxiliar de salud", "auxiliar clinic*"]
  },
  {
    id: "caregiving",
    groups: [["cuidador*", "cuidadora*", "caregiver", "adulto mayor", "adultos mayores", "geriatri*"]],
    related: ["enfermer*", "nurse"]
  },
  {
    id: "medical",
    separateGroups: "all",
    groups: [
      ["medico", "medica", "medicos", "medicina", "physician", "medical", "clinical"],
      ["atencion prehospitalaria", "prehospitalari*", "paramedic*"]
    ]
  },
  {
    id: "pharmacy",
    groups: [["farmac*", "regente de farmacia", "drogueria*", "quimic* farmaceutic*", "pharmacist", "pharmacy"]]
  },
  {
    id: "dental",
    groups: [["odontolog*", "higienista oral", "dentist*", "dental"]]
  },
  {
    id: "therapy",
    separateGroups: "all",
    groups: [
      ["fisioterapeut*", "physiotherap*"],
      ["terapeut*", "terapia*"],
      ["fonoaudiolog*"]
    ]
  },
  {
    id: "lab",
    separateGroups: "all",
    groups: [
      ["bacteriolog*", "microbiolog*"],
      ["laboratorio", "laboratorista*"],
      ["analista quimic*", "quimic*"]
    ]
  },
  {
    id: "psychology",
    groups: [
      ["psicolog*", "psychologist"],
      ["trabajador* social", "trabajo social"]
    ]
  },
  {
    id: "veterinary",
    groups: [["veterinari*", "zootecnist*"]]
  },

  // ---- Services ----
  {
    id: "education",
    groups: [
      ["docente*", "profesor*", "teacher", "maestro", "maestra", "educador*", "licenciad*"],
      ["tutor*"],
      ["instructor*"],
      ["rector*", "decan*", "academic*", "orientador* escolar"],
      ["pedagog*"]
    ],
    exclude: ["maestro de obra*"]
  },
  {
    id: "transport",
    separateGroups: "all",
    groups: [
      ["conductor*", "chofer*", "driver", "motorista*"],
      ["domiciliari*", "mensajer*", "repartidor*", "motorizad*", "auxiliar de reparto", "auxiliar de ruta", "auxiliar de entrega*"]
    ],
    // Home care ("enfermera domiciliaria") is not delivery.
    exclude: ["enfermer*", "cuidador*", "terapeut*", "fisioterapeut*", "medico", "medica", "psicolog*", "atencion domiciliaria", "visita* domiciliaria*"]
  },
  {
    id: "food-service",
    separateGroups: "all",
    groups: [
      ["cociner*", "cocina", "chef", "cook", "kitchen", "parriller*"],
      ["restaurante*", "servicio de alimentos", "manipulador* de alimentos", "servicio de mesa", "servicio a la mesa"],
      ["carnicer*"],
      ["mesero*", "mesera*", "waiter", "camarer*"],
      ["barista*", "bartender", "barman"],
      ["panader*", "pastel*", "reposter*"]
    ],
    exclude: ["mesa de ayuda", "mesa de servicio*"]
  },
  {
    id: "retail",
    separateGroups: "all",
    groups: [
      ["cajer*", "cashier"],
      ["mercaderista*", "mercaimpulsador*", "promotor*", "impulsador*", "impulsadora*", "promotor* de ventas"],
      ["tienda*", "punto* de venta", "store manager", "retail"]
    ],
    exclude: ["tienda* online", "tienda* virtual*", "tienda* en linea", "shopify", "woocommerce", "ecommerce", "e commerce"]
  },
  {
    id: "security-guard",
    separateGroups: "all",
    groups: [
      ["vigilante*", "vigilancia", "control de acceso*", "guarda de seguridad", "guardia de seguridad", "guarda", "seguridad privada", "security guard"],
      ["escolta*"],
      ["prevencion de perdidas", "control de perdidas", "loss prevention"]
    ],
    exclude: ["vigilancia epidemiologic*", "vigilancia tecnologic*", "vigilancia judicial"]
  },
  {
    id: "cleaning",
    groups: [["aseo", "servicios generales", "limpieza", "cleaning", "housekeeping", "aseador*", "conserje*"]]
  },
  {
    id: "audiovisual",
    separateGroups: "all",
    groups: [
      ["editor* de video", "video editor", "edicion de video", "creacion de video", "audiovisual*", "youtube"],
      ["fotograf*", "photographer", "camarograf*", "videograf*"],
      ["voz en off", "locutor*", "locucion"]
    ],
    related: ["motion graphic*", "creador* de contenido"]
  },
  {
    id: "writing",
    groups: [
      ["redactor*", "copywriter", "copywriting", "content writer"],
      ["traductor*", "translator", "interprete*", "corrector* de estilo", "traduccion", "redaccion", "subtitul*"]
    ]
  },
  {
    id: "agro",
    groups: [["agronom*", "agricola", "agropecuari*", "agroindustri*"]]
  },
  // ---- Added 2026-10-31 from a uniform 9,761-title sample (CO + VE) ----
  {
    id: "operations",
    groups: [["operaciones", "operations", "ops", "operativ*", "back office", "control operacional"]],
    related: ["logistica", "procesos"]
  },
  {
    id: "ecommerce",
    groups: [[
      "ecommerce", "e commerce", "comercio electronico", "tienda* online", "tienda* virtual*",
      "tienda* en linea", "shopify", "woocommerce", "marketplace*"
    ]],
    related: ["marketing digital", "desarrollo web", "pagina* web"]
  },
  {
    id: "web-development",
    groups: [["desarrollo web", "pagina* web", "sitio* web", "web developer", "desarrollador* web", "wordpress", "landing page*", "wix", "webflow"]],
    related: ["frontend", "front end", "full stack", "fullstack", "diseno web"]
  },
  {
    id: "erp-crm",
    separateGroups: "all",
    groups: [["sap"], ["erp"], ["salesforce"], ["crm"], ["odoo"], ["oracle"], ["dynamics 365"]],
    related: ["consultor* funcional", "analista funcional"]
  },
  {
    id: "compliance-risk",
    groups: [
      ["cumplimiento", "compliance", "oficial de cumplimiento", "control interno"],
      ["aml", "kyc", "sarlaft", "fincrime", "financial crime", "lavado de activos", "antilavado", "fraude", "fraud"],
      ["riesgo*", "risk"]
    ],
    related: ["auditor*", "auditoria"]
  },
  {
    id: "insurance",
    groups: [["seguros", "bancaseguros", "insurance", "siniestro*", "claims", "suscriptor*", "underwriter*", "ajustador*", "aseguradora*"]],
    matchCompany: true
  },
  {
    id: "real-estate",
    groups: [["inmobiliari*", "real estate", "bienes raices", "finca raiz", "propiedad horizontal", "arrendamiento*"]],
    matchCompany: true
  },
  {
    id: "travel-tourism",
    groups: [["viajes", "turismo", "turistic*", "travel", "hotel*", "hoteler*", "reservas", "tours"]],
    matchCompany: true
  },
  {
    id: "automation",
    groups: [["automatizacion*", "automation", "rpa", "chatbot*", "bot", "bots", "n8n", "zapier"]],
    related: ["inteligencia artificial", "ai", "ia"]
  },
  {
    id: "research",
    groups: [["investigacion", "research", "investigador*", "researcher", "i+d"]]
  },
  {
    id: "construction-trades",
    separateGroups: "all",
    groups: [
      ["oficial de obra*", "oficial de acabados", "mamposter*", "obra blanca", "obra gris", "estructura metalica"],
      ["plomer*", "fontaner*"],
      ["soldador*"],
      ["carpinter*"],
      ["pintor*"],
      ["albanil*"],
      ["ornamentador*"],
      ["refrigeracion", "aire acondicionado", "hvac"]
    ]
  },
  {
    id: "automotive",
    separateGroups: "after-first",
    groups: [
      ["automotri*", "concesionario*"],
      ["repuestos"],
      ["latoner*", "carroceria", "pintor* de autos"]
    ],
    related: ["mecanic*", "posventa"]
  },
  {
    id: "field-service",
    groups: [["field service*", "servicio tecnico", "tecnic* de campo", "tecnic* instalador*", "instalador*", "tecnic* de instalacion"]],
    related: ["mantenimiento", "soporte tecnico"]
  },
  {
    id: "interior-design",
    groups: [["diseno de interiores", "disenador* de interiores", "interiorismo", "interiorista*"]]
  },
  {
    id: "3d",
    groups: [["modelado 3d", "modelador* 3d", "modelo* 3d", "render*", "animacion 3d", "blender"]]
  },
  {
    id: "architecture-drafting",
    groups: [["arquitect*", "architect*"], ["diseno arquitectonico", "auxiliar de arquitectura", "dibujante*", "delineante*", "autocad", "revit", "sketchup", "bim"]],
    // Software, cloud and enterprise "architects" are IT jobs.
    exclude: [
      "arquitect* de software", "software architect*", "arquitect* de solucion*", "solution* architect*", "solution* architecture", "arquitect* de datos", "data architect*",
      "cloud architect*", "arquitect* cloud", "arquitect* de nube", "application* architect*", "arquitect* de aplicacion*", "security architect*", "arquitect* de seguridad",
      "enterprise architect*", "arquitect* empresarial*", "arquitect* ti", "arquitect* de ti", "arquitect* it", "arquitect* tecnologic*", "technical architect*", "arquitect* tecnic*",
      "system* architect*", "arquitect* de sistemas", "arquitect* crm", "arquitect* de integracion*", "arquitect* devops", "arquitect* aws", "arquitect* azure", "ai architect*", "arquitect* de ia", "arquitect* java", "arquitect* net", "arquitect* sap", "network architect*"
    ]
  },
  {
    id: "hosting",
    groups: [["anfitrion*", "hostess"]]
  },
  {
    id: "internship",
    groups: [["aprendiz*", "practicante*", "pasante*", "intern", "internship", "practica* profesional*", "etapa productiva"]]
  },
  {
    id: "mining-oil",
    groups: [["mineria", "minero", "mining", "petroler*", "petroleo*", "hidrocarburo*", "oil gas", "geolog*"]]
  },
  // ---- Added 2026-12-23 from the 20 % of 11,082 live titles no family covered ----
  {
    // The whole health area, like "it-area".
    id: "health-area",
    groups: [["~salud", "salud", "healthcare", "health care", "hospital*", "clinica*", "hospitalari*"]],
    includes: ["nursing", "medical", "pharmacy", "dental", "therapy", "lab", "psychology", "caregiving", "nutrition", "optometry", "biomedical"],
    exclude: ["salud ocupacional", "salud en el trabajo", "analista quimic*"],
    demote: ["comercial*", "ventas", "sales", "vendedor*", "docente*", "profesor*"]
  },
  { id: "nutrition", groups: [["nutricion*", "nutrition*", "dietist*", "dietetic*"]] },
  { id: "optometry", groups: [["optometr*", "optica*", "optico*", "oftalmolog*"]], exclude: ["fibra optica"] },
  { id: "biomedical", groups: [["biomedic*", "biomedical"]] },
  { id: "audit", groups: [["auditor*", "auditoria*", "audit", "auditing"]] },
  { id: "gas-station", groups: [["estacion* de servicio", "isler*", "bombero* de gasolina", "gasolinera*", "bomba de gasolina"]] },
  {
    id: "heavy-equipment",
    separateGroups: "all",
    groups: [
      ["montacarg*", "forklift"],
      ["operador* de maquinaria", "maquinaria pesada", "maquinaria amarilla", "retroexcavador*", "excavador*", "minicargador*", "grua*", "gruer*", "volquet*"]
    ]
  },
  { id: "fitness", groups: [["entrenador*", "personal trainer", "fitness", "gimnasio*", "gym", "deportiv*", "coach deportivo", "salvavidas"]], exclude: ["entrenador* comercial*", "entrenador* de ventas"] },
  { id: "beauty", groups: [["peluquer*", "estilista*", "barber*", "manicur*", "cosmetolog*", "estetic*", "maquillador*", "maquillaje", "masajista*", "spa", "belleza", "asesor* de imagen", "lashista*"]] },
  { id: "domestic", groups: [["niner*", "nanny", "babysitter", "emplead* domestic*", "emplead* intern*", "servicio domestico", "trabajador* domestic*", "ama de llaves", "emplead* de hogar", "oficios domesticos"]] },
  { id: "communications", groups: [["comunicador*", "comunicacion", "comunicaciones", "communications", "periodist*", "journalist", "relaciones publicas", "public relations", "jefe de prensa", "oficina de prensa"]] },
  { id: "textile", groups: [["textil*", "confeccion*", "costur*", "modista*", "patronaje", "patronista*", "maquina plana", "sastre*", "bordad*", "fileteador*", "disenador* de moda*", "diseno de moda*", "moda", "calzado", "marroquineria"]] },
  { id: "statistics-economics", separateGroups: "all", groups: [["estadistic*", "statistician", "actuari*", "actuary"], ["economist*", "economia"]] },
  { id: "planning", separateGroups: "all", groups: [["planeacion", "planificacion", "planificador*", "planeador*", "planner", "planning"], ["estrategia", "strategist", "strategy"]] },
  { id: "aviation", groups: [["aviacion", "aviation", "piloto*", "tripulante*", "auxiliar de vuelo", "aeronautic*", "aeropuerto*", "azafata*"]], exclude: ["prueba piloto", "proyecto piloto", "plan piloto"] },
  { id: "maritime", groups: [["portuari*", "maritim*", "naval", "marinero*", "buque*"]] },
  { id: "energy", groups: [["energia*", "energy", "solar*", "energetic*", "fotovoltaic*"]] },
  { id: "water", groups: [["acueducto*", "alcantarillado", "tratamiento de agua*", "aguas residuales", "ptar", "ptap", "hidraulic*", "hidrolog*"]] },
  { id: "parking", groups: [["parqueadero*", "valet", "valet parking", "estacionamiento*"]] },
  { id: "casino", groups: [["casino*", "croupier*", "sala* de juego*"]] },
  { id: "biology", groups: [["biolog*", "biologist", "biotecnolog*"]] },
  { id: "english", groups: [["ingles", "english", "bilingue*", "bilingual"]] },
  { id: "events", groups: [["evento*", "events", "event planner", "logistica de eventos"]] }
];

// Role-type words. In a query that also names a family they rank results
// (an "AI Engineer" title ranks above "Docente de IA") but never filter: a
// role word like "engineer" is shared by hundreds of unrelated postings,
// which is exactly how "AI Engineer" used to return "Ingeniero Residente".
// Alone ("gerente", "ingeniero medellín") they are the search itself.
export interface RoleFunction {
  id: string;
  forms: string[];
  // Close role types that still earn the second rank.
  near?: string[];
  // The family meant when the query is only this word: "desarrollador" is a
  // software developer, "arquitecto" designs buildings. Without one, the
  // word alone matches the titles that use any of its forms.
  family?: string;
}

export const ROLE_FUNCTIONS: RoleFunction[] = [
  { id: "engineer", forms: ["engineer", "ingenier*"], near: ["developer", "architect", "scientist"] },
  { id: "developer", forms: ["developer", "desarrollador*", "programador*", "programmer", "dev"], near: ["engineer"], family: "software" },
  { id: "architect", forms: ["architect*", "arquitect*"], near: ["engineer"], family: "architecture-drafting" },
  { id: "scientist", forms: ["scientist", "cientific*"], near: ["engineer", "analyst"] },
  { id: "analyst", forms: ["analyst", "analista*"], near: ["scientist", "specialist"] },
  { id: "manager", forms: ["manager", "gerente*", "jefe*", "head"], near: ["lead", "director"] },
  { id: "lead", forms: ["lead", "lider*", "leader"], near: ["manager"] },
  { id: "director", forms: ["director*", "vp"], near: ["manager"] },
  { id: "coordinator", forms: ["coordinador*", "coordinator"], near: ["lead", "supervisor"] },
  { id: "supervisor", forms: ["supervisor*"], near: ["coordinator"] },
  { id: "specialist", forms: ["specialist", "especialista*", "expert", "experto*", "experta*"], near: ["analyst", "consultant"] },
  { id: "consultant", forms: ["consultant", "consultor*", "asesor*", "advisor"], near: ["specialist"] },
  { id: "designer", forms: ["designer", "disenador*"] },
  { id: "assistant", forms: ["assistant", "asistente*", "auxiliar*", "ayudante*", "aide"] },
  { id: "technician", forms: ["technician", "tecnic*", "tecnologo*", "tecnologa*"] },
  { id: "intern", forms: ["intern", "internship", "practicante*", "pasante*", "aprendiz*", "trainee"] },
  { id: "executive", forms: ["executive", "ejecutiv*"] },
  { id: "operator", forms: ["operator", "operador*", "operari*"] },
  { id: "agent", forms: ["agent", "agente*", "representative", "representante*"] },
  { id: "professional", forms: ["profesional*", "professional"] }
];

// Query words that only describe seniority. Dropped from a family search
// (they'd otherwise have to match literally) but kept in a plain search,
// where "Senior" alone is a legitimate literal query.
export const SENIORITY_WORDS = new Set([
  "senior", "sr", "junior", "jr", "ssr", "semisenior", "semi", "mid"
]);
