import type { MetadataRoute } from "next";
import { getRequestOrigin } from "@/lib/site-origin";
import { getCatalog } from "@/services/catalog/catalog.service";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const origin = await getRequestOrigin();
  const { houses, fragrances } = await getCatalog();

  const page = (path: string, changeFrequency: "daily" | "weekly" | "monthly" | "yearly", priority: number) => ({
    url: `${origin}${path}`,
    changeFrequency,
    priority,
  });

  return [
    page("/", "weekly", 1),
    page("/shop", "daily", 0.9),
    page("/houses", "weekly", 0.8),
    page("/authenticity", "monthly", 0.5),
    page("/about", "monthly", 0.5),
    page("/faq", "monthly", 0.4),
    page("/contact", "monthly", 0.4),
    page("/policies", "monthly", 0.3),
    page("/privacy", "yearly", 0.2),
    page("/terms", "yearly", 0.2),
    ...houses.filter((h) => h.fragranceCount > 0).map((h) => page(`/houses/${h.slug}`, "weekly", 0.7)),
    ...fragrances.map((f) => page(`/fragrance/${f.slug}`, "weekly", 0.8)),
  ];
}
