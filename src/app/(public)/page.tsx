import type { Metadata } from "next";
import { SCENT_FAMILIES } from "@/features/catalog/families";
import {
  AdvisorBand,
  BestsellerCarousel,
  FamilyGrid,
  FeaturedHouse,
  HomeHero,
  HousesStrip,
  NewsletterBand,
  ProductRow,
  PromiseBand,
} from "@/features/home/home-sections";
import { JsonLd } from "@/components/json-ld";
import { buildMetadata } from "@/lib/metadata";
import { getRequestOrigin } from "@/lib/site-origin";
import { storeLd } from "@/lib/structured-data";
import { SITE } from "@/constants/site";
import { getCatalog } from "@/services/catalog/catalog.service";
import { contentService } from "@/services/content/content.service";

export const dynamic = "force-dynamic";

export const generateMetadata = (): Promise<Metadata> => buildMetadata({ path: "/" });

export default async function HomePage() {
  const [{ houses, fragrances }, settings, origin] = await Promise.all([
    getCatalog(),
    contentService.getSettingsBundle(),
    getRequestOrigin(),
  ]);
  const { homepage } = settings;
  const stocked = houses.filter((h) => h.fragranceCount > 0);

  const newArrivals = (fragrances.filter((f) => f.isNew).length ? fragrances.filter((f) => f.isNew) : fragrances).slice(0, 4);
  const bestsellers = fragrances.filter((f) => f.isBestseller);
  const carousel = (bestsellers.length ? bestsellers : fragrances.filter((f) => f.isFeatured)).slice(0, 8);
  const spotlightFragrance = carousel[0] ?? fragrances[0];

  const families = SCENT_FAMILIES.map((family) => ({
    ...family,
    count: fragrances.filter((f) => f.family === family.slug).length,
  })).filter((family) => family.count > 0);

  const featured =
    stocked.find((h) => h.imageUrl && h.summary && h.fragranceCount > 1) ?? stocked.find((h) => h.imageUrl) ?? null;
  const signature = featured
    ? (fragrances.find((f) => f.house?.id === featured.id && f.isBestseller) ??
        fragrances.find((f) => f.house?.id === featured.id))?.name ?? null
    : null;

  return (
    <>
      <JsonLd data={storeLd(settings, origin)} />
      <HomeHero
        heading={homepage.heroHeading || "The art of rare fragrance"}
        subheading={homepage.heroSubheading}
        ctaText={homepage.heroCtaText || "Explore the collection"}
        ctaUrl={homepage.heroCtaUrl || "/shop"}
        imageUrl={homepage.heroImageUrl || SITE.heroImage}
        stats={
          fragrances.length
            ? [
                `${stocked.length} house${stocked.length === 1 ? "" : "s"}`,
                `${fragrances.length} fragrance${fragrances.length === 1 ? "" : "s"}`,
                "Sealed & authentic",
              ]
            : []
        }
        spotlight={
          spotlightFragrance
            ? {
                label: [spotlightFragrance.house?.name, spotlightFragrance.name].filter(Boolean).join(" · "),
                href: `/fragrance/${spotlightFragrance.slug}`,
              }
            : null
        }
      />
      {stocked.length ? <HousesStrip houses={stocked} /> : null}
      {newArrivals.length ? (
        <ProductRow
          eyebrow="New arrivals"
          title="Recently arrived at the counter"
          action={{ label: "All new in", href: "/shop?collection=new" }}
          fragrances={newArrivals}
        />
      ) : null}
      {families.length ? <FamilyGrid families={families} /> : null}
      {featured ? <FeaturedHouse house={featured} signature={signature} /> : null}
      {carousel.length ? <BestsellerCarousel fragrances={carousel} /> : null}
      <PromiseBand />
      <AdvisorBand />
      <NewsletterBand />
    </>
  );
}
