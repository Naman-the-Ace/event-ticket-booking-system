// Money is handled as integer cents to avoid binary float errors.
// API money values arrive as fixed 2-decimal strings (e.g. "49.50").

export function priceToCents(value: string | number): number {
  const text = String(value).trim();
  const match = /^(-?)(\d*)(?:\.(\d*))?$/.exec(text);
  if (!match) return NaN;
  const [, sign, whole, frac = ""] = match;
  const cents = Number(whole || "0") * 100 + Number((frac + "00").slice(0, 2));
  return sign === "-" ? -cents : cents;
}

export function formatMoney(value: string | number): string {
  const cents = priceToCents(value);
  if (Number.isNaN(cents)) return "$0.00";
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}$${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

export function multiplyPriceToCents(price: string | number, quantity: number): number {
  return priceToCents(price) * quantity;
}

export function formatCents(cents: number): string {
  return formatMoney(cents / 100);
}
