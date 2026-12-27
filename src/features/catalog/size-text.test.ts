import { describe, expect, it } from "vitest";
import { buildCatalog, withDetail, type RawProduct } from "./build-catalog";
import { ONE_SIZE, orderVariantLabel, sizeText } from "./size-text";

const listRow: RawProduct = {
  id: 31,
  name: "Bloom",
  slug: "gucci-bloom",
  price: 420000,
  salePrice: null,
  category: { id: 9, name: "Gucci", slug: "gucci" },
  stockStatus: "IN_STOCK",
};
const detail: RawProduct = { ...listRow, specifications: ["Size: 100ml"] };

describe("a size nobody gave", () => {
  it("is the One size stand-in from the list, and the detail clears it", () => {
    const { fragrances } = buildCatalog([{ id: 9, name: "Gucci", slug: "gucci" }], [listRow]);
    const fromList = fragrances[0];
    expect(fromList.sizes[0]).toMatchObject({ label: ONE_SIZE, placeholder: true });
    expect(sizeText(fromList.sizes[0])).toBe("");

    const detailed = withDetail(fromList, [detail]);
    expect(detailed.sizes[0]).toMatchObject({ label: "100ml", placeholder: false });
    expect(sizeText(detailed.sizes[0])).toBe("100ml");
  });

  it("never goes to HawiliERP as an order line's size", () => {
    expect(orderVariantLabel(ONE_SIZE)).toBeUndefined();
    expect(orderVariantLabel("")).toBeUndefined();
    expect(orderVariantLabel(null)).toBeUndefined();
    expect(orderVariantLabel(" 100ml ")).toBe("100ml");
  });
});
