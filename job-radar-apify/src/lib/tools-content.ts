// Copy, metadata and structured data for /herramientas (adsense-readiness
// F5, ADS-060). The server injects this text into the raw HTML and the
// React pages render the same strings, so a crawler and a visitor read the
// same explanation. Amounts in the worked examples come from the
// calculators themselves, never typed by hand.

import type { DirectAnswer } from "./aeo-direct-answer.js";
import type { PublicContent } from "./agent-readiness.js";
import {
  computeLiquidation,
  computeNetSalary,
  computePrimaServicios,
  type LiquidationResult,
  type NetSalaryResult,
  type PrimaResult
} from "./labor-calculators.js";
import {
  COLOMBIA_HOLIDAYS_2027,
  LABOR_SOURCES,
  LABOR_VALUES,
  LABOR_VALUES_2027,
  LABOR_VALUES_YEAR,
  NET_SALARY_2027_MAX_WAGES,
  formatPesos,
  type LaborSourceKey,
  type LaborYear
} from "./labor-values.js";
import { MINIMUM_WAGE_TOOL } from "./minimum-wage-content.js";
import { TAX_REFORM_TOOL } from "./tax-reform-content.js";

export { MINIMUM_WAGE_TOOL, TAX_REFORM_TOOL };

export const TOOLS_BASE_PATH = "/herramientas";
export const SEO_TITLE_MAX = 60;

export type ToolSlug =
  | "salario-minimo-2027"
  | "reforma-tributaria-2027"
  | "calculadora-de-liquidacion"
  | "calculadora-salario-neto"
  | "calculadora-prima-de-servicios"
  | "festivos-colombia-2027";

export interface ToolFaq {
  question: string;
  answer: string;
}

export interface ToolPage {
  slug: ToolSlug;
  path: string;
  /** <title>, 60 characters or fewer. */
  title: string;
  description: string;
  heading: string;
  /** Card title on /herramientas and in menus. */
  name: string;
  summary: string;
  ctaLabel: string;
  applicationCategory?: string;
  introduction: string[];
  sections: PublicContent["sections"];
  /** Headings the React page folds; the raw HTML always carries them open. */
  collapsedSections?: string[];
  faqs: ReadonlyArray<ToolFaq>;
  /** Question H2 and 40–60 word answer shown above the calculator. */
  directAnswer: DirectAnswer;
  sources: LaborSourceKey[];
  /** /guias tags for the «Guías relacionadas» block. */
  guideTags: string[];
}

const SMMLV = LABOR_VALUES.minimumWage;
const AUX = LABOR_VALUES.transportAllowance;
const SMMLV_2027 = LABOR_VALUES_2027.minimumWage;
const AUX_2027 = LABOR_VALUES_2027.transportAllowance;
const P = formatPesos;

export const TOOLS_PRIVACY_NOTE =
  "El cálculo ocurre en tu navegador: lo que escribes no se envía a BuscoTrabajo ni a nadie más y no se guarda. Al cerrar o recargar la página, los datos desaparecen.";

export const TOOLS_DISCLAIMER =
  "Es una estimación con las reglas generales de la ley, no una asesoría legal. Si tu caso tiene pagos variables, acuerdos especiales o una convención colectiva, el valor puede ser distinto. Ante una diferencia, pide a tu empleador el cálculo por escrito o consulta al Ministerio del Trabajo.";

const VALUES_SECTION: PublicContent["sections"][number] = {
  heading: "Valores de 2026 y 2027 que usa la calculadora",
  paragraphs: [
    `Salario mínimo de 2027: ${P(SMMLV_2027)}, según el Decreto 1985 del 23 de diciembre de 2026. Auxilio de transporte de 2027: ${P(AUX_2027)}, según el Decreto 1986 del mismo día, para quienes ganan hasta ${P(2 * SMMLV_2027)}. Rigen desde el 1 de enero de 2027.`,
    `Salario mínimo de 2026: ${P(SMMLV)}. Lo fijó el Decreto 1469 de 2025. El Consejo de Estado suspendió provisionalmente ese decreto en febrero de 2026 y el Gobierno expidió el Decreto 159 de 2026 con la misma cifra de forma transitoria; según la nota de vigencia del normograma oficial, la suspensión ya se levantó. En los dos casos el valor es ${P(SMMLV)}.`,
    `Auxilio de transporte de 2026: ${P(AUX)} al mes, para quienes ganan hasta dos salarios mínimos (${P(2 * SMMLV)}), según el Decreto 1470 de 2025. Quien hace teletrabajo recibe un auxilio de conectividad en lugar del de transporte (Ley 2466 de 2025), y quien recibe el transporte del empleador tampoco lo cobra: en esos casos desmarca la casilla del auxilio.`,
    "La calculadora solo acepta 2026 y 2027, para no aplicarte cifras de un año que no corresponde. Revisamos cada valor en la fuente oficial al cambiar el año."
  ],
  table: {
    headers: ["Valor mensual", "2026", "2027"],
    rows: [
      ["Salario mínimo", P(SMMLV), P(SMMLV_2027)],
      ["Auxilio de transporte", P(AUX), P(AUX_2027)],
      ["Tope para recibir el auxilio", P(2 * SMMLV), P(2 * SMMLV_2027)],
      [
        "Salario integral mínimo",
        P(LABOR_VALUES.integralMinWages * SMMLV),
        P(LABOR_VALUES.integralMinWages * SMMLV_2027)
      ]
    ]
  }
};

function sourcesSection(keys: LaborSourceKey[]): PublicContent["sections"][number] {
  return {
    heading: "Fuentes oficiales",
    paragraphs: [
      "Cada valor y cada regla se leyó en la norma publicada por una entidad del Estado. La fecha de consulta va junto a cada enlace.",
      "Estas normas cambian con los años: si ves un valor que ya no está vigente, escríbenos desde Contacto y lo revisamos."
    ],
    links: keys.map((key) => ({
      label: `${LABOR_SOURCES[key].label} (consultado el ${LABOR_SOURCES[key].consulted})`,
      href: LABOR_SOURCES[key].url
    }))
  };
}

// --- Worked examples (computed, not typed) -------------------------------

export const LIQUIDATION_EXAMPLE_INPUT = {
  salary: SMMLV,
  salaryType: "ordinario",
  transportAllowance: true,
  contractType: "fijo",
  startDate: `${LABOR_VALUES_YEAR}-01-01`,
  endDate: `${LABOR_VALUES_YEAR}-06-30`,
  termination: "vencimiento",
  vacationDaysTaken: 0
} as const;

function liquidationExample(): LiquidationResult {
  const result = computeLiquidation({ ...LIQUIDATION_EXAMPLE_INPUT });
  if ("error" in result) throw new Error(`liquidation example failed: ${result.error}`);
  return result;
}

