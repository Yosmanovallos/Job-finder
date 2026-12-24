// Annual labor values and the rules the /herramientas calculators apply
// (openspec/changes/adsense-readiness F5, ADS-060). Every figure was read
// in an official .gov.co page on the date shown; the verbatim quotes are in
// openspec/changes/adsense-readiness/f5-fuentes-calculadoras.md.
//
// Yearly update: once the new decrees are published, add the year to
// LABOR_VALUES_BY_YEAR with its sources and re-read the other norms. The
// calculators refuse any year that is not there instead of applying another
// year's values. LABOR_VALUES stays the default year (2026).

export interface OfficialSource {
  label: string;
  url: string;
  /** YYYY-MM-DD when the page was read. */
  consulted: string;
}

export const LABOR_VALUES_YEAR = 2026;
const CONSULTED = "2026-11-18";
const REFORM_CONSULTED = "2026-12-22";
const DECREES_2027_CONSULTED = "2026-12-24";

export const LABOR_VALUES = {
  /** Salario mínimo legal mensual vigente 2026, in pesos. */
  minimumWage: 1_750_905,
  /** Auxilio de transporte 2026, in pesos. */
  transportAllowance: 249_095,
  /** Paid to those who earn «hasta dos (2) veces» the minimum wage. */
  transportAllowanceMaxWages: 2,
  healthEmployeeRate: 0.04,
  pensionEmployeeRate: 0.04,
  /** Contribution base: at least 1 SMMLV; pension cap 25 SMMLV. */
  contributionBaseMaxWages: 25,
  /** Ley 100 art. 204 par. 3 lets the health base be capped at 20 SMMLV, so the net-salary calculator stops there. */
  netSalaryMaxBaseWages: 20,
  /** Salario integral contributes on 70 % of the salary. */
  integralContributionShare: 0.7,
  /** Salario integral: at least 10 SMMLV plus a factor prestacional of at least 30 %. */
  integralMinWages: 13,
  /** Art. 64 b): «igual o superior a diez (10)» SMMLV. */
  severanceHighWageThreshold: 10,
  severanceInterestRate: 0.12,
  vacationDaysPerYear: 15,
  primaDaysPerYear: 30,
  cesantiasDaysPerYear: 30,
  daysPerYear: 360
} as const;

export type LaborYear = 2026 | 2027;
export type LaborValues = { readonly [K in keyof typeof LABOR_VALUES]: number };

/** Decretos 1985 y 1986 de 2026, in force from 2027-01-01. The other rules do not change with the year. */
export const LABOR_VALUES_2027: LaborValues = { ...LABOR_VALUES, minimumWage: 1_927_746, transportAllowance: 294_254 };

export const LABOR_VALUES_BY_YEAR: Record<LaborYear, LaborValues> = { 2026: LABOR_VALUES, 2027: LABOR_VALUES_2027 };

/**
 * Up to 3 minimum wages the 2027 payroll deductions are the same with or
 * without the tax reform (health stays at 4 %). Above that they depend on a
 * law still waiting for signature: only the reform calculator covers it.
 */
export const NET_SALARY_2027_MAX_WAGES = 3;

/** 42 hours a week over 6 days × 30: the usual payroll criterion, not a figure set by law. */
export const MONTHLY_HOURS = 210;

export function isLaborYear(year: number): year is LaborYear {
  return year === 2026 || year === 2027;
}

