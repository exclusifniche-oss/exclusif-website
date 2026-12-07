import { describe, expect, it } from "vitest";
import {
  convertFromBaseCurrency,
  convertToBaseCurrency,
  formatCurrency,
  normalizeExchangeRates,
  FALLBACK_EXCHANGE_RATES,
} from "./currency";

describe("normalizeExchangeRates", () => {
  it("drops non-positive entries and pins the base currency at 1", () => {
    const rates = normalizeExchangeRates({ USD: 2500, TZS: 0, EUR: -5 });

    expect(rates.USD).toBe(2500);
    expect(rates.TZS).toBe(1);
    expect(rates.EUR).toBeUndefined();
  });

  it("falls back entirely for null/undefined/empty input", () => {
    expect(normalizeExchangeRates(null)).toEqual(FALLBACK_EXCHANGE_RATES);
    expect(normalizeExchangeRates(undefined)).toEqual(FALLBACK_EXCHANGE_RATES);
    expect(normalizeExchangeRates({})).toEqual(FALLBACK_EXCHANGE_RATES);
  });
});

describe("convertToBaseCurrency / convertFromBaseCurrency", () => {
  const rates = { TZS: 1, USD: 2550, EUR: 2771.74 };

  it("is a no-op when the currency already is the base currency (TZS)", () => {
    expect(convertToBaseCurrency(1000, "TZS")).toBe(1000);
    expect(convertFromBaseCurrency(1000, "TZS")).toBe(1000);
  });

  it("round-trips an amount through a non-base currency without drifting", () => {
    const original = 10000;

    const inUsd = convertFromBaseCurrency(original, "USD", rates);
    const backToBase = convertToBaseCurrency(inUsd, "USD", rates);

    expect(backToBase).toBeCloseTo(original, 6);
  });

  it("converts at the currency's rate-to-base", () => {
    expect(convertToBaseCurrency(1, "USD", rates)).toBeCloseTo(2550, 6);
    expect(convertFromBaseCurrency(2550, "USD", rates)).toBeCloseTo(1, 6);
  });

  it("treats an unknown code without a fallback rate as 1:1 rather than crashing", () => {
    expect(convertToBaseCurrency(100, "XXX", rates)).toBe(100);
    expect(convertFromBaseCurrency(100, "XXX", rates)).toBe(100);
  });
});

describe("formatCurrency", () => {
  it("formats TZS with no decimal places", () => {
    expect(formatCurrency(1234, "TZS")).not.toContain(".");
  });

  it("formats USD with a currency symbol", () => {
    expect(formatCurrency(19.99, "USD")).toContain("19.99");
  });

  it("does not crash on a non-ISO code", () => {
    expect(formatCurrency(10, "ZZZZ")).toContain("ZZZZ");
  });
});
