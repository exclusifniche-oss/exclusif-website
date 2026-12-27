import { describe, expect, it } from "vitest";
import { buildCatalog, stripSizeFromName, type RawProduct } from "@/features/catalog/build-catalog";
import { housesBySegment, parseHouseDescription } from "@/features/catalog/house";
import {
  genderKey,
  genderLabel,
  matchesGender,
  matchesSearch,
  parseShopQuery,
  runShopQuery,
  segmentsTitle,
  shopFacets,
  shopQueryString,
  UNGROUPED_HOUSES,
} from "@/features/catalog/query";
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
    expect(facets.genders.map((g) => g.label)).toEqual(["Unisex", "Feminine", "Masculine"]);
    expect(facets.priceMin).toBeGreaterThan(0);
  });

  describe("gender", () => {
    const by = (gender: string) => fragrances.filter((f) => f.gender === gender);
    const shown = (gender: string) =>
      runShopQuery(fragrances, parseShopQuery({ gender, limit: "100" })).items.map((f) => f.gender);

    it("Masculine and Feminine also show Unisex", () => {
      for (const gender of ["Masculine", "Feminine"]) {
        const genders = shown(gender);
        expect(genders).toHaveLength(by(gender).length + by("Unisex").length);
        expect(new Set(genders)).toEqual(new Set([gender, "Unisex"]));
      }
    });

    it("Unisex shows only Unisex", () => {
      const genders = shown("Unisex");
      expect(genders).toHaveLength(by("Unisex").length);
      expect(new Set(genders)).toEqual(new Set(["Unisex"]));
    });

    it("men and women are the same as Masculine and Feminine", () => {
      expect(shown("men")).toEqual(shown("Masculine"));
      expect(shown("women")).toEqual(shown("Feminine"));
    });

    // The menu's links (/shop?gender=men|women|unisex) tick the filter's own box.
    it("the menu's words read as the filter's values", () => {
      expect(parseShopQuery({ gender: "men" }).genders).toEqual(["Masculine"]);
      expect(parseShopQuery({ gender: "women" }).genders).toEqual(["Feminine"]);
      expect(parseShopQuery({ gender: "unisex" }).genders).toEqual(["Unisex"]);
      expect(shown("unisex")).toEqual(shown("Unisex"));
    });

    // The owner's words (2026-12-13), whatever word the URL used.
    it("names each gender the same way everywhere", () => {
      expect(genderLabel("men")).toBe("Masculine");
      expect(genderLabel("women")).toBe("Feminine");
      expect(genderLabel("unisex")).toBe("Unisex");
      expect(genderKey("Male")).toBe(genderKey("Masculine"));
    });

    it("matchesGender keeps the rule in one place", () => {
      expect(matchesGender({ gender: "Unisex" }, ["Masculine"])).toBe(true);
      expect(matchesGender({ gender: "Feminine" }, ["Masculine"])).toBe(false);
      expect(matchesGender({ gender: "Masculine" }, ["Unisex"])).toBe(false);
      expect(matchesGender({ gender: null }, [])).toBe(true);
    });

    it("facet counts match what each filter shows", () => {
      const facets = shopFacets(fragrances, houses);
      for (const option of facets.genders) expect(option.count).toBe(shown(option.value).length);
    });
  });
});

