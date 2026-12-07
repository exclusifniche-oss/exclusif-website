"use client";

import { useSyncExternalStore } from "react";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

/**
 * The bag and the wishlist, kept in this browser (localStorage).
 *
 * A bag line is one bottle size (one HawiliERP product). It carries a
 * snapshot for display; prices are re-read from the shop before checkout
 * (features/cart/use-live-bag) and the server re-prices every line anyway,
 * so a held price is never trusted.
 */
export type BagLine = {
  productId: string;
  fragranceSlug: string;
  name: string;
  houseName: string | null;
  concentration: string | null;
  sizeLabel: string;
  unitPrice: number;
  imageUrl: string | null;
  quantity: number;
};

type BagState = {
  lines: BagLine[];
  /** Fragrance slugs. */
  wishlist: string[];
  add: (line: Omit<BagLine, "quantity">, quantity?: number) => void;
  setQuantity: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  toggleWishlist: (slug: string) => boolean;
  clearWishlist: () => void;
};

export const MAX_QUANTITY = 10;

export const useBagStore = create<BagState>()(
  persist(
    (set, get) => ({
      lines: [],
      wishlist: [],
      add: (line, quantity = 1) =>
        set((state) => {
          const existing = state.lines.find((l) => l.productId === line.productId);
          if (existing) {
            return {
              lines: state.lines.map((l) =>
                l.productId === line.productId
                  ? { ...l, ...line, quantity: Math.min(MAX_QUANTITY, l.quantity + quantity) }
                  : l,
              ),
            };
          }
          return { lines: [...state.lines, { ...line, quantity: Math.min(MAX_QUANTITY, quantity) }] };
        }),
      setQuantity: (productId, quantity) =>
        set((state) => ({
          lines:
            quantity <= 0
              ? state.lines.filter((l) => l.productId !== productId)
              : state.lines.map((l) =>
                  l.productId === productId ? { ...l, quantity: Math.min(MAX_QUANTITY, quantity) } : l,
                ),
        })),
      remove: (productId) =>
        set((state) => ({ lines: state.lines.filter((l) => l.productId !== productId) })),
      clear: () => set({ lines: [] }),
      toggleWishlist: (slug) => {
        const has = get().wishlist.includes(slug);
        set((state) => ({
          wishlist: has ? state.wishlist.filter((s) => s !== slug) : [...state.wishlist, slug],
        }));
        return !has;
      },
      clearWishlist: () => set({ wishlist: [] }),
    }),
    {
      name: "exclusif-bag",
      storage: createJSONStorage(() => localStorage),
      version: 1,
      skipHydration: true,
    },
  ),
);

/** True once the saved bag is restored — read the bag only after this. */
export const useBagHydrated = (): boolean =>
  useSyncExternalStore(
    (onChange) => useBagStore.persist.onFinishHydration(onChange),
    () => useBagStore.persist.hasHydrated(),
    () => false,
  );

export const bagCount = (lines: BagLine[]) => lines.reduce((sum, l) => sum + l.quantity, 0);
export const bagSubtotal = (lines: BagLine[]) =>
  lines.reduce((sum, l) => sum + l.unitPrice * l.quantity, 0);
