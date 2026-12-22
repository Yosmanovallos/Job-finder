// Yearly values behind /herramientas/reforma-tributaria-2027: the rules in
// force in 2026 against the 2027 reform. ONE place to update.
//
// When the pending norms are published:
//  1. DIAN's final UVT resolution and the minimum-wage decree: change `uvt`
//     and `minimumWage` in RULES_2027 and the sources in labor-values.ts
//     (the decree replaces AGREED_WAGE_SOURCE below).
//  2. The reform is signed: change REFORM_STATUS and swap the source from the
//     conciliated text to the numbered law, re-reading every article below.
//  3. If it is NOT promulgated by 2026-12-31, the income-tax rules cannot
//     apply to 2027 (Constitución, art. 338): RULES_2027 has to change.
//
// Every figure was read in its source on 2026-12-22; article numbers and
// quotes are in docs/REFORMA-TRIBUTARIA-2027-FUENTES.md.

import { LABOR_VALUES } from "./labor-values.js";

/** Rate for a contribution base; brackets are compared in whole pesos. */
export interface RateBracket {
  /** Upper limit in minimum wages. */
  upTo: number;
  /** false: exactly `upTo` wages already falls in the next bracket. */
  inclusive: boolean;
  rate: number;
}

export interface TaxBracket {
  /** Taxable income above this many UVT pays `rate`. */
  fromUvt: number;
  rate: number;
  /** Fixed amount in UVT, rounded exactly as the law prints it. */
  baseUvt: number;
}

export interface SalaryTaxRules {
  uvt: number;
  minimumWage: number;
  healthEmployee: readonly RateBracket[];
  healthIndependent: readonly RateBracket[];
  solidarity: readonly RateBracket[];
  /** Yearly cap of the 25 % exempt labor income, in UVT. */
  exemptIncomeCapUvt: number;
  incomeTax: readonly TaxBracket[];
}

const REST = { upTo: Number.POSITIVE_INFINITY, inclusive: true } as const;

/** Ley 797 de 2003, arts. 7 y 8. Same edges as solidarityRate() in labor-calculators.ts. */
export const SOLIDARITY_CURRENT: readonly RateBracket[] = [
  { upTo: 4, inclusive: false, rate: 0 },
  { upTo: 16, inclusive: false, rate: 0.01 },
  { upTo: 17, inclusive: false, rate: 0.012 },
  { upTo: 18, inclusive: false, rate: 0.014 },
  { upTo: 19, inclusive: false, rate: 0.016 },
  { upTo: 20, inclusive: true, rate: 0.018 },
  { ...REST, rate: 0.02 }
];

/** Ley 2381 de 2024, art. 20: from 2027-04-01 (Sentencia C-264 de 2026). */
export const SOLIDARITY_FROM_APRIL_2027: readonly RateBracket[] = [
  { upTo: 4, inclusive: false, rate: 0 },
  { upTo: 7, inclusive: false, rate: 0.015 },
  { upTo: 11, inclusive: false, rate: 0.018 },
  { upTo: 19, inclusive: false, rate: 0.025 },
  { upTo: 20, inclusive: true, rate: 0.028 },
  { ...REST, rate: 0.03 }
];

export const PENSION_EMPLOYEE_RATE = LABOR_VALUES.pensionEmployeeRate;
export const PENSION_INDEPENDENT_RATE = 0.16;
/** Share of the monthly contract that independents contribute on (Ley 2277 de 2022, art. 89). */
export const INDEPENDENT_BASE_SHARE = 0.4;
export const EXEMPT_INCOME_SHARE = 0.25;

/** In force. */
export const RULES_2026: SalaryTaxRules = {
  uvt: 52_374,
  minimumWage: 1_750_905,
  healthEmployee: [{ ...REST, rate: 0.04 }],
  healthIndependent: [{ ...REST, rate: 0.125 }],
  solidarity: SOLIDARITY_CURRENT,
  exemptIncomeCapUvt: 790,
  incomeTax: [
    { fromUvt: 0, rate: 0, baseUvt: 0 },
    { fromUvt: 1_090, rate: 0.19, baseUvt: 0 },
    { fromUvt: 1_700, rate: 0.28, baseUvt: 116 },
    { fromUvt: 4_100, rate: 0.33, baseUvt: 788 },
    { fromUvt: 8_670, rate: 0.35, baseUvt: 2_296 },
    { fromUvt: 18_970, rate: 0.37, baseUvt: 5_901 },
    { fromUvt: 31_000, rate: 0.39, baseUvt: 10_352 }
  ]
};

/** PROJECTED: conciliated text (arts. 25, 47 and 48), DIAN's draft UVT and the agreed minimum wage. */
export const RULES_2027: SalaryTaxRules = {
  uvt: 55_673,
  minimumWage: 1_927_746,
  healthEmployee: [
    { upTo: 3, inclusive: true, rate: 0.04 },
    { upTo: 4, inclusive: true, rate: 0.045 },
    { upTo: 10, inclusive: true, rate: 0.055 },
    { upTo: 20, inclusive: true, rate: 0.06 },
    { ...REST, rate: 0.065 }
  ],
  healthIndependent: [
    { upTo: 3, inclusive: true, rate: 0.125 },
    { upTo: 4, inclusive: true, rate: 0.13 },
    { upTo: 10, inclusive: true, rate: 0.135 },
    { ...REST, rate: 0.14 }
  ],
  solidarity: SOLIDARITY_FROM_APRIL_2027,
  exemptIncomeCapUvt: 630,
  incomeTax: [
    { fromUvt: 0, rate: 0, baseUvt: 0 },
    { fromUvt: 720, rate: 0.09, baseUvt: 0 },
    { fromUvt: 1_090, rate: 0.19, baseUvt: 33 },
    { fromUvt: 1_700, rate: 0.28, baseUvt: 149 },
    { fromUvt: 4_100, rate: 0.33, baseUvt: 821 },
    { fromUvt: 8_670, rate: 0.35, baseUvt: 2_329 },
    { fromUvt: 18_970, rate: 0.37, baseUvt: 5_934 },
    { fromUvt: 31_000, rate: 0.39, baseUvt: 10_385 }
  ]
};

/**
 * No government page states the agreed 2027 wage yet, so this source stays out
 * of LABOR_SOURCES (official pages only). Move it there once the decree exists.
 */
export const AGREED_WAGE_SOURCE = {
  label: "Salario mínimo 2027 acordado, resumen de PwC Colombia (fuente no oficial; falta el decreto)",
  href: "https://www.pwc.com/co/es/pwc-insights/se-anuncia-acuerdo-sobre-el-incremento-del-salario-minimo-y-auxilio-de-transporte-para-2027.html"
};

export const REFORM_STATUS = {
  reviewedOn: "22 de diciembre de 2026",
  short: "Aprobada por el Congreso. Falta la sanción presidencial",
  long: "El Congreso aprobó la reforma (Ley de Rescate Económico) el 21 de diciembre de 2026. Falta la sanción del presidente y su publicación, así que las cifras de 2027 son una proyección."
} as const;
