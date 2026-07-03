import ExcelJS from 'exceljs';
import type { DealInputs, DealResults, DealMeta, SalePriceSensitivityRow } from './types';
import type { StressResult } from './calc';
import { sanitizeForExcel } from './validate';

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

function textRow(ws: ExcelJS.Worksheet, label: string, value: string) {
  ws.addRow([sanitizeForExcel(label), sanitizeForExcel(value)]);
}

function addMetaBlock(ws: ExcelJS.Worksheet, meta: DealMeta) {
  const title = sanitizeForExcel(meta.dealName || 'Spec Home Development Pro Forma');
  const titleRow = ws.addRow([title]);
  titleRow.getCell(1).font = { bold: true, size: 16, color: { argb: 'FF1F2937' } };
  ws.mergeCells(ws.rowCount, 1, ws.rowCount, 2);

  if (meta.address) {
    const r = ws.addRow([sanitizeForExcel(meta.address)]);
    r.getCell(1).font = { size: 11, color: { argb: 'FF6B7280' } };
  }

  const details: string[] = [];
  if (meta.date) details.push(`Date: ${sanitizeForExcel(meta.date)}`);
  if (meta.preparedBy) details.push(`Prepared by: ${sanitizeForExcel(meta.preparedBy)}`);
  if (details.length) {
    const r = ws.addRow([details.join('  |  ')]);
    r.getCell(1).font = { size: 10, color: { argb: 'FF9CA3AF' } };
  }

  ws.addRow([]);
}

function addSimpleExport(
  wb: ExcelJS.Workbook,
  inputs: DealInputs,
  results: DealResults,
  meta: DealMeta,
  salePriceSensitivity: SalePriceSensitivityRow[],
) {
  const ws = wb.addWorksheet('Deal Analysis');
  ws.getColumn(1).width = 32;
  for (let i = 2; i <= 8; i++) ws.getColumn(i).width = 16;

  addMetaBlock(ws, meta);

  // Cost Summary
  headerRow(ws, 'COST SUMMARY', 'Amount');
  dataRow(ws, `Build Cost (${inputs.houseSqFt.toLocaleString()} sf x $${inputs.buildCostPerSqFt}/sf)`, results.hardCost);
  dataRow(ws, 'Land Basis', inputs.lotPrice);
  dataRow(ws, 'Soft Costs', results.softCosts);
  dataRow(ws, 'Interest Carry', results.constructionInterest);
  subtotalRow(ws, 'All-In Costs', results.allInCost);

  ws.addRow([]);
  ws.addRow([]);

  // Sensitivity Table
  const cols = salePriceSensitivity.length;
  const sensHeaders = ['', ...salePriceSensitivity.map((r) => `$${r.salePricePerSqFt}/sf`)];
  const hdr = ws.addRow(sensHeaders);
  for (let i = 1; i <= cols + 1; i++) {
    hdr.getCell(i).fill = HEADER_FILL;
    hdr.getCell(i).font = HEADER_FONT;
  }

  // Sale Price per sqft label row
  const spRow = ws.addRow(['Sale Price per sqft', ...salePriceSensitivity.map((r) => `$${r.salePricePerSqFt}.00`)]);
  spRow.getCell(1).font = BOLD;

  // Total Sale Price
  const tspRow = ws.addRow(['Total Sale Price', ...salePriceSensitivity.map((r) => r.totalSalePrice)]);
  for (let i = 2; i <= cols + 1; i++) tspRow.getCell(i).numFmt = CURRENCY;

  // Realtor Fee
  const rfRow = ws.addRow([`(-)Realtor Fee - ${inputs.realtorPercent}%`, ...salePriceSensitivity.map((r) => r.realtorFee)]);
  for (let i = 2; i <= cols + 1; i++) rfRow.getCell(i).numFmt = CURRENCY;

  // Closing Costs
  const ccRow = ws.addRow([`(-)Closing Costs - ${inputs.sellerClosingPercent}%`, ...salePriceSensitivity.map((r) => r.closingCosts)]);
  for (let i = 2; i <= cols + 1; i++) ccRow.getCell(i).numFmt = CURRENCY;

  // All in Costs
  const acRow = ws.addRow(['(-) All in Costs', ...salePriceSensitivity.map((r) => r.allInCosts)]);
  for (let i = 2; i <= cols + 1; i++) acRow.getCell(i).numFmt = CURRENCY;

  // Net Profit
  const npRow = ws.addRow(['Net Profit Before Taxes', ...salePriceSensitivity.map((r) => r.netProfit)]);
  npRow.getCell(1).font = BOLD;
  for (let i = 2; i <= cols + 1; i++) {
    npRow.getCell(i).numFmt = CURRENCY;
    npRow.getCell(i).font = BOLD;
    npRow.getCell(i).fill = SUBTOTAL_FILL;
  }
  npRow.getCell(1).fill = SUBTOTAL_FILL;

  // Yield on Risk
  const yrRow = ws.addRow(['Yield on Risk', ...salePriceSensitivity.map((r) => r.yieldOnRisk)]);
  for (let i = 2; i <= cols + 1; i++) yrRow.getCell(i).numFmt = PCT;

  // Profit Split
  const psRow = ws.addRow([`${inputs.investorSplitPercent}/${100 - inputs.investorSplitPercent} Split`, ...salePriceSensitivity.map((r) => r.profitSplit)]);
  for (let i = 2; i <= cols + 1; i++) psRow.getCell(i).numFmt = CURRENCY;

  // Equity Multiple
  const emRow = ws.addRow(['Equity Multiple', ...salePriceSensitivity.map((r) => r.equityMultiple)]);
  for (let i = 2; i <= cols + 1; i++) emRow.getCell(i).numFmt = '0.00';

  ws.addRow([]);

  // LTV
  const ltvRow = ws.addRow(['LTV', ...salePriceSensitivity.map((r) => r.ltv)]);
  for (let i = 2; i <= cols + 1; i++) ltvRow.getCell(i).numFmt = PCT;
}

