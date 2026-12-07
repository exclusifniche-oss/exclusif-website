export type CurrencyCode = string;

export type CurrencyRateMap = Record<CurrencyCode, number>;

export const BASE_CURRENCY: CurrencyCode = "TZS";

export const CURRENCY_OPTIONS: Array<{ code: CurrencyCode; label: string }> = [
  { code: "TZS", label: "Tanzanian Shilling" },
  { code: "USD", label: "US Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "GBP", label: "British Pound" },
  { code: "KES", label: "Kenyan Shilling" },
];

const LOCALE_BY_CURRENCY: Record<string, string> = {
  USD: "en-US",
  TZS: "sw-TZ",
  EUR: "de-DE",
  GBP: "en-GB",
  KES: "en-KE",
};

export const FALLBACK_EXCHANGE_RATES: CurrencyRateMap = {
  TZS: 1,
  USD: 2550,
  EUR: 2771.74,
  GBP: 3227.85,
  KES: 19.77,
};

export const normalizeExchangeRates = (
  rates?: Partial<CurrencyRateMap> | null,
): CurrencyRateMap => {
  const entries = Object.entries(rates ?? {}).filter(
    (entry): entry is [string, number] =>
      typeof entry[1] === "number" && entry[1] > 0,
  );

  if (entries.length === 0) {
    return { ...FALLBACK_EXCHANGE_RATES };
  }

  return { ...Object.fromEntries(entries), [BASE_CURRENCY]: 1 };
};

const rateFor = (
  currency: CurrencyCode,
  rates: Partial<CurrencyRateMap>,
): number => {
  if (currency === BASE_CURRENCY) return 1;
  const rate = rates[currency] ?? FALLBACK_EXCHANGE_RATES[currency];
  return typeof rate === "number" && rate > 0 ? rate : 1;
};

export const formatCurrency = (
  amount: number,
  currency: CurrencyCode = BASE_CURRENCY,
): string => {
  try {
    return new Intl.NumberFormat(LOCALE_BY_CURRENCY[currency] ?? "en-US", {
      style: "currency",
      currency,
      maximumFractionDigits: currency === "TZS" ? 0 : 2,
    }).format(amount);
  } catch {
    return `${currency} ${amount.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
  }
};

export const getCurrencySymbol = (currency: CurrencyCode): string => {
  try {
    const parts = new Intl.NumberFormat(
      LOCALE_BY_CURRENCY[currency] ?? "en-US",
      {
        style: "currency",
        currency,
        maximumFractionDigits: 0,
      },
    ).formatToParts(0);

    return parts.find((part) => part.type === "currency")?.value ?? currency;
  } catch {
    return currency;
  }
};

export const convertToBaseCurrency = (
  amount: number,
  sourceCurrency: CurrencyCode,
  rates: Partial<CurrencyRateMap> = FALLBACK_EXCHANGE_RATES,
): number => {
  if (sourceCurrency === BASE_CURRENCY) return amount;
  return amount * rateFor(sourceCurrency, rates);
};

export const convertFromBaseCurrency = (
  amount: number,
  targetCurrency: CurrencyCode,
  rates: Partial<CurrencyRateMap> = FALLBACK_EXCHANGE_RATES,
): number => {
  if (targetCurrency === BASE_CURRENCY) return amount;
  return amount / rateFor(targetCurrency, rates);
};

/**
 * The shop's price style: the code, then the whole amount with commas —
 * "TZS 385,000", "USD 151". A TZS amount is converted first.
 */
export const formatMoney = (
  amountInBaseCurrency: number,
  currency: CurrencyCode = BASE_CURRENCY,
  rates: Partial<CurrencyRateMap> = FALLBACK_EXCHANGE_RATES,
): string => {
  const value = Math.round(convertFromBaseCurrency(amountInBaseCurrency, currency, rates));
  return `${currency} ${value.toLocaleString("en-US")}`;
};

export const formatBaseCurrencyInCurrency = (
  amountInBaseCurrency: number,
  currency: CurrencyCode,
  rates: Partial<CurrencyRateMap> = FALLBACK_EXCHANGE_RATES,
): string => {
  return formatCurrency(
    convertFromBaseCurrency(amountInBaseCurrency, currency, rates),
    currency,
  );
};
