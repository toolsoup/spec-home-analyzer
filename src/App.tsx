import { useState, useMemo, useCallback, useRef } from 'react';
import type { DealInputs, DealMeta, Scenario } from './types';
import { DEFAULT_INPUTS, ADVANCED_DEFAULTS } from './defaults';
import { calculate, runSensitivity, runSalePriceSensitivity } from './calc';
import { fmtCurrency, fmtPercent, fmtPerSqFt } from './format';
import { clamp, parseNum } from './validate';
import { loadScenarios, saveScenario, deleteScenario, renameScenario } from './scenarios';
import ShowWork from './ShowWork';

const exportDealToExcel = (...args: Parameters<typeof import('./exportExcel').exportDealToExcel>) =>
  import('./exportExcel').then((mod) => mod.exportDealToExcel(...args));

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
  disabled,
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
  disabled?: boolean;
}) {
  const [raw, setRaw] = useState(String(value));
  const [focused, setFocused] = useState(false);
  const prevValueRef = useRef(value);

  // Sync raw state when value changes externally (e.g. scenario load)
  if (prevValueRef.current !== value && !focused) {
    setRaw(String(value));
    prevValueRef.current = value;
  }

  const display = focused ? raw : String(value);

  return (
    <div className="flex flex-col gap-1">
      <label className="text-sm font-medium text-gray-700">{label}</label>
      <div className={`flex items-center border border-gray-300 rounded-lg overflow-hidden focus-within:ring-2 focus-within:ring-blue-500 focus-within:border-blue-500 ${disabled ? 'bg-gray-100' : 'bg-white'}`}>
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
          disabled={disabled}
          className={`w-full px-3 py-2 text-sm focus:outline-none ${disabled ? 'text-gray-500 bg-gray-100 cursor-not-allowed' : 'text-gray-900'}`}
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
  large,
}: {
  label: string;
  value: string;
  color?: 'green' | 'red' | 'amber' | 'default';
  large?: boolean;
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
      <div className={`font-bold ${large ? 'text-2xl' : 'text-xl'}`}>{value}</div>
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

function profitColor(profit: number): 'green' | 'red' | 'amber' {
  if (profit > 0) return 'green';
  return 'red';
}

export default function App() {
  const [inputs, setInputs] = useState<DealInputs>({ ...DEFAULT_INPUTS });
  const [meta, setMeta] = useState<DealMeta>({ ...DEFAULT_META });
  const [showDetails, setShowDetails] = useState(false);
  const [showWork, setShowWork] = useState(false);
  const [scenarios, setScenarios] = useState<Scenario[]>(loadScenarios);
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const [scenarioName, setScenarioName] = useState('');
  const [editingName, setEditingName] = useState<string | null>(null);
  const [editNameValue, setEditNameValue] = useState('');

  const isSimple = inputs.analysisMode === 'simple';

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
  const salePriceSensitivity = useMemo(() => runSalePriceSensitivity(inputs), [inputs]);

  const handleModeToggle = (mode: 'simple' | 'advanced') => {
    if (mode === inputs.analysisMode) return;
    if (mode === 'advanced') {
      setInputs((prev) => ({ ...prev, ...ADVANCED_DEFAULTS }));
    } else {
      setInputs((prev) => ({
        ...prev,
        analysisMode: 'simple',
        builderFee: 0,
        contingencyPercent: 0,
        lotClosingPercent: 0,
        poaMonthly: 0,
        loanPointsPercent: 0,
        concessionPercent: 0,
      }));
    }
  };

  const handleSave = () => {
    const name = scenarioName.trim();
    if (!name) return;
    setScenarios(saveScenario(name, inputs, meta));
    setActiveScenario(name);
    setScenarioName('');
  };

  const handleSaveActive = () => {
    if (!activeScenario) return;
    setScenarios(saveScenario(activeScenario, inputs, meta));
  };

  const handleLoad = (s: Scenario) => {
    setInputs({ ...s.inputs });
    if (s.meta) setMeta({ ...s.meta });
    setActiveScenario(s.name);
    setScenarioName('');
  };

  const handleDelete = (name: string) => {
    setScenarios(deleteScenario(name));
    if (activeScenario === name) setActiveScenario(null);
  };

  const handleStartRename = (name: string) => {
    setEditingName(name);
    setEditNameValue(name);
  };

  const handleFinishRename = () => {
    if (!editingName) return;
    const newName = editNameValue.trim();
    if (!newName || newName === editingName) {
      setEditingName(null);
      return;
    }
    setScenarios(renameScenario(editingName, newName));
    if (activeScenario === editingName) setActiveScenario(newName);
    setEditingName(null);
  };

  const handleReset = () => {
    setInputs({ ...DEFAULT_INPUTS });
    setMeta({ ...DEFAULT_META });
    setActiveScenario(null);
  };

  const handleExport = () => {
    exportDealToExcel(inputs, results, sensitivity, meta, salePriceSensitivity);
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between flex-wrap gap-2">
          <div>
            <h1 className="text-xl font-bold text-gray-900">
              Spec Home Profitability Analyzer
            </h1>
            <p className="text-xs text-gray-500">
              Model spec development deals — all math runs in your browser
              {activeScenario && (
                <span className="ml-2 text-blue-600 font-medium">
                  — {activeScenario}
                </span>
              )}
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
            {/* Mode Toggle */}
            <div className="bg-white rounded-xl border border-gray-200 p-4">
              <div className="flex items-center gap-1 p-1 bg-gray-100 rounded-lg">
                <button
                  onClick={() => handleModeToggle('simple')}
                  className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    isSimple
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Builder Mode
                </button>
                <button
                  onClick={() => handleModeToggle('advanced')}
                  className={`flex-1 px-4 py-2 rounded-md text-sm font-medium transition-colors ${
                    !isSimple
                      ? 'bg-white text-gray-900 shadow-sm'
                      : 'text-gray-500 hover:text-gray-700'
                  }`}
                >
                  Advanced
                </button>
              </div>
              <p className="text-xs text-gray-500 mt-2 text-center">
                {isSimple
                  ? 'Simplified model — build cost includes builder fee, no contingency or carrying extras'
                  : 'Full detailed model with all cost components'}
              </p>
            </div>

            {/* Deal Info */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">Deal Info</h2>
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
                  placeholder="e.g. 123 Main St, Bella Vista"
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

            {/* Deal Inputs */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-4">
              <h2 className="text-lg font-semibold text-gray-900">Deal Inputs</h2>

              <Section title="Property">
                <NumField
                  label="Land Basis"
                  value={inputs.lotPrice}
                  onChange={(v) => set('lotPrice', v)}
                  prefix="$"
                />
                <NumField
                  label="Build Sqft (HVAC)"
                  value={inputs.houseSqFt}
                  onChange={(v) => set('houseSqFt', v)}
                  suffix="sf"
                  min={100}
                  max={50000}
                />
                <NumField
                  label="Build Cost per Sqft"
                  value={inputs.buildCostPerSqFt}
                  onChange={(v) => set('buildCostPerSqFt', v)}
                  prefix="$"
                  suffix="/sf"
                  min={1}
                  max={1000}
                  helpText={isSimple ? 'All-in including builder fee' : 'Includes site work, permits, impact fees, utility taps'}
                />
                {isSimple && (
                  <NumField
                    label="Soft Costs"
                    value={inputs.softCostFlat}
                    onChange={(v) => set('softCostFlat', v)}
                    prefix="$"
                    helpText="Architectural plans, engineering, etc."
                  />
                )}
                <NumField
                  label="Timeline / Loan Term"
                  value={inputs.timelineMonths}
                  onChange={(v) => set('timelineMonths', v)}
                  suffix="months"
                  min={1}
                  max={60}
                  helpText={results.totalHoldingMonths > 12 ? '1% extension fee applies (total hold > 12 mo)' : undefined}
                />
                {!isSimple && (
                  <NumField
                    label="Days on Market"
                    value={inputs.daysOnMarket}
                    onChange={(v) => set('daysOnMarket', v)}
                    suffix="days"
                    min={0}
                    max={365}
                    helpText="Post-completion holding. Loan is 100% drawn — no carry factor discount."
                  />
                )}
              </Section>

              <Section title="Resale Value">
                {isSimple ? (
                  <NumField
                    label="Sale Price per Sqft"
                    value={inputs.resalePerSqFt}
                    onChange={(v) => {
                      set('resalePerSqFt', v);
                      set('resaleMode', 'perSqFt');
                    }}
                    prefix="$"
                    suffix="/sf"
                    min={1}
                    max={5000}
                    helpText="Starting scenario — table shows 5 more at $10/sf decrements"
                  />
                ) : (
                  <>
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
                  </>
                )}
              </Section>

              {isSimple && (
                <Section title="Sale & Financing">
                  <NumField
                    label="Realtor Fee"
                    value={inputs.realtorPercent}
                    onChange={(v) => set('realtorPercent', v)}
                    suffix="%"
                    max={10}
                    step={0.5}
                  />
                  <NumField
                    label="Closing Costs"
                    value={inputs.sellerClosingPercent}
                    onChange={(v) => set('sellerClosingPercent', v)}
                    suffix="%"
                    max={10}
                    step={0.25}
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
                    label="Interest Carry Factor"
                    value={inputs.carryFactor}
                    onChange={(v) => set('carryFactor', v)}
                    suffix="%"
                    max={100}
                    helpText="Average % of loan drawn over the term. 55% typical for staged draws."
                  />
                  <NumField
                    label="Investor Profit Split"
                    value={inputs.investorSplitPercent}
                    onChange={(v) => set('investorSplitPercent', v)}
                    suffix="%"
                    max={100}
                  />
                </Section>
              )}
            </div>

            {/* Detailed Expenses Toggle — Advanced mode only */}
            {!isSimple && (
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
                        <div className="sm:col-span-2 space-y-2">
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-gray-700">Architecture</span>
                            <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                              <input
                                type="radio"
                                checked={inputs.architectureMode === 'perSqFt'}
                                onChange={() => set('architectureMode', 'perSqFt')}
                                className="accent-blue-600"
                              />
                              Per sq ft
                            </label>
                            <label className="flex items-center gap-1.5 text-sm cursor-pointer">
                              <input
                                type="radio"
                                checked={inputs.architectureMode === 'flat'}
                                onChange={() => set('architectureMode', 'flat')}
                                className="accent-blue-600"
                              />
                              Flat fee
                            </label>
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            {inputs.architectureMode === 'perSqFt' ? (
                              <NumField
                                label="Architecture $/sf"
                                value={inputs.architecturePerSqFt}
                                onChange={(v) => set('architecturePerSqFt', v)}
                                prefix="$"
                                suffix="/sf"
                                min={0}
                                max={50}
                                step={0.05}
                                helpText={`= ${fmtCurrency(inputs.architecturePerSqFt * inputs.houseSqFt)} for ${inputs.houseSqFt.toLocaleString()} sf`}
                              />
                            ) : (
                              <NumField
                                label="Architecture Fee"
                                value={inputs.architectureFee}
                                onChange={(v) => set('architectureFee', v)}
                                prefix="$"
                              />
                            )}
                          </div>
                        </div>
                        <NumField
                          label="Perc Test"
                          value={inputs.percTest}
                          onChange={(v) => set('percTest', v)}
                          prefix="$"
                        />
                      </Section>
                    </div>

                    <Section title="Carrying Costs — POA & Property Tax">
                      <NumField
                        label="POA/HOA Monthly Assessment"
                        value={inputs.poaMonthly}
                        onChange={(v) => set('poaMonthly', v)}
                        prefix="$"
                        suffix="/mo"
                        helpText="Bella Vista improved lot rate (water meter during build). Unimproved/raw land is ~$16–17/mo."
                      />
                      <div className="flex flex-col gap-1">
                        <label className="text-sm font-medium text-gray-700">
                          Property Tax Basis
                        </label>
                        <select
                          value={inputs.taxBasis}
                          onChange={(e) => set('taxBasis', e.target.value as 'lot' | 'resale')}
                          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="lot">Lot purchase price (default)</option>
                          <option value="resale">Completed resale value (conservative)</option>
                        </select>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Builds under 12 months are usually not reassessed before sale, so the lot basis reflects what actually hits at closing. Resale basis is the conservative estimate.
                        </p>
                      </div>
                      <NumField
                        label="Assessment Ratio"
                        value={inputs.assessmentRatio}
                        onChange={() => {}}
                        suffix="% (Arkansas)"
                        disabled
                        helpText="Fixed at 20% for Arkansas residential property"
                      />
                      <NumField
                        label="Total Millage Rate"
                        value={inputs.millageRate}
                        onChange={(v) => set('millageRate', v)}
                        suffix="mills"
                        min={0}
                        max={200}
                        step={0.01}
                        helpText="Default 62.23 is Bella Vista / Bentonville School District. Verify the exact rate for your parcel."
                      />
                      <div className="sm:col-span-2 bg-gray-50 rounded-lg px-3 py-2 text-sm text-gray-600 space-y-1">
                        <div className="flex justify-between">
                          <span>Annual property tax</span>
                          <span className="font-mono">{fmtCurrency(results.annualPropertyTax)}</span>
                        </div>
                        <div className="flex justify-between">
                          <span>Monthly carrying (POA + tax)</span>
                          <span className="font-mono">{fmtCurrency(results.monthlyCarrying)}/mo</span>
                        </div>
                        <div className="flex justify-between font-semibold text-gray-900">
                          <span>Total carrying ({inputs.timelineMonths} mo)</span>
                          <span className="font-mono">{fmtCurrency(results.totalCarryingCosts)}</span>
                        </div>
                        <p className="text-xs text-gray-500 pt-1">No homestead credit applied — spec builds held by an entity do not qualify.</p>
                      </div>
                    </Section>

                    <Section title="Other Costs">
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
                        label="Construction Loan Rate"
                        value={inputs.annualRate}
                        onChange={(v) => set('annualRate', v)}
                        suffix="% annual"
                        max={25}
                        step={0.25}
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
                            set('interestCarryTreatment', e.target.value as 'outOfPocket' | 'capitalized')
                          }
                          className="border border-gray-300 rounded-lg px-3 py-2 text-sm bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        >
                          <option value="capitalized">Capitalized into cost (default)</option>
                          <option value="outOfPocket">Paid out of pocket</option>
                        </select>
                      </div>
                      {results.totalHoldingMonths > 12 && (
                        <div className="sm:col-span-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
                          1% loan extension fee applies — total holding period ({results.totalHoldingMonths.toFixed(1)} mo) exceeds 12-month base term. Extension covers 6 additional months.
                        </div>
                      )}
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
            )}

            {/* Scenarios */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 space-y-3">
              <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider">
                Saved Scenarios
              </h3>

              {/* Save controls */}
              <div className="space-y-2">
                {activeScenario && (
                  <button
                    onClick={handleSaveActive}
                    className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 transition-colors"
                  >
                    Save Changes to "{activeScenario}"
                  </button>
                )}
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={activeScenario ? 'Save as new name...' : 'Scenario name'}
                    value={scenarioName}
                    onChange={(e) => setScenarioName(e.target.value)}
                    maxLength={60}
                    className="flex-1 border border-gray-300 rounded-lg px-3 py-2 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  />
                  <button
                    onClick={handleSave}
                    disabled={!scenarioName.trim()}
                    className="px-4 py-2 bg-gray-700 text-white rounded-lg text-sm font-medium hover:bg-gray-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                  >
                    {activeScenario ? 'Save As' : 'Save'}
                  </button>
                </div>
              </div>

              {/* Scenario list */}
              {scenarios.length > 0 && (
                <div className="space-y-1.5 max-h-48 overflow-y-auto">
                  {scenarios.map((s) => (
                    <div
                      key={s.name}
                      className={`flex items-center justify-between rounded-lg px-3 py-2 ${activeScenario === s.name ? 'bg-blue-50 border border-blue-200' : 'bg-gray-50'}`}
                    >
                      {editingName === s.name ? (
                        <input
                          type="text"
                          value={editNameValue}
                          onChange={(e) => setEditNameValue(e.target.value)}
                          onBlur={handleFinishRename}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleFinishRename();
                            if (e.key === 'Escape') setEditingName(null);
                          }}
                          maxLength={60}
                          autoFocus
                          className="flex-1 text-sm px-2 py-0.5 border border-blue-300 rounded focus:ring-2 focus:ring-blue-500 focus:outline-none"
                        />
                      ) : (
                        <button
                          onClick={() => handleLoad(s)}
                          className={`text-sm font-medium truncate text-left flex-1 ${activeScenario === s.name ? 'text-blue-700' : 'text-blue-600 hover:text-blue-800'}`}
                        >
                          {s.name}
                        </button>
                      )}
                      <div className="flex gap-2 ml-2 shrink-0">
                        {editingName !== s.name && (
                          <button
                            onClick={() => handleStartRename(s.name)}
                            className="text-xs text-gray-500 hover:text-gray-700"
                            title="Rename"
                          >
                            Rename
                          </button>
                        )}
                        <button
                          onClick={() => handleDelete(s.name)}
                          className="text-xs text-red-500 hover:text-red-700"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Results */}
          <div className="lg:col-span-7 space-y-6">
            {isSimple ? (
              /* ═══════════ SIMPLE MODE RESULTS ═══════════ */
              <>
                {/* Summary Cards */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <MetricCard
                    label="All-In Cost"
                    value={fmtCurrency(results.allInCost)}
                    large
                  />
                  <MetricCard
                    label="Total Cash Required"
                    value={fmtCurrency(results.investorCashOutlay)}
                  />
                  <MetricCard
                    label="Interest Carry"
                    value={fmtCurrency(results.constructionInterest)}
                  />
                  <MetricCard
                    label="Net Profit"
                    value={fmtCurrency(results.projectProfit)}
                    color={profitColor(results.projectProfit)}
                  />
                  <MetricCard
                    label={`${inputs.investorSplitPercent}/${100 - inputs.investorSplitPercent} Profit Split`}
                    value={fmtCurrency(results.investorGrossIncome)}
                    color={profitColor(results.investorGrossIncome)}
                  />
                  <MetricCard
                    label="Cash on Cash Return"
                    value={fmtPercent(results.investorCashOutlay > 0 ? results.investorGrossIncome / results.investorCashOutlay : 0)}
                    color={roiColor(results.investorCashOutlay > 0 ? results.investorGrossIncome / results.investorCashOutlay : 0)}
                  />
                  <MetricCard
                    label="Yield on Risk"
                    value={fmtPercent(results.yieldOnRisk)}
                    color={roiColor(results.yieldOnRisk)}
                  />
                  <MetricCard
                    label="Equity Multiple"
                    value={`${results.equityMultiple.toFixed(2)}x`}
                    color={results.equityMultiple >= 1.5 ? 'green' : results.equityMultiple >= 1.1 ? 'amber' : 'red'}
                  />
                </div>

                {/* Simple Cost Summary */}
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    Cost Summary
                  </h3>
                  <div className="divide-y divide-gray-100">
                    <WaterfallRow label={`Build Cost (${inputs.houseSqFt.toLocaleString()} sf x $${inputs.buildCostPerSqFt}/sf)`} value={results.hardCost} indent />
                    <WaterfallRow label="Land Basis" value={inputs.lotPrice} indent />
                    <WaterfallRow label="Soft Costs" value={results.softCosts} indent />
                    <WaterfallRow label="Interest Carry" value={results.constructionInterest} indent />
                    <WaterfallRow label="All-In Costs" value={results.allInCost} bold border />
                  </div>
                </div>

                {/* Sale Price Sensitivity Table */}
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-1">
                    Sale Price Sensitivity
                  </h3>
                  <p className="text-xs text-gray-500 mb-3">
                    {fmtCurrency(inputs.lotPrice)} Land Basis | {inputs.houseSqFt.toLocaleString()} sf | ${inputs.buildCostPerSqFt}/sf build
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="text-left text-gray-500 border-b border-gray-200">
                          <th className="pb-2 pr-3 font-medium text-xs whitespace-nowrap">Metric</th>
                          {salePriceSensitivity.map((row) => (
                            <th key={row.salePricePerSqFt} className="pb-2 px-2 font-medium text-xs text-right whitespace-nowrap">
                              ${row.salePricePerSqFt}/sf
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {/* Cost breakdown — same across all scenarios */}
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs text-gray-600">Interest Carry</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(results.constructionInterest)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs text-gray-600">Build Cost</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(results.hardCost)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 bg-green-50">
                          <td className="py-2 pr-3 text-xs text-gray-600 italic">Investor Land Basis</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(inputs.lotPrice)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100 bg-green-50">
                          <td className="py-2 pr-3 text-xs text-gray-600 italic">Investor Soft Costs</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(results.softCosts)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <td className="py-2 pr-3 text-xs font-semibold text-gray-900">All in Costs</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs font-semibold text-gray-900">
                              {fmtCurrency(row.allInCosts)}
                            </td>
                          ))}
                        </tr>

                        {/* Spacer */}
                        <tr><td className="py-1" colSpan={salePriceSensitivity.length + 1}></td></tr>

                        {/* Sale price scenarios */}
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700">Total Sale Price</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs">
                              {fmtCurrency(row.totalSalePrice)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs text-gray-600">(-)Realtor Fee - {inputs.realtorPercent}%</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(row.realtorFee)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs text-gray-600">(-)Closing Costs - {inputs.sellerClosingPercent}%</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(row.closingCosts)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs text-gray-600">(-) All in Costs</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-600">
                              {fmtCurrency(row.allInCosts)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <td className="py-2 pr-3 text-xs font-semibold text-gray-900">Net Profit Before Taxes</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className={`py-2 px-2 text-right font-mono text-xs font-semibold ${row.netProfit >= 0 ? 'text-green-700' : 'text-red-600'}`}>
                              {fmtCurrency(row.netProfit)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700">Yield on Risk</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className={`py-2 px-2 text-right font-mono text-xs ${row.yieldOnRisk >= 0.15 ? 'text-green-700' : row.yieldOnRisk >= 0.05 ? 'text-amber-700' : 'text-red-600'}`}>
                              {fmtPercent(row.yieldOnRisk)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700">
                            {inputs.investorSplitPercent}/{100 - inputs.investorSplitPercent} Split
                          </td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className={`py-2 px-2 text-right font-mono text-xs ${row.profitSplit >= 0 ? 'text-gray-900' : 'text-red-600'}`}>
                              {fmtCurrency(row.profitSplit)}
                            </td>
                          ))}
                        </tr>
                        <tr className="border-b border-gray-100">
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700">Equity Multiple</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className={`py-2 px-2 text-right font-mono text-xs ${row.equityMultiple >= 1.5 ? 'text-green-700' : row.equityMultiple >= 1.1 ? 'text-amber-700' : 'text-red-600'}`}>
                              {row.equityMultiple.toFixed(2)}
                            </td>
                          ))}
                        </tr>
                        <tr>
                          <td className="py-2 pr-3 text-xs font-medium text-gray-700">LTV</td>
                          {salePriceSensitivity.map((row) => (
                            <td key={row.salePricePerSqFt} className="py-2 px-2 text-right font-mono text-xs text-gray-700">
                              {fmtPercent(row.ltv)}
                            </td>
                          ))}
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                {/* Show Work — Simple */}
                <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
                  <button
                    onClick={() => setShowWork(!showWork)}
                    className="w-full px-5 py-3 flex items-center justify-between text-left hover:bg-gray-50 transition-colors"
                  >
                    <span className="font-semibold text-gray-900">
                      Show Work — Calculation Chain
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
              </>
            ) : (
              /* ═══════════ ADVANCED MODE RESULTS ═══════════ */
              <>
                {/* Sale Price + Primary Metrics */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-3">
                    <MetricCard
                      label="Total Sale Price"
                      value={fmtCurrency(results.salePrice)}
                      large
                    />
                  </div>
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

                {/* Key Metrics */}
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
                      label="Loan-to-Cost"
                      value={fmtPercent(results.derivedLTC)}
                    />
                  </div>
                </div>

                {/* Cost Waterfall */}
                <div className="bg-white rounded-xl border border-gray-200 p-5">
                  <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wider mb-3">
                    Cost Waterfall
                  </h3>

                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mb-2">
                    Investor Equity
                  </div>
                  <div className="divide-y divide-gray-100">
                    <WaterfallRow label="Lot Price" value={inputs.lotPrice} indent />
                    <WaterfallRow label="Lot Closing" value={results.lotClosing} indent />
                    <WaterfallRow label="Builder Fee" value={inputs.builderFee} indent />
                    <WaterfallRow label="Soft Costs" value={results.softCosts} indent />
                  </div>

                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
                    Construction Loan
                  </div>
                  <div className="divide-y divide-gray-100">
                    <WaterfallRow label="Hard Build Cost" value={results.hardCost} indent />
                    <WaterfallRow label="Contingency" value={results.contingency} indent />
                    <WaterfallRow label={`Carrying Costs (${inputs.timelineMonths} mo)`} value={results.totalCarryingCosts} indent />
                  </div>

                  <div className="divide-y divide-gray-100 mt-1">
                    <WaterfallRow label="Total Project Cost" value={results.totalProjectCost} bold border />
                  </div>

                  <div className="mt-4 divide-y divide-gray-100">
                    <WaterfallRow label="Loan Points" value={results.loanPointsCost} indent />
                    <WaterfallRow label="Construction Interest" value={results.constructionInterest} indent />
                    {results.extensionFee > 0 && (
                      <WaterfallRow label="Extension Fee (1%)" value={results.extensionFee} indent />
                    )}
                    <WaterfallRow label="Total Financing Cost" value={results.totalFinancingCost} bold border />
                  </div>

                  {/* Days on Market */}
                  <div className="text-xs font-semibold text-gray-400 uppercase tracking-wider mt-4 mb-2">
                    Days on Market ({inputs.daysOnMarket} days)
                  </div>
                  <div className="divide-y divide-gray-100">
                    <WaterfallRow label="DOM Carrying (POA + tax)" value={results.domCarrying} indent />
                    <WaterfallRow label="DOM Interest (100% drawn)" value={results.domInterest} indent />
                    <WaterfallRow label="Total DOM Costs" value={results.totalDOMCosts} bold border />
                  </div>

                  <div className="divide-y divide-gray-100 mt-1">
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
                          <th className="pb-2 px-4 font-medium text-right">Investor Income</th>
                          <th className="pb-2 px-4 font-medium text-right">ROI</th>
                          <th className="pb-2 pl-4 font-medium text-right">Annualized</th>
                        </tr>
                      </thead>
                      <tbody>
                        <tr className="border-b border-gray-100 text-gray-700">
                          <td className="py-2 pr-4 font-medium">Base case</td>
                          <td className="py-2 px-4 text-right font-mono">{fmtCurrency(results.investorGrossIncome)}</td>
                          <td className="py-2 px-4 text-right font-mono">{fmtPercent(results.investorROI)}</td>
                          <td className="py-2 pl-4 text-right font-mono">{fmtPercent(results.annualizedROI)}</td>
                        </tr>
                        {sensitivity.map((s) => (
                          <tr key={s.label} className="border-b border-gray-100 text-gray-700">
                            <td className="py-2 pr-4">{s.label}</td>
                            <td className={`py-2 px-4 text-right font-mono ${s.investorGrossIncome < 0 ? 'text-red-600' : ''}`}>
                              {fmtCurrency(s.investorGrossIncome)}
                            </td>
                            <td className={`py-2 px-4 text-right font-mono ${s.investorROI < 0 ? 'text-red-600' : ''}`}>
                              {fmtPercent(s.investorROI)}
                            </td>
                            <td className={`py-2 pl-4 text-right font-mono ${s.annualizedROI < 0 ? 'text-red-600' : ''}`}>
                              {fmtPercent(s.annualizedROI)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