function addAdvancedExport(
  wb: ExcelJS.Workbook,
  inputs: DealInputs,
  results: DealResults,
  sensitivity: StressResult[],
  meta: DealMeta,
) {
  // ── TAB 1: Deal Summary (builder-safe) ──
  const ws1 = wb.addWorksheet('Deal Summary');
  ws1.getColumn(1).width = 48;
  ws1.getColumn(2).width = 18;

  addMetaBlock(ws1, meta);

  headerRow(ws1, 'SOURCES & USES', 'Amount');

  sectionRow(ws1, 'SOURCES');
  dataRow(ws1, 'Investor Equity', results.investorCashOutlay);
  dataRow(ws1, 'Construction Loan', results.loanAmount);
  subtotalRow(ws1, 'Total Sources', results.investorCashOutlay + results.loanAmount);

  ws1.addRow([]);
  sectionRow(ws1, 'USES — Investor Equity');
  dataRow(ws1, 'Lot Purchase', inputs.lotPrice);
  dataRow(ws1, 'Lot Closing Costs', results.lotClosing);
  dataRow(ws1, 'Engineering', inputs.engineeringFee);
  const archLabel = inputs.architectureMode === 'perSqFt'
    ? `Architecture ($${inputs.architecturePerSqFt.toFixed(2)}/sf x ${inputs.houseSqFt.toLocaleString()} sf)`
    : 'Architecture (flat fee)';
  dataRow(ws1, archLabel, results.architectureCost);
  dataRow(ws1, 'Perc Test', inputs.percTest);
  dataRow(ws1, 'Builder Fee', inputs.builderFee);

  ws1.addRow([]);
  sectionRow(ws1, 'USES — Construction Loan');
  dataRow(ws1, `Hard Build Cost (${inputs.houseSqFt.toLocaleString()} sf x $${inputs.buildCostPerSqFt}/sf)`, results.hardCost);
  dataRow(ws1, `Contingency (${inputs.contingencyPercent}%)`, results.contingency);

  ws1.addRow([]);
  sectionRow(ws1, 'CARRYING COSTS');
  dataRow(ws1, `POA/HOA ($${inputs.poaMonthly}/mo x ${inputs.timelineMonths} mo)`, inputs.poaMonthly * inputs.timelineMonths);
  const taxBasisLabel = inputs.taxBasis === 'lot' ? 'lot purchase price' : 'resale value';
  dataRow(ws1, `Property Tax (${taxBasisLabel} basis, ${inputs.millageRate} mills, 20% ratio)`, results.monthlyPropertyTax * inputs.timelineMonths);
  subtotalRow(ws1, `Total Carrying Costs (${inputs.timelineMonths} months)`, results.totalCarryingCosts);

  ws1.addRow([]);
  subtotalRow(ws1, 'Total Project Cost', results.totalProjectCost);

  ws1.addRow([]);
  sectionRow(ws1, 'FINANCING COSTS');
  dataRow(ws1, `Loan Points (${inputs.loanPointsPercent}%)`, results.loanPointsCost);
  dataRow(ws1, `Construction Interest (${inputs.annualRate}% x ${inputs.carryFactor}% draw factor)`, results.constructionInterest);
  if (results.extensionFee > 0) {
    dataRow(ws1, 'Loan Extension Fee (1% — total hold > 12 mo)', results.extensionFee);
  }
  subtotalRow(ws1, 'Total Financing Cost', results.totalFinancingCost);

  ws1.addRow([]);
  sectionRow(ws1, `DAYS ON MARKET (${inputs.daysOnMarket} days — loan 100% drawn)`);
  dataRow(ws1, 'DOM Carrying Costs (POA + tax)', results.domCarrying);
  dataRow(ws1, 'DOM Interest (full draw)', results.domInterest);
  subtotalRow(ws1, 'Total DOM Costs', results.totalDOMCosts);

  ws1.addRow([]);
  subtotalRow(ws1, 'ALL-IN COST', results.allInCost);

  // Sale
  ws1.addRow([]);
  ws1.addRow([]);
  headerRow(ws1, 'SALE', 'Amount');
  subtotalRow(ws1, 'Total Sale Price', results.salePrice);
  dataRow(ws1, `Realtor Fee (${inputs.realtorPercent}%)`, results.realtorFee);
  dataRow(ws1, `Seller Closing Costs (${inputs.sellerClosingPercent}%)`, results.sellerClosing);
  if (results.concessions > 0) {
    dataRow(ws1, `Buyer Concessions (${inputs.concessionPercent}%)`, results.concessions);
  }
  subtotalRow(ws1, 'Net Sale Proceeds', results.netSaleProceeds);

  // Project Economics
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

  // Key Metrics
  ws1.addRow([]);
  ws1.addRow([]);
  headerRow(ws1, 'KEY METRICS', '');
  dataRow(ws1, 'Break-Even Sale Price', results.breakEvenSalePrice);
  dataRow(ws1, 'All-In Cost per SF', results.allInCostPerSqFt, '$#,##0.00');
  dataRow(ws1, 'Resale Value per SF', results.resaleValuePerSqFt, '$#,##0.00');
  dataRow(ws1, 'Spread per SF', results.spreadPerSqFt, '$#,##0.00');
  dataRow(ws1, 'Gross Margin', results.grossMarginPercent, PCT);
  dataRow(ws1, 'Loan-to-Cost', results.derivedLTC, PCT);
  textRow(ws1, 'Timeline', `${inputs.timelineMonths} months`);

  // ── TAB 2: Investor Analysis (internal) ──
  const ws2 = wb.addWorksheet('Investor Analysis');
  ws2.getColumn(1).width = 48;
  ws2.getColumn(2).width = 18;
  ws2.getColumn(3).width = 18;
  ws2.getColumn(4).width = 18;

  addMetaBlock(ws2, { ...meta, dealName: (meta.dealName || 'Deal') + ' — Investor Analysis' });

  headerRow(ws2, 'INVESTOR CASH FLOWS', 'Amount');
  sectionRow(ws2, 'Equity Components');
  dataRow(ws2, 'Lot Purchase', inputs.lotPrice);
  dataRow(ws2, 'Lot Closing', results.lotClosing);
  dataRow(ws2, 'Builder Fee', inputs.builderFee);
  dataRow(ws2, 'Soft Costs (engineering + architecture + perc)', results.softCosts);
  if (inputs.interestCarryTreatment === 'outOfPocket') {
    dataRow(ws2, 'Plus: Financing Costs (out of pocket)', results.totalFinancingCost);
  }
  subtotalRow(ws2, 'Investor Cash Outlay', results.investorCashOutlay);
  ws2.addRow([]);
  dataRow(ws2, 'Investor Gross Income', results.investorGrossIncome);
  subtotalRow(ws2, 'Investor Cash Returned', results.investorCashReturned);

  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'RETURNS', '');
  dataRow(ws2, 'Investor ROI', results.investorROI, PCT);
  dataRow(ws2, 'Annualized ROI', results.annualizedROI, PCT);
  dataRow(ws2, 'Gross Margin', results.grossMarginPercent, PCT);
  dataRow(ws2, 'Margin of Safety', results.marginOfSafety, PCT);
  dataRow(ws2, 'Break-Even Sale Price', results.breakEvenSalePrice);

  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'FINANCING DETAILS', '');
  dataRow(ws2, 'Loan Amount', results.loanAmount);
  dataRow(ws2, 'Loan-to-Cost (derived)', results.derivedLTC, PCT);
  dataRow(ws2, 'Annual Rate', inputs.annualRate / 100, PCT);
  textRow(ws2, 'Loan Term', `${inputs.timelineMonths} months`);
  dataRow(ws2, 'Loan Points', results.loanPointsCost);
  dataRow(ws2, 'Carry Factor', inputs.carryFactor / 100, PCT);
  dataRow(ws2, 'Construction Interest', results.constructionInterest);
  dataRow(ws2, `DOM Interest (${inputs.daysOnMarket} days, 100% drawn)`, results.domInterest);
  if (results.extensionFee > 0) {
    dataRow(ws2, 'Extension Fee (1%)', results.extensionFee);
  }
  textRow(ws2, 'Interest Treatment', inputs.interestCarryTreatment === 'outOfPocket' ? 'Out of pocket' : 'Capitalized into cost');
  textRow(ws2, 'Total Holding Period', `${results.totalHoldingMonths.toFixed(1)} months (${inputs.timelineMonths} build + ${inputs.daysOnMarket} DOM)`);

  ws2.addRow([]);
  ws2.addRow([]);
  headerRow(ws2, 'CARRYING COSTS DETAIL', '');
  dataRow(ws2, 'POA/HOA Monthly', inputs.poaMonthly);
  dataRow(ws2, 'Property Tax Monthly', results.monthlyPropertyTax);
  dataRow(ws2, 'Property Tax Annual', results.annualPropertyTax);
  textRow(ws2, 'Tax Basis', inputs.taxBasis === 'lot' ? 'Lot purchase price' : 'Completed resale value');
  textRow(ws2, 'Assessment Ratio', `${inputs.assessmentRatio}% (Arkansas)`);
  textRow(ws2, 'Millage Rate', `${inputs.millageRate}`);
  textRow(ws2, 'Homestead Credit', 'Not applied (spec build / entity)');
  subtotalRow(ws2, `Total Carrying (${inputs.timelineMonths} mo)`, results.totalCarryingCosts);

  // Sensitivity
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
}

export async function exportDealToExcel(
  inputs: DealInputs,
  results: DealResults,
  sensitivity: StressResult[],
  meta: DealMeta,
  salePriceSensitivity?: SalePriceSensitivityRow[],
) {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'Spec Home Analyzer';

  if (inputs.analysisMode === 'simple' && salePriceSensitivity) {
    addSimpleExport(wb, inputs, results, meta, salePriceSensitivity);
  } else {
    addAdvancedExport(wb, inputs, results, sensitivity, meta);
  }

  // Download
  const buffer = await wb.xlsx.writeBuffer();
  const blob = new Blob([buffer], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeName = sanitizeForExcel(meta.dealName || 'spec-home-deal');
  const filename = safeName.replace(/[^a-zA-Z0-9-_ ]/g, '').replace(/\s+/g, '_') || 'spec-home-deal';
  a.download = `${filename}_ProForma.xlsx`;
  a.click();
  URL.revokeObjectURL(url);
}
