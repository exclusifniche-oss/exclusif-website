"use client";

import { useQuery } from "@tanstack/react-query";
import Box from "@mui/material/Box";
import { ProductCard } from "@/components/product-card";
import { SectionHeading } from "@/components/ui/primitives";
import type { Fragrance } from "@/features/catalog/types";
import { useRecentlyViewed } from "@/hooks/use-recently-viewed";
import { brand } from "@/theme/tokens";

/** "Recently viewed": up to six fragrances this browser opened lately, newest first. */
export const RecentlyViewed = ({ exclude }: { exclude?: string }) => {
  const slugs = useRecentlyViewed(exclude);
  const key = (slugs ?? []).join(",");
  const { data } = useQuery({
    queryKey: ["recently-viewed", key],
    queryFn: async () => {
      const response = await fetch(
        `/api/fragrances?slugs=${encodeURIComponent(key)}`,
      );
      if (!response.ok)
        throw new Error("Could not load recently viewed fragrances");
      return ((await response.json()) as { fragrances: Fragrance[] })
        .fragrances;
    },
    enabled: key.length > 0,
    staleTime: 60_000,
  });
  if (!data?.length) return null;

  return (
    <Box
      component="section"
      aria-label="Recently viewed"
      sx={{ borderTop: `1px solid ${brand.stone}`, py: { xs: 8, md: 10 } }}
    >
      <SectionHeading title="Recently viewed" />
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: {
            xs: "repeat(2, minmax(0,1fr))",
            sm: "repeat(3, minmax(0,1fr))",
            lg: "repeat(6, minmax(0,1fr))",
          },
          gap: { xs: "32px 16px", md: "40px 20px" },
        }}
      >
        {data.map((fragrance) => (
          <ProductCard
            key={fragrance.slug}
            fragrance={fragrance}
            sizes="(min-width: 1200px) 16vw, (min-width: 600px) 33vw, 50vw"
          />
        ))}
      </Box>
    </Box>
  );
};
