import { describe, expect, it } from "vitest";
import {
  BRAND_NAME,
  DESCRIPTION_MAX,
  DESCRIPTION_MIN,
  HOME_TITLE,
  TITLE_MAX,
  fitDescription,
  pageTitle,
  productPageTitle,
  productTitle,
  sizePhrase,
} from "./seo";
import { SITE } from "@/constants/site";

describe("titles", () => {
  it("home title is the brand line and fits", () => {
    expect(HOME_TITLE).toBe("Exclusif Niche – Authentic Niche Perfume in Tanzania");
    expect(HOME_TITLE.length).toBeLessThanOrEqual(TITLE_MAX);
  });

  it("pages end with the brand", () => {
    expect(pageTitle("About")).toBe(`About | ${BRAND_NAME}`);
  });

  it("long page names are shortened to fit", () => {
    const title = pageTitle("A very long page name that goes on and on and on about perfume houses");
    expect(title.length).toBeLessThanOrEqual(TITLE_MAX);
    expect(title.endsWith(`| ${BRAND_NAME}`)).toBe(true);
    expect(title).toContain("…");
  });

  it("does not double the brand", () => {
    expect(pageTitle(`Houses | ${BRAND_NAME}`)).toBe(`Houses | ${BRAND_NAME}`);
  });

  it("product title carries house and size when they fit", () => {
    expect(productTitle("Oud Wood", "Tom Ford", "50 ml")).toBe("Oud Wood by Tom Ford – 50 ml | Exclusif Niche");
  });

  it("drops the size, then the house, when too long", () => {
    const noSize = productTitle("Baccarat Rouge 540 Extrait", "Maison Francis Kurkdjian", "70 ml");
    expect(noSize.length).toBeLessThanOrEqual(TITLE_MAX);
    const longest = productTitle("A".repeat(30), "B".repeat(30), "100 ml");
    expect(longest).toBe(`${"A".repeat(30)} | ${BRAND_NAME}`);
    const huge = productTitle("Word ".repeat(20), "House", "50 ml");
    expect(huge.length).toBeLessThanOrEqual(TITLE_MAX);
  });

  it("a product page keeps a SEO title that fits, else uses the standard form", () => {
    const sizes = [{ ml: 100, label: "100ml" }];
    expect(productPageTitle("Guidance 46 Extrait", "Guidance 46", "Amouage", sizes)).toBe("Guidance 46 Extrait | Exclusif Niche");
    expect(productPageTitle("Guidance 46 Extrait de Parfum 100ml by Amouage", "Guidance 46", "Amouage", sizes)).toBe(
      "Guidance 46 by Amouage – 100 ml | Exclusif Niche",
    );
    expect(productPageTitle(null, "Guidance 46", "Amouage", sizes)).toBe("Guidance 46 by Amouage – 100 ml | Exclusif Niche");
    expect(productPageTitle("  ", "Guidance 46", null, sizes)).toBe("Guidance 46 – 100 ml | Exclusif Niche");
  });

  it("size phrase joins bottle sizes", () => {
    expect(sizePhrase([{ ml: 100, label: "100 ml" }, { ml: 50, label: "50 ml" }])).toBe("50–100 ml");
    expect(sizePhrase([{ ml: 10, label: "10 ml" }, { ml: 100, label: "100 ml" }, { ml: 50, label: "50 ml" }])).toBe("10–100 ml");
    expect(sizePhrase([{ ml: null, label: "Gift set" }])).toBe("Gift set");
    expect(sizePhrase([])).toBeNull();
  });

  it("never states a size nobody gave: the One size stand-in leaves the size out", () => {
    const standIn = { ml: null, label: "One size", placeholder: true };
    expect(sizePhrase([standIn])).toBeNull();
    // One size known and one not: no half-true range either.
    expect(sizePhrase([{ ml: 50, label: "50 ml", placeholder: false }, standIn])).toBeNull();
    expect(productPageTitle(null, "Bloom", "Gucci", [standIn])).toBe("Bloom by Gucci | Exclusif Niche");
    expect(productPageTitle(null, "Bloom", "Gucci", [{ ml: 100, label: "100ml", placeholder: false }])).toBe(
      "Bloom by Gucci – 100 ml | Exclusif Niche",
    );
  });
});

describe("descriptions", () => {
  const within = (text: string) => {
    expect(text.length).toBeGreaterThanOrEqual(DESCRIPTION_MIN);
    expect(text.length).toBeLessThanOrEqual(DESCRIPTION_MAX);
  };

  it("tops up a short description", () => {
    const text = fitDescription("Warm amber and smoke");
    within(text);
    expect(text.startsWith("Warm amber and smoke.")).toBe(true);
  });

  it("fills an empty description", () => within(fitDescription("")));

  it("cuts a long description at a word", () => {
    const text = fitDescription("Saffron and jasmine over ambergris and cedar, ".repeat(10));
    within(text);
    expect(text.endsWith("…")).toBe(true);
  });

  // The home page falls back to it: topped up, it read the same sentence twice.
  it("the default description needs no filler", () => {
    expect(fitDescription(SITE.description)).toBe(SITE.description);
  });

  it("keeps one already in range", () => {
    const fine = "x".repeat(130);
    expect(fitDescription(fine)).toBe(fine);
  });
});
