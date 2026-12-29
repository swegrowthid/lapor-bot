/** Number formatting that follows the active language. */

/** Integer with locale grouping, e.g. 1234 -> "1.234" (id) or "1,234" (en). */
export function formatNumber(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/** Fixed fraction digits with the locale decimal mark. */
export function formatDecimal(
  value: number,
  locale: string,
  fractionDigits: number,
): string {
  return new Intl.NumberFormat(locale, {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).format(value);
}

export function formatSteps(steps: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(steps);
}

export function formatDistance(km: number, locale: string): string {
  return new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(km);
}
