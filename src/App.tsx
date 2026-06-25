import { useState, useMemo, useCallback } from 'react';
import type { DealInputs, DealMeta, Scenario } from './types';
import { DEFAULT_INPUTS } from './defaults';
import { calculate, runSensitivity } from './calc';
import { fmtCurrency, fmtPercent, fmtPerSqFt } from './format';
import { clamp, parseNum } from './validate';
import { loadScenarios, saveScenario, deleteScenario } from './scenarios';
// Lazy-load ExcelJS only when user clicks Export (saves ~900KB from initial bundle)
const exportDealToExcel = (...args: Parameters<typeof import('./exportExcel').exportDealToExcel>) =>
  import('./exportExcel').then((mod) => mod.exportDealToExcel(...args));
import ShowWork from './ShowWork';

const DEFAULT_META: DealMeta = {
  dealName: '',
  address: '',
  date: new Date().toISOString().slice(0, 10),
  preparedBy: '',
};

function NumField({
  label,
  value,
  onChange,
  prefix,
  suffix,
  min = 0,
  max = 100_000_000,
  step,
  helpText,
}: {
  label: string;
  value: number;
  onChange: (v: number) => void;
  prefix?: string;
  suffix?: string;
  min?: number;
  max?: number;
  step?: number;
  helpText?: string;
}) {
  const [raw, setRaw] = useState(String(value));
  const [focused, setFocused] = useState(false);

  const display = focused ? raw : String(value);

  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      <div className="flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 bg-white">
        {prefix && (
          <span className="px-2 text-gray-500 bg-gray-50 border-r border-gray-300 py-2 text-sm">
            {prefix}
          </span>
        )}
        <input
          type="text"
          inputMode="decimal"
          value={display}
          step={step}
          className="w-full px-3 py-2 text-sm text-gray-900 focus:outline-none"
          onFocus={() => {
            setFocused(true);
            setRaw(String(value));
          }}
          onBlur={() => {
            setFocused(false);
            const parsed = parseNum(raw, value);
            const clamped = clamp(parsed, min, max);
            onChange(clamped);
            setRaw(String(clamped));
          }}
          onChange={(e) => {
            setRaw(e.target.value);
            const parsed = parseNum(e.target.value, value);
            if (Number.isFinite(parsed)) {
              onChange(clamp(parsed, min, max));
            }
          }}
        />
        {suffix && (
          <span className="px-2 text-gray-500 bg-gray-50 border-l border-gray-300 py-2 text-sm whitespace-nowrap">
            {suffix}
          </span>
        )}
      </div>
      {helpText && <p className="text-xs text-gray-500 mt-0.5">{helpText}</p>}
    </div>
  );
}

function TextField({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        maxLength={120}
        className="border border-gray-300 rounded-lg px-3 py-2 text-sm text-gray-900 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 focus:outline-none"
      />
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-3">
      <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
        {title}
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">{children}</div>
    </div>
  );
}

function WaterfallRow({
  label,
  value,
  indent = false,
  bold = false,
  border = false,
}: {
  label: string;
  value: number;
  indent?: boolean;
  bold?: boolean;
  border?: boolean;
}) {
  return (
    <div
      className={`flex justify-between py-1.5 ${indent ? 'pl-4' : ''} ${bold ? 'font-semibold text-gray-900' : 'text-gray-700'} ${border ? 'border-t border-gray-300 pt-2' : ''}`}
    >
      <span className="text-sm">{label}</span>
      <span className="text-sm font-mono">{fmtCurrency(value)}</span>
    </div>
  );
}

function MetricCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string;
  color?: 'green' | 'red' | 'amber' | 'default';
}) {
  const colorClass =
    color === 'green'
      ? 'text-green-700 bg-green-50 border-green-200'
      : color === 'red'
        ? 'text-red-700 bg-red-50 border-red-200'
        : color === 'amber'
          ? 'text-amber-700 bg-amber-50 border-amber-200'
          : 'text-gray-900 bg-white border-gray-200';

  return (
    <div className={`rounded-xl border p-4 ${colorClass}`}>
      <div className="text-xs font-medium uppercase tracking-wider opacity-70 mb-1">
        {label}
      </div>
      <div className="text-xl font-bold">{value}</div>
    </div>
  );
}

function roiColor(roi: number): 'green' | 'red' | 'amber' {
  if (roi >= 0.15) return 'green';
  if (roi >= 0.05) return 'amber';
  return 'red';
}

function marginColor(margin: number): 'green' | 'red' | 'amber' {
  if (margin >= 0.12) return 'green';
  if (margin >= 0.06) return 'amber';
  return 'red';
}

