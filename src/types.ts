export interface DealInputs {
  // Mode
  analysisMode: 'simple' | 'advanced';

  // Basic
  lotPrice: number;
  houseSqFt: number;
  buildCostPerSqFt: number;
  resaleMode: 'perSqFt' | 'fmv';
  resalePerSqFt: number;
  resaleFMV: number;
  timelineMonths: number;

  // Soft costs — simple mode uses softCostFlat; advanced uses itemized
  softCostFlat: number;
  engineeringFee: number;
  architectureMode: 'perSqFt' | 'flat';
  architecturePerSqFt: number;
  architectureFee: number;
  percTest: number;

  // Carrying costs
  lotClosingPercent: number;
  contingencyPercent: number;
  poaMonthly: number;
  taxBasis: 'lot' | 'resale';
  assessmentRatio: number;
  millageRate: number;
  daysOnMarket: number;

  // Sale costs
  realtorPercent: number;
  sellerClosingPercent: number;
  concessionPercent: number;

  // Financing
  annualRate: number;
  loanPointsPercent: number;
  carryFactor: number;
  interestCarryTreatment: 'outOfPocket' | 'capitalized';

  // Deal terms
  builderFee: number;
  investorSplitPercent: number;
}

export interface DealResults {
  // Cost buildup
  architectureCost: number;
  hardCost: number;
  softCosts: number;
  lotClosing: number;
  contingency: number;

  // Carrying costs breakdown
  annualPropertyTax: number;
  monthlyPropertyTax: number;
  monthlyCarrying: number;
  constructionCarrying: number;
  totalCarryingCosts: number;

  // Days on market
  domMonths: number;
  domCarrying: number;
  domInterest: number;
  totalDOMCosts: number;
  totalHoldingMonths: number;

  totalProjectCost: number;

  // Financing
  loanAmount: number;
  derivedLTC: number;
  loanPointsCost: number;
  constructionInterest: number;
  extensionFee: number;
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

  // Builder metrics (used in both modes)
  yieldOnRisk: number;
  ltv: number;
  equityMultiple: number;
}

export interface SalePriceSensitivityRow {
  salePricePerSqFt: number;
  totalSalePrice: number;
  realtorFee: number;
  closingCosts: number;
  allInCosts: number;
  netProfit: number;
  yieldOnRisk: number;
  profitSplit: number;
  equityMultiple: number;
  ltv: number;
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
