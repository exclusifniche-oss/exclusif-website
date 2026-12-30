import { describe, expect, it } from "vitest";
import { buildCatalog, type RawProduct } from "@/features/catalog/build-catalog";
import { parseShopQuery, runShopQuery, shopQueryString, sortOptions } from "@/features/catalog/query";
import { searchResult } from "@/features/catalog/search";

/**
 * The search, ranked (the owner's list, 2026-12-30): "vanilla" listed the
 * newest fragrances with a vanilla note, so Vanilla 28 and Vanilla Mistral
 * never showed. The shop's own fragrances, newest first as HawiliERP sends
 * them — which is what made the note matches come first.
 */

type Scent = {
  name: string;
  house: string;
  price: number;
  family: string;
  concentration?: string;
  key?: string;
  top?: string;
  heart?: string;
  base?: string;
};

const SCENTS: Scent[] = [
  { name: "Terraviva", house: "Agatho Parfum", price: 875000, family: "Floral Woody", concentration: "Extrait de Parfum", key: "Neroli, Rose, Oud", top: "Neroli, Bergamot", heart: "Rose, Jasmine", base: "Oud, Sandalwood, Vanilla, Vetiver" },
  { name: "Cashmere & Vanilla Essence", house: "Donna Karan", price: 550000, family: "Musky Gourmand", key: "Pink Pepper, Violet, Vanilla", base: "Vanilla, Amber" },
  { name: "Goddess Amber Vanilla", house: "Burberry", price: 550000, family: "Amber Vanilla", concentration: "Eau de Parfum Intense", key: "Lavender, Vanilla Infusion, Amber" },
  { name: "Dahab Absolu", house: "Kajal", price: 850000, family: "Floral Fruity Gourmand", concentration: "Extrait de Parfum", key: "Mango, Honey, Vanilla", base: "Vanilla, Caramel, Musk" },
  { name: "What About Pop", house: "The House of Oud", price: 800000, family: "Amber Vanilla", key: "Popcorn, Whipped Cream, Ebony", heart: "Madagascar Vanilla" },
  { name: "Oud & Santal", house: "Cartier", price: 850000, family: "Woody", concentration: "Parfum" },
  { name: "Soho", house: "Superz Budapest", price: 600000, family: "Amber Woody", concentration: "Extrait de Parfum", key: "Coconut, Tonka, Oud", heart: "Tonka, Vanilla", base: "Oud, Musk" },
  { name: "Vanilla Mistral", house: "Ormonde Jayne", price: 1200000, family: "Oriental Vanilla", key: "Pistachio, Fig, Sandalwood" },
  { name: "Vanilla Candy Rock Sugar 42", house: "Kayali", price: 600000, family: "Gourmand", key: "Rock Sugar, Vanilla" },
  { name: "Oudgasm Vanilla Oud 36", house: "Kayali", price: 550000, family: "Oriental Woody", concentration: "Eau de Parfum Intense", key: "Vanilla, Oud" },
  { name: "Yum Boujee Marshmallow 81", house: "Kayali", price: 600000, family: "Gourmand", concentration: "Eau de Parfum Intense", key: "Marshmallow, Vanilla" },
  { name: "Vanilla 28", house: "Kayali", price: 600000, family: "Gourmand", key: "Vanilla Orchid, Brown Sugar, Vanilla" },
  { name: "Libre Vanille Couture", house: "Yves Saint Laurent", price: 560000, family: "Floral Gourmand", key: "Lavender, Vanilla" },
  { name: "Goddess", house: "Burberry", price: 450000, family: "Gourmand", key: "Lavender, Vanilla, Ginger" },
  { name: "Terre d'Hermès", house: "Hermès", price: 375000, family: "Woody Spicy", concentration: "Eau de Toilette", key: "Orange, Pepper, Vetiver" },
  { name: "Ganymede", house: "Marc-Antoine Barrois", price: 1000000, family: "Leather", key: "Mandarin, Immortelle, Suede" },
];

