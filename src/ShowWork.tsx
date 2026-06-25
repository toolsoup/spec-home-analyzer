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

  return (
    <div className="space-y-1">
      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
        Cost Build-Up
      </h4>

      <Step
        label="Hard Build Cost"
        formula="houseSqFt × buildCostPerSqFt"
        work={`${n(i.houseSqFt)} sf × $${n(i.buildCostPerSqFt)}/sf`}
        result={fmtCurrency(r.hardCost)}
      />

      <Step
        label="Soft Costs"
        formula="engineering + architecture + perc + permits"
        work={`${fmtCurrency(i.engineeringFee)} + ${fmtCurrency(i.architectureFee)} + ${fmtCurrency(i.percTest)} + ${fmtCurrency(i.permits)}`}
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

      <Step
        label="Holding Costs"
        formula="monthlyHolding × timelineMonths"
        work={`${fmtCurrency(i.monthlyHolding)}/mo × ${i.timelineMonths} months`}
        result={fmtCurrency(r.holdingCosts)}
      />

      <Step
        label="Total Project Cost (TPC)"
        formula="lotPrice + lotClosing + softCosts + hardCost + siteWork + contingency + holdingCosts + builderFee"
        work={`${fmtCurrency(i.lotPrice)} + ${fmtCurrency(r.lotClosing)} + ${fmtCurrency(r.softCosts)} + ${fmtCurrency(r.hardCost)} + ${fmtCurrency(i.siteWork)} + ${fmtCurrency(r.contingency)} + ${fmtCurrency(r.holdingCosts)} + ${fmtCurrency(i.builderFee)}`}
        result={fmtCurrency(r.totalProjectCost)}
      />

      <h4 className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
        Financing
      </h4>

      <Step
        label="Loan Amount"
        formula={
          r.loanAmount < (i.ltcPercent / 100) * r.totalProjectCost
            ? 'LTC% × TPC → capped at construction-side costs (TPC − lotPrice − lotClosing)'
            : 'LTC% × TPC'
        }
        work={
          r.loanAmount < (i.ltcPercent / 100) * r.totalProjectCost
            ? `${n2(i.ltcPercent)}% × ${fmtCurrency(r.totalProjectCost)} = ${fmtCurrency((i.ltcPercent / 100) * r.totalProjectCost)} → capped at ${fmtCurrency(r.totalProjectCost)} − ${fmtCurrency(i.lotPrice)} − ${fmtCurrency(r.lotClosing)}`
            : `${n2(i.ltcPercent)}% × ${fmtCurrency(r.totalProjectCost)}`
        }
        result={fmtCurrency(r.loanAmount)}
      />

      <Step
        label="Loan Points Cost"
        formula="loanPointsPercent × loanAmount"
        work={`${n2(i.loanPointsPercent)}% × ${fmtCurrency(r.loanAmount)}`}
        result={fmtCurrency(r.loanPointsCost)}
      />

      <Step
        label="Interest Carry"
        formula="loanAmount × annualRate × (loanTermMonths / 12) × carryFactor"
        work={`${fmtCurrency(r.loanAmount)} × ${n2(i.annualRate)}% × (${i.loanTermMonths}/12) × ${n2(i.carryFactor)}%`}
        result={fmtCurrency(r.interestCarry)}
      />

      <Step
        label="Total Financing Cost"
        formula="loanPoints + interestCarry"
        work={`${fmtCurrency(r.loanPointsCost)} + ${fmtCurrency(r.interestCarry)}`}
        result={fmtCurrency(r.totalFinancingCost)}
      />

      <Step
        label="All-In Cost"
        formula="TPC + totalFinancingCost"
        work={`${fmtCurrency(r.totalProjectCost)} + ${fmtCurrency(r.totalFinancingCost)}`}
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
            : `${fmtCurrency(i.resaleFMV)}`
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
        formula={`(TPC − loanAmount) + loanPoints${i.interestCarryTreatment === 'outOfPocket' ? ' + interestCarry' : ''} (floor: lotPrice + lotClosing)`}
        work={`(${fmtCurrency(r.totalProjectCost)} − ${fmtCurrency(r.loanAmount)}) + ${fmtCurrency(r.loanPointsCost)}${i.interestCarryTreatment === 'outOfPocket' ? ` + ${fmtCurrency(r.interestCarry)}` : ''}`}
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
        formula="investorROI × (12 / timelineMonths)"
        work={`${fmtPercent(r.investorROI)} × (12 / ${i.timelineMonths})`}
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
