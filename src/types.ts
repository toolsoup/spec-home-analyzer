export interface DealInputs {
  // Basic
  lotPrice: number;
  houseSqFt: number;
  buildCostPerSqFt: number;
  resaleMode: 'perSqFt' | 'fmv';
  resalePerSqFt: number;
  resaleFMV: number;
  timelineMonths: number;

  // Soft costs
  engineeringFee: number;
  architectureFee: number;
  percTest: number;
  permits: number;

  // Other hard/holding
  siteWork: number;
  lotClosingPercent: number;
  contingencyPercent: number;
  monthlyHolding: number;

  // Sale costs
  realtorPercent: number;
  sellerClosingPercent: number;
  concessionPercent: number;

  // Financing
  ltcPercent: number;
  annualRate: number;
  loanTermMonths: number;
  loanPointsPercent: number;
  carryFactor: number;
  interestCarryTreatment: 'outOfPocket' | 'capitalized';

  // Deal terms
  builderFee: number;
  investorSplitPercent: number;
}

export interface DealResults {
  // Cost buildup
  hardCost: number;
  softCosts: number;
  lotClosing: number;
  contingency: number;
  holdingCosts: number;
  totalProjectCost: number;

  // Financing
  loanAmount: number;
  loanPointsCost: number;
  interestCarry: number;
  totalFinancingCost: number;

  // All in
  allInCost: number;

  // Sale
  salePrice: number;
  realtorFee: number;
  sellerClosing: number;
  concessions: number;
  netSaleProceeds: number;

  // Profit & split
  projectProfit: number;
  builderGrossIncome: number;
  investorGrossIncome: number;

  // Investor cash flows
  investorCashOutlay: number;
  investorCashReturned: number;

  // Returns
  investorROI: number;
  annualizedROI: number;

  // Top tier metrics
  breakEvenSalePrice: number;
  allInCostPerSqFt: number;
  resaleValuePerSqFt: number;
  spreadPerSqFt: number;
  grossMarginPercent: number;
  marginOfSafety: number;
}

export interface DealMeta {
  dealName: string;
  address: string;
  date: string;
  preparedBy: string;
}

export interface Scenario {
  name: string;
  inputs: DealInputs;
  meta: DealMeta;
  savedAt: number;
}
