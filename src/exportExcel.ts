import ExcelJS from 'exceljs';
import type { DealInputs, DealResults, DealMeta } from './types';
import type { StressResult } from './calc';

const HEADER_FILL: ExcelJS.FillPattern = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FF1F2937' },
};
const HEADER_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  color: { argb: 'FFFFFFFF' },
  size: 11,
};
const SECTION_FILL: ExcelJS.FillPattern = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFF3F4F6' },
};
const SECTION_FONT: Partial<ExcelJS.Font> = {
  bold: true,
  size: 11,
  color: { argb: 'FF1F2937' },
};
const SUBTOTAL_FILL: ExcelJS.FillPattern = {
  type: 'pattern',
  pattern: 'solid',
  fgColor: { argb: 'FFE5E7EB' },
};
const BOLD: Partial<ExcelJS.Font> = { bold: true, size: 11 };
const CURRENCY = '$#,##0';
const PCT = '0.0%';

function sectionRow(ws: ExcelJS.Worksheet, label: string) {
  const row = ws.addRow([label]);
  row.getCell(1).fill = SECTION_FILL;
  row.getCell(1).font = SECTION_FONT;
  row.getCell(2).fill = SECTION_FILL;
  return row;
}

function dataRow(ws: ExcelJS.Worksheet, label: string, value: number, fmt: string = CURRENCY) {
  const row = ws.addRow([label, value]);
  row.getCell(2).numFmt = fmt;
  return row;
}

function subtotalRow(ws: ExcelJS.Worksheet, label: string, value: number, fmt: string = CURRENCY) {
  const row = ws.addRow([label, value]);
  row.getCell(1).font = BOLD;
  row.getCell(2).font = BOLD;
  row.getCell(2).numFmt = fmt;
  row.getCell(1).fill = SUBTOTAL_FILL;
  row.getCell(2).fill = SUBTOTAL_FILL;
  return row;
}

function headerRow(ws: ExcelJS.Worksheet, ...labels: string[]) {
  const row = ws.addRow(labels);
  labels.forEach((_, i) => {
    row.getCell(i + 1).fill = HEADER_FILL;
    row.getCell(i + 1).font = HEADER_FONT;
  });
  return row;
}

function addMetaBlock(ws: ExcelJS.Worksheet, meta: DealMeta) {
  const titleRow = ws.addRow([meta.dealName || 'Spec Home Development Pro Forma']);
  titleRow.getCell(1).font = { bold: true, size: 16, color: { argb: 'FF1F2937' } };
  ws.mergeCells(ws.rowCount, 1, ws.rowCount, 2);

  if (meta.address) {
    const r = ws.addRow([meta.address]);
    r.getCell(1).font = { size: 11, color: { argb: 'FF6B7280' } };
  }

  const details: string[] = [];
  if (meta.date) details.push(`Date: ${meta.date}`);
  if (meta.preparedBy) details.push(`Prepared by: ${meta.preparedBy}`);
  if (details.length) {
    const r = ws.addRow([details.join('  |  ')]);
    r.getCell(1).font = { size: 10, color: { argb: 'FF9CA3AF' } };
  }

  ws.addRow([]);
}

