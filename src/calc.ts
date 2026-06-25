import type { DealInputs, DealResults } from './types';

export function calculate(i: DealInputs): DealResults {
  const hardCost = i.houseSqFt * i.buildCostPerSqFt;

  const softCosts = i.engineeringFee + i.architectureFee + i.percTest + i.permits;

  const lotClosing = i.lotPrice * (i.lotClosingPercent / 100);

  const contingency = hardCost * (i.contingencyPercent / 100);

  const holdingCosts = i.monthlyHolding * i.timelineMonths;

  const totalProjectCost =
    i.lotPrice +
    lotClosing +
    softCosts +
    hardCost +
    i.siteWork +
    contingency +
    holdingCosts +
    i.builderFee;

  // Financing
  const constructionSideCosts = totalProjectCost - i.lotPrice - lotClosing;
  let loanAmount = (i.ltcPercent / 100) * totalProjectCost;
  if (loanAmount > constructionSideCosts) {
    loanAmount = constructionSideCosts;
  }

  const loanPointsCost = (i.loanPointsPercent / 100) * loanAmount;
  const interestCarry =
    loanAmount *
    (i.annualRate / 100) *
    (i.loanTermMonths / 12) *
    (i.carryFactor / 100);
  const totalFinancingCost = loanPointsCost + interestCarry;

  // All in cost
  const allInCost = totalProjectCost + totalFinancingCost;

  // Sale
  const salePrice =
    i.resaleMode === 'perSqFt' ? i.resalePerSqFt * i.houseSqFt : i.resaleFMV;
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
  let investorCashOutlay =
    totalProjectCost -
    loanAmount +
    loanPointsCost +
    (i.interestCarryTreatment === 'outOfPocket' ? interestCarry : 0);

  const lotPlusClosing = i.lotPrice + lotClosing;
  if (investorCashOutlay < lotPlusClosing) {
    investorCashOutlay = lotPlusClosing;
  }

  const investorCashReturned = investorCashOutlay + investorGrossIncome;

  // Returns
  const investorROI =
    investorCashOutlay > 0 ? investorGrossIncome / investorCashOutlay : 0;
  const annualizedROI =
    i.timelineMonths > 0 ? investorROI * (12 / i.timelineMonths) : 0;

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

  return {
    hardCost,
    softCosts,
    lotClosing,
    contingency,
    holdingCosts,
    totalProjectCost,
    loanAmount,
    loanPointsCost,
    interestCarry,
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
  };
}

export interface StressResult {
  label: string;
  investorGrossIncome: number;
  investorROI: number;
  annualizedROI: number;
}

export function runSensitivity(inputs: DealInputs): StressResult[] {
  // Sale price down 10%
  const down10 = { ...inputs };
  if (down10.resaleMode === 'perSqFt') {
    down10.resalePerSqFt = inputs.resalePerSqFt * 0.9;
  } else {
    down10.resaleFMV = inputs.resaleFMV * 0.9;
  }
  const r1 = calculate(down10);

  // Build cost up 10%
  const costUp = { ...inputs, buildCostPerSqFt: inputs.buildCostPerSqFt * 1.1 };
  const r2 = calculate(costUp);

  // Timeline +3 months
  const longer = {
    ...inputs,
    timelineMonths: inputs.timelineMonths + 3,
    loanTermMonths: inputs.loanTermMonths + 3,
  };
  const r3 = calculate(longer);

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
  ];
}
