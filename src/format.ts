const currencyFmt = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 0,
  maximumFractionDigits: 0,
});

const currencyFmt2 = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function fmtCurrency(v: number): string {
  return currencyFmt.format(v);
}

export function fmtCurrencyExact(v: number): string {
  return currencyFmt2.format(v);
}

export function fmtPercent(v: number, decimals = 1): string {
  return `${(v * 100).toFixed(decimals)}%`;
}

export function fmtPerSqFt(v: number): string {
  return `${currencyFmt2.format(v)}/sf`;
}