function netExample(
  salary: number,
  transportAllowance: boolean,
  year: LaborYear = LABOR_VALUES_YEAR
): NetSalaryResult {
  const result = computeNetSalary({ salary, salaryType: "ordinario", transportAllowance, year });
  if ("error" in result) throw new Error(`net salary example failed: ${result.error}`);
  return result;
}

function primaExample(
  salary: number,
  transportAllowance: boolean,
  daysWorked: number,
  year: LaborYear = LABOR_VALUES_YEAR
): PrimaResult {
  const result = computePrimaServicios({
    salary,
    salaryType: "ordinario",
    transportAllowance,
    daysWorked,
    year
  });
  if ("error" in result) throw new Error(`prima example failed: ${result.error}`);
  return result;
}

function primaExampleParagraphs(): string[] {
  const full = primaExample(SMMLV, true, 180);
  const partial = primaExample(2_500_000, true, 90);
  const high = primaExample(4_000_000, false, 180);
  return [
    `Estos ejemplos usan los valores de 2026. Semestre completo con salario mínimo (${P(SMMLV)}) y auxilio de transporte (${P(AUX)}): la base es ${P(full.base)}. Con ${full.daysWorked} días trabajados en el semestre, la cuenta es ${full.formula} = ${P(full.amount)}.`,
    `Semestre parcial con salario de ${P(2_500_000)} y auxilio de transporte (hasta dos salarios mínimos, ${P(2 * SMMLV)}): la base es ${P(partial.base)}. Por ${partial.daysWorked} días trabajados, la prima proporcional es ${partial.formula} = ${P(partial.amount)}.`,
    `Salario de ${P(4_000_000)} sin auxilio de transporte (supera dos salarios mínimos) durante todo el semestre (${high.daysWorked} días): la base es ${P(high.base)} y la prima equivale a medio salario: ${high.formula} = ${P(high.amount)}.`
  ];
}

function holidaysListParagraphs(): string[] {
  const bridges = COLOMBIA_HOLIDAYS_2027.filter((item) => item.isMondayBridge).length;
  return [
    `En 2027 Colombia tiene ${COLOMBIA_HOLIDAYS_2027.length} días festivos oficiales: 18 previstos en la Ley 51 de 1983 (Ley Emiliani) más el 9 de julio declarado por el artículo 6 de la Ley 2578 de 2026 en homenaje a Nuestra Señora del Rosario de Chiquinquirá. De esos ${COLOMBIA_HOLIDAYS_2027.length} días, ${bridges} caen o se trasladan a lunes para formar puente festivo.`,
    ...COLOMBIA_HOLIDAYS_2027.map(
      (item, index) =>
        `${index + 1}. ${item.displayDate} de 2027 (${item.weekday}): ${item.name} — ${item.rule}.`
    )
  ];
}

function liquidationExampleParagraphs(): string[] {
  const r = liquidationExample();
  const line = (key: string) => r.lines.find((item) => item.key === key)!;
  return [
    `Una persona gana el salario mínimo (${P(SMMLV)}) con auxilio de transporte, trabajó del 1 de enero al 30 de junio de ${LABOR_VALUES_YEAR} con un contrato a término fijo de seis meses que terminó al cumplirse el plazo, y no tomó vacaciones. Son ${r.days.total} días, y la base de prima y cesantías es ${P(r.prestacionesBase)} (salario más auxilio).`,
    `Prima: ${line("prima").formula} = ${P(line("prima").amount)}. Cesantías: ${line("cesantias").formula} = ${P(line("cesantias").amount)}. Intereses: ${line("intereses").formula} = ${P(line("intereses").amount)}. Vacaciones: ${r.days.total} días × 15 ÷ 360 = ${r.vacationDaysPending.toLocaleString("es-CO")} días pendientes; ${line("vacaciones").formula} = ${P(line("vacaciones").amount)}.`,
    `Total estimado: ${P(r.total)}, más el salario de los días trabajados que aún no te hayan pagado. Como el contrato terminó por vencimiento del plazo, no hay indemnización.`
  ];
}

function netExampleParagraphs(): string[] {
  const min = netExample(SMMLV, true);
  const mid = netExample(8_000_000, false);
  return [
    `Con el salario mínimo y el auxilio de transporte de 2026: salud ${P(min.health)} (4 % de ${P(min.ibc)}), pensión ${P(min.pension)}, sin fondo de solidaridad. Neto: ${P(SMMLV)} − ${P(min.health + min.pension)} + ${P(min.transport)} de auxilio = ${P(min.net)}.`,
    `Con un salario de ${P(8_000_000)} (unos ${mid.ibcInWages.toLocaleString("es-CO", { maximumFractionDigits: 2 })} salarios mínimos): salud ${P(mid.health)}, pensión ${P(mid.pension)} y fondo de solidaridad ${P(mid.solidarity)} (1 %, porque la base supera 4 salarios mínimos). No hay auxilio de transporte. Neto antes de retención en la fuente: ${P(mid.net)}.`
  ];
}

const NET_2027_LIMIT = NET_SALARY_2027_MAX_WAGES * SMMLV_2027;

/** Up to 3 minimum wages: the range where 2027 does not depend on the unsigned reform. */
function netTable2027(): PublicContent["sections"][number] {
  const pays = [
    SMMLV_2027,
    2_000_000,
    2_500_000,
    3_000_000,
    3_500_000,
    4_000_000,
    4_500_000,
    5_000_000,
    5_500_000
  ];
  return {
    heading: "Salario neto en 2027 según tu sueldo",
    paragraphs: [
      `Lo que te llega cada mes con contrato de trabajo y jornada completa. El auxilio de transporte de 2027 (${P(AUX_2027)}) ya está sumado para quienes ganan hasta ${P(2 * SMMLV_2027)}.`,
      `La tabla llega hasta 3 salarios mínimos (${P(NET_2027_LIMIT)}). Por encima, el descuento de salud de 2027 depende de la reforma tributaria, que el Congreso aprobó pero todavía no tiene sanción.`
    ],
    table: {
      headers: ["Sueldo", "Salud y pensión", "Auxilio", "Te llega"],
      rows: pays.map((pay) => {
        const r = netExample(pay, true, 2027);
        return [P(pay), `−${P(r.health + r.pension)}`, P(r.transport), P(r.net)];
      })
    },
    links: [
      {
        label: "¿Ganas más? Compara 2026 y 2027 con la reforma tributaria",
        href: TAX_REFORM_TOOL.path
      },
      { label: "Salario mínimo 2027: día, hora y horas extra", href: MINIMUM_WAGE_TOOL.path }
    ]
  };
}

