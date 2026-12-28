// Copy of /herramientas/reforma-tributaria-2027. Same rule as the rest of
// tools-content.ts: the server puts this text in the raw HTML, React renders
// the same strings, and every amount comes from the calculator.

import type { PublicContent } from "./agent-readiness.js";
import { LABOR_SOURCES, formatPesos, type LaborSourceKey } from "./labor-values.js";
import { compareReform, incomeTaxStartsAt, type ReformComparison, type WorkerType } from "./tax-reform-calculator.js";
import { REFORM_STATUS, RULES_2026, RULES_2027, type RateBracket } from "./tax-reform-values.js";
import type { ToolPage } from "./tools-content.js";

const P = formatPesos;
const PATH = "/herramientas/reforma-tributaria-2027";
const wages = (count: number) => P(count * RULES_2027.minimumWage);

export function formatRate(rate: number): string {
  return `${(rate * 100).toLocaleString("es-CO", { maximumFractionDigits: 1 })} %`;
}

export function formatChange(value: number): string {
  if (value === 0) return "Sin cambio";
  return `${value < 0 ? "−" : "+"}${P(Math.abs(value))}`;
}

function compare(pay: number, type: WorkerType): ReformComparison {
  const result = compareReform(pay, type);
  if ("error" in result) throw new Error(`reform example failed: ${result.error}`);
  return result;
}

const EXAMPLE_PAYS = [2_000_000, 3_000_000, 4_000_000, 5_000_000, 6_000_000, 8_000_000, 10_000_000, 15_000_000, 20_000_000];
export const REFORM_DEFAULT_PAY = 6_000_000;

const START_2026 = incomeTaxStartsAt("empleado", RULES_2026);
const START_2027 = incomeTaxStartsAt("empleado", RULES_2027);
const mid = compare(REFORM_DEFAULT_PAY, "empleado");
const small = compare(3_000_000, "empleado");
const fees = compare(8_000_000, "independiente");

function healthRows(brackets: readonly RateBracket[], independent: readonly RateBracket[]): string[][] {
  const label = (from: number, to: number) =>
    from === 0 ? `Hasta ${wages(to)}` : Number.isFinite(to) ? `Más de ${wages(from)} y hasta ${wages(to)}` : `Más de ${wages(from)}`;
  return brackets.map((item, index) => {
    const from = index === 0 ? 0 : brackets[index - 1]!.upTo;
    const other = independent.find((candidate) => item.upTo <= candidate.upTo)!;
    return [label(from, item.upTo), formatRate(item.rate), formatRate(other.rate)];
  });
}

const SOURCE_KEYS: LaborSourceKey[] = [
  "reformText", "reformApproval", "uvt2026", "uvt2027Draft", "minimumWage", "minimumWage2027", "incomeTaxTable", "taxCode",
  "health", "pensionRate", "pension", "contributionCap", "independentBase", "pensionReform", "pensionReformDate", "laborCode", "constitution338"
];

const HOW_HEADING = "Cómo se calcula";
const LIMITS_HEADING = "Qué no incluye";
const SOURCES_HEADING = "Fuentes";

