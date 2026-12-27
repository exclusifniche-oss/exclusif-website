import { NextResponse, type NextRequest } from "next/server";
import { matchesSearch } from "@/features/catalog/query";
import { getCatalogForSearch } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

export type SearchResult = {
  fragrances: Array<{
    slug: string;
    name: string;
    houseName: string | null;
    concentration: string | null;
    priceFrom: number;
    multipleSizes: boolean;
    image: string | null;
  }>;
  houses: Array<{ slug: string; name: string; country: string | null }>;
};

/** The header search: fragrances and houses matching `q` (2+ characters). */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json({ fragrances: [], houses: [] } satisfies SearchResult);

  // Reads the catalogue again when it is behind HawiliERP (a scent just added).
  const { fragrances, houses } = await getCatalogForSearch(q);
  const needle = q.toLowerCase();
  const result: SearchResult = {
    fragrances: fragrances
      .filter((f) => matchesSearch(f, q))
      .slice(0, 6)
      .map((f) => ({
        slug: f.slug,
        name: f.name,
        houseName: f.house?.name ?? null,
        concentration: f.concentration,
        priceFrom: f.priceFrom,
        multipleSizes: f.sizes.length > 1,
        image: f.images[0] ?? null,
      })),
    houses: houses
      .filter((h) => h.fragranceCount > 0 && `${h.name} ${h.country ?? ""}`.toLowerCase().includes(needle))
      .slice(0, 3)
      .map((h) => ({ slug: h.slug, name: h.name, country: h.country })),
  };
  // "Nothing" is never kept: the next try must ask again.
  const found = result.fragrances.length > 0 || result.houses.length > 0;
  return NextResponse.json(result, {
    headers: { "cache-control": found ? "private, max-age=30" : "no-store" },
  });
}
