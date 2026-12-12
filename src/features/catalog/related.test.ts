import { describe, expect, it } from "vitest";
import type { Fragrance } from "@/features/catalog/types";
import { youMayAlsoLike } from "./related";

const f = (
  slug: string,
  family: string | null,
  gender: string | null,
  house = "h1",
  inStock = true,
): Fragrance =>
  ({
    slug,
    family,
    gender,
    house: { id: house, slug: house, name: house },
    inStock,
  }) as unknown as Fragrance;

const slugs = (list: Fragrance[]) => list.map((x) => x.slug);

describe("you may also like", () => {
  it("takes the same family, suiting the same wearer, never the fragrance itself", () => {
    const self = f("self", "woody", "Masculine");
    const all = [
      self,
      f("w-fem", "woody", "Feminine"),
      f("w-masc", "woody", "Masculine"),
      f("w-uni", "woody", "Unisex"),
      f("a-masc", "amber", "Masculine", "h2"),
    ];
    expect(slugs(youMayAlsoLike(self, all))).toEqual(["w-masc", "w-uni"]);
  });

  it("tops up from the same house when the family runs short", () => {
    const self = f("self", "woody", "Feminine");
    const all = [
      self,
      f("w1", "woody", "Feminine"),
      f("house-floral", "floral", "Unisex"),
      f("other-house", "floral", "Feminine", "h9"),
    ];
    expect(slugs(youMayAlsoLike(self, all))).toEqual(["w1", "house-floral"]);
  });

  it("a Unisex fragrance suggests Unisex ones", () => {
    const self = f("self", "citrus", "Unisex");
    const all = [
      self,
      f("c-masc", "citrus", "Masculine"),
      f("c-uni", "citrus", "Unisex"),
    ];
    expect(slugs(youMayAlsoLike(self, all))).toEqual(["c-uni"]);
  });

  it("puts bottles in stock first and stops at four", () => {
    const self = f("self", "amber", null);
    const all = [
      self,
      ...["a", "b", "c", "d", "e"].map((s, i) =>
        f(s, "amber", "Unisex", "h1", i !== 0),
      ),
    ];
    const picks = youMayAlsoLike(self, all);
    expect(picks).toHaveLength(4);
    expect(picks[0].slug).toBe("b");
    expect(slugs(picks)).not.toContain("a");
  });
});
