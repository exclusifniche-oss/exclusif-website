import { NextResponse, type NextRequest } from "next/server";
import { getCatalog } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

/** Fragrances by slug (`?slugs=a,b`), for the wishlist kept in the browser. */
export async function GET(request: NextRequest) {
  const slugs = (request.nextUrl.searchParams.get("slugs") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 100);
  const { fragrances } = await getCatalog();
  const bySlug = new Map(fragrances.map((f) => [f.slug, f]));
  return NextResponse.json(
    { fragrances: slugs.map((s) => bySlug.get(s)).filter(Boolean) },
    { headers: { "cache-control": "no-store" } },
  );
}
