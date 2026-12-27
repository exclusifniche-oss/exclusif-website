import type { Metadata } from "next";
import { buildMetadata } from "@/lib/metadata";
import { productPageTitle } from "@/lib/seo";
import { getFragrance } from "@/services/catalog/catalog.service";

/**
 * A fragrance page's <title>, description and sharing card, from the SAME
 * fragrance the page draws: its full detail, read once per request (React's
 * cache shares getFragrance with the page). It used to come from the
 * catalogue's list, which carries no specifications — so a page whose
 * detail the catalogue had not read yet said "One size" in its title while
 * the page itself said 100 ml (2026-12-27: Bloom, Hypnotic Poison, Gris
 * Charnel). When the detail cannot be read, the title leaves the size out
 * (sizePhrase) rather than state one, and nothing partial is kept: the
 * page is rendered on every request (force-dynamic, no-store) and a failed
 * detail read is never cached (product-details.ts).
 */
export const fragranceMetadata = async (slug: string): Promise<Metadata> => {
  const fragrance = await getFragrance(slug);
  if (!fragrance) return { title: "Not found" };
  const houseName = fragrance.house?.name ?? null;
  const by = houseName ? ` by ${houseName}` : "";
  return buildMetadata({
    fullTitle: productPageTitle(fragrance.seoTitle, fragrance.name, houseName, fragrance.sizes),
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
};
