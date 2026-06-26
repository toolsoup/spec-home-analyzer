import type { DealInputs, DealMeta, Scenario } from './types';
import { DEFAULT_INPUTS } from './defaults';

const STORAGE_KEY = 'specHomeAnalyzer_scenarios';

/** Validate a single scenario has the expected shape and safe types */
function isValidScenario(s: unknown): s is Scenario {
  if (!s || typeof s !== 'object') return false;
  const obj = s as Record<string, unknown>;
  if (typeof obj.name !== 'string' || obj.name.length === 0) return false;
  if (typeof obj.savedAt !== 'number') return false;
  if (!obj.inputs || typeof obj.inputs !== 'object') return false;

  // Validate all numeric inputs are actually numbers and finite
  const inputs = obj.inputs as Record<string, unknown>;
  for (const key of Object.keys(DEFAULT_INPUTS)) {
    const defaultVal = (DEFAULT_INPUTS as unknown as Record<string, unknown>)[key];
    if (typeof defaultVal === 'number') {
      if (typeof inputs[key] !== 'number' || !Number.isFinite(inputs[key] as number)) {
        return false;
      }
    }
  }

  return true;
}

/** Merge saved inputs with current defaults so new fields get default values */
function migrateInputs(saved: Record<string, unknown>): DealInputs {
  const merged = { ...DEFAULT_INPUTS };
  for (const key of Object.keys(DEFAULT_INPUTS)) {
    if (key in saved) {
      const defaultVal = (DEFAULT_INPUTS as unknown as Record<string, unknown>)[key];
      const savedVal = saved[key];
      if (typeof defaultVal === typeof savedVal) {
        (merged as Record<string, unknown>)[key] = savedVal;
      }
    }
  }
  return merged;
}

export function loadScenarios(): Scenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];

    // Validate and migrate each scenario
    return parsed
      .filter(isValidScenario)
      .map((s) => ({
        ...s,
        inputs: migrateInputs(s.inputs as unknown as Record<string, unknown>),
      }));
  } catch {
    return [];
  }
}

export function saveScenario(name: string, inputs: DealInputs, meta: DealMeta): Scenario[] {
  const scenarios = loadScenarios();
  const existing = scenarios.findIndex((s) => s.name === name);
  const entry: Scenario = { name, inputs, meta, savedAt: Date.now() };
  if (existing >= 0) {
    scenarios[existing] = entry;
  } else {
    scenarios.push(entry);
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  return scenarios;
}

export function deleteScenario(name: string): Scenario[] {
  const scenarios = loadScenarios().filter((s) => s.name !== name);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  return scenarios;
}

export function renameScenario(oldName: string, newName: string): Scenario[] {
  const scenarios = loadScenarios();
  const idx = scenarios.findIndex((s) => s.name === oldName);
  if (idx >= 0) {
    scenarios[idx] = { ...scenarios[idx], name: newName };
  }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(scenarios));
  return scenarios;
}
