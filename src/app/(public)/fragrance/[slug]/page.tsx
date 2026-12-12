import type { Metadata } from "next";
import { notFound, permanentRedirect } from "next/navigation";
import { FragranceClient } from "@/features/fragrance/fragrance-client";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata } from "@/lib/metadata";
import { pageTitle, productTitle, sizePhrase } from "@/lib/seo";
import { breadcrumbLd, productLd } from "@/lib/structured-data";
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
  const houseName = fragrance.house?.name ?? null;
  const by = houseName ? ` by ${houseName}` : "";
  return buildMetadata({
    fullTitle: fragrance.seoTitle?.trim()
      ? pageTitle(fragrance.seoTitle)
      : productTitle(fragrance.name, houseName, sizePhrase(fragrance.sizes)),
    description:
      fragrance.seoDescription ||
      [`${fragrance.name}${by}`, fragrance.tagline, fragrance.concentration, fragrance.keyNotes.length ? `Notes of ${fragrance.keyNotes.join(", ")}` : null]
        .filter((part): part is string => Boolean(part))
        .map((part) => part.replace(/[.s]+$/, ""))
        .join(". "),
    path: `/fragrance/${fragrance.slug}`,
    image: fragrance.images[0],
    imageAlt: `${fragrance.name}${by}`,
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
