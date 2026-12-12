import { describe, expect, it } from "vitest";
import type { Fragrance } from "@/features/catalog/types";
import { normalizeSettings } from "@/services/content/content.service";
import { breadcrumbLd, organizationLd, productLd, sameAsLinks, serializeLd, storeLd, toE164, websiteLd } from "./structured-data";

const origin = "https://exclusifniche.co.tz";
const settings = normalizeSettings({
  brand: { siteName: "Exclusif", tagline: "Rare fragrance in Dar es Salaam", logoUrl: "/storage/logo.png" },
  contact: {
    phones: [
      { label: "Call", value: "0713 469 699" },
      { label: "WhatsApp", value: "+255 754 000 111" },
    ],
    emails: [{ label: "Shop", value: "hello@example.tz" }],
    socialLinks: [{ platform: "Instagram", url: "https://instagram.com/exclusif" }, { platform: "x", url: "not a url" }, { platform: "TikTok", url: "https://tiktok.com/" }],
  },
});

describe("structured data", () => {
  it("formats phones as E.164", () => {
    expect(toE164("0713 469 699")).toBe("+255713469699");
    expect(toE164("")).toBeNull();
  });

  it("organization carries the brand, logo and links from settings", () => {
    const org = organizationLd(settings, origin);
    expect(org.name).toBe("Exclusif Niche");
    expect(org.logo).toBe(`${origin}/storage/logo.png`);
    expect(sameAsLinks(settings)).toEqual(["https://instagram.com/exclusif", "https://wa.me/255754000111"]);
    expect(org.contactPoint).toMatchObject({ telephone: "+255713469699", email: "hello@example.tz" });
  });

  it("leaves out what is not configured", () => {
    const empty = normalizeSettings({});
    const org = organizationLd(empty, origin);
    expect(org).not.toHaveProperty("sameAs");
    expect(org).not.toHaveProperty("contactPoint");
    expect(org.logo).toBe(`${origin}/icon.png`);
    const store = storeLd(empty, origin);
    expect(store).not.toHaveProperty("telephone");
    expect(store).not.toHaveProperty("openingHours");
  });

  it("website searches the shop", () => {
    expect(JSON.stringify(websiteLd(origin))).toContain(`${origin}/shop?q={search_term_string}`);
  });

  it("store sits in Dar es Salaam and takes TZS", () => {
    const store = storeLd(settings, origin);
    expect(store["@type"]).toBe("Store");
    expect(store.currenciesAccepted).toBe("TZS");
    expect(store.address).toMatchObject({ addressLocality: "Dar es Salaam", addressCountry: "TZ" });
    expect(store.telephone).toBe("+255713469699");
  });

  it("product has one new-condition offer per size", () => {
    const fragrance = {
      slug: "oud", name: "Oud", house: { id: "1", slug: "tf", name: "Tom Ford" }, tagline: "Smoky", story: [],
      seoDescription: null, images: ["/storage/a.webp"],
      sizes: [
        { productId: "1", label: "50 ml", price: 300000, stockStatus: "IN_STOCK", sku: "OUD-50" },
        { productId: "2", label: "100 ml", price: 500000, stockStatus: "OUT_OF_STOCK", sku: null },
      ],
    } as unknown as Fragrance;
    const ld = productLd(fragrance, origin) as { offers: Record<string, unknown>[]; brand: unknown; sku: string };
    expect(ld.brand).toEqual({ "@type": "Brand", name: "Tom Ford" });
    expect(ld.sku).toBe("OUD-50");
    expect(ld.offers).toHaveLength(2);
    expect(ld.offers[0]).toMatchObject({ price: 300000, priceCurrency: "TZS", itemCondition: "https://schema.org/NewCondition", availability: "https://schema.org/InStock" });
    expect(ld.offers[1]).toMatchObject({ sku: "2", availability: "https://schema.org/OutOfStock" });
  });

  it("breadcrumbs are numbered absolute links", () => {
    const ld = breadcrumbLd([{ name: "Home", path: "/" }, { name: "Houses", path: "/houses" }], origin) as { itemListElement: unknown[] };
    expect(ld.itemListElement[1]).toEqual({ "@type": "ListItem", position: 2, name: "Houses", item: `${origin}/houses` });
  });

  it("cannot close its script tag", () => {
    expect(serializeLd({ x: "</script>" })).not.toContain("</script>");
  });
});