export const LABOR_SOURCES = {
  minimumWage: {
    label: "Decreto 1469 de 2025 (salario mínimo 2026), normograma del Ministerio TIC",
    url: "https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_1469_2025.htm",
    consulted: CONSULTED
  },
  minimumWageTransitory: {
    label: "Decreto 159 de 2026 (fijación transitoria, misma cifra), normograma del Ministerio TIC",
    url: "https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_0159_2026.htm",
    consulted: CONSULTED
  },
  transportAllowance: {
    label: "Decreto 1470 de 2025 (auxilio de transporte 2026), normograma del Ministerio TIC",
    url: "https://normograma.mintic.gov.co/mintic/compilacion/docs/decreto_1470_2025.htm",
    consulted: CONSULTED
  },
  minimumWage2027: {
    label: "Decreto 1985 de 2026 (salario mínimo 2027), Presidencia de la República",
    url: "https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201985%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf",
    consulted: DECREES_2027_CONSULTED
  },
  transportAllowance2027: {
    label: "Decreto 1986 de 2026 (auxilio de transporte 2027), Presidencia de la República",
    url: "https://dapre.presidencia.gov.co/normativa/normativa/DECRETO%20No.%201986%20DEL%2023%20DE%20DICIEMBRE%20DE%202026.pdf",
    consulted: DECREES_2027_CONSULTED
  },
  hoursAndSurcharges: {
    label: "Código Sustantivo del Trabajo (arts. 161, 168 y 179: jornada, horas extra y recargos), normograma de Colpensiones",
    url: "https://normativa.colpensiones.gov.co/colpensiones/compilacion/docs/codigo_sustantivo_trabajo.htm",
    consulted: "2026-12-11"
  },
  laborCode: {
    label: "Código Sustantivo del Trabajo (arts. 64, 132, 186, 189, 249 y 306), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=199983",
    consulted: CONSULTED
  },
  severanceInterest: {
    label: "Decreto 1072 de 2015, art. 2.2.1.3.4 (intereses sobre cesantías), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=72173",
    consulted: CONSULTED
  },
  proportionalVacation: {
    label: "Ley 995 de 2005, art. 1 (vacaciones proporcionales), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=18192",
    consulted: CONSULTED
  },
  laborReform: {
    label: "Ley 2466 de 2025 (arts. 5, 6 y 64), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=260676",
    consulted: CONSULTED
  },
  transportInPrestaciones: {
    label: "Corte Suprema de Justicia, Sentencia 2994 de 1989 (Ley 1 de 1963, art. 7), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=88002",
    consulted: CONSULTED
  },
  days360: {
    label: "Función Pública, Concepto 328041 de 2021 (meses de 30 días y año de 360)",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=173870",
    consulted: CONSULTED
  },
  health: {
    label: "Ley 1122 de 2007, art. 10 (cotización en salud), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=22600",
    consulted: CONSULTED
  },
  healthBase: {
    label: "Ley 100 de 1993, art. 204 (base de cotización en salud), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=5248",
    consulted: CONSULTED
  },
  pensionRate: {
    label: "Decreto 4982 de 2007, art. 1 (cotización de pensión del 16 %), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=28144",
    consulted: CONSULTED
  },
  pension: {
    label: "Ley 797 de 2003, arts. 5, 7 y 8 (base, reparto y fondo de solidaridad pensional), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=7223",
    consulted: CONSULTED
  },
  holidaysEmiliani: {
    label: "Ley 51 de 1983 (Ley Emiliani, días festivos y traslado al lunes), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=4954",
    consulted: "2026-12-07"
  },
  holidaysChiquinquira: {
    label: "Ley 2578 de 2026, art. 6 (Día de Nuestra Señora del Rosario de Chiquinquirá, 9 de julio), Secretaría del Senado",
    url: "http://www.secretariasenado.gov.co/senado/basedoc/ley_2578_2026.html",
    consulted: "2026-12-07"
  },
  // --- /herramientas/reforma-tributaria-2027 (values in tax-reform-values.ts) ---
  reformText: {
    label: "Informe de conciliación de la Ley de Rescate Económico, Proyecto 477 de 2026 Cámara y 328 de 2026 Senado (arts. 25, 47, 48 y 166), Cámara de Representantes",
    url: "https://www.camara.gov.co/wp-content/uploads/2026/12/proyectos-ley/publicaciones/proyecto-36548/FINAL-TEXTO-CONCILIADO_20_12_26_9-PM-1.pdf",
    consulted: REFORM_CONSULTED
  },
  reformApproval: {
    label: "Aprobación en el Congreso y Gaceta 2041 de 2026, Ministerio de Hacienda",
    url: "https://www.minhacienda.gov.co/w/ley-rescate-economico-informe-conciliacion-texto-definitivo",
    consulted: REFORM_CONSULTED
  },
  uvt2026: {
    label: "Resolución DIAN 238 de 2025 (UVT 2026), normograma de la DIAN",
    url: "https://normograma.dian.gov.co/dian/compilacion/docs/resolucion_dian_0238_2025.htm",
    consulted: REFORM_CONSULTED
  },
  uvt2027Draft: {
    label: "Proyecto de resolución de la UVT 2027 (25 de noviembre de 2026), DIAN",
    url: "https://www.dian.gov.co/normatividad/Proyectosnormas/Proyecto-Resolucion-000000-de-25-11-2026.pdf",
    consulted: REFORM_CONSULTED
  },
  incomeTaxTable: {
    label: "Ley 2010 de 2019, art. 34 (tabla de renta vigente, Estatuto Tributario art. 241), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=159687",
    consulted: REFORM_CONSULTED
  },
  taxCode: {
    label: "Estatuto Tributario (arts. 206 y 336), normograma de la DIAN",
    url: "https://normograma.dian.gov.co/dian/compilacion/docs/estatuto_tributario.htm",
    consulted: REFORM_CONSULTED
  },
  independentBase: {
    label: "Ley 2277 de 2022, art. 89 (base del 40 % para independientes), normograma de la DIAN",
    url: "https://normograma.dian.gov.co/dian/compilacion/docs/ley_2277_2022.htm",
    consulted: REFORM_CONSULTED
  },
  contributionCap: {
    label: "Decreto 1833 de 2016, art. 2.2.3.1.7 (tope de 25 salarios mínimos), Gestor Normativo de Función Pública",
    url: "https://www.funcionpublica.gov.co/eva/gestornormativo/norma.php?i=85319",
    consulted: REFORM_CONSULTED
  },
  pensionReform: {
    label: "Ley 2381 de 2024, art. 20 (nueva tabla del fondo de solidaridad), Secretaría del Senado",
    url: "http://www.secretariasenado.gov.co/senado/basedoc/ley_2381_2024.html",
    consulted: REFORM_CONSULTED
  },
  pensionReformDate: {
    label: "Sentencia C-264 de 2026 (vigencia desde el 1 de abril de 2027), Corte Constitucional",
    url: "https://www.corteconstitucional.gov.co/relatoria/2026/C-264-26.htm",
    consulted: REFORM_CONSULTED
  },
  constitution338: {
    label: "Constitución Política, art. 338 (desde cuándo aplica un impuesto anual), Secretaría del Senado",
    url: "http://www.secretariasenado.gov.co/senado/basedoc/constitucion_politica_1991_pr011.html",
    consulted: REFORM_CONSULTED
  }
} satisfies Record<string, OfficialSource>;