const catalogOf = (scents: Scent[]) => {
  const names = [...new Set(scents.map((s) => s.house))];
  const houses = names.map((name, index) => ({
    id: index + 1,
    name,
    slug: `house-${index + 1}`,
    description: name === "Hermès" ? "Country: France" : null,
    visible: true,
    sortOrder: index,
  }));
  const products: RawProduct[] = scents.map((s, index) => ({
    id: index + 1,
    name: s.name,
    slug: `product-${index + 1}`,
    price: s.price,
    salePrice: null,
    category: houses[names.indexOf(s.house)],
    stockStatus: "IN_STOCK",
    specifications: [
      "Size: 100 ml",
      `Family: ${s.family}`,
      `Concentration: ${s.concentration ?? "Eau de Parfum"}`,
      ...(s.key ? [`Key notes: ${s.key}`] : []),
      ...(s.top ? [`Top notes: ${s.top}`] : []),
      ...(s.heart ? [`Heart notes: ${s.heart}`] : []),
      ...(s.base ? [`Base notes: ${s.base}`] : []),
    ],
    imageUrls: ["/a.webp"],
  }));
  return buildCatalog(houses, products);
};

const catalog = catalogOf(SCENTS);
const names = (rows: Array<{ name: string }>) => rows.map((row) => row.name);

/** What /shop?q=… lists, in order (with any other URL parameters). */
const shop = (q: string, params: Record<string, string> = {}) =>
  names(runShopQuery(catalog.fragrances, parseShopQuery({ q, limit: "500", ...params })).items);
const overlay = (q: string) => searchResult(catalog, q);

describe("the owner's searches", () => {
  it("vanilla: Vanilla 28, Vanilla Mistral and Vanilla Candy Rock Sugar 42 come before Terraviva, in the overlay and on /shop", () => {
    const vanillas = ["Vanilla 28", "Vanilla Mistral", "Vanilla Candy Rock Sugar 42"];
    const listed = shop("vanilla");
    for (const name of vanillas) {
      expect(listed.indexOf(name), name).toBeGreaterThanOrEqual(0);
      expect(listed.indexOf(name), name).toBeLessThan(listed.indexOf("Terraviva"));
    }
    const { fragrances, withNote } = overlay("vanilla");
    expect(names(fragrances)).toEqual(expect.arrayContaining(vanillas));
    expect(names(fragrances)).not.toContain("Terraviva");
    expect(names(withNote)).toContain("Terraviva");
  });

  it("vanilla m: Vanilla Mistral is first", () => {
    expect(shop("vanilla m")[0]).toBe("Vanilla Mistral");
    expect(overlay("vanilla m").fragrances[0]?.name).toBe("Vanilla Mistral");
  });

  it("vanila finds the vanilla fragrances, exactly as vanilla does", () => {
    expect(shop("vanila")).toEqual(shop("vanilla"));
    expect(shop("vanila")).toContain("Vanilla 28");
    expect(overlay("vanila")).toEqual(overlay("vanilla"));
  });

  it("goddess: both Goddess fragrances, the one named just that first", () => {
    expect(shop("goddess")).toEqual(["Goddess", "Goddess Amber Vanilla"]);
    expect(names(overlay("goddess").fragrances)).toEqual(["Goddess", "Goddess Amber Vanilla"]);
  });

  it("kajal: Dahab Absolu, by its house", () => {
    expect(shop("kajal")).toEqual(["Dahab Absolu"]);
    const found = overlay("kajal");
    expect(names(found.fragrances)).toEqual(["Dahab Absolu"]);
    expect(names(found.houses)).toEqual(["Kajal"]);
  });

  it("oud still finds fragrances by their notes", () => {
    expect(shop("oud")).toEqual(expect.arrayContaining(["Terraviva", "Soho"]));
    expect(names(overlay("oud").withNote)).toEqual(expect.arrayContaining(["Terraviva", "Soho"]));
  });

  it("/shop without q is unchanged: newest first, the same URLs", () => {
    const plain = parseShopQuery({});
    expect(plain).toMatchObject({ q: "", sort: "newest", limit: 8 });
    expect(shopQueryString(plain)).toBe("");
    expect(names(runShopQuery(catalog.fragrances, { ...plain, limit: 500 }).items)).toEqual(SCENTS.map((s) => s.name));
    expect(shopQueryString(parseShopQuery({ family: "woody", sort: "price-asc" }))).toBe("?family=woody&sort=price-asc");
    expect(shopQueryString(parseShopQuery({ family: "woody", sort: "newest" }))).toBe("?family=woody");
  });
});

