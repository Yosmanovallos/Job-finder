// Copy and tables for /herramientas/salario-minimo-2027. Every amount is
// computed from the two official decrees in labor-values.ts, never typed.
// This module is imported by tools-content.ts, so it only takes types from it.

import { computeLiquidation, computeMinimumWagePay, computePrimaServicios, type LiquidationResult } from "./labor-calculators.js";
import { LABOR_SOURCES, LABOR_VALUES, LABOR_VALUES_2027, MONTHLY_HOURS, formatPesos, type LaborSourceKey, type LaborYear } from "./labor-values.js";
import type { ToolPage } from "./tools-content.js";

const P = formatPesos;
const W26 = LABOR_VALUES.minimumWage;
const W27 = LABOR_VALUES_2027.minimumWage;
const T26 = LABOR_VALUES.transportAllowance;
const T27 = LABOR_VALUES_2027.transportAllowance;

function valid<T extends object>(result: T | { error: string }): T {
  if ("error" in result) throw new Error(`minimum wage example failed: ${result.error}`);
  return result as T;
}

const month = (year: LaborYear, transportAllowance = true) => valid(computeMinimumWagePay({ days: 30, transportAllowance, year }));
const M26 = month(2026);
const M27 = month(2027);

const percent = (value: number) => `${(value * 100).toLocaleString("es-CO", { minimumFractionDigits: 1, maximumFractionDigits: 2 })} %`;
const change = (before: number, after: number) => `+${P(after - before)}`;
const compared = (label: string, before: number, after: number) => [label, P(before), P(after), change(before, after)];

const HOUR_27 = W27 / MONTHLY_HOURS;
const hourRow = (label: string, factor: number) => [label, percent(factor).replace(",0 %", " %"), P(HOUR_27 * factor)];

const YEAR_2027: LiquidationResult = valid(
  computeLiquidation({
    salary: W27,
    salaryType: "ordinario",
    transportAllowance: true,
    contractType: "indefinido",
    startDate: "2027-01-01",
    endDate: "2027-12-31",
    termination: "renuncia",
    vacationDaysTaken: 0
  })
);
const yearLine = (key: string) => YEAR_2027.lines.find((item) => item.key === key)!.amount;
const HALF_YEAR_PRIMA = valid(computePrimaServicios({ salary: W27, salaryType: "ordinario", transportAllowance: true, daysWorked: 180, year: 2027 })).amount;

const SOURCES: LaborSourceKey[] = ["minimumWage2027", "transportAllowance2027", "minimumWage", "transportAllowance", "health", "pensionRate", "pension", "hoursAndSurcharges", "laborReform", "laborCode"];