describe("segments (a house's parent category in Hawili)", () => {
  // Two groups the business named itself, and one house in none.
  const niche = { id: 90, name: "Niche", slug: "niche" };
  const designer = { id: 91, name: "Designer", slug: "designer" };
  const aurel = { ...house, id: 1, parentId: 90, parent: niche };
  const noor = { id: 2, name: "Oud Noor", slug: "oud-noor", visible: true, sortOrder: 0, parentId: 90, parent: niche };
  const dior = { id: 3, name: "Dior", slug: "dior", visible: true, sortOrder: 0, parentId: 91, parent: designer };
  const loose = { id: 4, name: "Atelier Libre", slug: "atelier-libre", visible: true, sortOrder: 0, parentId: null };
  const catalog = buildCatalog(
    [aurel, noor, dior, loose],
    [
      product({ id: 10, name: "Velours d'Ivoire", category: aurel }),
      product({ id: 11, name: "Ambre Nuit", slug: "ambre-nuit", category: aurel }),
      product({ id: 12, name: "Rose Oud", slug: "rose-oud", category: noor }),
      product({ id: 13, name: "Sauvage", slug: "sauvage", category: dior }),
      product({ id: 14, name: "Vetiver Libre", slug: "vetiver-libre", category: loose }),
    ],
  );
  const facets = shopFacets(catalog.fragrances, catalog.houses);

  it("carries each house's segment onto its fragrances", () => {
    expect(catalog.houses.find((h) => h.slug === "dior")?.segment).toEqual({ id: "91", slug: "designer", name: "Designer" });
    expect(catalog.fragrances.find((f) => f.slug === "rose-oud")?.house?.segment?.name).toBe("Niche");
    expect(catalog.fragrances.find((f) => f.slug === "vetiver-libre")?.house?.segment).toBeNull();
  });

  it("filters by segment from the URL, and round-trips", () => {
    const query = parseShopQuery({ segment: "niche" });
    expect(query.segments).toEqual(["niche"]);
    expect(shopQueryString(query)).toBe("?segment=niche");
    const { items, total } = runShopQuery(catalog.fragrances, { ...query, limit: 50 });
    expect(total).toBe(3);
    expect(items.map((f) => f.house?.slug).sort()).toEqual(["maison-aurel", "maison-aurel", "oud-noor"]);
    expect(runShopQuery(catalog.fragrances, { ...parseShopQuery({ segment: "designer" }), limit: 50 }).total).toBe(1);
    expect(runShopQuery(catalog.fragrances, { ...parseShopQuery({ segment: "niche,designer" }), limit: 50 }).total).toBe(4);
  });

  it("offers the business's own segment names, most fragrances first", () => {
    expect(facets.segments).toEqual([
      { value: "niche", label: "Niche", count: 3 },
      { value: "designer", label: "Designer", count: 1 },
    ]);
    expect(segmentsTitle(facets.segments)).toBe("Niche / Designer");
  });

  it("lists houses under their segment, the ungrouped ones last", () => {
    expect(facets.houses.map((h) => [h.label, h.group])).toEqual([
      ["Maison Aurel", "Niche"],
      ["Oud Noor", "Niche"],
      ["Dior", "Designer"],
      ["Atelier Libre", UNGROUPED_HOUSES],
    ]);
  });

  it("keeps a shop with no segments exactly as it was", () => {
    const plain = buildCatalog([house], [product({})]);
    const plainFacets = shopFacets(plain.fragrances, plain.houses);
    expect(plainFacets.segments).toEqual([]);
    expect(plainFacets.houses.every((h) => h.group === undefined)).toBe(true);
    expect(housesBySegment(plain.houses, UNGROUPED_HOUSES)).toEqual([{ title: null, houses: plain.houses }]);
  });

  it("sections the houses page by segment", () => {
    const sections = housesBySegment(catalog.houses, UNGROUPED_HOUSES);
    expect(sections.map((s) => [s.title, s.houses.map((h) => h.slug)])).toEqual([
      ["Niche", ["maison-aurel", "oud-noor"]],
      ["Designer", ["dior"]],
      [UNGROUPED_HOUSES, ["atelier-libre"]],
    ]);
  });
});

describe("search and gender words (2026-12-27)", () => {
  const catalog = buildCatalog(
    [house],
    [
      product({ id: 1, name: "Ganymède", slug: "ganymede-100ml", specifications: ["Size: 100 ml", "Gender: Men"] }),
      product({ id: 2, name: "Angels' Share", slug: "angels-share-50ml", specifications: ["Size: 50 ml", "Gender: Masculine"] }),
      product({ id: 3, name: "Halwa Kiss", slug: "halwa-kiss-100ml", specifications: ["Size: 100 ml", "Gender: Woman"] }),
    ],
  );
  const named = (name: string) => catalog.fragrances.find((f) => f.name === name)!;

  it("finds a name without its accents, punctuation or case", () => {
    expect(matchesSearch(named("Ganymède"), "ganymede")).toBe(true);
    expect(matchesSearch(named("Angels' Share"), "angels share")).toBe(true);
    expect(matchesSearch(named("Halwa Kiss"), "HALWA")).toBe(true);
    expect(matchesSearch(named("Halwa Kiss"), "halwa ganymede")).toBe(false);
  });

  it("lists each gender once, however the catalogue spelt it", () => {
    const facets = shopFacets(catalog.fragrances, catalog.houses);
    expect(facets.genders.map((g) => g.label)).toEqual(["Feminine", "Masculine"]);
    expect(facets.genders.find((g) => g.label === "Masculine")?.count).toBe(2);
    const men = runShopQuery(catalog.fragrances, parseShopQuery({ gender: "Masculine", limit: "50" }));
    expect(men.items.map((f) => f.name).sort()).toEqual(["Angels' Share", "Ganymède"]);
    expect(genderKey("Woman")).toBe("feminine");
  });
});
