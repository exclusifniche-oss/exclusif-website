import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RawProduct } from "@/features/catalog/build-catalog";

/**
 * 2026-12-27: Bianco Latte showed one photo, no story and "One size" — its
 * detail read failed (HawiliERP's 429) and the list-only copy was cached.
 * These pin the fix: retries, never keeping less than a complete product,
 * and a catalogue that stays within the server's allowance.
 */

vi.mock("server-only", () => ({}));
vi.mock("next/headers", () => ({
  headers: async () => new Headers({ host: "exclusifniche.co.tz" }),
}));

const get = vi.fn<(path: string, options?: unknown) => Promise<unknown>>();
vi.mock("@/services/api/client", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/services/api/client")>();
  return { ...original, apiClient: { get: (path: string, options?: unknown) => get(path, options) } };
});

const { ApiError } = await import("@/services/api/client");
const details = await import("./product-details");
const catalog = await import("./catalog.service");
const cache = await import("@/services/api/ssr-cache");

const SLUG = "giardini-di-toscana-bianco-latte";
const listRow: RawProduct = {
  id: 12,
  name: "Bianco Latte",
  slug: SLUG,
  price: 675000,
  salePrice: null,
  featuredImageUrl: "https://shop.test/storage/products/main.jpg",
  category: { id: 7, name: "Giardini di Toscana", slug: "giardini-di-toscana" },
  stockStatus: "IN_STOCK",
};
const detail: RawProduct = {
  ...listRow,
  description: "A warm, milky gourmand.",
  imageUrls: [1, 2, 3, 4].map((n) => `https://shop.test/storage/products/${n}.jpg`),
  specifications: ["Concentration: Eau de Parfum", "Gender: Feminine", "Size: 100ml"],
};
const categories = [
  { id: 7, name: "Giardini di Toscana", slug: "giardini-di-toscana", parent: { id: 59, name: "Niche", slug: "niche" } },
];

const tooMany = () => new ApiError("Too Many Attempts.", undefined, 429, undefined, undefined, 0);
const serverError = () => new ApiError("Server Error", undefined, 500);

/** The API: the list, the houses, and a detail answered by `detailAnswer`. */
const serve = (rows: RawProduct[], detailAnswer: (slug: string, call: number) => unknown) => {
  let detailCalls = 0;
  get.mockImplementation(async (path: string) => {
    if (path === "/storefront/categories") return { data: categories };
    if (path === "/storefront/products") return { data: rows, meta: { count: rows.length } };
    if (path.endsWith("/reviews")) return { data: [] };
    const match = /^\/storefront\/products\/(.+)$/.exec(path);
    if (match) {
      detailCalls += 1;
      const answer = detailAnswer(decodeURIComponent(match[1]), detailCalls);
      if (answer instanceof Error) throw answer;
      return answer;
    }
    throw new Error(`unexpected ${path}`);
  });
  return () => detailCalls;
};

/** A fresh start: no kept details, no cached reads, no waits. */
const load = async () => {
  details.resetProductDetails();
  cache.resetPublicReadCache();
  return { details, catalog };
};