export const MINIMUM_WAGE_TOOL: ToolPage = {
  slug: "salario-minimo-2027",
  path: "/herramientas/salario-minimo-2027",
  title: `Salario mínimo 2027 en Colombia: ${P(W27)}`,
  description: `El salario mínimo 2027 en Colombia es ${P(W27)} y el auxilio de transporte ${P(T27)}. Calcula cuánto te llega, el valor del día, la hora y las extras.`,
  heading: `Salario mínimo 2027 en Colombia: ${P(W27)}`,
  name: "Salario mínimo 2027",
  summary: `Quedó en ${P(W27)} más ${P(T27)} de auxilio de transporte. Mira cuánto te llega, y cuánto valen el día, la hora y las horas extra.`,
  ctaLabel: "Ver el salario mínimo →",
  introduction: [
    `Desde el 1 de enero de 2027 el salario mínimo es ${P(W27)} al mes y el auxilio de transporte es ${P(T27)}: ${P(W27 + T27)} en total. Después de salud y pensión, a quien trabaja el mes completo le llegan ${P(M27.net)}.`,
    "El cálculo ocurre en tu navegador: lo que escribes no se envía a BuscoTrabajo ni a nadie más.",
    "Es una estimación con las reglas generales de la ley, no una asesoría legal."
  ],
  sections: [
    {
      heading: "Salario mínimo 2027 frente a 2026",
      paragraphs: [
        `El salario mínimo sube ${percent(W27 / W26 - 1)} y el auxilio de transporte ${percent(T27 / T26 - 1)}. Sumados, son ${P(W27 + T27 - W26 - T26)} más al mes que en 2026.`
      ],
      table: {
        headers: ["Concepto", "2026", "2027", "Cambio"],
        rows: [
          compared("Salario mínimo mensual", W26, W27),
          compared("Auxilio de transporte", T26, T27),
          compared("Total con auxilio", W26 + T26, W27 + T27),
          compared("Descuento de salud (4 %)", M26.health, M27.health),
          compared("Descuento de pensión (4 %)", M26.pension, M27.pension),
          compared("Lo que te llega", M26.net, M27.net),
          compared("Valor de un día", W26 / 30, W27 / 30)
        ]
      }
    },
    {
      heading: "Quién recibe el auxilio de transporte en 2027",
      paragraphs: [
        `Lo reciben quienes ganan hasta dos salarios mínimos, es decir, hasta ${P(2 * W27)} al mes en 2027. En 2026 ese tope era ${P(2 * W26)}, así que algunas personas que hoy no lo reciben podrían empezar a recibirlo en enero.`,
        `Si haces teletrabajo, la ley cambia este auxilio por uno de conectividad. Si tu empresa te lleva al trabajo en su propio transporte, tampoco te lo paga. Sin auxilio, con el salario mínimo te llegan ${P(month(2027, false).net)}.`,
        "El auxilio no tiene descuentos de salud ni pensión. Sí se suma al salario para calcular la prima, las cesantías y sus intereses."
      ]
    },
    {
      heading: "Valor de la hora y de las horas extra con el mínimo de 2027",
      paragraphs: [
        `Con la jornada máxima de 42 horas a la semana se suelen contar ${MONTHLY_HOURS} horas al mes (42 ÷ 6 × 30). Así, la hora ordinaria vale ${P(W27)} ÷ ${MONTHLY_HOURS} = ${P(HOUR_27)}. La ley no fija ese divisor, y tu empresa puede usar otro según su reglamento.`,
        "La hora extra se paga completa más su porcentaje. El recargo nocturno y el dominical son solo un adicional, porque esa hora ya está dentro de tu salario. La noche va de las 7 p. m. a las 6 a. m."
      ],
      table: {
        headers: ["Tipo de hora", "Porcentaje de la hora", "Valor en 2027"],
        rows: [
          hourRow("Hora ordinaria", 1),
          hourRow("Hora extra de día", 1.25),
          hourRow("Hora extra de noche", 1.75),
          hourRow("Recargo nocturno", 0.35),
          hourRow("Recargo de domingo o festivo, hasta el 30 de junio", 0.9),
          hourRow("Recargo de domingo o festivo, desde el 1 de julio", 1)
        ]
      }
    },
    {
      heading: "Prima, cesantías y vacaciones con el salario mínimo de 2027",
      paragraphs: [
        "Estos son los valores de quien trabaja todo 2027 con el salario mínimo y recibe el auxilio de transporte. Si trabajas menos tiempo, te corresponde la parte proporcional."
      ],
      table: {
        headers: ["Prestación", "Cómo se calcula", "Valor"],
        rows: [
          ["Prima de cada semestre", "Medio mes de salario con auxilio", P(HALF_YEAR_PRIMA)],
          ["Cesantías del año", "Un mes de salario con auxilio", P(yearLine("cesantias"))],
          ["Intereses de cesantías", "12 % de las cesantías", P(yearLine("intereses"))],
          ["Vacaciones", "15 días de salario, sin auxilio", P(yearLine("vacaciones"))]
        ]
      },
      links: [
        { label: "Calcula tu prima de servicios", href: "/herramientas/calculadora-prima-de-servicios" },
        { label: "Calcula la liquidación de tu contrato", href: "/herramientas/calculadora-de-liquidacion" }
      ]
    },
    {
      heading: "Cuánto son 2, 3, 4 y más salarios mínimos en 2027",
      paragraphs: ["Muchos contratos, créditos y requisitos se miden en salarios mínimos (SMMLV). Estas son las equivalencias, sin auxilio de transporte."],
      table: {
        headers: ["Salarios mínimos", "2026", "2027"],
        rows: [1, 2, 3, 4, 5, 10, 13].map((n) => [n === 13 ? "13 (salario integral mínimo)" : String(n), P(n * W26), P(n * W27)])
      },
      links: [
        { label: "Calcula el salario neto de otro sueldo", href: "/herramientas/calculadora-salario-neto" },
        { label: "Mira cómo te cambiaría el sueldo con la reforma tributaria 2027", href: "/herramientas/reforma-tributaria-2027" }
      ]
    },
    {
      heading: "Qué dicen los decretos",
      paragraphs: [
        `El Decreto 1985 del 23 de diciembre de 2026 fija el salario mínimo en ${P(W27)} desde el 1 de enero de 2027, según el acuerdo al que llegaron el Gobierno, los empresarios y los trabajadores el 15 de diciembre. Reemplaza al Decreto 1469 de 2025.`,
        `El Decreto 1986 del mismo día fija el auxilio de transporte en ${P(T27)}. Lo pagan los empleadores en los lugares donde haya servicio público de transporte. Reemplaza al Decreto 1470 de 2025.`,
        "Lo que trabajes hasta el 31 de diciembre de 2026 se paga con los valores de 2026, aunque te lo consignen en enero."
      ]
    },
    {
      heading: "Cómo hacemos la cuenta",
      paragraphs: [
        "Un mes completo cuenta como 30 días. Si entraste a mitad de mes, la calculadora divide el salario y el auxilio por 30 y los multiplica por tus días. Supone jornada completa y contrato de trabajo.",
        "No sirve para contratos de prestación de servicios ni para quienes trabajan por días o por horas y cotizan por semanas, porque sus aportes siguen otras reglas. Tampoco suma horas extra, comisiones ni otros descuentos, como libranzas."
      ]
    },
    {
      heading: "Fuentes oficiales",
      paragraphs: ["Leímos cada valor en la norma publicada por una entidad del Estado. La fecha de consulta va junto a cada enlace."],
      links: SOURCES.map((key) => ({ label: `${LABOR_SOURCES[key].label} (consultado el ${LABOR_SOURCES[key].consulted})`, href: LABOR_SOURCES[key].url }))
    }
  ],
  directAnswer: {
    question: "¿En cuánto quedó el salario mínimo 2027 en Colombia?",
    answer: `Desde el 1 de enero de 2027 el salario mínimo es ${P(W27)} y el auxilio de transporte es ${P(T27)}, según los decretos 1985 y 1986 de 2026. Quien gana el mínimo cotiza salud y pensión sobre el salario, y el auxilio se suma después. Esta página muestra el neto, el día y la hora con esas cifras oficiales.`,
    facts: [
      { label: "Salario mínimo 2027", value: P(W27) },
      { label: "Auxilio de transporte 2027", value: P(T27) },
      { label: "Salario mínimo 2026", value: P(W26) },
      { label: "Auxilio de transporte 2026", value: P(T26) }
    ]
  },
  faqs: [
    {
      question: "¿En cuánto quedó el salario mínimo 2027 en Colombia?",
      answer: `Quedó en ${P(W27)} al mes, ${percent(W27 / W26 - 1)} más que en 2026. Con el auxilio de transporte de ${P(T27)}, el total es ${P(W27 + T27)}.`
    },
    {
      question: "¿Desde cuándo rige el nuevo salario mínimo?",
      answer: "Desde el 1 de enero de 2027. Lo fijó el Decreto 1985 del 23 de diciembre de 2026."
    },
    {
      question: "¿Cuánto me llega si gano el salario mínimo en 2027?",
      answer: `Por un mes completo con auxilio de transporte te llegan ${P(M27.net)}: ${P(W27)} de salario, menos ${P(M27.health)} de salud y ${P(M27.pension)} de pensión, más ${P(T27)} de auxilio.`
    },
    {
      question: "¿Cuánto vale un día de trabajo con el salario mínimo de 2027?",
      answer: `Un día vale ${P(W27 / 30)} de salario. Con la parte del auxilio de transporte, que son ${P(T27 / 30)}, suma ${P((W27 + T27) / 30)} antes de descuentos.`
    },
    {
      question: "Si gano más del mínimo, ¿también me suben el sueldo?",
      answer: "El decreto solo fija el mínimo. Si ganas más, tu aumento depende de tu contrato, de tu empresa o de una convención colectiva. Si tu sueldo de 2026 queda por debajo del nuevo mínimo, sí te lo deben subir."
    }
  ],
  sources: SOURCES,
  guideTags: ["prestaciones", "contratos"]
};
