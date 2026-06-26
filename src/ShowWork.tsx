import type { DealInputs, DealResults } from './types';
import { fmtCurrency, fmtPercent } from './format';

function n(v: number): string {
  return v.toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
}

function n2(v: number): string {
  return v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function Step({
  label,
  formula,
  work,
  result,
}: {
  label: string;
  formula: string;
  work: string;
  result: string;
}) {
  return (
    <div className="py-3 border-b border-gray-100 last:border-0">
      <div className="font-semibold text-gray-900 text-sm mb-1">{label}</div>
      <div className="text-xs text-gray-500 font-mono mb-0.5">{formula}</div>
      <div className="text-sm text-gray-700 font-mono">{work}</div>
      <div className="text-sm font-semibold text-gray-900 font-mono mt-0.5">
        = {result}
      </div>
    </div>
  );
}

export default function ShowWork({
  inputs: i,
  results: r,
}: {
  inputs: DealInputs;
  results: DealResults;
}) {
  const builderSplitPct = 100 - i.investorSplitPercent;
  const saleCostRate = i.realtorPercent + i.sellerClosingPercent + i.concessionPercent;
  const taxBasisValue = i.taxBasis === 'lot' ? i.lotPrice : r.salePrice;
  const taxBasisLabel = i.taxBasis === 'lot' ? 'lot price' : 'resale value';

  return (
    <div className="space-y-1">
      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
        Cost Build-Up
      </h4>

      <Step
        label="Hard Build Cost"
        formula="houseSqFt × buildCostPerSqFt (includes site work, permits, impact fees)"
        work={`${n(i.houseSqFt)} sf × $${n(i.buildCostPerSqFt)}/sf`}
        result={fmtCurrency(r.hardCost)}
      />

      <Step
        label="Architecture Cost"
        formula={i.architectureMode === 'perSqFt' ? 'architecturePerSqFt × houseSqFt' : 'Flat fee'}
        work={
          i.architectureMode === 'perSqFt'
            ? `$${n2(i.architecturePerSqFt)}/sf × ${n(i.houseSqFt)} sf`
            : fmtCurrency(i.architectureFee)
        }
        result={fmtCurrency(r.architectureCost)}
      />

      <Step
        label="Soft Costs"
        formula="engineering + architecture + perc"
        work={`${fmtCurrency(i.engineeringFee)} + ${fmtCurrency(r.architectureCost)} + ${fmtCurrency(i.percTest)}`}
        result={fmtCurrency(r.softCosts)}
      />

      <Step
        label="Lot Closing Costs"
        formula="lotPrice × lotClosingPercent"
        work={`${fmtCurrency(i.lotPrice)} × ${n2(i.lotClosingPercent)}%`}
        result={fmtCurrency(r.lotClosing)}
      />

      <Step
        label="Contingency"
        formula="hardCost × contingencyPercent"
        work={`${fmtCurrency(r.hardCost)} × ${n2(i.contingencyPercent)}%`}
        result={fmtCurrency(r.contingency)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Carrying Costs
      </h4>

      <Step
        label="Annual Property Tax"
        formula={`${taxBasisLabel} × assessmentRatio × millageRate / 1000 (no homestead credit)`}
        work={`${fmtCurrency(taxBasisValue)} × ${n2(i.assessmentRatio)}% × ${n2(i.millageRate)} / 1000`}
        result={`${fmtCurrency(r.annualPropertyTax)}/yr (${fmtCurrency(r.monthlyPropertyTax)}/mo)`}
      />

      <Step
        label="Monthly Carrying Costs"
        formula="POA/HOA + monthly property tax"
        work={`${fmtCurrency(i.poaMonthly)} + ${fmtCurrency(r.monthlyPropertyTax)}`}
        result={`${fmtCurrency(r.monthlyCarrying)}/mo`}
      />

      <Step
        label="Construction Carrying Costs"
        formula="monthlyCarrying × timelineMonths"
        work={`${fmtCurrency(r.monthlyCarrying)}/mo × ${i.timelineMonths} months`}
        result={fmtCurrency(r.constructionCarrying)}
      />

      <Step
        label="Total Project Cost (TPC)"
        formula="lotPrice + lotClosing + softCosts + hardCost + contingency + constructionCarrying + builderFee"
        work={`${fmtCurrency(i.lotPrice)} + ${fmtCurrency(r.lotClosing)} + ${fmtCurrency(r.softCosts)} + ${fmtCurrency(r.hardCost)} + ${fmtCurrency(r.contingency)} + ${fmtCurrency(r.constructionCarrying)} + ${fmtCurrency(i.builderFee)}`}
        result={fmtCurrency(r.totalProjectCost)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Financing
      </h4>

      <Step
        label="Investor Equity (Cash Outlay before financing)"
        formula="lotPrice + lotClosing + builderFee + softCosts"
        work={`${fmtCurrency(i.lotPrice)} + ${fmtCurrency(r.lotClosing)} + ${fmtCurrency(i.builderFee)} + ${fmtCurrency(r.softCosts)}`}
        result={fmtCurrency(i.lotPrice + r.lotClosing + i.builderFee + r.softCosts)}
      />

      <Step
        label="Loan Amount (funds construction + carrying)"
        formula="hardCost + contingency + constructionCarrying"
        work={`${fmtCurrency(r.hardCost)} + ${fmtCurrency(r.contingency)} + ${fmtCurrency(r.constructionCarrying)}`}
        result={fmtCurrency(r.loanAmount)}
      />

      <Step
        label="Derived Loan-to-Cost"
        formula="loanAmount / TPC"
        work={`${fmtCurrency(r.loanAmount)} / ${fmtCurrency(r.totalProjectCost)}`}
        result={fmtPercent(r.derivedLTC)}
      />

      <Step
        label="Loan Points Cost"
        formula="loanPointsPercent × loanAmount"
        work={`${n2(i.loanPointsPercent)}% × ${fmtCurrency(r.loanAmount)}`}
        result={fmtCurrency(r.loanPointsCost)}
      />

      <Step
        label="Construction Interest"
        formula="loanAmount × annualRate × (timelineMonths / 12) × carryFactor"
        work={`${fmtCurrency(r.loanAmount)} × ${n2(i.annualRate)}% × (${i.timelineMonths}/12) × ${n2(i.carryFactor)}%`}
        result={fmtCurrency(r.constructionInterest)}
      />

      {r.extensionFee > 0 && (
        <Step
          label="Loan Extension Fee"
          formula="1% of loanAmount (total holding exceeds 12 months)"
          work={`1% × ${fmtCurrency(r.loanAmount)}`}
          result={fmtCurrency(r.extensionFee)}
        />
      )}

      <Step
        label="Total Financing Cost"
        formula={`loanPoints + constructionInterest${r.extensionFee > 0 ? ' + extensionFee' : ''}`}
        work={`${fmtCurrency(r.loanPointsCost)} + ${fmtCurrency(r.constructionInterest)}${r.extensionFee > 0 ? ` + ${fmtCurrency(r.extensionFee)}` : ''}`}
        result={fmtCurrency(r.totalFinancingCost)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Days on Market ({i.daysOnMarket} days — loan 100% drawn)
      </h4>

      <Step
        label="DOM Period"
        formula="daysOnMarket / 30"
        work={`${i.daysOnMarket} days / 30`}
        result={`${r.domMonths.toFixed(1)} months`}
      />

      <Step
        label="DOM Carrying Costs"
        formula="monthlyCarrying × domMonths"
        work={`${fmtCurrency(r.monthlyCarrying)}/mo × ${r.domMonths.toFixed(1)} months`}
        result={fmtCurrency(r.domCarrying)}
      />

      <Step
        label="DOM Interest (100% drawn)"
        formula="loanAmount × annualRate × (domMonths / 12)"
        work={`${fmtCurrency(r.loanAmount)} × ${n2(i.annualRate)}% × (${r.domMonths.toFixed(1)}/12)`}
        result={fmtCurrency(r.domInterest)}
      />

      <Step
        label="Total DOM Costs"
        formula="domCarrying + domInterest"
        work={`${fmtCurrency(r.domCarrying)} + ${fmtCurrency(r.domInterest)}`}
        result={fmtCurrency(r.totalDOMCosts)}
      />

      <Step
        label="Total Holding Period"
        formula="timelineMonths + domMonths"
        work={`${i.timelineMonths} + ${r.domMonths.toFixed(1)}`}
        result={`${r.totalHoldingMonths.toFixed(1)} months`}
      />

      <Step
        label="All-In Cost"
        formula="TPC + financingCost + domCosts"
        work={`${fmtCurrency(r.totalProjectCost)} + ${fmtCurrency(r.totalFinancingCost)} + ${fmtCurrency(r.totalDOMCosts)}`}
        result={fmtCurrency(r.allInCost)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Sale
      </h4>

      <Step
        label="Sale Price"
        formula={i.resaleMode === 'perSqFt' ? 'resalePerSqFt × houseSqFt' : 'Direct FMV'}
        work={
          i.resaleMode === 'perSqFt'
            ? `$${n(i.resalePerSqFt)}/sf × ${n(i.houseSqFt)} sf`
            : fmtCurrency(i.resaleFMV)
        }
        result={fmtCurrency(r.salePrice)}
      />

      <Step
        label="Realtor Fee"
        formula="salePrice × realtorPercent"
        work={`${fmtCurrency(r.salePrice)} × ${n2(i.realtorPercent)}%`}
        result={fmtCurrency(r.realtorFee)}
      />

      <Step
        label="Seller Closing Costs"
        formula="salePrice × sellerClosingPercent"
        work={`${fmtCurrency(r.salePrice)} × ${n2(i.sellerClosingPercent)}%`}
        result={fmtCurrency(r.sellerClosing)}
      />

      {i.concessionPercent > 0 && (
        <Step
          label="Buyer Concessions"
          formula="salePrice × concessionPercent"
          work={`${fmtCurrency(r.salePrice)} × ${n2(i.concessionPercent)}%`}
          result={fmtCurrency(r.concessions)}
        />
      )}

      <Step
        label="Net Sale Proceeds"
        formula="salePrice − realtorFee − sellerClosing − concessions"
        work={`${fmtCurrency(r.salePrice)} − ${fmtCurrency(r.realtorFee)} − ${fmtCurrency(r.sellerClosing)}${r.concessions > 0 ? ` − ${fmtCurrency(r.concessions)}` : ''}`}
        result={fmtCurrency(r.netSaleProceeds)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Profit &amp; Split
      </h4>

      <Step
        label="Project Profit"
        formula="netSaleProceeds − allInCost"
        work={`${fmtCurrency(r.netSaleProceeds)} − ${fmtCurrency(r.allInCost)}`}
        result={fmtCurrency(r.projectProfit)}
      />

      <Step
        label="Builder Gross Income"
        formula="builderFee + (builderSplit% × projectProfit)"
        work={`${fmtCurrency(i.builderFee)} + (${builderSplitPct}% × ${fmtCurrency(r.projectProfit)})`}
        result={fmtCurrency(r.builderGrossIncome)}
      />

      <Step
        label="Investor Gross Income"
        formula="investorSplit% × projectProfit"
        work={`${i.investorSplitPercent}% × ${fmtCurrency(r.projectProfit)}`}
        result={fmtCurrency(r.investorGrossIncome)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Investor Cash Flows
      </h4>

      <Step
        label="Investor Cash Outlay"
        formula={
          i.interestCarryTreatment === 'outOfPocket'
            ? 'lotPrice + lotClosing + builderFee + softCosts + financingCosts (out of pocket)'
            : 'lotPrice + lotClosing + builderFee + softCosts (financing capitalized)'
        }
        work={
          i.interestCarryTreatment === 'outOfPocket'
            ? `${fmtCurrency(i.lotPrice)} + ${fmtCurrency(r.lotClosing)} + ${fmtCurrency(i.builderFee)} + ${fmtCurrency(r.softCosts)} + ${fmtCurrency(r.totalFinancingCost)}`
            : `${fmtCurrency(i.lotPrice)} + ${fmtCurrency(r.lotClosing)} + ${fmtCurrency(i.builderFee)} + ${fmtCurrency(r.softCosts)}`
        }
        result={fmtCurrency(r.investorCashOutlay)}
      />

      <Step
        label="Investor Cash Returned"
        formula="investorCashOutlay + investorGrossIncome"
        work={`${fmtCurrency(r.investorCashOutlay)} + ${fmtCurrency(r.investorGrossIncome)}`}
        result={fmtCurrency(r.investorCashReturned)}
      />

      <Step
        label="Investor ROI"
        formula="investorGrossIncome / investorCashOutlay"
        work={`${fmtCurrency(r.investorGrossIncome)} / ${fmtCurrency(r.investorCashOutlay)}`}
        result={fmtPercent(r.investorROI)}
      />

      <Step
        label="Annualized ROI"
        formula="investorROI × (12 / totalHoldingMonths)"
        work={`${fmtPercent(r.investorROI)} × (12 / ${r.totalHoldingMonths.toFixed(1)})`}
        result={fmtPercent(r.annualizedROI)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Key Metrics
      </h4>

      <Step
        label="Break-Even Sale Price"
        formula="allInCost / (1 − realtorPct − sellerClosingPct − concessionPct)"
        work={`${fmtCurrency(r.allInCost)} / (1 − ${n2(saleCostRate)}%)`}
        result={fmtCurrency(r.breakEvenSalePrice)}
      />

      <Step
        label="All-In Cost per SF"
        formula="allInCost / houseSqFt"
        work={`${fmtCurrency(r.allInCost)} / ${n(i.houseSqFt)} sf`}
        result={`$${n2(r.allInCostPerSqFt)}/sf`}
      />

      <Step
        label="Gross Margin"
        formula="projectProfit / salePrice"
        work={`${fmtCurrency(r.projectProfit)} / ${fmtCurrency(r.salePrice)}`}
        result={fmtPercent(r.grossMarginPercent)}
      />

      <Step
        label="Margin of Safety"
        formula="(salePrice − breakEvenSalePrice) / salePrice"
        work={`(${fmtCurrency(r.salePrice)} − ${fmtCurrency(r.breakEvenSalePrice)}) / ${fmtCurrency(r.salePrice)}`}
        result={fmtPercent(r.marginOfSafety)}
      />
    </div>
  );
}
