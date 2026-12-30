import { NextResponse, type NextRequest } from "next/server";
import { searchResult, type SearchResult } from "@/features/catalog/search";
import { getCatalogForSearch } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

const NOTHING: SearchResult = { fragrances: [], withNote: [], total: 0, houses: [] };

/** The header search: the fragrances and houses that answer `q` (2+ characters), best first. */
export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 80);
  if (q.length < 2) return NextResponse.json(NOTHING);

  // Reads the catalogue again when it is behind HawiliERP (a scent just added).
  const result = searchResult(await getCatalogForSearch(q), q);
  // "Nothing" is never kept: the next try must ask again.
  const found = result.total > 0 || result.houses.length > 0;
  return NextResponse.json(result, {
    headers: { "cache-control": found ? "private, max-age=30" : "no-store" },
  });
}