export async function exportDealToExcel(
  inputs: DealInputs,
  results: DealResults,
  sensitivity: StressResult[],
  meta: DealMeta,
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Spec Home Analyzer';

  // ────────────────────────────────────────────
  // TAB 1: Deal Summary (builder-safe)
  // ────────────────────────────────────────────
  const ws1 = wb.addWorksheet('Deal Summary');
  ws1.getColumn(1).width = 38;
  ws1.getColumn(2).width = 18;

  addMetaBlock(ws1, meta);

  // --- Sources & Uses ---
  headerRow(ws1, 'SOURCES & USES', 'Amount');

  sectionRow(ws1, 'SOURCES');
  const investorEquity = results.investorCashOutlay;
  dataRow(ws1, 'Investor Equity', investorEquity);
  dataRow(ws1, 'Construction Loan', results.loanAmount);
  subtotalRow(ws1, 'Total Sources', investorEquity + results.loanAmount);

  ws1.addRow([]);
  sectionRow(ws1, 'USES');
  dataRow(ws1, 'Lot Purchase', inputs.lotPrice);
  dataRow(ws1, 'Lot Closing Costs', results.lotClosing);
  dataRow(ws1, 'Engineering', inputs.engineeringFee);
  dataRow(ws1, 'Architecture', inputs.architectureFee);
  dataRow(ws1, 'Perc Test', inputs.percTest);
  dataRow(ws1, 'Permits / Impact / Utility Tap', inputs.permits);
  dataRow(ws1, `Hard Build Cost (${inputs.houseSqFt.toLocaleString()} sf × $${inputs.buildCostPerSqFt}/sf)`, results.hardCost);
  dataRow(ws1, 'Site Work', inputs.siteWork);
  dataRow(ws1, `Contingency (${inputs.contingencyPercent}%)`, results.contingency);
  dataRow(ws1, `Holding Costs (${inputs.monthlyHolding.toLocaleString()}/mo × ${inputs.timelineMonths} mo)`, results.holdingCosts);
  dataRow(ws1, 'Builder Fee', inputs.builderFee);
  subtotalRow(ws1, 'Total Project Cost', results.totalProjectCost);

  ws1.addRow([]);
  sectionRow(ws1, 'FINANCING COSTS');
  dataRow(ws1, `Loan Points (${inputs.loanPointsPercent}%)`, results.loanPointsCost);
  dataRow(ws1, `Interest Carry (${inputs.annualRate}% × ${inputs.carryFactor}% draw factor)`, results.interestCarry);
  subtotalRow(ws1, 'Total Financing Cost', results.totalFinancingCost);

  ws1.addRow([]);
  subtotalRow(ws1, 'ALL-IN COST', results.allInCost);

  // --- Sale Assumptions ---
  ws1.addRow([]);
  ws1.addRow([]);
  headerRow(ws1, 'SALE ASSUMPTIONS', 'Amount');
  dataRow(ws1, 'Projected Sale Price', results.salePrice);
  dataRow(ws1, `Realtor Fee (${inputs.realtorPercent}%)`, results.realtorFee);
  dataRow(ws1, `Seller Closing Costs (${inputs.sellerClosingPercent}%)`, results.sellerClosing);
  if (results.concessions > 0) {
    dataRow(ws1, `Buyer Concessions (${inputs.concessionPercent}%)`, results.concessions);
  }
  subtotalRow(ws1, 'Net Sale Proceeds', results.netSaleProceeds);

  // --- Project Economics ---
  ws1.addRow([]);
  ws1.addRow([]);
  headerRow(ws1, 'PROJECT ECONOMICS', 'Amount');
  subtotalRow(ws1, 'Project Profit', results.projectProfit);

  ws1.addRow([]);
  sectionRow(ws1, 'PROFIT SPLIT');
  dataRow(ws1, 'Builder Fee (off the top)', inputs.builderFee);
  dataRow(ws1, `Builder Profit Share (${100 - inputs.investorSplitPercent}%)`, (100 - inputs.investorSplitPercent) / 100 * results.projectProfit);
  subtotalRow(ws1, 'Builder Total Gross Income', results.builderGrossIncome);
  ws1.addRow([]);
  dataRow(ws1, `Investor Profit Share (${inputs.investorSplitPercent}%)`, results.investorGrossIncome);

  // --- Key Metrics ---
  ws1.addRow([]);
  ws1.addRow([]);
  headerRow(ws1, 'KEY METRICS', '');
  dataRow(ws1, 'Break-Even Sale Price', results.breakEvenSalePrice);
  dataRow(ws1, 'All-In Cost per SF', results.allInCostPerSqFt, '$#,##0.00');
  dataRow(ws1, 'Resale Value per SF', results.resaleValuePerSqFt, '$#,##0.00');
  dataRow(ws1, 'Spread per SF', results.spreadPerSqFt, '$#,##0.00');
  dataRow(ws1, 'Gross Margin', results.grossMarginPercent, PCT);
  dataRow(ws1, `Timeline`, inputs.timelineMonths + ' months' as unknown as number, '@');
  // Fix: timeline as text
  ws1.getRow(ws1.rowCount).getCell(2).value = `${inputs.timelineMonths} months`;
  ws1.getRow(ws1.rowCount).getCell(2).numFmt = '@';

  // ────────────────────────────────────────────
  // TAB 2: Investor Analysis (internal)
  // ────────────────────────────────────────────
  const ws2 = wb.addWorksheet('Investor Analysis');
  ws2.getColumn(1).width = 38;
  ws2.getColumn(2).width = 18;
  ws2.getColumn(3).width = 18;
  ws2.getColumn(4).width = 18;

  addMetaBlock(ws2, { ...meta, dealName: (meta.dealName || 'Deal') + ' — Investor Analysis' });

  // --- Investor Cash Flows ---
  headerRow(ws2, 'INVESTOR CASH FLOWS', 'Amount');
  dataRow(ws2, 'Total Project Cost', results.totalProjectCost);
  dataRow(ws2, 'Less: Construction Loan', -results.loanAmount);
  dataRow(ws2, 'Plus: Loan Points', results.loanPointsCost);
  if (inputs.interestCarryTreatment === 'outOfPocket') {
    dataRow(ws2, 'Plus: Interest Carry (out of pocket)', results.interestCarry);
  }
  subtotalRow(ws2, 'Investor Cash Outlay', results.investorCashOutlay);
  ws2.addRow([]);
  dataRow(ws2, 'Investor Gross Income', results.investorGrossIncome);
  subtotalRow(ws2, 'Investor Cash Returned', results.investorCashReturned);

  // --- Returns ---
  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'RETURNS', '');
  dataRow(ws2, 'Investor ROI', results.investorROI, PCT);
  dataRow(ws2, 'Annualized ROI', results.annualizedROI, PCT);
  dataRow(ws2, 'Gross Margin', results.grossMarginPercent, PCT);
  dataRow(ws2, 'Margin of Safety', results.marginOfSafety, PCT);
  dataRow(ws2, 'Break-Even Sale Price', results.breakEvenSalePrice);

  // --- Financing Details ---
  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'FINANCING DETAILS', '');
  dataRow(ws2, 'Loan Amount', results.loanAmount);
  dataRow(ws2, 'Loan to Cost', inputs.ltcPercent / 100, PCT);
  dataRow(ws2, 'Annual Rate', inputs.annualRate / 100, PCT);
  ws2.addRow([`Loan Term`, `${inputs.loanTermMonths} months`]);
  dataRow(ws2, 'Loan Points', results.loanPointsCost);
  dataRow(ws2, 'Carry Factor', inputs.carryFactor / 100, PCT);
  dataRow(ws2, 'Interest Carry', results.interestCarry);
  ws2.addRow(['Interest Treatment', inputs.interestCarryTreatment === 'outOfPocket' ? 'Out of pocket' : 'Capitalized']);

  // --- Sensitivity ---
  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'SENSITIVITY ANALYSIS', 'Investor Income', 'ROI', 'Annualized');

  const baseRow = ws2.addRow(['Base Case', results.investorGrossIncome, results.investorROI, results.annualizedROI]);
  baseRow.getCell(1).font = BOLD;
  baseRow.getCell(2).numFmt = CURRENCY;
  baseRow.getCell(3).numFmt = PCT;
  baseRow.getCell(4).numFmt = PCT;

  for (const s of sensitivity) {
    const row = ws2.addRow([s.label, s.investorGrossIncome, s.investorROI, s.annualizedROI]);
    row.getCell(2).numFmt = CURRENCY;
    row.getCell(3).numFmt = PCT;
    row.getCell(4).numFmt = PCT;
    if (s.investorGrossIncome < 0) {
      row.getCell(2).font = { color: { argb: 'FFDC2626' } };
    }
  }

  // Generate and download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const filename = (meta.dealName || 'spec-home-deal').replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_');
  a.download = `${filename}_ProForma.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