describe("the order", () => {
  it("a name that starts with it, a name with it, its house, then its notes — ties newest first", () => {
    expect(shop("oud")).toEqual(["Oud & Santal", "Oudgasm Vanilla Oud 36", "What About Pop", "Terraviva", "Soho"]);
    expect(shop("vanilla")).toEqual([
      // Named for it.
      "Vanilla Mistral",
      "Vanilla Candy Rock Sugar 42",
      "Vanilla 28",
      // Vanilla later in the name.
      "Cashmere & Vanilla Essence",
      "Goddess Amber Vanilla",
      "Oudgasm Vanilla Oud 36",
      // Vanilla among the notes or in the family.
      "Terraviva",
      "Dahab Absolu",
      "What About Pop",
      "Soho",
      "Yum Boujee Marshmallow 81",
      "Libre Vanille Couture",
      "Goddess",
    ]);
  });

  it("the overlay shows the first six of each group", () => {
    const { fragrances, withNote, total } = overlay("vanilla");
    expect(names(fragrances)).toEqual(shop("vanilla").slice(0, 6));
    expect(names(withNote)).toEqual(shop("vanilla").slice(6, 12));
    expect(total).toBe(13);
  });

  it("a house and a name together count as the name, a house and a note as the note", () => {
    const { fragrances, withNote } = overlay("kayali vanilla");
    expect(names(fragrances)).toEqual(["Vanilla Candy Rock Sugar 42", "Oudgasm Vanilla Oud 36", "Vanilla 28"]);
    expect(names(withNote)).toEqual(["Yum Boujee Marshmallow 81"]);
  });

  it("its words in another order are still its name", () => {
    expect(shop("oud vanilla")).toEqual(["Oudgasm Vanilla Oud 36", "Terraviva", "What About Pop", "Soho"]);
  });

  it("a word comes before the same letters inside another word", () => {
    // Newest first, so only the ranking can put the real words ahead.
    const small = catalogOf([
      { name: "Ombré Leather", house: "Tom Ford", price: 1, family: "Leather" },
      { name: "Power of You", house: "Emporio Armani", price: 1, family: "Floral" },
      { name: "Amberful", house: "Mancera", price: 1, family: "Amber" },
      { name: "Man in Black", house: "Bvlgari", price: 1, family: "Amber Spicy" },
      { name: "Her", house: "Burberry", price: 1, family: "Floral" },
    ]);
    expect(names(searchResult(small, "man").fragrances)).toEqual(["Man in Black", "Amberful", "Power of You"]);
    expect(names(searchResult(small, "her").fragrances)).toEqual(["Her", "Ombré Leather"]);
  });

  it("keeps the best matches first inside the other filters", () => {
    const upTo = { max: "600000" };
    expect(shop("vanilla", upTo)).toEqual([
      "Vanilla Candy Rock Sugar 42",
      "Vanilla 28",
      "Cashmere & Vanilla Essence",
      "Goddess Amber Vanilla",
      "Oudgasm Vanilla Oud 36",
      "Soho",
      "Yum Boujee Marshmallow 81",
      "Libre Vanille Couture",
      "Goddess",
    ]);
    expect(shop("vanila", upTo)).toEqual(shop("vanilla", upTo));
  });
});