function netTable2026(): PublicContent["sections"][number] {
  const pays = [6_000_000, 7_000_000, 8_000_000, 10_000_000, 12_000_000, 15_000_000, 20_000_000];
  return {
    heading: "Salario neto en 2026 para sueldos de 6 a 20 millones",
    paragraphs: [
      "Salario ordinario, sin auxilio de transporte y antes de retención en la fuente. Desde 4 salarios mínimos se suma el fondo de solidaridad pensional."
    ],
    table: {
      headers: ["Sueldo", "Salud y pensión", "Solidaridad", "Te llega"],
      rows: pays.map((pay) => {
        const r = netExample(pay, false);
        return [
          P(pay),
          `−${P(r.health + r.pension)}`,
          r.solidarity ? `−${P(r.solidarity)}` : "$0",
          P(r.net)
        ];
      })
    }
  };
}

function primaTable2027(): PublicContent["sections"][number] {
  const pays = [SMMLV_2027, 2_500_000, 3_000_000, 4_000_000, 5_000_000, 8_000_000];
  return {
    heading: "Prima de servicios en 2027 según tu sueldo",
    paragraphs: [
      `Cuánto recibes de prima según los días que trabajaste en el semestre. Para sueldos de hasta ${P(2 * SMMLV_2027)}, la cuenta ya incluye el auxilio de transporte.`
    ],
    table: {
      headers: ["Sueldo", "1 mes", "3 meses", "Semestre completo"],
      rows: pays.map((pay) => [
        P(pay),
        ...[30, 90, 180].map((days) => P(primaExample(pay, true, days, 2027).amount))
      ])
    }
  };
}

function liquidationTable2027(): PublicContent["sections"][number] {
  const ends: Array<[string, string]> = [
    ["1 mes", "2027-01-30"],
    ["3 meses", "2027-03-30"],
    ["6 meses", "2027-06-30"],
    ["1 año", "2027-12-30"]
  ];
  const total = (salary: number, endDate: string) => {
    const result = computeLiquidation({
      ...LIQUIDATION_EXAMPLE_INPUT,
      salary,
      startDate: "2027-01-01",
      endDate
    });
    if ("error" in result) throw new Error(`liquidation table failed: ${result.error}`);
    return P(result.total);
  };
  return {
    heading: "Cuánto es la liquidación en 2027 según el tiempo trabajado",
    paragraphs: [
      "Suma la prima, las cesantías, sus intereses y las vacaciones de quien empieza el 1 de enero de 2027, recibe auxilio de transporte y no toma vacaciones. No incluye indemnización ni salarios pendientes.",
      "La fila de un año solo suma la prima del segundo semestre, porque la de junio ya te la habrán pagado."
    ],
    table: {
      headers: ["Tiempo", "Salario mínimo", P(2_500_000), P(3_500_000)],
      rows: ends.map(([label, end]) => [
        label,
        total(SMMLV_2027, end),
        total(2_500_000, end),
        total(3_500_000, end)
      ])
    }
  };
}

// --- Pages ----------------------------------------------------------------

