// Take-home pay in 2026 against the 2027 reform. Pure functions, no I/O and
// no clock; hand-solved cases in tests/validate-tax-reform-calculator.test.ts.
//
// Model: 12 equal payments and no other income, deductions or dependents.
// Contributions are rounded to the peso each month; the yearly income tax is
// spread over 12 months only to compare (it is not a payroll withholding).

import { LABOR_VALUES, formatPesos } from "./labor-values.js";
import {
  EXEMPT_INCOME_SHARE,
  INDEPENDENT_BASE_SHARE,
  PENSION_EMPLOYEE_RATE,
  PENSION_INDEPENDENT_RATE,
  RULES_2026,
  RULES_2027,
  type RateBracket,
  type SalaryTaxRules,
  type TaxBracket
} from "./tax-reform-values.js";

export type WorkerType = "empleado" | "integral" | "independiente";

export interface YearResult {
  /** Monthly pay used for this year; higher than typed when the new legal minimum is higher. */
  pay: number;
  base: number;
  healthRate: number;
  health: number;
  pension: number;
  solidarityRate: number;
  solidarity: number;
  contributions: number;
  exemptIncome: number;
  taxableIncome: number;
  taxableUvt: number;
  annualTax: number;
  monthlyTax: number;
  net: number;
}

export interface ReformComparison {
  current: YearResult;
  reform: YearResult;
  /** reform.net − current.net: negative means less money each month. */
  monthlyChange: number;
  annualChange: number;
  /** The typed pay is below the 2027 legal minimum, so 2027 uses that minimum. */
  raisedToMinimum: boolean;
}

export function bracketRate(base: number, minimumWage: number, brackets: readonly RateBracket[]): number {
  const found = brackets.find((item) => (item.inclusive ? base <= item.upTo * minimumWage : base < item.upTo * minimumWage));
  return found!.rate;
}

export function incomeTaxUvt(taxableUvt: number, table: readonly TaxBracket[]): number {
  let bracket = table[0]!;
  for (const item of table) if (taxableUvt > item.fromUvt) bracket = item;
  return (taxableUvt - bracket.fromUvt) * bracket.rate + bracket.baseUvt;
}

function legalMinimum(type: WorkerType, rules: SalaryTaxRules): number {
  return type === "integral" ? LABOR_VALUES.integralMinWages * rules.minimumWage : rules.minimumWage;
}

function contributionBase(pay: number, type: WorkerType, minimumWage: number): number {
  const share = type === "integral" ? LABOR_VALUES.integralContributionShare : type === "independiente" ? INDEPENDENT_BASE_SHARE : 1;
  return Math.min(Math.max(Math.round(pay * share), minimumWage), LABOR_VALUES.contributionBaseMaxWages * minimumWage);
}

export function computeYear(typedPay: number, type: WorkerType, rules: SalaryTaxRules): YearResult {
  const pay = Math.max(Math.round(typedPay), legalMinimum(type, rules));
  const base = contributionBase(pay, type, rules.minimumWage);
  const independent = type === "independiente";
  const healthRate = bracketRate(base, rules.minimumWage, independent ? rules.healthIndependent : rules.healthEmployee);
  const solidarityRate = bracketRate(base, rules.minimumWage, rules.solidarity);
  const health = Math.round(base * healthRate);
  const pension = Math.round(base * (independent ? PENSION_INDEPENDENT_RATE : PENSION_EMPLOYEE_RATE));
  const solidarity = Math.round(base * solidarityRate);
  const contributions = health + pension + solidarity;
  const afterContributions = (pay - contributions) * 12;
  const exemptIncome = Math.min(afterContributions * EXEMPT_INCOME_SHARE, rules.exemptIncomeCapUvt * rules.uvt);
  const taxableIncome = afterContributions - exemptIncome;
  const taxableUvt = taxableIncome / rules.uvt;
  const annualTax = Math.round(incomeTaxUvt(taxableUvt, rules.incomeTax) * rules.uvt);
  const monthlyTax = Math.round(annualTax / 12);
  return {
    pay, base, healthRate, health, pension, solidarityRate, solidarity, contributions,
    exemptIncome: Math.round(exemptIncome), taxableIncome: Math.round(taxableIncome), taxableUvt, annualTax, monthlyTax,
    net: pay - contributions - monthlyTax
  };
}

export function compareReform(pay: number, type: WorkerType, reformRules: SalaryTaxRules = RULES_2027): ReformComparison | { error: string } {
  if (!Number.isFinite(pay) || pay <= 0) return { error: "Escribe cuánto ganas al mes, en pesos." };
  if (![reformRules.uvt, reformRules.minimumWage].every((value) => Number.isFinite(value) && value > 0)) {
    return { error: "Escribe la UVT y el salario mínimo de 2027 en pesos." };
  }
  const minimum = legalMinimum(type, RULES_2026);
  if (Math.round(pay) < minimum) {
    if (type === "integral") return { error: `El salario integral empieza en 13 salarios mínimos: ${formatPesos(minimum)} en 2026.` };
    if (type === "independiente") return { error: `La comparación sirve para honorarios desde un salario mínimo: ${formatPesos(minimum)} en 2026.` };
    return { error: `La comparación es para jornada completa, desde el salario mínimo de 2026: ${formatPesos(minimum)}.` };
  }
  // There is no legal minimum for fees: below one 2027 minimum wage the rules for independents change, so do not guess.
  if (type === "independiente" && Math.round(pay) < reformRules.minimumWage) {
    return { error: `Con honorarios por debajo del salario mínimo de 2027 (${formatPesos(reformRules.minimumWage)}) aplican otras reglas y no podemos compararlos.` };
  }
  const current = computeYear(pay, type, RULES_2026);
  const reform = computeYear(pay, type, reformRules);
  return {
    current,
    reform,
    monthlyChange: reform.net - current.net,
    annualChange: (reform.pay - reform.contributions) * 12 - reform.annualTax - ((current.pay - current.contributions) * 12 - current.annualTax),
    raisedToMinimum: reform.pay > current.pay
  };
}

/** Lowest monthly pay, in whole thousands of pesos, that owes income tax in a year of 12 equal payments. */
export function incomeTaxStartsAt(type: WorkerType, rules: SalaryTaxRules): number {
  let low = Math.ceil(legalMinimum(type, rules) / 1000);
  let high = 100_000;
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (computeYear(middle * 1000, type, rules).annualTax > 0) high = middle;
    else low = middle + 1;
  }
  return low * 1000;
}
