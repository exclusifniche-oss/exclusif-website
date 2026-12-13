"use client";

import Image from "next/image";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import { useReveal } from "@/components/motion";
import { HeartIcon } from "@/components/ui/icons";
import { useAddToBag } from "@/features/cart/use-add-to-bag";
import type { Fragrance } from "@/features/catalog/types";
import { useBagHydrated, useBagStore } from "@/hooks/use-bag-store";
import { useMoney } from "@/hooks/use-currency-store";
import { useUiStore } from "@/hooks/use-ui-store";
import { alpha, brand, easeCss } from "@/theme/tokens";

const badgeSx = {
  px: 1,
  py: 0.5,
  fontSize: 9,
  letterSpacing: "0.18em",
  textTransform: "uppercase",
  lineHeight: 1.4,
} as const;

/**
 * Who a fragrance is made for, in the shopper's words, shown on every card so
 * nobody has to open a product to find out (the owner's ask, 2026-12-13).
 * The catalogue's own words vary ("Women", "Feminine", "female"…).
 */
const wornBy = (gender: string | null): string | null => {
  const key = (gender ?? "").trim().toLowerCase();
  if (!key) return null;
  if (["unisex", "shared", "all"].includes(key)) return "Unisex";
  if (["feminine", "women", "woman", "female", "her", "ladies"].includes(key)) return "For her";
  if (["masculine", "men", "man", "male", "him", "gents"].includes(key)) return "For him";
  return gender;
};

export const WishlistButton = ({
  fragrance,
  variant = "overlay",
}: {
  fragrance: Pick<Fragrance, "slug" | "name">;
  variant?: "overlay" | "plain";
}) => {
  const hydrated = useBagHydrated();
  const wished = useBagStore((s) => s.wishlist.includes(fragrance.slug));
  const toggle = useBagStore((s) => s.toggleWishlist);
  const notify = useUiStore((s) => s.notify);
  const on = hydrated && wished;

  return (
    <ButtonBase
      aria-label={on ? `Remove ${fragrance.name} from wishlist` : `Save ${fragrance.name} to wishlist`}
      aria-pressed={on}
      onClick={(event) => {
        event.preventDefault();
        const added = toggle(fragrance.slug);
        notify(added ? "Saved to wishlist" : "Removed from wishlist", fragrance.name);
      }}
      sx={
        variant === "overlay"
          ? {
              position: "absolute",
              top: 8,
              right: 8,
              width: 36,
              height: 36,
              bgcolor: "rgba(255,255,255,0.8)",
              color: on ? brand.cognac : brand.ink,
              "&:hover": { bgcolor: brand.paper },
            }
          : { color: on ? brand.cognac : brand.ink, p: 1 }
      }
    >
      <HeartIcon size={16} strokeWidth={1.5} fill={on ? brand.cognac : "none"} />
    </ButtonBase>
  );
};