export const LIQUIDATION_TOOL: ToolPage = {
  slug: "calculadora-de-liquidacion",
  path: `${TOOLS_BASE_PATH}/calculadora-de-liquidacion`,
  title: "Calculadora de liquidación laboral 2026 y 2027",
  description: `Calcula gratis tu liquidación en Colombia: prima, cesantías, intereses, vacaciones e indemnización por despido sin justa causa, con valores de 2026 y 2027.`,
  heading: "Calculadora de liquidación de contrato 2026 y 2027",
  name: "Calculadora de liquidación",
  summary:
    "Prima, cesantías, intereses, vacaciones no disfrutadas e indemnización por despido sin justa causa, según el tipo de contrato.",
  ctaLabel: "Abrir la calculadora →",
  introduction: [
    "Escribe tu salario, las fechas del contrato y cómo terminó, y la calculadora estima cada concepto de tu liquidación con la fórmula que fija la ley colombiana. Debajo de cada valor ves la operación con tus números, para que puedas compararla con la liquidación que te entregue tu empleador.",
    "Es una herramienta independiente de BuscoTrabajo: no es la calculadora del Ministerio del Trabajo ni tiene relación con esa entidad. Las normas y los valores que usa están enlazados a su fuente oficial al final de la página.",
    TOOLS_PRIVACY_NOTE,
    TOOLS_DISCLAIMER
  ],
  sections: [
    liquidationTable2027(),
    VALUES_SECTION,
    {
      heading: "Cómo se calcula cada concepto",
      paragraphs: [
        "Prima de servicios: (salario + auxilio de transporte) × días trabajados en el semestre ÷ 360. El Código Sustantivo del Trabajo (art. 306) fija 30 días de salario por año, pagados en dos mitades: a más tardar el 30 de junio y en los primeros veinte días de diciembre. La calculadora cuenta los días desde el inicio del semestre en que termina el contrato, o desde tu fecha de ingreso si empezaste después, porque supone que la prima del semestre anterior ya te la pagaron.",
        "Cesantías: (salario + auxilio de transporte) × días trabajados en el año ÷ 360. Es un mes de salario por cada año de servicio y la proporción por fracción (CST art. 249). La calculadora cuenta desde el 1 de enero del año en que termina el contrato, o desde tu ingreso, porque supone que las cesantías de los años anteriores ya se consignaron en tu fondo de cesantías.",
        "Intereses sobre cesantías: cesantías × días × 12 % ÷ 360. El empleador paga intereses del 12 % anual sobre el saldo de cesantías y, si el contrato termina antes del 31 de diciembre, en proporción al tiempo transcurrido del año (Decreto 1072 de 2015, art. 2.2.1.3.4). La calculadora usa las cesantías ya redondeadas que ves en pantalla, para que puedas repetir la cuenta.",
        "Vacaciones no disfrutadas: por cada año trabajado se causan 15 días hábiles de vacaciones (CST art. 186), y al terminar el contrato las que no disfrutaste se pagan en dinero en proporción al tiempo trabajado, cualquiera que sea (Ley 995 de 2005, art. 1). Los días causados son días trabajados × 15 ÷ 360; a esos se restan los que ya tomaste. Cada día pendiente se valora como un treintavo del último salario (CST art. 189), sin auxilio de transporte.",
        "Auxilio de transporte: se suma a la base de la prima, las cesantías y sus intereses, porque la ley lo incorpora al salario solo para liquidar prestaciones sociales (Ley 1 de 1963, art. 7, según la Corte Suprema de Justicia en la Sentencia 2994 de 1989; la Ley 2466 de 2025 repite esa base para las cesantías). La misma sentencia dice que esa regla es limitativa, por eso no se suma a las vacaciones ni a la indemnización.",
        "Días: cada mes cuenta como 30 días y el año como 360, contando el primer y el último día. Es el criterio que recogen el Ministerio del Trabajo y las altas cortes según Función Pública (Concepto 328041 de 2021); la ley no fija un método único, así que tu empleador puede llegar a una cifra que difiera en algunos pesos."
      ]
    },
    {
      heading: "Indemnización por despido sin justa causa",
      paragraphs: [
        "Si el empleador termina el contrato sin una justa causa comprobada, además de la liquidación debe una indemnización (CST art. 64). Su valor depende del tipo de contrato, y se calcula con el salario sin auxilio de transporte:",
        "Término fijo: los salarios del tiempo que faltaba para cumplir el plazo pactado. Escribe la fecha de terminación que dice tu contrato y la calculadora cuenta los días que faltaban.",
        "Obra o labor: los salarios del tiempo que faltaba para terminar la obra, nunca menos de 15 días de salario. Como solo tú y el empleador saben cuánto faltaba, la calculadora te pide ese número de días.",
        "Término indefinido, si ganas menos de 10 salarios mínimos: 30 días de salario si llevabas hasta un año, y 20 días más por cada año siguiente, en proporción por la fracción de año.",
        "Término indefinido, si ganas 10 salarios mínimos o más: 20 días de salario si llevabas hasta un año, y 15 días más por cada año siguiente, también en proporción.",
        "Si renuncias, si te despiden con justa causa o si el contrato a término fijo termina porque se cumplió el plazo, no hay indemnización, pero sí liquidación. La Ley 2466 de 2025 (art. 5) dice que en un contrato indefinido debes avisar tu renuncia con 30 días, salvo que renuncies por una causa imputable al empleador; en ese caso puedes reclamar la indemnización.",
        "Quienes ya tenían 10 años o más con el mismo empleador cuando entró en vigencia la Ley 789 de 2002 conservan la tabla de la Ley 50 de 1990 (parágrafo transitorio del art. 64). Por eso, si tu contrato empezó antes de 1993, la calculadora no estima la indemnización."
      ]
    },
    {
      heading: "Si tienes salario integral",
      paragraphs: [
        `El salario integral no puede ser menor a 10 salarios mínimos más un factor prestacional de al menos 30 %, es decir ${P(LABOR_VALUES.integralMinWages * SMMLV)} en 2026 y ${P(LABOR_VALUES.integralMinWages * SMMLV_2027)} en 2027 (CST art. 132). Ese factor ya compensa la prima, las cesantías y sus intereses, así que la liquidación solo trae las vacaciones no disfrutadas y, si hubo despido sin justa causa, la indemnización.`
      ]
    },
    {
      heading: "Ejemplo resuelto",
      paragraphs: liquidationExampleParagraphs()
    },
    {
      heading: "Lo que la calculadora supone y no cubre",
      paragraphs: [
        "Supone un salario fijo y jornada completa. Si recibes comisiones, horas extra o recargos frecuentes, la base de la prima y las cesantías se calcula de otra forma y el resultado puede cambiar.",
        "No suma el salario de los días trabajados que aún no te han pagado, ni descuentos como préstamos o anticipos. Agrégalos tú al revisar la liquidación.",
        "No calcula la indemnización por mora del art. 65 del CST, que aplica cuando el empleador no paga a tiempo los salarios y prestaciones al terminar el contrato.",
        "La reforma laboral (Ley 2466 de 2025) no modificó ni derogó de forma expresa los artículos del Código que usa esta calculadora (64, 132, 186, 189, 249 y 306). Sí confirmó que en los contratos a término fijo y por obra o labor se pagan vacaciones y prestaciones en proporción al tiempo trabajado, cualquiera que sea (art. 6)."
      ]
    },
    sourcesSection([
      "minimumWage",
      "minimumWageTransitory",
      "transportAllowance",
      "minimumWage2027",
      "transportAllowance2027",
      "laborCode",
      "severanceInterest",
      "proportionalVacation",
      "laborReform",
      "transportInPrestaciones",
      "days360"
    ])
  ],
  sources: [
    "minimumWage",
    "minimumWageTransitory",
    "transportAllowance",
    "minimumWage2027",
    "transportAllowance2027",
    "laborCode",
    "severanceInterest",
    "proportionalVacation",
    "laborReform",
    "transportInPrestaciones",
    "days360"
  ],
  directAnswer: {
    question: "¿Cómo calcular la liquidación en Colombia?",
    answer:
      "La liquidación en Colombia reúne el salario pendiente, la prima proporcional, las cesantías del año, los intereses de esas cesantías y las vacaciones no disfrutadas. Si te despidieron sin justa causa, también entra la indemnización del artículo 64 del Código Sustantivo del Trabajo. Esta página muestra la fórmula y un ejemplo calculado con los valores oficiales del año.",
    facts: [
      { label: `Salario mínimo ${LABOR_VALUES_YEAR}`, value: P(SMMLV) },
      { label: "Salario mínimo 2027", value: P(SMMLV_2027) },
      { label: `Auxilio de transporte ${LABOR_VALUES_YEAR}`, value: P(AUX) },
      { label: "Auxilio de transporte 2027", value: P(AUX_2027) },
      { label: "Intereses sobre cesantías", value: "12 % anual" }
    ]
  },
  faqs: [
    {
      question: "¿Esta es la calculadora de liquidación del Ministerio del Trabajo?",
      answer:
        "No. Es una calculadora independiente de BuscoTrabajo. Aplica las normas laborales colombianas citadas en esta página, con enlace a cada fuente oficial, para que puedas comprobar el resultado. Es una estimación, no un cálculo oficial."
    },
    {
      question: "¿Qué incluye la liquidación de un contrato de trabajo en Colombia?",
      answer:
        "Incluye el salario pendiente, la prima de servicios proporcional, las cesantías del año no consignadas, los intereses sobre cesantías al 12 % anual y las vacaciones no disfrutadas. Si hubo despido sin justa causa, suma la indemnización del artículo 64 del CST."
    },
    {
      question: "¿El auxilio de transporte se incluye en las vacaciones y en la indemnización?",
      answer:
        "No. El auxilio de transporte solo se suma a la base de prima de servicios, cesantías e intereses sobre cesantías para quienes ganan hasta dos salarios mínimos (Ley 1 de 1963, art. 7)."
    },
    {
      question: "¿Los contratos a término fijo y por obra tienen derecho a liquidación completa?",
      answer:
        "Sí. Todos los trabajadores con contrato laboral tienen derecho a prestaciones y vacaciones proporcionales al tiempo trabajado, cualquiera que sea la duración (Ley 2466 de 2025, art. 6)."
    }
  ],
  guideTags: ["prestaciones", "contratos"]
};

