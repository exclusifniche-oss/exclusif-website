import type { Fragrance } from "@/features/catalog/types";
import type { HeroProduct } from "@/types/content";

/** The small label on the hero picture: "<House> · <Name>", linking to that perfume. */
export type HeroSpotlight = { label: string; href: string };

const spotlightOf = (fragrance: Fragrance): HeroSpotlight => ({
  label: [fragrance.house?.name, fragrance.name].filter(Boolean).join(" · "),
  href: `/fragrance/${fragrance.slug}`,
});

/** The fragrance a HawiliERP product belongs to (any of its sizes). */
const fragranceOf = (product: HeroProduct, fragrances: Fragrance[]): Fragrance | null => {
  const id = String(product.id);
  return (
    fragrances.find((f) => f.sizes.some((size) => size.productId === id)) ??
    (product.slug ? fragrances.find((f) => f.sizes.some((size) => size.productSlug === product.slug)) : undefined) ??
    null
  );
};

/**
 * What the label on the hero picture names (2026-12-28: the picture showed
 * "What About Pop" while the label named the newest bestseller):
 *
 * - the perfume chosen in HawiliERP (Settings → Homepage → Product in the
 *   picture), when the shop sells it — never a link to a page that is not there;
 * - none, when the business set a picture of its own and chose no perfume:
 *   naming any other would mislabel the picture;
 * - with the site's own picture, the first bestseller, as before.
 */
export const heroSpotlight = ({
  heroProduct,
  customImage,
  fragrances,
  fallback,
}: {
  heroProduct: HeroProduct | null | undefined;
  /** True when HawiliERP has a hero picture of the business's own. */
  customImage: boolean;
  fragrances: Fragrance[];
  /** Today's pick for the site's own picture. */
  fallback: Fragrance | null | undefined;
}): HeroSpotlight | null => {
  const chosen = heroProduct ? fragranceOf(heroProduct, fragrances) : null;
  if (chosen) return spotlightOf(chosen);
  if (customImage) return null;
  return fallback ? spotlightOf(fallback) : null;
};
