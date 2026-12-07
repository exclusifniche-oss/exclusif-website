"use client";

import { useCallback } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { apiClient } from "@/services/api/client";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import {
  BASE_CURRENCY,
  FALLBACK_EXCHANGE_RATES,
  formatMoney,
  normalizeExchangeRates,
  type CurrencyCode,
  type CurrencyRateMap,
} from "@/utils/currency";

type BackendCurrencyRate = {
  code: string;
  name: string;
  isBase: boolean;
  rateToBase: number;
};

/** Display only: prices are stored and charged in TZS (the shop's base). */
type CurrencyState = {
  currency: CurrencyCode;
  rates: CurrencyRateMap;
  options: CurrencyCode[];
  setCurrency: (currency: CurrencyCode) => void;
  refreshRates: () => Promise<void>;
};

export const useCurrencyStore = create<CurrencyState>()(
  persist(
    (set, get) => ({
      currency: BASE_CURRENCY,
      rates: FALLBACK_EXCHANGE_RATES,
      options: ["TZS", "USD"],
      setCurrency: (currency) => set({ currency }),
      refreshRates: async () => {
        try {
          const response = await apiClient.get<{ data: BackendCurrencyRate[] }>(
            API_ENDPOINTS.currencies.publicList,
          );
          const currencies = response.data ?? [];
          if (currencies.length === 0) return;
          const rates = normalizeExchangeRates(
            Object.fromEntries(currencies.map((c) => [c.code, c.rateToBase])),
          );
          const options = [
            BASE_CURRENCY,
            ...currencies.map((c) => c.code).filter((code) => code !== BASE_CURRENCY),
          ].slice(0, 3);
          set({
            rates,
            options,
            ...(options.includes(get().currency) ? {} : { currency: BASE_CURRENCY }),
          });
        } catch {}
      },
    }),
    {
      name: "exclusif-currency",
      storage: createJSONStorage(() => localStorage),
      partialize: (state) => ({ currency: state.currency }),
      skipHydration: true,
    },
  ),
);

/** `format(tzs)` → "TZS 385,000" or "USD 151", in the shopper's currency. */
export const useMoney = () => {
  const currency = useCurrencyStore((s) => s.currency);
  const rates = useCurrencyStore((s) => s.rates);
  const format = useCallback(
    (amountTzs: number) => formatMoney(amountTzs, currency, rates),
    [currency, rates],
  );
  return { format, currency, isBase: currency === BASE_CURRENCY };
};