export const NET_SALARY_TOOL: ToolPage = {
  slug: "calculadora-salario-neto",
  path: `${TOOLS_BASE_PATH}/calculadora-salario-neto`,
  title: "Calculadora de salario neto 2027 en Colombia | BuscoTrabajo",
  description:
    "Calcula cuánto te llega al mes después de salud y pensión, con el salario mínimo y el auxilio de transporte de 2027 o de 2026. Tabla por sueldo y fórmula.",
  heading: "Calculadora de salario neto 2027 y 2026",
  name: "Calculadora de salario neto",
  summary:
    "Cuánto te queda al mes después de los aportes a salud, pensión y fondo de solidaridad pensional, con el auxilio de transporte si te corresponde.",
  ctaLabel: "Abrir la calculadora →",
  introduction: [
    "Escribe tu salario mensual y la calculadora resta los aportes que la ley pone a cargo del trabajador: salud, pensión y, si ganas 4 salarios mínimos o más, el fondo de solidaridad pensional. Si ganas hasta dos salarios mínimos, suma el auxilio de transporte.",
    TOOLS_PRIVACY_NOTE,
    TOOLS_DISCLAIMER
  ],
  sections: [
    netTable2027(),
    netTable2026(),
    VALUES_SECTION,
    {
      heading: "Cómo se calcula",
      paragraphs: [
        `Base de cotización: tu salario mensual, nunca menos de un salario mínimo. Si tienes salario integral, la base es el 70 % del salario (Ley 797 de 2003, art. 5). La salud usa la misma base que la pensión (Ley 100 de 1993, art. 204, parágrafo 1).`,
        "Salud: 4 % de la base. La cotización total es 12,5 %: 8,5 % la paga el empleador y 4 % el trabajador (Ley 1122 de 2007, art. 10).",
        "Pensión: 4 % de la base. La cotización total es 16 % desde 2008 (Decreto 4982 de 2007) y el trabajador paga el 25 % de ella (Ley 797 de 2003, art. 7).",
        "Auxilio de transporte: si ganas hasta dos salarios mínimos y no haces teletrabajo, se suma al neto. No hace parte de la base de cotización: no es salario, y la ley solo lo incorpora para liquidar prestaciones sociales (Corte Suprema de Justicia, Sentencia 2994 de 1989)."
      ]
    },
    {
      heading: "Fondo de solidaridad pensional",
      paragraphs: [
        "Quien tiene una base de cotización de 4 salarios mínimos o más aporta 1 % adicional al fondo de solidaridad pensional. Desde 16 salarios mínimos se suma otro aporte, para la subcuenta de subsistencia (Ley 797 de 2003, arts. 7 y 8):",
        "De 16 a 17 salarios mínimos: 0,2 % adicional (1,2 % en total). De 17 a 18: 0,4 % (1,4 %). De 18 a 19: 0,6 % (1,6 %). De 19 a 20: 0,8 % (1,8 %). Más de 20: 1 % (2 %).",
        "Cómo leemos los bordes: cada tramo incluye su límite inferior, así que con exactamente 4 salarios mínimos ya aportas el 1 %, y con exactamente 16 pasas al 1,2 %. Con exactamente 20 sigues en el 1,8 %, porque la ley reserva el 2 % para las bases «superiores a 20»."
      ]
    },
    {
      heading: "Hasta qué salario sirve",
      paragraphs: [
        `Para 2027 la calculadora llega hasta 3 salarios mínimos (${P(NET_2027_LIMIT)}), porque lo que pagarás de salud por encima de ese punto depende de la reforma tributaria. Para 2026 llega hasta una base de cotización de 20 salarios mínimos (${P(LABOR_VALUES.netSalaryMaxBaseWages * SMMLV)}). La pensión tiene un tope de 25 salarios mínimos (Ley 797 de 2003, art. 5), pero la Ley 100 permite limitar la base de salud a 20 (art. 204, parágrafo 3). Como no pudimos confirmar qué tope aplica hoy a la salud por encima de 20, la calculadora no da una cifra en ese rango en lugar de adivinarla.`
      ]
    },
    {
      heading: "Por qué no calculamos la retención en la fuente",
      paragraphs: [
        "La retención en la fuente sobre salarios depende de la depuración de cada persona: dependientes, intereses de vivienda, medicina prepagada, aportes voluntarios y rentas exentas con topes en UVT (Estatuto Tributario, art. 383). Con solo el salario no se puede calcular bien, y no hemos verificado el procedimiento completo en la fuente oficial.",
        "Por eso el neto que ves es antes de retención. Si tu salario es alto, tu empleador puede descontarte además una retención; pídele el cálculo o revisa el certificado de ingresos y retenciones."
      ]
    },
    {
      heading: "Ejemplos resueltos",
      paragraphs: netExampleParagraphs()
    },
    {
      heading: "Lo que la calculadora supone y no cubre",
      paragraphs: [
        "Supone un contrato de trabajo con salario fijo y jornada completa. Si recibes horas extra, recargos o comisiones, esos pagos también cotizan y el descuento crece.",
        "No incluye otros descuentos que puede traer tu desprendible, como préstamos de libranza, aportes voluntarios a pensión, cuotas sindicales o embargos, porque dependen de lo que tú hayas autorizado o de una orden judicial.",
        "No sirve para trabajadores independientes ni contratos de prestación de servicios, que cotizan con otras reglas.",
        `Usa las reglas vigentes de la Ley 100 de 1993 y la Ley 797 de 2003. Si una reforma cambia los porcentajes, actualizaremos la calculadora después de leer la norma oficial.`
      ],
      links: [
        {
          label: "Compara tu salario neto de 2026 y 2027 con la reforma tributaria",
          href: TAX_REFORM_TOOL.path
        }
      ]
    },
    sourcesSection([
      "minimumWage",
      "minimumWageTransitory",
      "transportAllowance",
      "minimumWage2027",
      "transportAllowance2027",
      "health",
      "healthBase",
      "pensionRate",
      "pension",
      "transportInPrestaciones"
    ])
  ],
  sources: [
    "minimumWage",
    "minimumWageTransitory",
    "transportAllowance",
    "minimumWage2027",
    "transportAllowance2027",
    "health",
    "healthBase",
    "pensionRate",
    "pension",
    "transportInPrestaciones"
  ],
  directAnswer: {
    question: "¿Cómo calcular el salario neto en Colombia?",
    answer:
      "El salario neto en Colombia es lo que queda después de restar los aportes del trabajador a salud y a pensión. Quien cotiza desde cuatro salarios mínimos también aporta al fondo de solidaridad pensional. Si el salario no supera dos mínimos y no hay teletrabajo, se suma el auxilio de transporte. Esta calculadora no resta la retención en la fuente.",
    facts: [
      { label: `Salario mínimo ${LABOR_VALUES_YEAR}`, value: P(SMMLV) },
      { label: "Salario mínimo 2027", value: P(SMMLV_2027) },
      { label: `Auxilio de transporte ${LABOR_VALUES_YEAR}`, value: P(AUX) },
      { label: "Auxilio de transporte 2027", value: P(AUX_2027) },
      { label: "Aporte del trabajador a salud", value: "4 %" },
      { label: "Aporte del trabajador a pensión", value: "4 %" }
    ]
  },
  faqs: [
    {
      question: "¿Cuánto le descuentan al trabajador de salud y pensión en Colombia?",
      answer:
        "Al trabajador con contrato laboral le descuentan 4 % para salud y 4 % para pensión sobre su ingreso base de cotización. Quienes cotizan sobre 4 salarios mínimos o más aportan además entre 1 % y 2 % al fondo de solidaridad pensional."
    },
    {
      question: "¿El auxilio de transporte tiene descuentos de salud y pensión?",
      answer:
        "No. El auxilio de transporte no constituye salario para cotizar a seguridad social, por lo que no se incluye en el ingreso base de cotización de salud ni pensión."
    },
    {
      question: "¿Cómo se calculan los aportes con salario integral?",
      answer:
        "Quienes devengan salario integral (al menos 13 salarios mínimos) cotizan a salud, pensión y fondo de solidaridad pensional sobre el 70 % de su salario mensual (Ley 797 de 2003, art. 5)."
    }
  ],
  guideTags: ["prestaciones", "contratos"]
};

