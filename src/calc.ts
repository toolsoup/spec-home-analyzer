import type { DealInputs, DealResults, SalePriceSensitivityRow } from './types';

export function calculate(i: DealInputs): DealResults {
  // In simple mode, soft costs is a flat number; in advanced mode, it's itemized
  const architectureCost =
    i.analysisMode === 'simple'
      ? 0
      : i.architectureMode === 'perSqFt'
        ? i.architecturePerSqFt * i.houseSqFt
        : i.architectureFee;

  const hardCost = i.houseSqFt * i.buildCostPerSqFt;

  const softCosts =
    i.analysisMode === 'simple'
      ? i.softCostFlat
      : i.engineeringFee + architectureCost + i.percTest;

  const lotClosing = i.lotPrice * (i.lotClosingPercent / 100);
  const contingency = hardCost * (i.contingencyPercent / 100);

  // Carrying costs — construction period
  const salePrice =
    i.resaleMode === 'perSqFt' ? i.resalePerSqFt * i.houseSqFt : i.resaleFMV;
  const taxBasisValue = i.taxBasis === 'lot' ? i.lotPrice : salePrice;
  const annualPropertyTax =
    taxBasisValue * (i.assessmentRatio / 100) * (i.millageRate / 1000);
  const monthlyPropertyTax = annualPropertyTax / 12;
  const monthlyCarrying = i.poaMonthly + monthlyPropertyTax;
  const constructionCarrying = monthlyCarrying * i.timelineMonths;

  // TPC — construction period only
  const totalProjectCost =
    i.lotPrice +
    lotClosing +
    softCosts +
    hardCost +
    contingency +
    constructionCarrying +
    i.builderFee;

  // Loan funds construction costs
  const investorEquity = i.lotPrice + lotClosing + i.builderFee + softCosts;
  const loanAmount = totalProjectCost - investorEquity;
  const derivedLTC = totalProjectCost > 0 ? loanAmount / totalProjectCost : 0;

  // Days on market — post-construction holding
  const domMonths = i.daysOnMarket / 30;
  const domCarrying = monthlyCarrying * domMonths;
  const domInterest = loanAmount * (i.annualRate / 100) * (domMonths / 12);
  const totalDOMCosts = domCarrying + domInterest;

  const totalHoldingMonths = i.timelineMonths + domMonths;
  const totalCarryingCosts = constructionCarrying + domCarrying;

  // Financing — construction period
  const loanPointsCost = (i.loanPointsPercent / 100) * loanAmount;
  const constructionInterest =
    loanAmount *
    (i.annualRate / 100) *
    (i.timelineMonths / 12) *
    (i.carryFactor / 100);

  // Extension fee: 1% if total holding exceeds 12 months
  const extensionFee = totalHoldingMonths > 12 ? loanAmount * 0.01 : 0;

  const totalFinancingCost =
    loanPointsCost + constructionInterest + extensionFee;

  // All-in cost = TPC + financing + DOM costs
  const allInCost = totalProjectCost + totalFinancingCost + totalDOMCosts;

  // Sale
  const realtorFee = salePrice * (i.realtorPercent / 100);
  const sellerClosing = salePrice * (i.sellerClosingPercent / 100);
  const concessions = salePrice * (i.concessionPercent / 100);
  const netSaleProceeds = salePrice - realtorFee - sellerClosing - concessions;

  // Profit & split
  const projectProfit = netSaleProceeds - allInCost;
  const builderSplitPercent = 100 - i.investorSplitPercent;
  const builderGrossIncome =
    i.builderFee + (builderSplitPercent / 100) * projectProfit;
  const investorGrossIncome = (i.investorSplitPercent / 100) * projectProfit;

  // Investor cash flows
  let investorCashOutlay = investorEquity;
  if (i.interestCarryTreatment === 'outOfPocket') {
    investorCashOutlay +=
      loanPointsCost + constructionInterest + extensionFee + totalDOMCosts;
  }

  const investorCashReturned = investorCashOutlay + investorGrossIncome;

  // Returns
  const investorROI =
    investorCashOutlay > 0 ? investorGrossIncome / investorCashOutlay : 0;
  const annualizedROI =
    totalHoldingMonths > 0 ? investorROI * (12 / totalHoldingMonths) : 0;

  // Top tier metrics
  const saleCostRate =
    (i.realtorPercent + i.sellerClosingPercent + i.concessionPercent) / 100;
  const breakEvenSalePrice =
    saleCostRate < 1 ? allInCost / (1 - saleCostRate) : 0;
  const allInCostPerSqFt = i.houseSqFt > 0 ? allInCost / i.houseSqFt : 0;
  const resaleValuePerSqFt = i.houseSqFt > 0 ? salePrice / i.houseSqFt : 0;
  const spreadPerSqFt = resaleValuePerSqFt - allInCostPerSqFt;
  const grossMarginPercent = salePrice > 0 ? projectProfit / salePrice : 0;
  const marginOfSafety =
    salePrice > 0 ? (salePrice - breakEvenSalePrice) / salePrice : 0;

  // Builder metrics
  const yieldOnRisk = allInCost > 0 ? projectProfit / allInCost : 0;
  const ltv = salePrice > 0 ? allInCost / salePrice : 0;
  const equityMultiple =
    investorCashOutlay > 0 ? investorCashReturned / investorCashOutlay : 0;

  return {
    architectureCost,
    hardCost,
    softCosts,
    lotClosing,
    contingency,
    annualPropertyTax,
    monthlyPropertyTax,
    monthlyCarrying,
    constructionCarrying,
    totalCarryingCosts,
    domMonths,
    domCarrying,
    domInterest,
    totalDOMCosts,
    totalHoldingMonths,
    totalProjectCost,
    loanAmount,
    derivedLTC,
    loanPointsCost,
    constructionInterest,
    extensionFee,
    totalFinancingCost,
    allInCost,
    salePrice,
    realtorFee,
    sellerClosing,
    concessions,
    netSaleProceeds,
    projectProfit,
    builderGrossIncome,
    investorGrossIncome,
    investorCashOutlay,
    investorCashReturned,
    investorROI,
    annualizedROI,
    breakEvenSalePrice,
    allInCostPerSqFt,
    resaleValuePerSqFt,
    spreadPerSqFt,
    grossMarginPercent,
    marginOfSafety,
    yieldOnRisk,
    ltv,
    equityMultiple,
  };
}

