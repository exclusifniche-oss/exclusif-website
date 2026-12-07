import { describe, expect, it } from "vitest";
import { buildCatalog, stripSizeFromName, type RawProduct } from "@/features/catalog/build-catalog";
import { parseHouseDescription } from "@/features/catalog/house";
import { parseShopQuery, runShopQuery, shopFacets, shopQueryString } from "@/features/catalog/query";
import { parseMl, parseSpecifications, slugify } from "@/features/catalog/specs";
import demo from "@/lib/server/demo/demo-data.json";

const house = { id: 1, name: "Maison Aurel", slug: "maison-aurel", description: "Country: France\nFounded: 1998\n\nA story.", visible: true, sortOrder: 0 };

const product = (over: Partial<RawProduct>): RawProduct => ({
  id: 1,
  name: "Velours d'Ivoire",
  slug: "velours-divoire-50ml",
  price: 385000,
  salePrice: null,
  category: house,
  stockStatus: "IN_STOCK",
  specifications: ["Size: 50 ml", "Family: Floral", "Concentration: Eau de Parfum"],
  imageUrls: ["/a.webp"],
  ...over,
});

describe("parseSpecifications", () => {
  it("reads Key: Value lines, lists, scales and years", () => {
    const p = parseSpecifications([
      "Concentration: Extrait de Parfum",
      "scent family: Woody",
      "Top notes: Bergamot, Pink Pepper · Cardamom",
      "Longevity: 5/5",
      "Sillage: 9",
      "Launched: in 2021",
      "Bottle: refillable",
      "just a note",
    ]);
    expect(p.concentration).toBe("Extrait de Parfum");
    expect(p.family).toBe("Woody");
    expect(p.top).toEqual(["Bergamot", "Pink Pepper", "Cardamom"]);
    expect(p.longevity).toBe(5);
    expect(p.sillage).toBeNull();
    expect(p.year).toBe(2021);
    expect(p.other).toEqual([
      { key: "Bottle", value: "refillable" },
      { key: "", value: "just a note" },
    ]);
  });

  it("tolerates junk", () => {
    expect(parseSpecifications(null).top).toEqual([]);
    expect(parseSpecifications([42, "Size:"]).size).toBeNull();
  });
});

describe("helpers", () => {
  it("parses ml and strips sizes from names", () => {
    expect(parseMl("Travel spray 10 mL")).toBe(10);
    expect(parseMl("One size")).toBeNull();
    expect(stripSizeFromName("Oud Noor 50ml")).toBe("Oud Noor");
    expect(stripSizeFromName("Oud Noor – 100 ml")).toBe("Oud Noor");
    expect(slugify("Velours d’Ivoire")).toBe("velours-divoire");
    expect(slugify("Ellery & Vane")).toBe("ellery-and-vane");
  });

  it("reads house facts and story from a category description", () => {
    expect(parseHouseDescription("Country: France\nFounded: est. 1998\nSummary: Short.\n\nOne.\n\nTwo.")).toEqual({
      country: "France",
      founded: 1998,
      summary: "Short.",
      story: ["One.", "Two."],
    });
    expect(parseHouseDescription("Just a story.").summary).toBe("Just a story.");
  });
});

describe("buildCatalog", () => {
  it("groups sizes of one fragrance and keeps each size's own price and stock", () => {
    const { fragrances, houses } = buildCatalog(
      [house],
      [
        product({ id: 2, slug: "velours-divoire-100ml", name: "Velours d'Ivoire 100ml", price: 520000, specifications: ["Size: 100 ml"], stockStatus: "LOW_STOCK" }),
        product({ id: 1, salePrice: 350000 }),
      ],
    );
    expect(fragrances).toHaveLength(1);
    const f = fragrances[0];
    expect(f.slug).toBe("velours-divoire");
    expect(f.sizes.map((s) => [s.label, s.price, s.compareAt, s.stockStatus])).toEqual([
      ["50 ml", 350000, 385000, "IN_STOCK"],
      ["100 ml", 520000, null, "LOW_STOCK"],
    ]);
    expect(f.priceFrom).toBe(350000);
    expect(f.discountPct).toBe(9);
    expect(f.family).toBe("floral");
    expect(f.concentration).toBe("Eau de Parfum");
    expect(houses[0].fragranceCount).toBe(1);
  });

  it("keeps same-named fragrances from different houses apart", () => {
    const other = { ...house, id: 2, name: "Casa Velaro", slug: "casa-velaro" };
    const { fragrances } = buildCatalog(
      [house, other],
      [product({ id: 1 }), product({ id: 2, category: other, slug: "x" })],
    );
    expect(fragrances.map((f) => f.slug)).toEqual(["velours-divoire", "casa-velaro-velours-divoire"]);
  });

  it("builds the whole demo catalogue: 8 houses, 24 fragrances, 47 sizes", () => {
    const { houses, fragrances } = buildCatalog(demo.categories, demo.products as RawProduct[]);
    expect(houses).toHaveLength(8);
    expect(fragrances).toHaveLength(24);
    expect(fragrances.reduce((n, f) => n + f.sizes.length, 0)).toBe(47);
    expect(fragrances.every((f) => f.house && f.family && f.notes.top.length)).toBe(true);
  });
});

describe("shop query", () => {
  const { houses, fragrances } = buildCatalog(demo.categories, demo.products as RawProduct[]);

  it("round-trips through the URL", () => {
    const q = parseShopQuery({ family: "woody,amber", size: "50", min: "300000", sort: "price-asc", collection: "new", limit: "16" });
    expect(shopQueryString(q)).toBe("?collection=new&family=woody%2Camber&size=50&min=300000&sort=price-asc&limit=16");
    expect(parseShopQuery({ sort: "nonsense", limit: "-3" })).toMatchObject({ sort: "newest", limit: 8 });
  });

  it("filters, sorts and pages", () => {
    const all = runShopQuery(fragrances, parseShopQuery({}));
    expect(all.total).toBe(24);
    expect(all.items).toHaveLength(8);

    const woody = runShopQuery(fragrances, parseShopQuery({ family: "woody", sort: "price-asc", limit: "50" }));
    expect(woody.items.every((f) => f.family === "woody")).toBe(true);
    const prices = woody.items.map((f) => f.priceFrom);
    expect([...prices].sort((a, b) => a - b)).toEqual(prices);

    const cheap = runShopQuery(fragrances, parseShopQuery({ max: "260000", limit: "50" }));
    expect(cheap.items.every((f) => f.sizes.some((s) => s.price <= 260000))).toBe(true);

    const search = runShopQuery(fragrances, parseShopQuery({ q: "oud", limit: "50" }));
    expect(search.items.map((f) => f.slug)).toContain("oud-noor");
  });

  it("lists facet options with counts", () => {
    const facets = shopFacets(fragrances, houses);
    expect(facets.houses).toHaveLength(8);
    expect(facets.families[0].value).toBe("woody");
    expect(facets.genders.map((g) => g.value)).toEqual(["Unisex", "Feminine", "Masculine"]);
    expect(facets.priceMin).toBeGreaterThan(0);
  });
});
