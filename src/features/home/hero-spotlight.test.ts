import { describe, expect, it } from "vitest";
import type { Fragrance } from "@/features/catalog/types";
import { heroSpotlight } from "./hero-spotlight";

const fragrance = (slug: string, name: string, house: string | null, productIds: string[]): Fragrance =>
  ({
    slug,
    name,
    house: house ? { id: house, slug: house, name: house } : null,
    sizes: productIds.map((id) => ({ productId: id, productSlug: `${slug}-${id}` })),
  }) as unknown as Fragrance;

const pop = fragrance("what-about-pop", "What About Pop", "The House of Oud", ["41", "42"]);
const ifByRk = fragrance("if-by-r-k", "IF by R.K.", "Frapin", ["7"]);
const fragrances = [ifByRk, pop];

describe("the label on the hero picture", () => {
  it("names the perfume chosen in HawiliERP and links to it, whichever size was chosen", () => {
    expect(
      heroSpotlight({
        heroProduct: { id: 42, name: "What About Pop 100ml", slug: "what-about-pop-100ml", category: null },
        customImage: true,
        fragrances,
        fallback: ifByRk,
      }),
    ).toEqual({ label: "The House of Oud · What About Pop", href: "/fragrance/what-about-pop" });
  });

  it("finds the perfume by its product's slug when the id is not in the list", () => {
    expect(
      heroSpotlight({
        heroProduct: { id: 999, name: "What About Pop", slug: "what-about-pop-41", category: null },
        customImage: true,
        fragrances,
        fallback: ifByRk,
      })?.href,
    ).toBe("/fragrance/what-about-pop");
  });

  it("shows only the name when the perfume has no house", () => {
    const loose = fragrance("musk", "White Musk", null, ["5"]);
    expect(
      heroSpotlight({
        heroProduct: { id: 5, name: "White Musk", slug: "white-musk", category: null },
        customImage: true,
        fragrances: [loose],
        fallback: null,
      })?.label,
    ).toBe("White Musk");
  });

  it("shows no label on the business's own picture when no perfume is chosen", () => {
    expect(heroSpotlight({ heroProduct: null, customImage: true, fragrances, fallback: ifByRk })).toBeNull();
  });

  it("never links to a perfume the shop does not sell — on the business's own picture it shows nothing", () => {
    expect(
      heroSpotlight({
        heroProduct: { id: 77, name: "Unpriced", slug: "unpriced", category: null },
        customImage: true,
        fragrances,
        fallback: ifByRk,
      }),
    ).toBeNull();
  });

  it("keeps today's label on the site's own picture", () => {
    expect(heroSpotlight({ heroProduct: null, customImage: false, fragrances, fallback: ifByRk })).toEqual({
      label: "Frapin · IF by R.K.",
      href: "/fragrance/if-by-r-k",
    });
    expect(heroSpotlight({ heroProduct: null, customImage: false, fragrances: [], fallback: undefined })).toBeNull();
  });

  it("a chosen perfume wins on the site's own picture too, and a missing one falls back to today's", () => {
    expect(
      heroSpotlight({
        heroProduct: { id: 41, name: "What About Pop", slug: "x", category: null },
        customImage: false,
        fragrances,
        fallback: ifByRk,
      })?.label,
    ).toBe("The House of Oud · What About Pop");
    expect(
      heroSpotlight({
        heroProduct: { id: 77, name: "Unpriced", slug: "unpriced", category: null },
        customImage: false,
        fragrances,
        fallback: ifByRk,
      })?.label,
    ).toBe("Frapin · IF by R.K.");
  });
});