export interface StressResult {
  label: string;
  investorGrossIncome: number;
  investorROI: number;
  annualizedROI: number;
}

export function runSensitivity(inputs: DealInputs): StressResult[] {
  const down10 = { ...inputs };
  if (down10.resaleMode === 'perSqFt') {
    down10.resalePerSqFt = inputs.resalePerSqFt * 0.9;
  } else {
    down10.resaleFMV = inputs.resaleFMV * 0.9;
  }
  const r1 = calculate(down10);

  const costUp = {
    ...inputs,
    buildCostPerSqFt: inputs.buildCostPerSqFt * 1.1,
  };
  const r2 = calculate(costUp);

  const longer = { ...inputs, timelineMonths: inputs.timelineMonths + 3 };
  const r3 = calculate(longer);

  // DOM doubles — house sits longer than expected
  const longDOM = { ...inputs, daysOnMarket: inputs.daysOnMarket * 2 };
  const r4 = calculate(longDOM);

  return [
    {
      label: 'Sale price −10%',
      investorGrossIncome: r1.investorGrossIncome,
      investorROI: r1.investorROI,
      annualizedROI: r1.annualizedROI,
    },
    {
      label: 'Build cost +10%',
      investorGrossIncome: r2.investorGrossIncome,
      investorROI: r2.investorROI,
      annualizedROI: r2.annualizedROI,
    },
    {
      label: 'Timeline +3 months',
      investorGrossIncome: r3.investorGrossIncome,
      investorROI: r3.investorROI,
      annualizedROI: r3.annualizedROI,
    },
    {
      label: `DOM doubles (${inputs.daysOnMarket * 2} days)`,
      investorGrossIncome: r4.investorGrossIncome,
      investorROI: r4.investorROI,
      annualizedROI: r4.annualizedROI,
    },
  ];
}

/**
 * Generate sale price sensitivity table — 6 scenarios at $10/sqft decrements
 * starting from the user's input sale price per sqft.
 * Matches the builder's spreadsheet format.
 */
export function runSalePriceSensitivity(inputs: DealInputs): SalePriceSensitivityRow[] {
  const baseResults = calculate(inputs);
  const allInCosts = baseResults.allInCost;
  const startPrice = inputs.resaleMode === 'perSqFt'
    ? inputs.resalePerSqFt
    : Math.round(inputs.resaleFMV / inputs.houseSqFt);

  const rows: SalePriceSensitivityRow[] = [];

  for (let i = 0; i < 6; i++) {
    const salePricePerSqFt = startPrice - i * 10;
    if (salePricePerSqFt <= 0) break;

    const totalSalePrice = salePricePerSqFt * inputs.houseSqFt;
    const realtorFee = totalSalePrice * (inputs.realtorPercent / 100);
    const closingCosts = totalSalePrice * (inputs.sellerClosingPercent / 100);
    const netProfit = totalSalePrice - realtorFee - closingCosts - allInCosts;
    const yieldOnRisk = allInCosts > 0 ? netProfit / allInCosts : 0;
    const profitSplit = netProfit * (inputs.investorSplitPercent / 100);

    // Investor equity for equity multiple
    const investorEquity = baseResults.investorCashOutlay;
    const equityMultiple = investorEquity > 0 ? (investorEquity + profitSplit) / investorEquity : 0;
    const ltv = totalSalePrice > 0 ? allInCosts / totalSalePrice : 0;

    rows.push({
      salePricePerSqFt,
      totalSalePrice,
      realtorFee,
      closingCosts,
      allInCosts,
      netProfit,
      yieldOnRisk,
      profitSplit,
      equityMultiple,
      ltv,
    });
  }

  return rows;
}