const sections: PublicContent["sections"] = [
  {
    heading: "Cuánto cambiaría tu sueldo, según lo que ganas",
    paragraphs: [
      `Con un sueldo de ${P(3_000_000)} no habría cambio: recibirías ${P(small.reform.net)} al mes en los dos años. Con ${P(REFORM_DEFAULT_PAY)} pasarías de ${P(mid.current.net)} a ${P(mid.reform.net)}, es decir, ${P(-mid.monthlyChange)} menos cada mes.`
    ],
    table: {
      headers: ["Sueldo mensual", "Te queda en 2026", "Te quedaría en 2027", "Cambio al mes"],
      rows: EXAMPLE_PAYS.map((pay) => {
        const row = compare(pay, "empleado");
        return [P(pay), P(row.current.net), P(row.reform.net), formatChange(row.monthlyChange)];
      })
    }
  },
  {
    heading: "Qué cambia en 2027",
    paragraphs: [
      `Tres cosas mueven tu sueldo: el aporte a salud sube desde 3 salarios mínimos, el impuesto de renta empieza antes y el fondo de solidaridad pensional cuesta más desde 4 salarios mínimos. Este último viene de la reforma pensional, no de la tributaria, y rige desde el 1 de abril de 2027.`
    ],
    table: {
      headers: ["Concepto", "2026", "2027 (proyectado)"],
      rows: [
        ["Salud, empleados", "4 %", "4 % a 6,5 %"],
        ["Salud, independientes", "12,5 %", "12,5 % a 14 %"],
        ["Pensión, empleados", "4 %", "4 %"],
        ["Fondo de solidaridad", "1 % a 2 %", "1,5 % a 3 % desde abril"],
        ["Renta: base desde la que se paga", "1.090 UVT al año", "720 UVT al año, con una tarifa nueva del 9 %"],
        ["Tope de la renta exenta del 25 %", "790 UVT al año", "630 UVT al año"],
        ["UVT", P(RULES_2026.uvt), P(RULES_2027.uvt)],
        ["Salario mínimo", P(RULES_2026.minimumWage), P(RULES_2027.minimumWage)]
      ]
    }
  },
  {
    heading: "Nuevo aporte a salud en 2027",
    paragraphs: ["El porcentaje se aplica a toda tu base de aportes, no solo a la parte que pasa del límite. Para un empleado la base es el sueldo; para un independiente, el 40 % de sus honorarios."],
    table: { headers: ["Base de aportes al mes", "Empleado", "Independiente"], rows: healthRows(RULES_2027.healthEmployee, RULES_2027.healthIndependent) }
  },
  {
    heading: "¿Ya es ley?",
    paragraphs: [
      REFORM_STATUS.long,
      "Si se publica después del 31 de diciembre de 2026, los cambios en el impuesto de renta no podrían aplicarse a 2027, sino desde 2028: la Constitución (art. 338) no deja cambiar un impuesto anual cuando el año ya empezó.",
      `Tampoco es definitiva la UVT de ${P(RULES_2027.uvt)}, que viene de un proyecto de la DIAN. El salario mínimo de ${P(RULES_2027.minimumWage)} sí es oficial: lo fijó el Decreto 1985 del 23 de diciembre de 2026. Actualizaremos la calculadora cuando salgan las otras normas.`
    ]
  },
  {
    heading: HOW_HEADING,
    paragraphs: [
      "1. Aportes. Un empleado paga salud, 4 % de pensión y, desde 4 salarios mínimos, el fondo de solidaridad. Un independiente paga la salud completa y 16 % de pensión sobre el 40 % de sus honorarios. Con salario integral la base es el 70 % del sueldo. La base va de 1 a 25 salarios mínimos.",
      "2. Renta exenta. A lo que ganas en el año se le restan los aportes, y el 25 % de lo que queda no paga impuesto, hasta el tope anual.",
      "3. Impuesto de renta. El resto se divide por la UVT y se busca en la tabla del artículo 241 del Estatuto Tributario. Cada tarifa se cobra solo sobre la parte que cae en su rango.",
      `4. Lo que te queda. Al sueldo se le restan los aportes y el impuesto del año dividido en 12. Ejemplo de 2027 con ${P(REFORM_DEFAULT_PAY)}: ${P(REFORM_DEFAULT_PAY)} − ${P(mid.reform.health)} de salud − ${P(mid.reform.pension)} de pensión − ${P(mid.reform.monthlyTax)} de renta = ${P(mid.reform.net)}.`,
      "Dividir el impuesto en 12 sirve para comparar; no es un cobro mensual. En la vida real tu empresa te descuenta una parte como retención en la fuente y, al declarar, pagas lo que falte o pides lo que sobre.",
      "Para el fondo de solidaridad usamos la tabla de abril de 2027 en los 12 meses. De enero a marzo el descuento sería menor."
    ],
    table: {
      headers: ["Base anual en UVT (2027)", "Tarifa", "Impuesto en UVT"],
      rows: RULES_2027.incomeTax.map((item, index, all) => {
        const n = (value: number) => value.toLocaleString("es-CO", { useGrouping: true }).replace(/^(\d)(\d{3})$/, "$1.$2");
        const next = all[index + 1];
        const range = index === 0 ? `Hasta ${n(next!.fromUvt)}` : next ? `Más de ${n(item.fromUvt)} y hasta ${n(next.fromUvt)}` : `Más de ${n(item.fromUvt)}`;
        const formula = item.rate === 0 ? "0" : `(base − ${n(item.fromUvt)}) × ${formatRate(item.rate)}${item.baseUvt ? ` + ${n(item.baseUvt)}` : ""}`;
        return [range, formatRate(item.rate), formula];
      })
    }
  },
  {
    heading: LIMITS_HEADING,
    paragraphs: [
      "Supone 12 pagos iguales y ningún otro ingreso. No suma prima, cesantías, bonos ni auxilio de transporte.",
      "No resta dependientes, intereses de vivienda, medicina prepagada ni aportes voluntarios. Si los tienes, tu impuesto puede ser menor.",
      "Para independientes no incluye ARL, IVA, costos ni gastos."
    ]
  },
  {
    heading: SOURCES_HEADING,
    paragraphs: [`Leímos cada tarifa y cada tope en la norma o en el texto publicado, el ${REFORM_STATUS.reviewedOn}. El decreto del salario mínimo de 2027 lo leímos el 24 de diciembre de 2026.`],
    links: SOURCE_KEYS.map((key) => ({ label: LABOR_SOURCES[key].label, href: LABOR_SOURCES[key].url }))
  }
];