export const PRIMA_TOOL: ToolPage = {
  slug: "calculadora-prima-de-servicios",
  path: `${TOOLS_BASE_PATH}/calculadora-prima-de-servicios`,
  title: "Calculadora de prima de servicios 2027 | BuscoTrabajo",
  description:
    "Calcula gratis tu prima de servicios en Colombia con los valores de 2027 o 2026: tabla por sueldo, auxilio de transporte y días trabajados en el semestre.",
  heading: "Calculadora de prima de servicios 2027 y 2026",
  name: "Calculadora de prima de servicios",
  summary:
    "Calcula cuánto te corresponde de prima legal en junio o diciembre según tu salario, el auxilio de transporte y los días del semestre.",
  ctaLabel: "Calcular mi prima →",
  introduction: [
    "Escribe tu salario mensual, indica si recibes auxilio de transporte y anota cuántos días trabajaste en el semestre (hasta 180 días). La calculadora estima tu prima de servicios con la fórmula exacta del artículo 306 del Código Sustantivo del Trabajo y muestra la operación paso a paso.",
    TOOLS_PRIVACY_NOTE,
    TOOLS_DISCLAIMER
  ],
  sections: [
    primaTable2027(),
    VALUES_SECTION,
    {
      heading: "Fórmula oficial de la prima de servicios en Colombia",
      paragraphs: [
        "El artículo 306 del Código Sustantivo del Trabajo establece que el empleador está obligado a pagar al trabajador una prestación social llamada prima de servicios, equivalente a 30 días de salario por año trabajado. Se reconoce en dos pagos semestrales: medio salario a más tardar el 30 de junio y medio salario dentro de los primeros veinte días de diciembre.",
        "La fórmula proporcional que aplica cuando trabajaste un semestre completo o una fracción es: (salario mensual + auxilio de transporte) × días trabajados en el semestre ÷ 360. Como un semestre comercial tiene 6 meses de 30 días (180 días), trabajar el semestre completo da exactamente la mitad de la base salarial (180 ÷ 360 = 0,5).",
        "Para calcular los días del semestre se cuentan meses de 30 días y años de 360 días, incluyendo tanto el día de inicio como el último día del periodo, siguiendo el criterio administrativo recogido en el Concepto 328041 de 2021 de Función Pública."
      ]
    },
    {
      heading: "Quién tiene derecho, fechas límite y auxilio de transporte",
      paragraphs: [
        "Tienen derecho a la prima de servicios todos los trabajadores dependientes vinculados mediante contrato de trabajo a término indefinido, término fijo, obra o labor, medio tiempo o trabajo doméstico, sin importar si trabajaron todo el semestre o solo unos días (CST art. 306 y Ley 2466 de 2025, art. 6).",
        `El auxilio de transporte (${P(AUX_2027)} en 2027 y ${P(AUX)} en 2026) se suma a la base de liquidación de la prima únicamente cuando el salario mensual ordinario no supera dos salarios mínimos (${P(2 * SMMLV_2027)} en 2027 y ${P(2 * SMMLV)} en 2026), conforme a los decretos de cada año y la Sentencia 2994 de 1989 de la Corte Suprema de Justicia.`,
        "Quienes reciben pagos variables frecuentes, como comisiones, recargos nocturnos, dominicales, festivos o horas extra habituales, deben promediar lo devengado en el respectivo semestre para fijar la base real de la prima. Los contratistas por prestación de servicios independientes y quienes ganan salario integral no reciben prima adicional.",
        `Si tienes salario integral (mínimo ${P(LABOR_VALUES.integralMinWages * SMMLV_2027)} en 2027), el factor prestacional de al menos el 30 % ya remunera mensualmente prestaciones como la prima y las cesantías según el artículo 132 del CST.`
      ]
    },
    {
      heading: "Ejemplos resueltos",
      paragraphs: primaExampleParagraphs()
    },
    {
      heading: "Lo que la calculadora supone y no cubre",
      paragraphs: [
        "La herramienta calcula la prima sobre salario fijo ordinario dentro del semestre calendario vigente. Si cambiaste de salario durante el semestre o recibiste comisiones variables, el promedio semestral puede arrojar una base distinta.",
        "Tampoco incluye sanciones moratorias si el empleador incumple las fechas límite del 30 de junio o del 20 de diciembre. Ante un retraso o diferencia, solicita el desprendible detallado por escrito o acude al Ministerio del Trabajo.",
        "La reforma laboral (Ley 2466 de 2025) mantuvo sin cambios la fórmula del artículo 306 del CST y ratificó la proporcionalidad total de las prestaciones desde el primer día trabajado en contratos a término fijo y por obra o labor (art. 6)."
      ]
    },
    sourcesSection([
      "minimumWage",
      "minimumWageTransitory",
      "transportAllowance",
      "minimumWage2027",
      "transportAllowance2027",
      "laborCode",
      "laborReform",
      "transportInPrestaciones",
      "days360"
    ])
  ],
  directAnswer: {
    question: "¿Cómo calcular la prima de servicios en Colombia?",
    answer:
      "La prima de servicios en Colombia equivale a treinta días de salario por año, pagados en dos mitades: una a más tardar el último día de junio y la otra en los primeros veinte días de diciembre. Si trabajaste una parte del semestre, se paga en proporción a los días. La fórmula está en el artículo 306.",
    facts: [
      { label: `Salario mínimo ${LABOR_VALUES_YEAR}`, value: P(SMMLV) },
      { label: "Salario mínimo 2027", value: P(SMMLV_2027) },
      { label: `Auxilio de transporte ${LABOR_VALUES_YEAR}`, value: P(AUX) },
      { label: "Auxilio de transporte 2027", value: P(AUX_2027) },
      { label: "Tope para sumar el auxilio", value: P(2 * SMMLV) }
    ]
  },
  faqs: [
    {
      question: "¿Cuál es la fecha límite para pagar la prima de junio y de diciembre en Colombia?",
      answer:
        "Por ley, la primera mitad de la prima se paga a más tardar el 30 de junio y la segunda mitad dentro de los primeros veinte días del mes de diciembre (CST art. 306)."
    },
    {
      question: "¿Cómo se calcula la prima si trabajé menos de seis meses?",
      answer:
        "Se multiplica tu base salarial (salario más auxilio de transporte si aplica) por los días trabajados en el semestre y se divide entre 360. Tienes derecho desde el primer día laborado."
    },
    {
      question: "¿A la prima de servicios se le descuenta salud o pensión?",
      answer:
        "No. La prima de servicios es una prestación social, no constituye salario para cotizar a seguridad social y se paga sin descuentos de salud ni pensión."
    }
  ],
  sources: [
    "minimumWage",
    "minimumWageTransitory",
    "transportAllowance",
    "minimumWage2027",
    "transportAllowance2027",
    "laborCode",
    "laborReform",
    "transportInPrestaciones",
    "days360"
  ],
  guideTags: ["prestaciones", "contratos"]
};