describe("small typos and accents", () => {
  it.each([
    ["a letter missing", "vanila"],
    ["a letter extra", "vanillla"],
    ["a letter changed", "vanylla"],
    ["two neighbours swapped", "vanlila"],
  ])("forgives %s", (_, typed) => {
    expect(shop(typed)).toEqual(shop("vanilla"));
  });

  it("corrects only the word that is wrong", () => {
    expect(shop("vanilla oud")).toEqual(["Oudgasm Vanilla Oud 36", "Terraviva", "What About Pop", "Soho"]);
    expect(shop("vanila oud")).toEqual(shop("vanilla oud"));
  });

  it("forgives it while the word is still being typed", () => {
    expect(shop("vanilq")).toContain("Vanilla 28");
    expect(shop("goddse")).toEqual(["Goddess", "Goddess Amber Vanilla"]);
  });

  it("never when something matches exactly: vanille is one letter from vanilla", () => {
    expect(shop("vanille")).toEqual(["Libre Vanille Couture"]);
  });

  it("never for words under five letters", () => {
    expect(shop("musc")).toEqual([]);
    expect(shop("oub")).toEqual([]);
  });

  it("never puts together words that no fragrance has together", () => {
    expect(shop("hermes vanilla")).toEqual([]);
  });

  it("reads accents both ways, houses included", () => {
    expect(shop("ganymède")).toEqual(["Ganymede"]);
    expect(shop("terre d hermes")).toEqual(["Terre d'Hermès"]);
    expect(names(overlay("hermes").houses)).toEqual(["Hermès"]);
    expect(names(overlay("hermès").houses)).toEqual(["Hermès"]);
    const nuit = catalogOf([{ name: "Cœur de Nuit", house: "Maison Aurel", price: 1, family: "Woody" }]);
    expect(names(searchResult(nuit, "coeur").fragrances)).toEqual(["Cœur de Nuit"]);
  });
});

describe("the overlay", () => {
  it.each(["vanilla", "vanila", "vanilla m", "oud", "kajal", "goddess", "hermes", "zzzzz"])(
    "counts for “%s” what /shop?q= lists",
    (q) => {
      expect(overlay(q).total).toBe(shop(q).length);
    },
  );

  it("says so when nothing matches", () => {
    expect(overlay("zzzzz")).toEqual({ fragrances: [], withNote: [], total: 0, houses: [] });
  });

  it("carries what each row shows", () => {
    expect(overlay("kajal").fragrances[0]).toEqual({
      slug: "dahab-absolu",
      name: "Dahab Absolu",
      houseName: "Kajal",
      concentration: "Extrait de Parfum",
      priceFrom: 850000,
      multipleSizes: false,
      image: "/a.webp",
    });
  });

  it("still finds houses by country", () => {
    expect(names(overlay("france").houses)).toEqual(["Hermès"]);
  });
});

describe("the sort on /shop", () => {
  it("is Relevance in a search, Newest otherwise", () => {
    expect(parseShopQuery({ q: "vanilla" }).sort).toBe("relevance");
    expect(parseShopQuery({ q: "vanilla", sort: "nonsense" }).sort).toBe("relevance");
    expect(parseShopQuery({}).sort).toBe("newest");
    expect(shopQueryString(parseShopQuery({ q: "vanilla" }))).toBe("?q=vanilla");
  });

  it("the shopper's own choice wins, and stays in the URL", () => {
    const cheapest = parseShopQuery({ q: "vanilla", sort: "price-asc" });
    expect(shopQueryString(cheapest)).toBe("?q=vanilla&sort=price-asc");
    expect(shop("vanilla", { sort: "price-asc" })[0]).toBe("Goddess");
    const newest = parseShopQuery({ q: "vanilla", sort: "newest" });
    expect(newest.sort).toBe("newest");
    expect(shopQueryString(newest)).toBe("?q=vanilla&sort=newest");
    expect(shop("vanilla", { sort: "newest" })[0]).toBe("Terraviva");
  });

  it("Relevance goes when the search does", () => {
    expect(shopQueryString({ ...parseShopQuery({ q: "vanilla" }), q: "" })).toBe("");
    expect(parseShopQuery({ sort: "relevance" }).sort).toBe("newest");
  });

  it("offers Relevance only in a search", () => {
    expect(sortOptions("vanilla").map((s) => s.label)).toEqual([
      "Relevance", "Newest", "Bestselling", "Price: low to high", "Price: high to low", "Name",
    ]);
    expect(sortOptions("").map((s) => s.label)).toEqual([
      "Newest", "Bestselling", "Price: low to high", "Price: high to low", "Name",
    ]);
  });
});
