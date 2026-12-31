export type Currency = "USD" | "EUR";

const euroRegions = new Set([
  "AT",
  "BE",
  "BG",
  "CY",
  "DE",
  "EE",
  "ES",
  "FI",
  "FR",
  "GR",
  "HR",
  "IE",
  "IT",
  "LT",
  "LU",
  "LV",
  "MT",
  "NL",
  "PT",
  "SI",
  "SK",
]);

export function pricingCurrency(locale: string): Currency {
  try {
    const region = new Intl.Locale(locale).maximize().region;
    return region && euroRegions.has(region) ? "EUR" : "USD";
  } catch {
    return "USD";
  }
}

export function formatPrice(
  amount: number,
  currency: Currency,
  locale: string,
) {
  return new Intl.NumberFormat(locale, {
    style: "currency",
    currency,
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount);
}
