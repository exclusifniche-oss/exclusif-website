import { ONE_SIZE } from "@/features/catalog/size-text";
import { familyBySlug, familySlugFor } from "@/features/catalog/families";
import { houseFromCategory, type RawCategory } from "@/features/catalog/house";
import {
  parseMl,
  parseSpecifications,
  slugify,
  type SpecProfile,
} from "@/features/catalog/specs";
import type {
  Catalog,
  Fragrance,
  House,
  HouseSummary,
  SizeOption,
  StockStatus,
} from "@/features/catalog/types";

/** A product as `GET storefront/products` (list) or `/{slug}` (detail) sends it. */
export type RawProduct = {
  id: string | number;
  name?: string | null;
  slug?: string | null;
  description?: string | null;
  shortDescription?: string | null;
  category?: RawCategory | null;
  price?: number | string | null;
  salePrice?: number | string | null;
  vatExempted?: boolean | null;
  sizes?: string[] | null;
  specifications?: string[] | null;
  imageUrls?: string[] | null;
  featuredImageUrl?: string | null;
  featured?: boolean | null;
  bestSeller?: boolean | null;
  newArrival?: boolean | null;
  stockStatus?: StockStatus | null;
  seoTitle?: string | null;
  seoDescription?: string | null;
  sku?: string | null;
  /** When the product last changed (ISO 8601), for the sitemap. */
  updatedAt?: string | null;
};

const toNumber = (value: unknown): number => {
  const n = typeof value === "number" ? value : Number(value);
  return Number.isFinite(n) ? n : 0;
};

/** "Velours d'Ivoire 50ml", "Velours d'Ivoire – 50 ml" → "Velours d'Ivoire". */
export const stripSizeFromName = (name: string): string =>
  name
    .replace(/\s*[-–—,(]?\s*\d+(?:\.\d+)?\s*ml\)?\s*$/i, "")
    .trim() || name.trim();

const titleCase = (value: string | null): string | null =>
  value
    ? value.replace(/\w\S*/g, (word) => word[0].toUpperCase() + word.slice(1))
    : null;

export const sizeFromProduct = (
  product: RawProduct,
  profile: SpecProfile,
): SizeOption => {
  const regular = toNumber(product.price);
  const sale =
    product.salePrice === null || product.salePrice === undefined
      ? null
      : toNumber(product.salePrice);
  const onSale = sale !== null && sale > 0 && sale < regular;
  const said =
    profile.size ??
    product.sizes?.find((s) => typeof s === "string" && s.trim()) ??
    (parseMl(product.name) !== null ? `${parseMl(product.name)} ml` : null) ??
    null;
  const label = said ?? ONE_SIZE;

  return {
    productId: String(product.id),
    productSlug: String(product.slug ?? product.id),
    label,
    // Always set, so a detail folded in over a list row clears it.
    placeholder: said === null,
    ml: parseMl(label),
    price: onSale ? sale : regular,
    compareAt: onSale ? regular : null,
    stockStatus: product.stockStatus ?? "IN_STOCK",
    vatExempted: Boolean(product.vatExempted),
    sku: product.sku ?? null,
  };
};

type Member = { product: RawProduct; profile: SpecProfile; index: number };

const firstFilled = <T>(members: Member[], pick: (m: Member) => T | null | undefined) => {
  for (const member of members) {
    const value = pick(member);
    if (Array.isArray(value) ? value.length > 0 : value !== null && value !== undefined && value !== "")
      return value as T;
  }
  return null;
};

const imagesOf = (product: RawProduct): string[] => {
  const list = (product.imageUrls ?? []).filter(
    (url): url is string => typeof url === "string" && url.trim() !== "",
  );
  if (list.length) return list;
  return product.featuredImageUrl ? [product.featuredImageUrl] : [];
};

const paragraphs = (text: string | null | undefined): string[] =>
  (text ?? "")
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((p) => p.replace(/\s*\n\s*/g, " ").trim())
    .filter(Boolean);

/** How much each member says about the fragrance: the richest leads. */
const richness = (m: Member) =>
  (m.product.specifications?.length ?? 0) * 2 +
  imagesOf(m.product).length +
  (m.product.description ? 3 : 0);