export const HOLIDAYS_2027_TOOL: ToolPage = {
  slug: "festivos-colombia-2027",
  path: `${TOOLS_BASE_PATH}/festivos-colombia-2027`,
  title: "Festivos Colombia 2027: calendario oficial | BuscoTrabajo",
  description:
    "Calendario oficial de los 19 festivos en Colombia 2027: puentes festivos, Ley Emiliani, nuevo festivo del 9 de julio (Ley 2578 de 2026) y recargos.",
  heading: "Festivos en Colombia 2027: calendario oficial y puentes",
  name: "Festivos Colombia 2027",
  summary:
    "Lista oficial de los 19 días festivos de 2027 en Colombia, sus puentes de lunes, la nueva Ley 2578 de 2026 y cómo se pagan si trabajas.",
  ctaLabel: "Ver calendario 2027 →",
  applicationCategory: "UtilityApplication",
  introduction: [
    "Consulta todos los días festivos oficiales en Colombia para 2027 con filtro por mes, filtro de puentes festivos y contador hasta el próximo descanso. Incluye el nuevo festivo nacional creado por el artículo 6 de la Ley 2578 de 2026.",
    TOOLS_PRIVACY_NOTE,
    TOOLS_DISCLAIMER
  ],
  sections: [
    {
      heading: "Lista completa de los 19 festivos oficiales de Colombia en 2027",
      paragraphs: holidaysListParagraphs()
    },
    {
      heading: "Qué cambia en 2027 con la Ley 2578 de 2026 y la Ley Emiliani",
      paragraphs: [
        "Durante décadas Colombia contó con 18 días festivos nacionales bajo la Ley 51 de 1983 (conocida como Ley Emiliani). El 1 de junio de 2026 se promulgó la Ley 2578 de 2026, cuyo artículo 6 declaró el 9 de julio de cada año como nuevo día festivo nacional de descanso remunerado en homenaje a Nuestra Señora del Rosario de Chiquinquirá.",
        "La misma Ley 2578 de 2026 dispone expresamente que a esa fecha se le aplican las reglas de traslado de la Ley 51 de 1983. Como el 9 de julio de 2027 cae viernes, el descanso remunerado obligatorio se traslada al lunes siguiente, 12 de julio de 2027, formando el segundo puente festivo consecutivo de julio después del 5 de julio (San Pedro y San Pablo).",
        "En contraste, los festivos patrióticos y fechas fijas de la Ley 51 de 1983 (1 de enero, 1 de mayo, 20 de julio, 7 de agosto, 8 de diciembre y 25 de diciembre), junto con el Jueves y Viernes Santo (25 y 26 de marzo en 2027), nunca se trasladan al lunes. Por eso, el 1 de mayo (sábado), 7 de agosto (sábado) y 25 de diciembre (sábado) se conmemoran exactamente en sábado."
      ]
    },
    {
      heading: "Cómo se pagan los días festivos trabajados en Colombia",
      paragraphs: [
        "Todo trabajador dependiente tiene derecho a descanso remunerado en los 19 festivos oficiales de 2027 (Ley 51 de 1983, art. 1 y 2). Si por la naturaleza de tu cargo trabajas en un día festivo —frecuente en comercio, logística, salud, gastronomía o empleos de fines de semana—, la ley exige un recargo adicional sobre la hora ordinaria.",
        "El artículo 179 del Código Sustantivo del Trabajo regula la remuneración del trabajo en domingo o festivo, modificado de manera progresiva por la reforma laboral (Ley 2466 de 2025) para elevar gradualmente el recargo dominical y festivo desde el 75 % tradicional hacia el 100 % entre 2025 y 2027, además del descanso compensatorio cuando el trabajo sea habitual.",
        "Si estás buscando empleo con horarios flexibles o trabajo adicional en temporadas de alta demanda, explora nuestras vacantes activas por modalidad, jornada y ciudad:"
      ],
      links: [
        {
          label: "Ofertas de trabajo los fines de semana en Colombia",
          href: "/empleos/fines-de-semana"
        },
        { label: "Ofertas de trabajo por temporada en Colombia", href: "/empleos/temporada" },
        { label: "Todas las ofertas de empleo activas en Colombia", href: "/empleos" },
        {
          label: "Calculadora de prima de servicios",
          href: "/herramientas/calculadora-prima-de-servicios"
        },
        {
          label: "Calculadora de liquidación laboral",
          href: "/herramientas/calculadora-de-liquidacion"
        }
      ]
    },
    sourcesSection(["holidaysEmiliani", "holidaysChiquinquira", "laborCode", "laborReform"])
  ],
  directAnswer: {
    question: "¿Cuántos festivos tiene Colombia en 2027?",
    answer: `Colombia tiene ${COLOMBIA_HOLIDAYS_2027.length} días festivos oficiales en 2027, contando el 9 de julio que creó la Ley 2578 de 2026 además de los de la Ley 51 de 1983. Si la fecha cae entre semana, la Ley Emiliani traslada varios al lunes. Quien trabaja un festivo tiene un recargo legal sobre la hora ordinaria.`,
    facts: [
      { label: "Festivos oficiales en 2027", value: String(COLOMBIA_HOLIDAYS_2027.length) },
      {
        label: "De ellos, trasladados a lunes",
        value: String(COLOMBIA_HOLIDAYS_2027.filter((item) => item.isMondayBridge).length)
      }
    ]
  },
  faqs: [
    {
      question: "¿Cuántos días festivos tiene Colombia en 2027?",
      answer:
        "Colombia tiene 19 días festivos oficiales en 2027: 18 regulados por la Ley 51 de 1983 más el festivo del 9 de julio creado por la Ley 2578 de 2026, que en 2027 se traslada al lunes 12 de julio."
    },
    {
      question: "¿Cuántos puentes festivos habrá en Colombia en 2027?",
      answer:
        "Habrá 11 lunes festivos (puentes) en 2027: 11 de enero, 22 de marzo, 10 de mayo, 31 de mayo, 7 de junio, 5 de julio, 12 de julio, 16 de agosto, 18 de octubre, 1 de noviembre y 15 de noviembre, además de Semana Santa (25 y 26 de marzo)."
    },
    {
      question: "¿Se pagan más los festivos trabajados en Colombia?",
      answer:
        "Sí. El trabajo en día festivo otorga un recargo legal sobre el valor de la hora ordinaria conforme al artículo 179 del CST y los incrementos graduales introducidos por la Ley 2466 de 2025."
    }
  ],
  sources: ["holidaysEmiliani", "holidaysChiquinquira", "laborCode", "laborReform"],
  guideTags: ["prestaciones", "contratos", "buscar-empleo"]
};

