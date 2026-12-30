import { SEARCH_SCORE, searchFragrances, searchNorm, type SearchHit } from "@/features/catalog/query";
import type { Catalog } from "@/features/catalog/types";

/** What the header's search shows per group; its link opens the rest in the shop. */
const ROWS = 6;
const HOUSES = 3;

export type SearchRow = {
  slug: string;
  name: string;
  houseName: string | null;
  concentration: string | null;
  priceFrom: number;
  multipleSizes: boolean;
  image: string | null;
};

export type SearchResult = {
  /** The fragrances themselves: their name or their house is what was typed. */
  fragrances: SearchRow[];
  /** The ones that only smell of it: a note, the family, the concentration. */
  withNote: SearchRow[];
  /** Every fragrance that answers — as many as /shop?q= lists. */
  total: number;
  houses: Array<{ slug: string; name: string; country: string | null }>;
};

const rows = (hits: SearchHit[]): SearchRow[] =>
  hits.slice(0, ROWS).map(({ fragrance }) => ({
    slug: fragrance.slug,
    name: fragrance.name,
    houseName: fragrance.house?.name ?? null,
    concentration: fragrance.concentration,
    priceFrom: fragrance.priceFrom,
    multipleSizes: fragrance.sizes.length > 1,
    image: fragrance.images[0] ?? null,
  }));

/** The header's search over the catalogue: best matches first, in two groups, and the houses it names. */
export const searchResult = ({ fragrances, houses }: Catalog, q: string): SearchResult => {
  const { phrases, hits } = searchFragrances(fragrances, q);
  return {
    fragrances: rows(hits.filter((hit) => hit.score > SEARCH_SCORE.note)),
    withNote: rows(hits.filter((hit) => hit.score === SEARCH_SCORE.note)),
    total: hits.length,
    houses: houses
      .filter((house) => {
        const text = searchNorm(`${house.name} ${house.country ?? ""}`);
        return house.fragranceCount > 0 && phrases.some((phrase) => text.includes(phrase));
      })
      .slice(0, HOUSES)
      .map(({ slug, name, country }) => ({ slug, name, country })),
  };
};
