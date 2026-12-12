import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Catalog, Fragrance } from "@/features/catalog/types";

vi.mock("server-only", () => ({}));
vi.mock("@/lib/site-origin", () => ({ getRequestOrigin: async () => "https://exclusifniche.co.tz" }));
const getCatalog = vi.fn<() => Promise<Catalog>>();
vi.mock("@/services/catalog/catalog.service", () => ({ getCatalog: () => getCatalog() }));

const empty: Catalog = { houses: [], fragrances: [] };
const stocked: Catalog = {
  houses: [],
  fragrances: [{ slug: "guidance-46", house: null, sizes: [{ productId: "1" }], updatedAt: null } as unknown as Fragrance],
};

describe("loadSitemap", () => {
  beforeEach(() => {
    vi.resetModules();
    getCatalog.mockReset();
  });

  it("does not keep a sitemap without products (API down or nothing published)", async () => {
    const { loadSitemap, xmlResponse } = await import("./sitemap-response");
    getCatalog.mockResolvedValueOnce(empty).mockResolvedValueOnce(stocked);
    const first = await loadSitemap();
    expect(first.cacheable).toBe(false);
    expect(xmlResponse("x", 200, first.cacheable).headers.get("cache-control")).toBe("no-store");
    const second = await loadSitemap();
    expect(second.entries.some((e) => e.path === "/fragrance/guidance-46")).toBe(true);
    expect(getCatalog).toHaveBeenCalledTimes(2);
  });

  it("keeps one with products for the hour", async () => {
    const { loadSitemap, xmlResponse } = await import("./sitemap-response");
    getCatalog.mockResolvedValue(stocked);
    const first = await loadSitemap();
    await loadSitemap();
    expect(first.cacheable).toBe(true);
    expect(getCatalog).toHaveBeenCalledTimes(1);
    expect(xmlResponse("x", 200, true).headers.get("cache-control")).toContain("max-age=3600");
  });
});
