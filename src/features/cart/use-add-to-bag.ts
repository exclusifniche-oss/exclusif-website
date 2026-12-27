"use client";

import { useCallback } from "react";
import { sizeText } from "@/features/catalog/size-text";
import type { Fragrance, SizeOption } from "@/features/catalog/types";
import { useBagStore } from "@/hooks/use-bag-store";
import { useUiStore } from "@/hooks/use-ui-store";

/** Puts one bottle size in the bag, opens the bag and says so. */
export const useAddToBag = () => {
  const add = useBagStore((s) => s.add);
  const setBagOpen = useUiStore((s) => s.setBagOpen);
  const notify = useUiStore((s) => s.notify);

  return useCallback(
    (fragrance: Fragrance, size: SizeOption, quantity = 1, options: { open?: boolean } = {}) => {
      add(
        {
          productId: size.productId,
          fragranceSlug: fragrance.slug,
          name: fragrance.name,
          houseName: fragrance.house?.name ?? null,
          concentration: fragrance.concentration,
          // The "One size" stand-in is not a size: the line shows none.
          sizeLabel: sizeText(size),
          unitPrice: size.price,
          imageUrl: fragrance.images[0] ?? null,
        },
        quantity,
      );
      notify("Added to bag", [fragrance.name, sizeText(size)].filter(Boolean).join(" · "));
      if (options.open !== false) setBagOpen(true);
    },
    [add, notify, setBagOpen],
  );
};
