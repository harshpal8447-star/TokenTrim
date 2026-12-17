/**
 * Deterministic currency, token, and percentage formatters for TokenTrim UI.
 */

const USD_WHOLE = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

const USD_CENTS = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const INTEGER_FORMAT = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

export function formatUsd(amount: number): string {
  if (!Number.isFinite(amount)) return "$0";
  if (Math.abs(amount) > 0 && Math.abs(amount) < 100) {
    return USD_CENTS.format(amount);
  }
  return USD_WHOLE.format(amount);
}

export function formatUsdPrecise(amount: number): string {
  if (!Number.isFinite(amount)) return "$0.00";
  return USD_CENTS.format(amount);
}

export function formatTokenPrice(pricePer1M: number): string {
  if (pricePer1M >= 1) {
    return `$${pricePer1M.toFixed(2).replace(/\.00$/, "")}`;
  }
  return `$${pricePer1M.toFixed(2)}`;
}

export function formatInteger(value: number): string {
  if (!Number.isFinite(value)) return "0";
  return INTEGER_FORMAT.format(Math.round(value));
}

export function formatPercent(ratioOrPct: number, isRatio = false): string {
  if (!Number.isFinite(ratioOrPct)) return "0%";
  const pct = isRatio ? ratioOrPct * 100 : ratioOrPct;
  return `${Math.round(pct)}%`;
}
