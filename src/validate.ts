export function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export function parseNum(raw: string, fallback: number): number {
  const cleaned = raw.replace(/[,$\s]/g, '');
  if (cleaned === '' || cleaned === '-') return fallback;
  const n = Number(cleaned);
  if (!Number.isFinite(n)) return fallback;
  return n;
}