export type LaborSourceKey = keyof typeof LABOR_SOURCES;

/** «1.750.905» — Colombian thousands separator, no decimals. */
export function formatPesos(value: number): string {
  const rounded = Math.round(value);
  const sign = rounded < 0 ? "-" : "";
  return `${sign}$${Math.abs(rounded).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".")}`;
}

export type HolidayRule = "Fija" | "Semana Santa" | "Ley Emiliani" | "Ley 2578 de 2026 + Ley Emiliani";

export interface ColombiaHoliday {
  isoDate: string;
  displayDate: string;
  weekday: "Lunes" | "Martes" | "Miércoles" | "Jueves" | "Viernes" | "Sábado" | "Domingo";
  month: number;
  name: string;
  rule: HolidayRule;
  isMondayBridge: boolean;
}

/**
 * All 19 statutory national holidays in Colombia for 2027:
 * Ley 51 de 1983 (18 holidays) + Ley 2578 de 2026 art. 6 (9 de julio -> lunes 12 de julio).
 */
export const COLOMBIA_HOLIDAYS_2027: readonly ColombiaHoliday[] = [
  { isoDate: "2027-01-01", displayDate: "1 de enero", weekday: "Viernes", month: 1, name: "Año Nuevo", rule: "Fija", isMondayBridge: false },
  { isoDate: "2027-01-11", displayDate: "11 de enero", weekday: "Lunes", month: 1, name: "Día de los Reyes Magos (6 de enero)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-03-22", displayDate: "22 de marzo", weekday: "Lunes", month: 3, name: "Día de San José (19 de marzo)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-03-25", displayDate: "25 de marzo", weekday: "Jueves", month: 3, name: "Jueves Santo", rule: "Semana Santa", isMondayBridge: false },
  { isoDate: "2027-03-26", displayDate: "26 de marzo", weekday: "Viernes", month: 3, name: "Viernes Santo", rule: "Semana Santa", isMondayBridge: false },
  { isoDate: "2027-05-01", displayDate: "1 de mayo", weekday: "Sábado", month: 5, name: "Día del Trabajo", rule: "Fija", isMondayBridge: false },
  { isoDate: "2027-05-10", displayDate: "10 de mayo", weekday: "Lunes", month: 5, name: "Ascensión del Señor", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-05-31", displayDate: "31 de mayo", weekday: "Lunes", month: 5, name: "Corpus Christi", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-06-07", displayDate: "7 de junio", weekday: "Lunes", month: 6, name: "Sagrado Corazón de Jesús", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-07-05", displayDate: "5 de julio", weekday: "Lunes", month: 7, name: "San Pedro y San Pablo (29 de junio)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-07-12", displayDate: "12 de julio", weekday: "Lunes", month: 7, name: "Virgen de Chiquinquirá (9 de julio)", rule: "Ley 2578 de 2026 + Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-07-20", displayDate: "20 de julio", weekday: "Martes", month: 7, name: "Día de la Independencia de Colombia", rule: "Fija", isMondayBridge: false },
  { isoDate: "2027-08-07", displayDate: "7 de agosto", weekday: "Sábado", month: 8, name: "Batalla de Boyacá", rule: "Fija", isMondayBridge: false },
  { isoDate: "2027-08-16", displayDate: "16 de agosto", weekday: "Lunes", month: 8, name: "Asunción de la Virgen (15 de agosto)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-10-18", displayDate: "18 de octubre", weekday: "Lunes", month: 10, name: "Día de la Diversidad Étnica y Cultural (12 de octubre)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-11-01", displayDate: "1 de noviembre", weekday: "Lunes", month: 11, name: "Todos los Santos", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-11-15", displayDate: "15 de noviembre", weekday: "Lunes", month: 11, name: "Independencia de Cartagena (11 de noviembre)", rule: "Ley Emiliani", isMondayBridge: true },
  { isoDate: "2027-12-08", displayDate: "8 de diciembre", weekday: "Miércoles", month: 12, name: "Inmaculada Concepción", rule: "Fija", isMondayBridge: false },
  { isoDate: "2027-12-25", displayDate: "25 de diciembre", weekday: "Sábado", month: 12, name: "Navidad", rule: "Fija", isMondayBridge: false }
];
