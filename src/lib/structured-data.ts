/**
 * schema.org JSON-LD, rendered on the server into every page so search
 * engines read the shop, its products and its place. Every value comes from
 * the catalogue or Settings in HawiliERP; only the brand name is fixed here
 * (BRAND_NAME). A setting that is empty leaves its property out.
 */
import { SITE } from "@/constants/site";
import type { Fragrance, ReviewSummary } from "@/features/catalog/types";
import { pickWhatsAppPhone, toWhatsAppNumber } from "@/features/whatsapp/whatsapp";
import { BRAND_NAME } from "@/lib/seo";
import type { ResolvedSettings } from "@/services/content/content.service";

type Json = Record<string, unknown>;

type SettingsForLd = Pick<ResolvedSettings, "brand" | "contact" | "homepage" | "legal">;

const absolute = (src: string, origin: string): string => new URL(src, origin).toString();

const orgId = (origin: string) => `${origin}/#organization`;

/** "+255713469699" from any way the number was typed; null when it is not one. */
export const toE164 = (raw: string | null | undefined): string | null => {
  const digits = toWhatsAppNumber(raw);
  return digits ? `+${digits}` : null;
};

/** The phone to call: the first that is not only for WhatsApp, else any. */
const mainPhone = (settings: SettingsForLd): string | null => {
  const phones = settings.contact.phones;
  const call = phones.find((p) => !String(p.label ?? "").toLowerCase().includes("whatsapp")) ?? phones[0];
  return toE164(call?.value);
};

/** Instagram, Facebook… as set in Settings, plus the WhatsApp chat link. */
export const sameAsLinks = (settings: SettingsForLd): string[] => {
  const links = settings.contact.socialLinks
    .map((link) => String(link.url ?? "").trim())
    // A profile, not a bare "https://instagram.com/" left as a placeholder.
    .filter((url) => {
      try {
        const parsed = new URL(url);
        return /^https?:$/.test(parsed.protocol) && parsed.pathname.replace(/\/+$/, "") !== "";
      } catch {
        return false;
      }
    });
  const whatsapp = toWhatsAppNumber(pickWhatsAppPhone(settings.contact.phones));
  if (whatsapp) links.push(`https://wa.me/${whatsapp}`);
  return [...new Set(links)];
};

const logoOf = (settings: SettingsForLd, origin: string): string =>
  absolute(settings.brand.logoUrl?.trim() || "/icon.png", origin);

export const organizationLd = (settings: SettingsForLd, origin: string): Json => {
  const sameAs = sameAsLinks(settings);
  const telephone = mainPhone(settings);
  const email = String(settings.contact.emails[0]?.value ?? "").trim();
  return {
    "@type": "Organization",
    "@id": orgId(origin),
    name: BRAND_NAME,
    url: `${origin}/`,
    logo: logoOf(settings, origin),
    ...(sameAs.length ? { sameAs } : {}),
    ...(telephone || email
      ? {
          contactPoint: {
            "@type": "ContactPoint",
            contactType: "customer service",
            ...(telephone ? { telephone } : {}),
            ...(email ? { email } : {}),
            areaServed: "TZ",
          },
        }
      : {}),
  };
};

export const websiteLd = (origin: string): Json => ({
  "@type": "WebSite",
  "@id": `${origin}/#website`,
  name: BRAND_NAME,
  url: `${origin}/`,
  publisher: { "@id": orgId(origin) },
  potentialAction: {
    "@type": "SearchAction",
    target: { "@type": "EntryPoint", urlTemplate: `${origin}/shop?q={search_term_string}` },
    "query-input": "required name=search_term_string",
  },
});

/** Every page: who we are, and how to search us. */
export const siteGraph = (settings: SettingsForLd, origin: string): Json => ({
  "@context": "https://schema.org",
  "@graph": [organizationLd(settings, origin), websiteLd(origin)],
});

/** The home page: the shop as a place in Dar es Salaam. */
export const storeLd = (settings: SettingsForLd, origin: string): Json => {
  const telephone = mainPhone(settings);
  const email = String(settings.contact.emails[0]?.value ?? "").trim();
  const street = settings.legal.address.trim();
  const [locality] = SITE.city.split(",");
  const image = settings.homepage.heroImageUrl?.trim() || SITE.heroImage;
  return {
    "@context": "https://schema.org",
    "@type": "Store",
    "@id": `${origin}/#store`,
    name: BRAND_NAME,
    url: `${origin}/`,
    image: absolute(image, origin),
    logo: logoOf(settings, origin),
    parentOrganization: { "@id": orgId(origin) },
    ...(settings.brand.tagline.trim() ? { description: settings.brand.tagline.trim() } : {}),
    ...(telephone ? { telephone } : {}),
    ...(email ? { email } : {}),
    currenciesAccepted: "TZS",
    address: {
      "@type": "PostalAddress",
      ...(street ? { streetAddress: street } : {}),
      addressLocality: locality.trim(),
      addressCountry: settings.legal.countryCode || "TZ",
    },
    areaServed: { "@type": "Country", name: "Tanzania" },
  };
};

export const productLd = (
  fragrance: Fragrance,
  origin: string,
  reviews?: Pick<ReviewSummary, "average" | "count">,
): Json => {
  const url = `${origin}/fragrance/${fragrance.slug}`;
  const description =
    fragrance.seoDescription?.trim() ||
    fragrance.tagline.trim() ||
    fragrance.story[0]?.trim() ||
    `${fragrance.name}${fragrance.house ? ` by ${fragrance.house.name}` : ""}.`;
  const sku = fragrance.sizes.find((s) => s.sku)?.sku ?? fragrance.sizes[0]?.productId;
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    name: fragrance.name,
    description,
    url,
    image: fragrance.images.map((src) => absolute(src, origin)),
    ...(sku ? { sku } : {}),
    ...(fragrance.house ? { brand: { "@type": "Brand", name: fragrance.house.name } } : {}),
    offers: fragrance.sizes.map((size) => ({
      "@type": "Offer",
      sku: size.sku ?? size.productId,
      // A size nobody gave ("One size", its detail not read) is not stated.
      name: size.placeholder ? fragrance.name : size.label,
      price: size.price,
      priceCurrency: "TZS",
      availability:
        size.stockStatus === "OUT_OF_STOCK" ? "https://schema.org/OutOfStock" : "https://schema.org/InStock",
      itemCondition: "https://schema.org/NewCondition",
      url,
      seller: { "@id": orgId(origin) },
    })),
    ...(reviews?.count
      ? { aggregateRating: { "@type": "AggregateRating", ratingValue: reviews.average, reviewCount: reviews.count } }
      : {}),
  };
};

export type Crumb = { name: string; path: string };

export const breadcrumbLd = (crumbs: Crumb[], origin: string): Json => ({
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: crumbs.map((crumb, index) => ({
    "@type": "ListItem",
    position: index + 1,
    name: crumb.name,
    item: absolute(crumb.path, origin),
  })),
});

/** Safe inside a <script>: no "</script>" can close it early. */
export const serializeLd = (data: Json | Json[]): string => JSON.stringify(data).replace(/</g, "\\u003c");
