"use client";

import NextLink from "next/link";
import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Typography from "@mui/material/Typography";
import { ProductCardSkeleton, ProductGrid } from "@/components/product-card";
import { Eyebrow, Frame } from "@/components/ui/primitives";
import type { Fragrance } from "@/features/catalog/types";
import { useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { brand } from "@/theme/tokens";

export const WishlistClient = () => {
  const hydrated = useBagHydrated();
  const slugs = useBagStore((s) => s.wishlist);
  const clearWishlist = useBagStore((s) => s.clearWishlist);
  const notify = useUiStore((s) => s.notify);
  const key = slugs.join(",");

  const { data, isPending } = useQuery({
    queryKey: ["wishlist", key],
    queryFn: async () => {
      const response = await fetch(`/api/fragrances?slugs=${encodeURIComponent(key)}`);
      if (!response.ok) throw new Error("Could not load your wishlist");
      return ((await response.json()) as { fragrances: Fragrance[] }).fragrances;
    },
    enabled: hydrated && slugs.length > 0,
    placeholderData: (previous) => previous,
  });
  const items = (data ?? []).filter((f) => slugs.includes(f.slug));

  return (
    <Frame sx={{ pb: { xs: 10, md: 14 } }}>
      <Box sx={{ pt: { xs: 5, md: 8 }, pb: { xs: 4, md: 5 }, mb: 4, borderBottom: `1px solid ${brand.stone}`, display: "flex", alignItems: "flex-end", justifyContent: "space-between", gap: 2 }}>
        <Box>
          <Eyebrow sx={{ mb: 2 }}>Saved</Eyebrow>
          <Typography variant="h1" sx={{ fontSize: { xs: 42, md: 56 } }}>
            Your wishlist
          </Typography>
        </Box>
        {hydrated && slugs.length ? (
          <Button
            variant="text"
            sx={{ fontSize: 10, color: brand.muted }}
            onClick={() => {
              clearWishlist();
              notify("Wishlist cleared");
            }}
          >
            Clear all
          </Button>
        ) : null}
      </Box>

      {!hydrated || (slugs.length > 0 && isPending) ? (
        <Box sx={{ display: "grid", gridTemplateColumns: { xs: "repeat(2, 1fr)", lg: "repeat(4, 1fr)" }, gap: 3 }}>
          {[0, 1, 2, 3].map((i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </Box>
      ) : items.length ? (
        <ProductGrid fragrances={items} />
      ) : (
        <Box sx={{ py: 8, textAlign: "center" }}>
          <Typography sx={{ fontFamily: "var(--font-cormorant), serif", fontSize: 30 }}>Nothing saved yet</Typography>
          <Typography sx={{ mt: 1.5, color: brand.muted, fontSize: 15 }}>
            Tap the heart on any fragrance to keep it here for later.
          </Typography>
          <Button variant="contained" component={NextLink} href="/shop" sx={{ mt: 4 }}>
            Explore the collection
          </Button>
        </Box>
      )}
      <Typography sx={{ mt: 6, fontSize: 12, color: brand.muted }}>
        Your wishlist is saved in this browser only.
      </Typography>
    </Frame>
  );
};