export const TOOL_PAGES: ToolPage[] = [
  MINIMUM_WAGE_TOOL,
  TAX_REFORM_TOOL,
  LIQUIDATION_TOOL,
  NET_SALARY_TOOL,
  PRIMA_TOOL,
  HOLIDAYS_2027_TOOL
];

export const TOOLS_INDEX = {
  path: TOOLS_BASE_PATH,
  title: "Herramientas laborales gratis para Colombia | BuscoTrabajo",
  description:
    "Salario mínimo 2027, calculadoras de salario neto, liquidación, prima y reforma tributaria, y festivos de Colombia 2027. Gratis y con la norma citada.",
  heading: "Herramientas para tu vida laboral",
  introduction: [
    `El salario mínimo de 2027, calculadoras de salario neto, liquidación, prima y reforma tributaria, y los festivos de 2027. Cada herramienta explica la fórmula, cita la norma oficial y funciona sin registro.`,
    TOOLS_PRIVACY_NOTE
  ]
};

export function toolBySlug(slug: string): ToolPage | undefined {
  return TOOL_PAGES.find((tool) => tool.slug === slug);
}

export function toolPublicContent(tool: ToolPage): PublicContent {
  const faqSection: PublicContent["sections"][number] = {
    heading: "Preguntas frecuentes",
    paragraphs: tool.faqs.map((item) => `${item.question} ${item.answer}`)
  };
  const sections = [...tool.sections];
  const insertAt = Math.max(0, sections.length - 1);
  sections.splice(insertAt, 0, faqSection);
  return {
    pathname: tool.path,
    title: tool.title,
    description: tool.description,
    heading: tool.heading,
    introduction: tool.introduction,
    sections
  };
}

export function toolsIndexPublicContent(): PublicContent {
  return {
    pathname: TOOLS_INDEX.path,
    title: TOOLS_INDEX.title,
    description: TOOLS_INDEX.description,
    heading: TOOLS_INDEX.heading,
    introduction: TOOLS_INDEX.introduction,
    sections: TOOL_PAGES.map((tool) => ({
      heading: tool.name,
      paragraphs: [tool.summary],
      links: [{ label: `Abrir: ${tool.name}`, href: tool.path }]
    }))
  };
}

// --- Structured data --------------------------------------------------------

function publisher(origin: string) {
  return { "@type": "Organization", name: "BuscoTrabajo", url: origin };
}

/** WebApplication JSON-LD. No ratings or reviews: we have none to report. */
export function toolJsonLd(tool: ToolPage, origin: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "WebApplication",
    name: tool.name,
    url: `${origin}${tool.path}`,
    description: tool.description,
    applicationCategory: tool.applicationCategory ?? "FinanceApplication",
    operatingSystem: "Cualquiera (se usa en el navegador)",
    browserRequirements: "Requiere JavaScript",
    inLanguage: "es-CO",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "COP" },
    publisher: publisher(origin),
    citation: tool.sources.map((key) => LABOR_SOURCES[key].url)
  };
}

/** Every question/answer that is visible: the direct answer, then the FAQ list. */
export function toolVisibleFaqs(tool: ToolPage): ToolFaq[] {
  return [{ question: tool.directAnswer.question, answer: tool.directAnswer.answer }, ...tool.faqs];
}

/** FAQPage JSON-LD built strictly from the visible FAQ items of each tool. */
export function toolFaqJsonLd(tool: ToolPage): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: toolVisibleFaqs(tool).map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: item.answer
      }
    }))
  };
}

export function toolsBreadcrumbJsonLd(
  tool: ToolPage | null,
  origin: string
): Record<string, unknown> {
  const items = [
    { "@type": "ListItem", position: 1, name: "Inicio", item: `${origin}/` },
    { "@type": "ListItem", position: 2, name: "Herramientas", item: `${origin}${TOOLS_BASE_PATH}` }
  ];
  if (tool)
    items.push({
      "@type": "ListItem",
      position: 3,
      name: tool.name,
      item: `${origin}${tool.path}`
    });
  return { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: items };
}

export function toolsItemListJsonLd(origin: string): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: TOOLS_INDEX.heading,
    itemListElement: TOOL_PAGES.map((tool, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: tool.name,
      url: `${origin}${tool.path}`
    }))
  };
}

/** Link to a calculator shown at the end of a guide (render code, not the signed prose). */
export const GUIDE_TOOL_LINKS: Record<string, ToolSlug[]> = {
  "descuentos-de-nomina": [
    "calculadora-salario-neto",
    "salario-minimo-2027",
    "reforma-tributaria-2027"
  ],
  "horas-extra-y-recargos": ["salario-minimo-2027", "festivos-colombia-2027"],
  cesantias: ["calculadora-de-liquidacion", "salario-minimo-2027"],
  "despido-sin-justa-causa": ["calculadora-de-liquidacion"],
  "como-renunciar-a-un-trabajo": ["calculadora-de-liquidacion"],
  "periodo-de-prueba": ["calculadora-de-liquidacion"],
  "contrato-de-aprendizaje-sena": ["salario-minimo-2027"],
  "trabajo-sin-experiencia": ["salario-minimo-2027", "calculadora-salario-neto"],
  "trabajar-en-colombia-siendo-venezolano": ["salario-minimo-2027", "calculadora-salario-neto"],
  "auxiliar-administrativo": ["calculadora-salario-neto", "salario-minimo-2027"],
  "auxiliar-de-enfermeria": ["calculadora-salario-neto", "salario-minimo-2027"],
  "tipos-de-contrato-de-trabajo": ["reforma-tributaria-2027", "calculadora-salario-neto"],
  "liquidacion-del-contrato": ["calculadora-de-liquidacion", "calculadora-salario-neto"],
  "prestaciones-sociales": [
    "calculadora-de-liquidacion",
    "calculadora-salario-neto",
    "calculadora-prima-de-servicios"
  ],
  "trabajo-de-temporada": ["festivos-colombia-2027", "calculadora-prima-de-servicios"],
  "medio-tiempo-fines-de-semana-por-dias": ["festivos-colombia-2027", "calculadora-salario-neto"]
};

export function toolLinksForGuide(
  slug: string
): Array<{ name: string; path: string; summary: string }> {
  return (GUIDE_TOOL_LINKS[slug] ?? [])
    .map((toolSlug) => toolBySlug(toolSlug)!)
    .map((tool) => ({ name: tool.name, path: tool.path, summary: tool.summary }));
}
