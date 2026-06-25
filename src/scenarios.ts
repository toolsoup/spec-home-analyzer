import type { DealInputs, DealMeta, Scenario } from './types';

const STORAGE_KEY = 'specHomeAnalyzer_scenarios';

export function loadScenarios(): Scenario[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed;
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
