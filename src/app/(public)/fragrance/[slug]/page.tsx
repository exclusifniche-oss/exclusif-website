import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { FragranceClient } from "@/features/fragrance/fragrance-client";
import { fragranceMetadata } from "@/features/fragrance/fragrance-metadata";
import { JsonLd } from "@/components/json-ld";
import { youMayAlsoLike } from "@/features/catalog/related";
import { breadcrumbLd, productLd } from "@/lib/structured-data";
import { getRequestOrigin } from "@/lib/site-origin";
import { getCatalog, getFragrance, getReviews } from "@/services/catalog/catalog.service";
import { contentService } from "@/services/content/content.service";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  return fragranceMetadata(slug);
}

export default async function FragrancePage({ params }: Props) {
  const { slug } = await params;
  const fragrance = await getFragrance(slug);
  if (!fragrance) notFound();
  // A size's own product slug (…-50ml) is a valid way in; settle on one URL.
  if (fragrance.slug !== slug) permanentRedirect(`/fragrance/${fragrance.slug}`);

  const [{ fragrances }, reviews, settings, origin] = await Promise.all([
    getCatalog(),
    getReviews(fragrance),
    contentService.getSettingsBundle(),
    getRequestOrigin(),
  ]);
  const similar = youMayAlsoLike(fragrance, fragrances);
  const moreFromHouse = fragrances
    .filter((f) => f.slug !== fragrance.slug && fragrance.house && f.house?.id === fragrance.house.id)
    .filter((f) => !similar.some((s) => s.slug === f.slug))
    .slice(0, 4);

  const crumbs = [
    { name: "Home", path: "/" },
    ...(fragrance.house
      ? [
          { name: "Houses", path: "/houses" },
          { name: fragrance.house.name, path: `/houses/${fragrance.house.slug}` },
        ]
      : [{ name: "Shop", path: "/shop" }]),
    { name: fragrance.name, path: `/fragrance/${fragrance.slug}` },
  ];

  return (
    <>
      <JsonLd data={[productLd(fragrance, origin, reviews), breadcrumbLd(crumbs, origin)]} />
      <FragranceClient
        fragrance={fragrance}
        reviews={reviews}
        similar={similar}
        moreFromHouse={moreFromHouse}
        deliveryPolicy={settings.policies.deliveryPolicy}
        returnPolicy={settings.policies.returnPolicy}
      />
    </>
  );
}
