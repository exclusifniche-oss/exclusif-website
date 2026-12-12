import type { Metadata } from "next";
import { Frame, PageTitle } from "@/components/ui/primitives";
import { parseShopQuery, runShopQuery, shopFacets } from "@/features/catalog/query";
import { ScentGuide } from "@/features/shop/scent-guide";
import { ShopClient } from "@/features/shop/shop-client";
import { buildMetadata } from "@/lib/metadata";
import { getCatalog } from "@/services/catalog/catalog.service";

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
    description: "Shop authentic niche fragrances by house, scent family, gender and size.",
    path: "/shop",
  });
}

export default async function ShopPage({ searchParams }: Props) {
  const query = parseShopQuery(await searchParams);
  const { houses, fragrances } = await getCatalog();
  const { items, total } = runShopQuery(fragrances, query);
  const facets = shopFacets(fragrances, houses);
  const picks = fragrances
    .filter((f) => f.inStock)
    .map((f) => ({
      slug: f.slug,
      name: f.name,
      houseName: f.house?.name ?? null,
      family: f.family,
      image: f.images[0] ?? null,
      priceFrom: f.priceFrom,
      multipleSizes: f.sizes.length > 1,
    }));

  return (
    <Frame>
      <PageTitle
        eyebrow={query.collection ? "The collection" : "The collection"}
        title={titleFor(query.collection, query.q)}
        aside={`${total} fragrance${total === 1 ? "" : "s"}`}
      />
      {!query.q ? <ScentGuide picks={picks} /> : null}
      <ShopClient basePath="/shop" query={query} facets={facets} items={items} total={total} />
    </Frame>
  );
}
