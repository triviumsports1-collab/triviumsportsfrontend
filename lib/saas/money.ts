/**
 * Money display. Amounts arrive as integer minor units (cents) from the API, which does every
 * calculation; this only formats. Totals are shown per currency, never added across currencies.
 */

const EXPONENT: Record<string, number> = { JPY: 0, KRW: 0 };

export function formatMinor(amountMinor: number, currency: string): string {
  const exponent = EXPONENT[currency] ?? 2;
  const value = amountMinor / 10 ** exponent;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(value);
}

/** "+$15.00" / "−$14.25": for adjustments, where the sign matters. */
export function formatSignedMinor(amountMinor: number, currency: string): string {
  if (amountMinor === 0) return formatMinor(0, currency);
  const text = formatMinor(Math.abs(amountMinor), currency);
  return amountMinor > 0 ? `+${text}` : `−${text}`;
}

/** "$28.50/h" from minor units per hour. */
export function formatRate(minorPerHour: number | null | undefined, currency: string): string {
  if (minorPerHour === null || minorPerHour === undefined) return "—";
  return `${formatMinor(minorPerHour, currency)}/h`;
}

/** Parses "28.50" into 2850 minor units without floating-point drift. Null when not a valid amount. */
export function parseMajorToMinor(input: string): number | null {
  const trimmed = input.trim();
  const match = /^(-)?(\d{1,7})(?:\.(\d{1,2}))?$/.exec(trimmed);
  if (!match) return null;
  const sign = match[1] ? -1 : 1;
  const whole = Number(match[2]);
  const fraction = Number((match[3] ?? "").padEnd(2, "0"));
  return sign * (whole * 100 + fraction);
}

export function totalsText(totals: { currency: string; amountMinor: number }[]): string {
  if (totals.length === 0) return formatMinor(0, "USD");
  return totals.map((total) => formatMinor(total.amountMinor, total.currency)).join(" · ");
}
