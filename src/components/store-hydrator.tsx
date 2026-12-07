"use client";

import { useEffect } from "react";
import { useBagStore } from "@/hooks/use-bag-store";
import { useCurrencyStore } from "@/hooks/use-currency-store";

/** Restores the saved bag/wishlist and currency after the first paint. */
export const StoreHydrator = () => {
  useEffect(() => {
    void useBagStore.persist.rehydrate();
    void useCurrencyStore.persist.rehydrate();
    void useCurrencyStore.getState().refreshRates();
  }, []);
  return null;
};