export const TAX_REFORM_TOOL: ToolPage = {
  slug: "reforma-tributaria-2027",
  path: PATH,
  title: "Reforma tributaria 2027: calculadora de salario neto",
  description: "Calcula cuánto te quedaría de sueldo en Colombia con la reforma tributaria 2027: salud, pensión e impuesto de renta, comparado con 2026. Gratis.",
  heading: "Reforma tributaria 2027: calcula tu nuevo salario neto",
  name: "Calculadora de la reforma tributaria 2027",
  summary: "Compara lo que te queda de sueldo en 2026 y en 2027 con la reforma: salud, pensión e impuesto de renta, para empleados e independientes.",
  ctaLabel: "Comparar mi sueldo →",
  introduction: [
    "Escribe lo que ganas y mira cuánto te queda hoy y cuánto te quedaría en 2027. Sirve para empleados, independientes y salario integral.",
    "El cálculo ocurre en tu navegador: lo que escribes no se envía a BuscoTrabajo ni a nadie más.",
    "Es una estimación informativa, no una asesoría legal ni tributaria, y no reemplaza a un contador."
  ],
  sections,
  collapsedSections: [HOW_HEADING, LIMITS_HEADING, SOURCES_HEADING],
  directAnswer: {
    question: "¿Cómo cambia el salario neto con la reforma tributaria 2027?",
    answer: "La calculadora compara cuánto te queda del sueldo en Colombia en 2026 y en 2027. Resta salud y pensión y, cuando el ingreso lo alcanza, el impuesto de renta. Sirve para empleados, independientes y salario integral. El resultado es una estimación con las reglas publicadas, no una liquidación de la DIAN ni una asesoría tributaria.",
    facts: [
      { label: "Salario mínimo 2027", value: P(RULES_2027.minimumWage) },
      { label: "Salario mínimo 2026", value: P(RULES_2026.minimumWage) }
    ]
  },
  faqs: [
    {
      question: "¿Desde qué sueldo pagaría impuesto de renta en 2027?",
      answer: `Un empleado sin deducciones ni otros ingresos empezaría a pagar desde unos ${P(START_2027)} al mes. En 2026 ese punto está en unos ${P(START_2026)}.`
    },
    {
      question: "¿Quién pagaría más por salud?",
      answer: `Los empleados con un sueldo de más de 3 salarios mínimos (${wages(3)} con el mínimo de 2027) y los independientes con honorarios de más de ${P((3 * RULES_2027.minimumWage) / 0.4)} al mes.`
    },
    {
      question: "¿La reforma afecta a quien gana el salario mínimo?",
      answer: "No en estos descuentos: seguiría pagando 4 % de salud y 4 % de pensión, y no llegaría a pagar impuesto de renta."
    },
    {
      question: "¿Cómo cambiaría para un independiente?",
      answer: `Con honorarios de ${P(8_000_000)} al mes le quedarían ${P(fees.reform.net)} en vez de ${P(fees.current.net)}, por el impuesto de renta. Desde abril de 2027, además, las empresas que lo contraten descontarían los aportes de sus honorarios y los pagarían por él (art. 161 de la reforma).`
    }
  ],
  sources: SOURCE_KEYS,
  guideTags: ["prestaciones", "contratos"]
};

