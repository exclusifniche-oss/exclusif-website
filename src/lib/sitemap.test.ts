import { describe, expect, it } from "vitest";
import type { Catalog, Fragrance, House } from "@/features/catalog/types";
import { SITEMAP_LIMIT, pageCount, renderIndex, renderRootSitemap, renderUrlset, sitemapEntries, sitemapPage } from "./sitemap";

const house = (id: string): House => ({
  id, slug: `house-${id}`, name: `House ${id}`, country: null, founded: null, summary: "", story: [],
  imageUrl: null, sortOrder: 0, fragranceCount: 1,
});

const fragrance = (slug: string, houseId: string | null, updatedAt: string | null, sizes = 1): Fragrance =>
  ({
    slug, name: slug, house: houseId ? { id: houseId, slug: `house-${houseId}`, name: `House ${houseId}` } : null,
    sizes: Array.from({ length: sizes }, (_, i) => ({ productId: `${slug}-${i}` })),
    updatedAt,
  }) as unknown as Fragrance;

const catalog: Catalog = {
  houses: [house("a"), house("empty")],
  fragrances: [
    fragrance("one", "a", "2026-12-01T10:00:00+03:00"),
    fragrance("two", "a", "2026-12-05T10:00:00+03:00"),
    fragrance("no-sizes", "a", null, 0),
  ],
};

describe("sitemap", () => {
  const entries = sitemapEntries(catalog);
  const paths = entries.map((e) => e.path);

  it("lists static pages, houses with fragrances and every listed fragrance", () => {
    expect(paths).toContain("/");
    expect(paths).toContain("/shop");
    expect(paths).toContain("/houses/house-a");
    expect(paths).not.toContain("/houses/house-empty");
    expect(paths).toContain("/fragrance/one");
    expect(paths).not.toContain("/fragrance/no-sizes");
  });

  it("dates a product by its updatedAt and a house by its newest product", () => {
    expect(entries.find((e) => e.path === "/fragrance/one")?.lastModified).toBe("2026-12-01T10:00:00+03:00");
    expect(entries.find((e) => e.path === "/houses/house-a")?.lastModified).toBe("2026-12-05T10:00:00+03:00");
  });

  it("renders lastmod only when known", () => {
    const xml = renderUrlset(entries, "https://exclusifniche.co.tz");
    expect(xml).toContain("<loc>https://exclusifniche.co.tz/fragrance/one</loc><lastmod>2026-12-01T07:00:00.000Z</lastmod>");
    expect(xml).toContain("<loc>https://exclusifniche.co.tz/about</loc><changefreq>");
  });

  it("is one urlset up to the limit, an index beyond it", () => {
    expect(renderRootSitemap(entries, "https://x.tz")).toContain("<urlset");
    const many = Array.from({ length: SITEMAP_LIMIT + 1 }, (_, i) => ({ path: `/p/${i}`, changeFrequency: "weekly" as const, priority: 0.5 }));
    expect(pageCount(many)).toBe(2);
    expect(sitemapPage(many, 1)).toHaveLength(1);
    const root = renderRootSitemap(many, "https://x.tz");
    expect(root).toContain("<sitemapindex");
    expect(root).toContain("<loc>https://x.tz/sitemap/1.xml</loc>");
    expect(renderIndex(many, "https://x.tz")).toBe(root);
  });
});
