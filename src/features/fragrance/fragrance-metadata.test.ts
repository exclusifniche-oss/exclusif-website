import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawProduct } from "@/features/catalog/build-catalog";

/**
 * 2026-12-27: Bloom, Hypnotic Poison and Gris Charnel said "One size" in
 * their <title> while the page said 100 ml — the title was built from the
 * catalogue's list (no specifications) instead of the product's detail.
 * These start every time from a cold cache: nothing kept, and a catalogue
 * that has read no details (as on a fresh server, or with the allowance
 * spent).
 */

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "exclusifniche.co.tz", "x-forwarded-proto": "https" }),
}));

const get = vi.fn<(path: string, options?: unknown) => Promise<unknown>>();
vi.mock("@/services/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/services/api/client")>();
  return { ...original, apiClient: { get: (path: string, options?: unknown) => get(path, options) } };
});

const { ApiError } = await import("@/services/api/client");
const details = await import("@/services/catalog/product-details");
const catalog = await import("@/services/catalog/catalog.service");
const cache = await import("@/services/api/ssr-cache");
const { fragranceMetadata } = await import("./fragrance-metadata");

const listRow: RawProduct = {
  id: 31,
  name: "Bloom",
  slug: "gucci-bloom",
  price: 420000,
  salePrice: null,
  featuredImageUrl: "https://shop.test/storage/products/bloom.jpg",
  category: { id: 9, name: "Gucci", slug: "gucci" },
  stockStatus: "IN_STOCK",
};
const detail: RawProduct = {
  ...listRow,
  shortDescription: "White florals, tuberose and jasmine.",
  description: "A garden of white flowers.",
  imageUrls: ["https://shop.test/storage/products/bloom.jpg", "https://shop.test/storage/products/bloom-2.jpg"],
  specifications: ["Concentration: Eau de Parfum", "Gender: Feminine", "Size: 100ml", "Top notes: Tuberose"],
};

let detailCalls = 0;
const serve = (detailAnswer: () => unknown) => {
  detailCalls = 0;
  get.mockImplementation(async (path: string) => {
    if (path === "/storefront/settings") return { data: {} };
    if (path === "/storefront/categories") return { data: [{ id: 9, name: "Gucci", slug: "gucci" }] };
    if (path === "/storefront/products") return { data: [listRow], meta: { count: 1 } };
    if (path.startsWith("/storefront/products/")) {
      detailCalls += 1;
      const answer = detailAnswer();
      if (answer instanceof Error) throw answer;
      return answer;
    }
    throw new Error(`unexpected ${path}`);
  });
};

const titleOf = async (slug: string) => {
  const metadata = await fragranceMetadata(slug);
  return (metadata.title as { absolute: string }).absolute;
};

describe("a fragrance page's <title> on a cold cache", () => {
  beforeEach(() => {
    get.mockReset();
    details.resetProductDetails();
    cache.resetPublicReadCache();
    // The catalogue reads no details itself: only the list, as when cold.
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "0");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("the catalogue alone does not know the size — that is what the title used to read", async () => {
    serve(() => ({ data: detail }));
    const listOnly = await catalog.findFragrance("bloom");
    expect(listOnly?.sizes[0]).toMatchObject({ label: "One size", placeholder: true });
  });

  it("first request: the title has the size from the product's detail", async () => {
    serve(() => ({ data: detail }));
    const metadata = await fragranceMetadata("bloom");
    expect((metadata.title as { absolute: string }).absolute).toBe("Bloom by Gucci – 100 ml | Exclusif Niche");
    expect(metadata.description).toContain("White florals");
    expect(detailCalls).toBe(1);
  });

  it("a busy moment (429, then fine) still gives the right size on the first request", async () => {
    let call = 0;
    serve(() => (++call === 1 ? new ApiError("Too Many Attempts.", undefined, 429, undefined, undefined, 0) : { data: detail }));
    expect(await titleOf("bloom")).toBe("Bloom by Gucci – 100 ml | Exclusif Niche");
  });

  it("no detail at all: the size is left out, never \"One size\" — and the next request asks again", async () => {
    serve(() => new ApiError("Server Error", undefined, 500));
    const title = await titleOf("bloom");
    expect(title).toBe("Bloom by Gucci | Exclusif Niche");
    expect(title).not.toContain("One size");

    // Nothing partial was kept: the next request reads the detail again.
    serve(() => ({ data: detail }));
    expect(await titleOf("bloom")).toBe("Bloom by Gucci – 100 ml | Exclusif Niche");
    expect(detailCalls).toBe(1);
  });
});