export default function App() {
  const [inputs, setInputs] = useState<DealInputs>({ ...DEFAULT_INPUTS });
  const [meta, setMeta] = useState<DealMeta>({ ...DEFAULT_META });
  const [showDetails, setShowDetails] = useState(false);
  const [showWork, setShowWork] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>(loadScenarios);
  const [scenarioName, setScenarioName] = useState('');

  const set = useCallback(
    <K extends keyof DealInputs>(key: K, val: DealInputs[K]) => {
      setInputs((prev) => ({ ...prev, [key]: val }));
    },
    [],
  );

  const setM = useCallback(
    <K extends keyof DealMeta>(key: K, val: DealMeta[K]) => {
      setMeta((prev) => ({ ...prev, [key]: val }));
    },
    [],
  );

  const results = useMemo(() => calculate(inputs), [inputs]);
  const sensitivity = useMemo(() => runSensitivity(inputs), [inputs]);

  const handleSave = () => {
    const name = scenarioName.trim();
    if (!name) return;
    setScenarios(saveScenario(name, inputs, meta));
    setScenarioName('');
  };

  const handleLoad = (s: Scenario) => {
    setInputs({ ...s.inputs });
    if (s.meta) setMeta({ ...s.meta });
  };

  const handleDelete = (name: string) => {
    setScenarios(deleteScenario(name));
  };

  const handleReset = () => {
    setInputs({ ...DEFAULT_INPUTS });
    setMeta({ ...DEFAULT_META });
  };

  const handleExport = () => {
    exportDealToExcel(inputs, results, sensitivity, meta);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Spec Home Profitability Analyzer
            </h1>
            <p className="text-xs text-gray-500">
              Model spec development deals — all math runs in your browser
            </p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={handleExport}
              className="text-sm px-3 py-1.5 rounded-lg bg-green-600 text-white font-medium hover:bg-green-700 transition-colors"
            >
              Export to Excel
            </button>
            <button
              onClick={handleReset}
              className="text-sm px-3 py-1.5 rounded-lg border border-gray-300 text-gray-600 hover:bg-gray-100 transition-colors"
            >
              Reset to Defaults
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT: Inputs */}
          <div className="lg:col-span-5 space-y-6">
            {/* Deal Info */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Deal Info
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <TextField
                  label="Deal Name"
                  value={meta.dealName}
                  onChange={(v) => setM('dealName', v)}
                  placeholder="e.g. Lot 12 Pine Ridge"
                />
                <TextField
                  label="Address"
                  value={meta.address}
                  onChange={(v) => setM('address', v)}
                  placeholder="e.g. 123 Main St, Anytown"
                />
                <TextField
                  label="Date"
                  value={meta.date}
                  onChange={(v) => setM('date', v)}
                  type="date"
                />
                <TextField
                  label="Prepared By"
                  value={meta.preparedBy}
                  onChange={(v) => setM('preparedBy', v)}
                  placeholder="Your name"
                />
              </div>
            </div>

            {/* Basic Inputs */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">
                Deal Inputs
              </h2>
              <Section title="Property">
                <NumField
                  label="Lot Price"
                  value={inputs.lotPrice}
                  onChange={(v) => set('lotPrice', v)}
                  prefix="$"
                />
                <NumField
                  label="House Size"
                  value={inputs.houseSqFt}
                  onChange={(v) => set('houseSqFt', v)}
                  suffix="sf"
                  min={100}
                  max={50000}
                />
                <NumField
                  label="Build Cost"
                  value={inputs.buildCostPerSqFt}
                  onChange={(v) => set('buildCostPerSqFt', v)}
                  prefix="$"
                  suffix="/sf"
                  min={1}
                  max={1000}
                />
                <NumField
                  label="Timeline"
                  value={inputs.timelineMonths}
                  onChange={(v) => set('timelineMonths', v)}
                  suffix="months"
                  min={1}
                  max={60}
                />
              </Section>

              <Section title="Resale Value">
                <div className="sm:col-span-2 flex items-center gap-3 mb-1">
                  <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={inputs.resaleMode === 'perSqFt'}
                      onChange={() => set('resaleMode', 'perSqFt')}
                      className="accent-blue-600"
                    />
                    Per sq ft
                  </label>
                  <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                    <input
                      type="radio"
                      checked={inputs.resaleMode === 'fmv'}
                      onChange={() => set('resaleMode', 'fmv')}
                      className="accent-blue-600"
                    />
                    Direct FMV
                  </label>
                </div>
                {inputs.resaleMode === 'perSqFt' ? (
                  <NumField
                    label="Resale $/sf"
                    value={inputs.resalePerSqFt}
                    onChange={(v) => set('resalePerSqFt', v)}
                    prefix="$"
                    suffix="/sf"
                    min={1}
                    max={5000}
                  />
                ) : (
                  <NumField
                    label="Fair Market Value"
                    value={inputs.resaleFMV}
                    onChange={(v) => set('resaleFMV', v)}
                    prefix="$"
                  />
                )}
              </Section>
            </div>

            {/* Detailed Expenses Toggle */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <button
                onClick={() => setShowDetails(!showDetails)}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
              >
                <span className="font-semibold text-gray-900">
                  Detailed Expenses &amp; Terms
                </span>
                <span className="text-gray-400 text-lg">
                  {showDetails ? '▲' : '▼'}
                </span>
              </button>

              {showDetails && (
                <div className="px-5 pb-5 space-y-5 border-t border-gray-100">
                  <div className="pt-4">
                    <Section title="Soft Costs">
                      <NumField
                        label="Engineering"
                        value={inputs.engineeringFee}
                        onChange={(v) => set('engineeringFee', v)}
                        prefix="$"
                      />
                      <NumField
                        label="Architecture"
                        value={inputs.architectureFee}
                        onChange={(v) => set('architectureFee', v)}
                        prefix="$"
                      />
                      <NumField
                        label="Perc Test"
                        value={inputs.percTest}
                        onChange={(v) => set('percTest', v)}
                        prefix="$"
                      />
                      <NumField
                        label="Permits / Impact / Utility Tap"
                        value={inputs.permits}
                        onChange={(v) => set('permits', v)}
                        prefix="$"
                      />
                    </Section>
                  </div>

                  <Section title="Hard & Holding Costs">
                    <NumField
                      label="Site Work"
                      value={inputs.siteWork}
                      onChange={(v) => set('siteWork', v)}
                      prefix="$"
                    />
                    <NumField
                      label="Lot Closing Costs"
                      value={inputs.lotClosingPercent}
                      onChange={(v) => set('lotClosingPercent', v)}
                      suffix="%"
                      max={10}
                      step={0.1}
                    />
                    <NumField
                      label="Contingency"
                      value={inputs.contingencyPercent}
                      onChange={(v) => set('contingencyPercent', v)}
                      suffix="% of hard cost"
                      max={30}
                      step={0.5}
                    />
                    <NumField
                      label="Monthly Holding Costs"
                      value={inputs.monthlyHolding}
                      onChange={(v) => set('monthlyHolding', v)}
                      prefix="$"
                      suffix="/mo"
                    />
                  </Section>

                  <Section title="Sale Costs">
                    <NumField
                      label="Realtor Fee"
                      value={inputs.realtorPercent}
                      onChange={(v) => set('realtorPercent', v)}
                      suffix="%"
                      max={10}
                      step={0.5}
                    />
                    <NumField
                      label="Seller Closing"
                      value={inputs.sellerClosingPercent}
                      onChange={(v) => set('sellerClosingPercent', v)}
                      suffix="%"
                      max={10}
                      step={0.25}
                    />
                    <NumField
                      label="Buyer Concessions"
                      value={inputs.concessionPercent}
                      onChange={(v) => set('concessionPercent', v)}
                      suffix="%"
                      max={10}
                      step={0.25}
                    />
                  </Section>

                  <Section title="Financing">
                    <NumField
                      label="Loan to Cost (LTC)"
                      value={inputs.ltcPercent}
                      onChange={(v) => set('ltcPercent', v)}
                      suffix="%"
                      max={100}
                      helpText="Percent of total project cost the lender will fund"
                    />
                    <NumField
                      label="Construction Loan Rate"
                      value={inputs.annualRate}
                      onChange={(v) => set('annualRate', v)}
                      suffix="% annual"
                      max={25}
                      step={0.25}
                    />
                    <NumField
                      label="Loan Term"
                      value={inputs.loanTermMonths}
                      onChange={(v) => set('loanTermMonths', v)}
                      suffix="months"
                      min={1}
                      max={60}
                    />
                    <NumField
                      label="Loan Points"
                      value={inputs.loanPointsPercent}
                      onChange={(v) => set('loanPointsPercent', v)}
                      suffix="%"
                      max={10}
                      step={0.25}
                    />
                    <NumField
                      label="Interest Carry Factor"
                      value={inputs.carryFactor}
                      onChange={(v) => set('carryFactor', v)}
                      suffix="%"
                      max={100}
                      helpText="Average % of loan drawn over the term. 55% is typical for staged draws."
                    />
                    <div className="flex flex-col gap-1">
                      <label className="text-sm font-medium text-gray-700">
                        Interest Carry Treatment
                      </label>
                      <select
                        value={inputs.interestCarryTreatment}
                        onChange={(e) =>
                          set(
                            'interestCarryTreatment',
                            e.target.value as 'outOfPocket' | 'capitalized',
                          )
                        }
                        className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                      >
                        <option value="outOfPocket">
                          Paid out of pocket (default)
                        </option>
                        <option value="capitalized">
                          Capitalized into cost
                        </option>
                      </select>
                    </div>
                  </Section>

                  <Section title="Deal Terms">
                    <NumField
                      label="Builder Fee"
                      value={inputs.builderFee}
                      onChange={(v) => set('builderFee', v)}
                      prefix="$"
                    />
                    <NumField
                      label="Investor Profit Split"
                      value={inputs.investorSplitPercent}
                      onChange={(v) => set('investorSplitPercent', v)}
                      suffix="%"
                      max={100}
                    />
                  </Section>
                </div>
              )}
            </div>

            {/* Scenario Save/Load */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                Saved Scenarios
              </h3>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Scenario name"
                  value={scenarioName}
                  onChange={(e) => setScenarioName(e.target.value)}
                  maxLength={60}
                  className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                />
                <button
                  onClick={handleSave}
                  disabled={!scenarioName.trim()}
                  className="px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Save
                </button>
              </div>
              {scenarios.length > 0 && (
                <div className="space-y-1.5 max-h-40 overflow-y-auto">
                  {scenarios.map((s) => (
                    <div
                      key={s.name}
                      className="flex items-center justify-between bg-gray-50 rounded-lg px-3 py-2"
                    >
                      <button
                        onClick={() => handleLoad(s)}
                        className="text-sm text-blue-600 hover:text-blue-800 font-medium truncate text-left flex-1"
                      >
                        {s.name}
                      </button>
                      <button
                        onClick={() => handleDelete(s.name)}
                        className="text-xs text-red-500 hover:text-red-700 ml-2 shrink-0"
                      >
                        Delete
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Results */}
          <div className="lg:col-span-7 space-y-6">
            {/* Primary Metrics */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <MetricCard
                label="Builder Gross Income"
                value={fmtCurrency(results.builderGrossIncome)}
                color={results.builderGrossIncome > 0 ? 'green' : 'red'}
              />
              <MetricCard
                label="Investor Gross Income"
                value={fmtCurrency(results.investorGrossIncome)}
                color={results.investorGrossIncome > 0 ? 'green' : 'red'}
              />
              <MetricCard
                label="Investor Cash Outlay"
                value={fmtCurrency(results.investorCashOutlay)}
              />
              <MetricCard
                label="Investor Cash Returned"
                value={fmtCurrency(results.investorCashReturned)}
                color={results.investorCashReturned > results.investorCashOutlay ? 'green' : 'red'}
              />
              <MetricCard
                label="Investor ROI"
                value={fmtPercent(results.investorROI)}
                color={roiColor(results.investorROI)}
              />
              <MetricCard
                label="Annualized ROI"
                value={fmtPercent(results.annualizedROI)}
                color={roiColor(results.annualizedROI)}
              />
            </div>

            {/* Top Tier Metrics */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Key Metrics
              </h3>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                <MetricCard
                  label="Break-Even Sale Price"
                  value={fmtCurrency(results.breakEvenSalePrice)}
                />
                <MetricCard
                  label="All-In Cost / sf"
                  value={fmtPerSqFt(results.allInCostPerSqFt)}
                />
                <MetricCard
                  label="Resale Value / sf"
                  value={fmtPerSqFt(results.resaleValuePerSqFt)}
                />
                <MetricCard
                  label="Spread / sf"
                  value={fmtPerSqFt(results.spreadPerSqFt)}
                  color={results.spreadPerSqFt > 0 ? 'green' : 'red'}
                />
                <MetricCard
                  label="Gross Margin"
                  value={fmtPercent(results.grossMarginPercent)}
                  color={marginColor(results.grossMarginPercent)}
                />
                <MetricCard
                  label="Margin of Safety"
                  value={fmtPercent(results.marginOfSafety)}
                  color={results.marginOfSafety >= 0.15 ? 'green' : results.marginOfSafety >= 0.08 ? 'amber' : 'red'}
                />
              </div>
            </div>

            {/* Cost Waterfall */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Cost Waterfall
              </h3>
              <div className="divide-y divide-gray-100">
                <WaterfallRow label="Lot Price" value={inputs.lotPrice} indent />
                <WaterfallRow label="Lot Closing" value={results.lotClosing} indent />
                <WaterfallRow label="Soft Costs" value={results.softCosts} indent />
                <WaterfallRow label="Hard Build Cost" value={results.hardCost} indent />
                <WaterfallRow label="Site Work" value={inputs.siteWork} indent />
                <WaterfallRow label="Contingency" value={results.contingency} indent />
                <WaterfallRow label="Holding Costs" value={results.holdingCosts} indent />
                <WaterfallRow label="Builder Fee" value={inputs.builderFee} indent />
                <WaterfallRow label="Total Project Cost" value={results.totalProjectCost} bold border />
                <WaterfallRow label="Loan Points" value={results.loanPointsCost} indent />
                <WaterfallRow label="Interest Carry" value={results.interestCarry} indent />
                <WaterfallRow label="Total Financing Cost" value={results.totalFinancingCost} bold border />
                <WaterfallRow label="All-In Cost" value={results.allInCost} bold border />
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200 divide-y divide-gray-100">
                <WaterfallRow label="Sale Price" value={results.salePrice} bold />
                <WaterfallRow label="Realtor Fee" value={-results.realtorFee} indent />
                <WaterfallRow label="Seller Closing" value={-results.sellerClosing} indent />
                {results.concessions > 0 && (
                  <WaterfallRow label="Concessions" value={-results.concessions} indent />
                )}
                <WaterfallRow label="Net Sale Proceeds" value={results.netSaleProceeds} bold border />
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200 divide-y divide-gray-100">
                <WaterfallRow label="Project Profit" value={results.projectProfit} bold />
                <WaterfallRow
                  label={`Builder Share (fee + ${100 - inputs.investorSplitPercent}%)`}
                  value={results.builderGrossIncome}
                  indent
                />
                <WaterfallRow
                  label={`Investor Share (${inputs.investorSplitPercent}%)`}
                  value={results.investorGrossIncome}
                  indent
                />
              </div>

              <div className="mt-4 pt-4 border-t border-gray-200 divide-y divide-gray-100">
                <WaterfallRow label="Loan Amount" value={results.loanAmount} indent />
                <WaterfallRow label="Investor Cash Outlay" value={results.investorCashOutlay} bold border />
                <WaterfallRow label="Investor Cash Returned" value={results.investorCashReturned} bold />
              </div>
            </div>

            {/* Show Work */}
            <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
              <button
                onClick={() => setShowWork(!showWork)}
                className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
              >
                <span className="font-semibold text-gray-900">
                  Show Work — Full Calculation Chain
                </span>
                <span className="text-gray-400 text-lg">
                  {showWork ? '▲' : '▼'}
                </span>
              </button>
              {showWork && (
                <div className="px-5 pb-5 border-t border-gray-100">
                  <ShowWork inputs={inputs} results={results} />
                </div>
              )}
            </div>

            {/* Sensitivity */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Sensitivity Analysis
              </h3>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-gray-500 border-b border-gray-200">
                      <th className="pb-2 pr-4 font-medium">Stress Case</th>
                      <th className="pb-2 px-4 font-medium text-right">
                        Investor Income
                      </th>
                      <th className="pb-2 px-4 font-medium text-right">ROI</th>
                      <th className="pb-2 pl-4 font-medium text-right">
                        Annualized
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    <tr className="border-b border-gray-100 text-gray-700">
                      <td className="py-2 pr-4 font-medium">Base case</td>
                      <td className="py-2 px-4 text-right font-mono">
                        {fmtCurrency(results.investorGrossIncome)}
                      </td>
                      <td className="py-2 px-4 text-right font-mono">
                        {fmtPercent(results.investorROI)}
                      </td>
                      <td className="py-2 pl-4 text-right font-mono">
                        {fmtPercent(results.annualizedROI)}
                      </td>
                    </tr>
                    {sensitivity.map((s) => (
                      <tr
                        key={s.label}
                        className="border-b border-gray-100 text-gray-700"
                      >
                        <td className="py-2 pr-4">{s.label}</td>
                        <td
                          className={`py-2 px-4 text-right font-mono ${s.investorGrossIncome < 0 ? 'text-red-600' : ''}`}
                        >
                          {fmtCurrency(s.investorGrossIncome)}
                        </td>
                        <td
                          className={`py-2 px-4 text-right font-mono ${s.investorROI < 0 ? 'text-red-600' : ''}`}
                        >
                          {fmtPercent(s.investorROI)}
                        </td>
                        <td
                          className={`py-2 pl-4 text-right font-mono ${s.annualizedROI < 0 ? 'text-red-600' : ''}`}
                        >
                          {fmtPercent(s.annualizedROI)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