export const buildFragrance = (
  members: Member[],
  house: HouseSummary | null,
  slug: string,
): Fragrance => {
  const ordered = [...members].sort((a, b) => richness(b) - richness(a) || a.index - b.index);
  const lead = ordered[0];

  const sizes = members
    .map((m) => sizeFromProduct(m.product, m.profile))
    .sort((a, b) => (a.ml ?? Infinity) - (b.ml ?? Infinity) || a.price - b.price);

  const images: string[] = [];
  for (const m of ordered) {
    for (const url of imagesOf(m.product)) if (!images.includes(url)) images.push(url);
  }

  const familyRaw = firstFilled(ordered, (m) => m.profile.family);
  const family = familySlugFor(familyRaw);
  const prices = sizes.map((s) => s.price);
  const discountPct = Math.max(
    0,
    ...sizes.map((s) =>
      s.compareAt ? Math.round(((s.compareAt - s.price) / s.compareAt) * 100) : 0,
    ),
  );

  return {
    slug,
    name: stripSizeFromName(String(lead.product.name ?? "")),
    house,
    concentration: firstFilled(ordered, (m) => m.profile.concentration),
    family,
    familyName: familyBySlug(family)?.name ?? titleCase(familyRaw),
    gender: titleCase(firstFilled(ordered, (m) => m.profile.gender)),
    notes: {
      top: firstFilled(ordered, (m) => m.profile.top) ?? [],
      heart: firstFilled(ordered, (m) => m.profile.heart) ?? [],
      base: firstFilled(ordered, (m) => m.profile.base) ?? [],
    },
    keyNotes:
      firstFilled(ordered, (m) => m.profile.keyNotes) ??
      [
        ...(firstFilled(ordered, (m) => m.profile.top) ?? []).slice(0, 1),
        ...(firstFilled(ordered, (m) => m.profile.heart) ?? []).slice(0, 1),
        ...(firstFilled(ordered, (m) => m.profile.base) ?? []).slice(0, 1),
      ],
    longevity: firstFilled(ordered, (m) => m.profile.longevity),
    sillage: firstFilled(ordered, (m) => m.profile.sillage),
    seasons: firstFilled(ordered, (m) => m.profile.seasons) ?? [],
    bestWorn: firstFilled(ordered, (m) => m.profile.bestWorn),
    perfumer: firstFilled(ordered, (m) => m.profile.perfumer),
    year: firstFilled(ordered, (m) => m.profile.year),
    tagline: firstFilled(ordered, (m) => m.product.shortDescription?.trim()) ?? "",
    story: paragraphs(firstFilled(ordered, (m) => m.product.description)),
    images,
    sizes,
    priceFrom: prices.length ? Math.min(...prices) : 0,
    priceTo: prices.length ? Math.max(...prices) : 0,
    discountPct,
    isNew: members.some((m) => Boolean(m.product.newArrival)),
    isBestseller: members.some((m) => Boolean(m.product.bestSeller)),
    isFeatured: members.some((m) => Boolean(m.product.featured)),
    inStock: sizes.some((s) => s.stockStatus !== "OUT_OF_STOCK"),
    rank: Math.min(...members.map((m) => m.index)),
    seoTitle: firstFilled(ordered, (m) => m.product.seoTitle),
    seoDescription: firstFilled(ordered, (m) => m.product.seoDescription),
    // The latest change to any of its sizes.
    updatedAt:
      members
        .map((m) => m.product.updatedAt)
        .filter((value): value is string => Boolean(value && !Number.isNaN(Date.parse(value))))
        .sort((a, b) => Date.parse(b) - Date.parse(a))[0] ?? null,
  };
};

const houseSummary = (house: House): HouseSummary => ({
  id: house.id,
  slug: house.slug,
  name: house.name,
  segment: house.segment ?? null,
});

/**
 * Groups the shop's products into fragrances. Products in the same house
 * with the same name (sizes stripped: "Oud Noor 50ml" = "Oud Noor") are one
 * fragrance in several bottle sizes.
 */
export const buildCatalog = (
  categories: RawCategory[],
  products: RawProduct[],
): Catalog => {
  const houses = categories
    .filter((c) => c.visible !== false)
    .map(houseFromCategory)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));
  const houseById = new Map(houses.map((h) => [h.id, h]));

  const groups = new Map<string, { house: House | null; members: Member[] }>();
  products.forEach((product, index) => {
    const categoryId =
      product.category && product.category.id !== undefined
        ? String(product.category.id)
        : null;
    let house = categoryId ? (houseById.get(categoryId) ?? null) : null;
    if (!house && product.category && product.category.visible !== false) {
      house = houseFromCategory(product.category);
      houseById.set(house.id, house);
      houses.push(house);
    }
    const name = stripSizeFromName(String(product.name ?? ""));
    const key = `${house?.id ?? "-"}|${slugify(name)}`;
    const group = groups.get(key) ?? { house, members: [] };
    group.members.push({ product, profile: parseSpecifications(product.specifications), index });
    groups.set(key, group);
  });

  const usedSlugs = new Set<string>();
  const fragrances: Fragrance[] = [];
  for (const { house, members } of groups.values()) {
    const base = slugify(stripSizeFromName(String(members[0].product.name ?? ""))) || String(members[0].product.id);
    const slug = usedSlugs.has(base) && house ? `${house.slug}-${base}` : base;
    usedSlugs.add(slug);
    fragrances.push(buildFragrance(members, house ? houseSummary(house) : null, slug));
  }
  fragrances.sort((a, b) => a.rank - b.rank);

  for (const house of houses) {
    house.fragranceCount = fragrances.filter((f) => f.house?.id === house.id).length;
  }

  return { houses, fragrances };
};

/**
 * Folds a size's detail response (the story, the full gallery, every
 * specification) into a fragrance built from the list.
 */
export const withDetail = (fragrance: Fragrance, details: RawProduct[]): Fragrance => {
  if (details.length === 0) return fragrance;
  const members = details.map((product, index) => ({
    product,
    profile: parseSpecifications(product.specifications),
    index,
  }));
  const detailed = buildFragrance(members, fragrance.house, fragrance.slug);
  const sizesById = new Map(detailed.sizes.map((s) => [s.productId, s]));
  return {
    ...fragrance,
    ...Object.fromEntries(
      Object.entries(detailed).filter(([, value]) =>
        Array.isArray(value) ? value.length > 0 : value !== null && value !== "",
      ),
    ),
    // Sizes, stock, flags and rank stay as the full list saw them; the
    // detail only fills in what the list could not carry.
    sizes: fragrance.sizes.map((s) => ({ ...s, ...(sizesById.get(s.productId) ?? {}) })),
    priceFrom: fragrance.priceFrom,
    priceTo: fragrance.priceTo,
    discountPct: fragrance.discountPct,
    isNew: fragrance.isNew || detailed.isNew,
    isBestseller: fragrance.isBestseller || detailed.isBestseller,
    isFeatured: fragrance.isFeatured || detailed.isFeatured,
    inStock: fragrance.inStock,
    rank: fragrance.rank,
    slug: fragrance.slug,
    house: fragrance.house,
  } as Fragrance;
};
