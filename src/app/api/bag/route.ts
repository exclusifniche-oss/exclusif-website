import { NextResponse, type NextRequest } from "next/server";
import { sizeText } from "@/features/catalog/size-text";
import { getCatalog } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

export type LiveBagLine = {
  productId: string;
  name: string;
  sizeLabel: string;
  price: number;
  stockStatus: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
};

/**
 * Current price and stock for the bottle sizes in a bag (`?ids=101,102`).
 * A size missing from the answer is no longer sold. The order is priced by
 * the server again at checkout; this only keeps what the shopper sees honest.
 */
export async function GET(request: NextRequest) {
  const ids = new Set(
    (request.nextUrl.searchParams.get("ids") ?? "")
      .split(",")
      .map((id) => id.trim())
      .filter(Boolean)
      .slice(0, 50),
  );
  const { fragrances } = await getCatalog();
  const lines: LiveBagLine[] = [];
  for (const fragrance of fragrances) {
    for (const size of fragrance.sizes) {
      if (ids.has(size.productId)) {
        lines.push({
          productId: size.productId,
          name: fragrance.name,
          sizeLabel: sizeText(size),
          price: size.price,
          stockStatus: size.stockStatus,
        });
      }
    }
  }
  return NextResponse.json({ lines }, { headers: { "cache-control": "no-store" } });
}
