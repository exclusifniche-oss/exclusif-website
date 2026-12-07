import { slugify } from "@/features/catalog/specs";

/**
 * The scent families the shop is organised by. A fragrance names its family
 * in its specifications ("Family: Woody"); these give each family its tile
 * image and one-line description on the home page and in the scent guide.
 * A family staff type that is not listed here still works — it just shows
 * without an image.
 */
export type ScentFamily = {
  slug: string;
  name: string;
  blurb: string;
  image: string;
};

export const SCENT_FAMILIES: ScentFamily[] = [
  { slug: "woody", name: "Woody", blurb: "Cedar, oud and dry vetiver.", image: "/images/editorial/woody.webp" },
  { slug: "amber", name: "Amber", blurb: "Resins, warmth and glow.", image: "/images/editorial/amber.webp" },
  { slug: "floral", name: "Floral", blurb: "Iris, rose and orange blossom.", image: "/images/editorial/floral.webp" },
  { slug: "citrus", name: "Citrus", blurb: "Bergamot, neroli and fig leaf.", image: "/images/editorial/citrus.webp" },
  { slug: "gourmand", name: "Gourmand", blurb: "Cacao, almond and vanilla.", image: "/images/editorial/gourmand.webp" },
  { slug: "leather", name: "Leather", blurb: "Suede, smoke and saffron.", image: "/images/editorial/leather.webp" },
  { slug: "aromatic", name: "Aromatic", blurb: "Herbs, juniper and tea.", image: "/images/editorial/aromatic.webp" },
  { slug: "musky", name: "Musky", blurb: "Skin, powder and cashmere.", image: "/images/editorial/musky.webp" },
];

const BY_SLUG = new Map(SCENT_FAMILIES.map((family) => [family.slug, family]));

export const familyBySlug = (slug: string | null | undefined) =>
  slug ? BY_SLUG.get(slug) : undefined;

/** "Woody", "woody ", "Woods" → "woody" when known; otherwise its own slug. */
export const familySlugFor = (name: string | null | undefined): string | null => {
  if (!name) return null;
  const slug = slugify(name);
  if (BY_SLUG.has(slug)) return slug;
  const singular = slug.replace(/s$/, "");
  if (BY_SLUG.has(singular)) return singular;
  return slug || null;
};