describe("a product page's detail", () => {
  beforeEach(() => {
    get.mockReset();
    // The catalogue reads no details itself here: the page's own read is tested.
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "0");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("fails once, then succeeds: every photo, the size and the description show", async () => {
    const { catalog } = await load();
    serve([listRow], (_slug, call) => (call === 1 ? tooMany() : { data: detail }));

    const fragrance = await catalog.getFragrance("bianco-latte");

    expect(fragrance?.images).toHaveLength(4);
    expect(fragrance?.sizes[0].label).toBe("100ml");
    expect(fragrance?.story).toEqual(["A warm, milky gourmand."]);
    expect(fragrance?.concentration).toBe("Eau de Parfum");
  });

  it("tries a 5xx and a timeout again too", async () => {
    const { catalog } = await load();
    serve([listRow], (_slug, call) =>
      call === 1 ? serverError() : call === 2 ? new ApiError("timeout of 8000ms exceeded") : { data: detail },
    );
    expect((await catalog.getFragrance("bianco-latte"))?.images).toHaveLength(4);
  });

  it("never keeps the list's half: the next visit reads the detail again", async () => {
    const { catalog } = await load();
    let healthy = false;
    const detailCalls = serve([listRow], () => (healthy ? { data: detail } : tooMany()));

    const first = await catalog.getFragrance("bianco-latte");
    expect(first?.images).toHaveLength(1);
    expect(first?.sizes[0].label).toBe("One size");

    healthy = true;
    const callsBefore = detailCalls();
    const second = await catalog.getFragrance("bianco-latte");
    expect(detailCalls()).toBeGreaterThan(callsBefore);
    expect(second?.images).toHaveLength(4);
    expect(second?.sizes[0].label).toBe("100ml");
  });

  it("keeps the last complete copy when a fresh read fails", async () => {
    const { catalog, details } = await load();
    let healthy = true;
    serve([listRow], () => (healthy ? { data: detail } : serverError()));
    expect((await catalog.getFragrance("bianco-latte"))?.images).toHaveLength(4);

    healthy = false;
    details.markDetailsStale(); // Hawili said something changed
    const again = await catalog.getFragrance("bianco-latte");
    expect(again?.images).toHaveLength(4);
    expect(again?.story).toEqual(["A warm, milky gourmand."]);
  });

  it("does not ask again on a 404", async () => {
    const { details } = await load();
    const calls = serve([listRow], () => new ApiError("Not found", undefined, 404));
    await expect(details.readDetail(SLUG)).rejects.toBeInstanceOf(ApiError);
    expect(calls()).toBe(1);
  });
});

describe("the catalogue's details", () => {
  beforeEach(() => {
    get.mockReset();
  });
  afterEach(() => vi.unstubAllEnvs());

  const many = (count: number): RawProduct[] =>
    Array.from({ length: count }, (_, i) => ({ ...listRow, id: i + 1, name: `Scent ${i + 1}`, slug: `scent-${i + 1}` }));

  it("reads at most the minute's budget, never all 131 at once", async () => {
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "45");
    const { catalog } = await load();
    const calls = serve(many(131), (slug) => ({ data: { ...detail, id: slug, slug, name: slug } }));

    await catalog.getCatalog();

    expect(calls()).toBe(45);
  });

  it("stops at the first 429 and waits", async () => {
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "45");
    const { details } = await load();
    const calls = serve(many(131), (_slug, call) =>
      call >= 5 ? new ApiError("Too Many Attempts.", undefined, 429, undefined, undefined, 30) : { data: detail },
    );

    const first = await details.withKeptDetails(many(131));
    const afterFirst = calls();
    expect(afterFirst).toBeLessThan(10);
    expect(first.complete).toBe(false);

    await details.withKeptDetails(many(131));
    expect(calls()).toBe(afterFirst); // still within the Retry-After
  });

  it("re-reads kept details only a few a minute after Hawili marks them stale", async () => {
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "200");
    vi.stubEnv("STOREFRONT_DETAIL_STALE_BUDGET", "10");
    const { details } = await load();
    const rows = many(60);
    const calls = serve(rows, (slug) => ({ data: { ...detail, id: slug, slug, name: slug } }));
    expect((await details.withKeptDetails(rows)).complete).toBe(true);
    expect(calls()).toBe(60);

    details.markDetailsStale(); // a sale moved stock
    const again = await details.withKeptDetails(rows);
    expect(again.complete).toBe(true); // the kept copies still answer
    expect(calls()).toBe(70);
  });

  it("lets the list's price and stock win over a kept detail", async () => {
    vi.stubEnv("STOREFRONT_DETAIL_BUDGET", "45");
    const { details } = await load();
    serve([listRow], () => ({ data: { ...detail, price: 500000, stockStatus: "IN_STOCK" } }));
    await details.withKeptDetails([listRow]);

    const { rows, complete } = await details.withKeptDetails([
      { ...listRow, price: 700000, stockStatus: "OUT_OF_STOCK" },
    ]);
    expect(complete).toBe(true);
    expect(rows[0].price).toBe(700000);
    expect(rows[0].stockStatus).toBe("OUT_OF_STOCK");
    expect(rows[0].imageUrls).toHaveLength(4);
  });
});
