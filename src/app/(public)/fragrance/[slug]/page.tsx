import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { FragranceClient } from "@/features/fragrance/fragrance-client";
import { buildMetadata } from "@/lib/metadata";
import { getRequestOrigin } from "@/lib/site-origin";
import {
  findFragrance,
  getCatalog,
  getFragrance,
  getReviews,
} from "@/services/catalog/catalog.service";
import { contentService } from "@/services/content/content.service";

export const dynamic = "force-dynamic";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const fragrance = await findFragrance(slug);
  if (!fragrance) return { title: "Not found" };
  const by = fragrance.house ? ` by ${fragrance.house.name}` : "";
  return buildMetadata({
    title: fragrance.seoTitle || `${fragrance.name}${by}`,
    description:
      fragrance.seoDescription ||
      [fragrance.tagline, fragrance.concentration, fragrance.keyNotes.join(", ")].filter(Boolean).join(" · "),
    path: `/fragrance/${fragrance.slug}`,
    image: fragrance.images[0],
  });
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
  const others = fragrances.filter((f) => f.slug !== fragrance.slug);
  const similar = others.filter((f) => fragrance.family && f.family === fragrance.family).slice(0, 4);
  const moreFromHouse = others
    .filter((f) => fragrance.house && f.house?.id === fragrance.house.id && !similar.includes(f))
    .slice(0, 4);

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: fragrance.name,
    description: fragrance.tagline || fragrance.story[0],
    image: fragrance.images.map((src) => new URL(src, origin).toString()),
    ...(fragrance.house ? { brand: { "@type": "Brand", name: fragrance.house.name } } : {}),
    offers: fragrance.sizes.map((s) => ({
      "@type": "Offer",
      sku: s.sku ?? s.productId,
      name: s.label,
      price: s.price,
      priceCurrency: "TZS",
      availability:
        s.stockStatus === "OUT_OF_STOCK" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      url: `${origin}/fragrance/${fragrance.slug}`,
    })),
    ...(reviews.count
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.average, reviewCount: reviews.count } }
      : {}),
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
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