export const ProductCard = ({
  fragrance,
  priority = false,
  sizes = "(min-width: 1200px) 25vw, (min-width: 900px) 33vw, 50vw",
}: {
  fragrance: Fragrance;
  priority?: boolean;
  sizes?: string;
}) => {
  const { format } = useMoney();
  const addToBag = useAddToBag();
  const href = `/fragrance/${fragrance.slug}`;
  const [first, second] = fragrance.images;
  const soldOut = !fragrance.inStock;
  const multiple = fragrance.sizes.length > 1;
  const cheapest = fragrance.sizes.find((s) => s.price === fragrance.priceFrom);
  const reveal = useReveal();

  return (
    <Box
      component="article"
      ref={reveal}
      sx={{
        position: "relative",
        "&:hover .card-image, &:focus-within .card-image": { transform: "scale(1.04)" },
        "&:hover .card-image-alt, &:focus-within .card-image-alt": { opacity: 1 },
        // A phone has no hover: its second photo would only cost data (a lazy
        // image that is not displayed is never fetched).
        "@media (hover: none)": { "& .card-image-alt": { display: "none" } },
        "&:hover .quick-add, &:focus-within .quick-add": { transform: "translateY(0)" },
      }}
    >
      <Box sx={{ position: "relative", aspectRatio: "4 / 5", overflow: "hidden", bgcolor: "rgba(221,213,202,0.4)" }}>
        <Box component={NextLink} href={href} aria-label={fragrance.name} sx={{ display: "block", width: 1, height: 1 }}>
          {first ? (
            <Image
              src={first}
              alt={`${fragrance.name}${fragrance.house ? ` by ${fragrance.house.name}` : ""}`}
              fill
              priority={priority}
              sizes={sizes}
              className="card-image"
              style={{ objectFit: "cover", transform: "scale(1)", transition: `transform .9s ${easeCss}` }}
            />
          ) : null}
          {second ? (
            <Image
              src={second}
              alt={`${fragrance.name}${fragrance.house ? ` by ${fragrance.house.name}` : ""} — second photo`}
              fill
              sizes={sizes}
              className="card-image-alt"
              style={{ objectFit: "cover", opacity: 0, transition: `opacity 350ms ${easeCss}` }}
            />
          ) : null}
        </Box>

        <Box
          sx={{
            pointerEvents: "none",
            position: "absolute",
            left: 12,
            top: 12,
            display: "flex",
            flexDirection: "column",
            alignItems: "flex-start",
            gap: 0.75,
          }}
        >
          {fragrance.isNew ? <Box sx={{ ...badgeSx, bgcolor: brand.ink, color: brand.ivory }}>New</Box> : null}
          {fragrance.isBestseller ? (
            <Box sx={{ ...badgeSx, bgcolor: brand.paper, color: brand.cognac }}>Bestseller</Box>
          ) : null}
          {fragrance.discountPct > 0 ? (
            <Box sx={{ ...badgeSx, bgcolor: brand.cognac, color: brand.paper }}>−{fragrance.discountPct}%</Box>
          ) : null}
        </Box>

        <WishlistButton fragrance={fragrance} />

        {soldOut ? (
          <Box
            sx={{
              pointerEvents: "none",
              position: "absolute",
              inset: 0,
              display: "flex",
              alignItems: "flex-end",
              justifyContent: "center",
              bgcolor: "rgba(246,242,236,0.45)",
              pb: 2.5,
            }}
          >
            <Box sx={{ typography: "eyebrowSm", bgcolor: brand.paper, color: brand.muted, px: 1.5, py: 0.75 }}>
              Sold out
            </Box>
          </Box>
        ) : (
          <Box
            className="quick-add"
            sx={{
              display: { xs: "none", md: "block" },
              position: "absolute",
              insetInline: 0,
              bottom: 0,
              transform: "translateY(100%)",
              transition: `transform .5s ${easeCss}`,
              bgcolor: "rgba(255,255,255,0.95)",
              px: 1.5,
              pt: 1,
              pb: 1.5,
            }}
          >
            <Typography variant="eyebrowSm" component="p" sx={{ color: brand.muted, mb: 1 }}>
              Quick add
            </Typography>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
              {fragrance.sizes.map((size) => {
                const out = size.stockStatus === "OUT_OF_STOCK";
                return (
                  <ButtonBase
                    key={size.productId}
                    disabled={out}
                    onClick={() => addToBag(fragrance, size)}
                    aria-label={`Add ${fragrance.name} ${size.label} to bag`}
                    sx={{
                      flex: 1,
                      border: `1px solid ${brand.stone}`,
                      bgcolor: brand.paper,
                      px: 1,
                      py: 1,
                      fontSize: 11,
                      letterSpacing: "0.06em",
                      transition: `all .3s ${easeCss}`,
                      "&:hover": { borderColor: brand.ink, bgcolor: brand.ink, color: brand.ivory },
                      "&.Mui-disabled": { color: alpha.ink25, textDecoration: "line-through" },
                    }}
                  >
                    {size.label}
                  </ButtonBase>
                );
              })}
            </Box>
          </Box>
        )}
      </Box>

      <Box sx={{ pt: 2 }}>
        {fragrance.house ? (
          <Typography variant="eyebrowSm" component="p" sx={{ color: brand.muted }}>
            {fragrance.house.name}
          </Typography>
        ) : null}
        <Typography
          component="h3"
          sx={{ mt: 0.5, fontFamily: "var(--font-cormorant), serif", fontSize: 19, lineHeight: 1.2 }}
        >
          <Box component={NextLink} href={href} sx={{ "&:hover": { color: brand.cognac } }}>
            {fragrance.name}
          </Box>
        </Typography>
        {fragrance.concentration || wornBy(fragrance.gender) ? (
          <Typography sx={{ mt: 0.25, fontSize: 12, color: brand.muted }}>
            {[fragrance.concentration, wornBy(fragrance.gender)].filter(Boolean).join(" · ")}
          </Typography>
        ) : null}
        {fragrance.keyNotes.length ? (
          <Typography sx={{ mt: 1, fontSize: 11, letterSpacing: "0.06em", color: brand.muted }}>
            {fragrance.keyNotes.slice(0, 3).join(" · ")}
          </Typography>
        ) : null}
        <Typography sx={{ mt: 1, fontSize: 14 }}>
          {soldOut ? (
            "Sold out"
          ) : (
            <>
              {multiple ? "From " : ""}
              {format(fragrance.priceFrom)}
              {cheapest?.compareAt ? (
                <Box component="s" sx={{ ml: 1, color: brand.muted, fontSize: 12 }}>
                  {format(cheapest.compareAt)}
                </Box>
              ) : null}
            </>
          )}
        </Typography>
      </Box>
    </Box>
  );
};

export const ProductCardSkeleton = () => (
  <Box>
    <Skeleton variant="rectangular" sx={{ aspectRatio: "4 / 5", height: "auto" }} />
    <Skeleton width="40%" sx={{ mt: 2 }} />
    <Skeleton width="70%" height={28} />
    <Skeleton width="50%" />
  </Box>
);

/** The shop's product grid: 2 columns on phones, up to 4 on wide screens. */
export const ProductGrid = ({
  fragrances,
  columns = 4,
}: {
  fragrances: Fragrance[];
  columns?: 3 | 4;
}) => (
  <Box
    sx={{
      display: "grid",
      gap: { xs: "28px 12px", md: "40px 24px" },
      gridTemplateColumns: {
        xs: "repeat(2, minmax(0, 1fr))",
        md: "repeat(3, minmax(0, 1fr))",
        lg: `repeat(${columns}, minmax(0, 1fr))`,
      },
    }}
  >
    {fragrances.map((fragrance, index) => (
      <ProductCard key={fragrance.slug} fragrance={fragrance} priority={index < 4} />
    ))}
  </Box>
);
