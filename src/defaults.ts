import type { DealInputs } from './types';

export const DEFAULT_INPUTS: DealInputs = {
  lotPrice: 60000,
  houseSqFt: 2000,
  buildCostPerSqFt: 150,
  resaleMode: 'perSqFt',
  resalePerSqFt: 280,
  resaleFMV: 560000,
  timelineMonths: 11,

  engineeringFee: 3000,
  architectureFee: 6000,
  percTest: 1500,
  permits: 20000,

  siteWork: 25000,
  lotClosingPercent: 1.5,
  contingencyPercent: 7.5,
  monthlyHolding: 1200,

  realtorPercent: 6,
  sellerClosingPercent: 1,
  concessionPercent: 0,

  ltcPercent: 75,
  annualRate: 7.5,
  loanTermMonths: 11,
  loanPointsPercent: 1,
  carryFactor: 55,
  interestCarryTreatment: 'outOfPocket',

  builderFee: 15000,
  investorSplitPercent: 50,
};
