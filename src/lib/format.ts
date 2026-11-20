export function formatCurrency(value: number, currency: "TWD" | "USD" = "TWD"): string {
  const symbol = currency === "USD" ? "US$" : "NT$";
  const rounded = Math.round(value);
  return `${symbol}${rounded.toLocaleString("zh-TW")}`;
}

export function formatNumber(value: number): string {
  return value.toLocaleString("zh-TW");
}

/**
 * 股數可能是小數 (碎股/零股)，所以不四捨五入到整數。
 * 用 toLocaleString 順便把 0.1+0.2=0.30000000000000004 這種浮點誤差收掉。
 */
export function formatShares(value: number): string {
  return value.toLocaleString("zh-TW", { maximumFractionDigits: 8 });
}

export function formatPercent(value: number): string {
  return `${(value * 100).toFixed(1)}%`;
}

export function formatYearMonth(yearMonth: string): string {
  const [y, m] = yearMonth.split("-");
  return `${y} / ${Number(m)}`;
}
