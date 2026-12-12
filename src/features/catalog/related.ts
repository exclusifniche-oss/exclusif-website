/**
 * "You may also like" on a fragrance's page: others in its scent family that
 * suit the same wearer (matchesGender — a Masculine fragrance suggests
 * Masculine and Unisex, a Unisex one Unisex), topped up from the same house
 * when the family runs short. Bottles in stock come first.
 */
import { matchesGender } from "@/features/catalog/query";
import type { Fragrance } from "@/features/catalog/types";

export const RELATED_LIMIT = 4;

export const youMayAlsoLike = (
  fragrance: Fragrance,
  all: Fragrance[],
  limit = RELATED_LIMIT,
): Fragrance[] => {
  const suits = (f: Fragrance) =>
    !fragrance.gender || matchesGender(f, [fragrance.gender]);
  const others = all.filter((f) => f.slug !== fragrance.slug && suits(f));
  const inStockFirst = (list: Fragrance[]) =>
    [...list].sort((a, b) => Number(b.inStock) - Number(a.inStock));

  const sameFamily = fragrance.family
    ? inStockFirst(others.filter((f) => f.family === fragrance.family))
    : [];
  const sameHouse = fragrance.house
    ? inStockFirst(
        others.filter(
          (f) => f.house?.id === fragrance.house?.id && !sameFamily.includes(f),
        ),
      )
    : [];
  return [...sameFamily, ...sameHouse].slice(0, limit);
};
