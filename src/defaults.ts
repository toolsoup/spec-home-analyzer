import type { DealInputs } from './types';

export const DEFAULT_INPUTS: DealInputs = {
  analysisMode: 'simple',

  lotPrice: 15000,
  houseSqFt: 2000,
  buildCostPerSqFt: 180,
  resaleMode: 'perSqFt',
  resalePerSqFt: 280,
  resaleFMV: 560000,
  timelineMonths: 11,

  softCostFlat: 6000,
  engineeringFee: 5000,
  architectureMode: 'perSqFt',
  architecturePerSqFt: 0.75,
  architectureFee: 1500,
  percTest: 1500,

  lotClosingPercent: 0,
  contingencyPercent: 0,
  poaMonthly: 0,
  taxBasis: 'lot',
  assessmentRatio: 20,
  millageRate: 62.23,
  daysOnMarket: 45,

  realtorPercent: 6,
  sellerClosingPercent: 1,
  concessionPercent: 0,

  annualRate: 7.5,
  loanPointsPercent: 0,
  carryFactor: 55,
  interestCarryTreatment: 'capitalized',

  builderFee: 0,
  investorSplitPercent: 50,
};

/** Defaults for advanced mode — preserves the original detailed defaults */
export const ADVANCED_DEFAULTS: Partial<DealInputs> = {
  analysisMode: 'advanced',
  buildCostPerSqFt: 170,
  resalePerSqFt: 229,
  resaleFMV: 458000,
  lotClosingPercent: 1.5,
  contingencyPercent: 5,
  poaMonthly: 45,
  loanPointsPercent: 1,
  builderFee: 15000,
};
