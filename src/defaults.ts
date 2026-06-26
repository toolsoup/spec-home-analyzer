import type { DealInputs } from './types';

export const DEFAULT_INPUTS: DealInputs = {
  lotPrice: 15000,
  houseSqFt: 2000,
  buildCostPerSqFt: 170,
  resaleMode: 'perSqFt',
  resalePerSqFt: 229,
  resaleFMV: 458000,
  timelineMonths: 11,

  engineeringFee: 5000,
  architectureMode: 'perSqFt',
  architecturePerSqFt: 0.75,
  architectureFee: 1500,
  percTest: 1500,

  lotClosingPercent: 1.5,
  contingencyPercent: 5,
  poaMonthly: 45,
  taxBasis: 'lot',
  assessmentRatio: 20,
  millageRate: 62.23,
  daysOnMarket: 45,

  realtorPercent: 6,
  sellerClosingPercent: 1,
  concessionPercent: 0,

  annualRate: 7.5,
  loanPointsPercent: 1,
  carryFactor: 55,
  interestCarryTreatment: 'capitalized',

  builderFee: 15000,
  investorSplitPercent: 50,
};
