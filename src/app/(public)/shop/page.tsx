import type { Metadata } from "next";
import { RecentlyViewed } from "@/components/recently-viewed";
import { Frame, PageTitle } from "@/components/ui/primitives";
import { parseShopQuery, runShopQuery, shopFacets } from "@/features/catalog/query";
import { ScentGuide } from "@/features/shop/scent-guide";
import { guidePicks } from "@/features/shop/scent-guide-logic";
import { ShopClient } from "@/features/shop/shop-client";
import { buildMetadata } from "@/lib/metadata";
import { getCatalog, getCatalogForSearch } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

const titleFor = (collection: string | null, q: string) =>
  q ? `Results for “${q}”` : collection === "new" ? "New in" : collection === "bestsellers" ? "Bestsellers" : "All fragrances";

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const query = parseShopQuery(params);
  // A filtered or sorted list (?family=, ?sort=, ?q=…) is the same page
  // reshuffled: keep it out of the index, but let its links be followed.
  const filtered = Object.values(params).some((value) => value !== undefined && value !== "");
  return buildMetadata({
    noIndexFollow: filtered,
    title: titleFor(query.collection, query.q),
    description: "Shop every fragrance by house, scent family, gender and size.",
    path: "/shop",
  });
}

export default async function ShopPage({ searchParams }: Props) {
  const query = parseShopQuery(await searchParams);
  // A search reads the catalogue again when it is behind (a scent just added).
  const { houses, fragrances } = query.q ? await getCatalogForSearch(query.q) : await getCatalog();
  // Every match goes to the browser: the grid shows `query.limit` of them and
  // reveals more as the visitor scrolls, without a new request or a jump to the top.
  const { items, total } = runShopQuery(fragrances, { ...query, limit: Math.max(fragrances.length, query.limit) });
  const facets = shopFacets(fragrances, houses);
  const picks = guidePicks(fragrances);

  return (
    <Frame>
      <PageTitle
        eyebrow={query.collection ? "The collection" : "The collection"}
        title={titleFor(query.collection, query.q)}
        aside={`${total} fragrance${total === 1 ? "" : "s"}`}
      />
      {!query.q ? <ScentGuide picks={picks} /> : null}
      <ShopClient basePath="/shop" query={query} facets={facets} items={items} total={total} />
      <RecentlyViewed />
    </Frame>
  );
}
