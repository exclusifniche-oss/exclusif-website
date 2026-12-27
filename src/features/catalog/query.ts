import { SCENT_FAMILIES } from "@/features/catalog/families";
import type { Fragrance, House } from "@/features/catalog/types";

/**
 * The shop's filters, sort and paging, read from and written to the URL so
 * every view can be shared and survives a reload. Filtering runs over the
 * whole catalogue on the server (see services/catalog): a niche shop's
 * catalogue is small enough that this is instant, and it lets every filter
 * the design needs work before the API can filter by them itself.
 */

export const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "bestselling", label: "Bestselling" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name" },
] as const;

export type ShopSort = (typeof SORTS)[number]["value"];
export type ShopCollection = "new" | "bestsellers";

export const PAGE_SIZE = 8;

export type ShopQuery = {
  /** Groups of houses by slug (?segment=niche): a house's parent category in Hawili. */
  segments: string[];
  houses: string[];
  families: string[];
  genders: string[];
  concentrations: string[];
  sizes: number[];
  min: number | null;
  max: number | null;
  inStock: boolean;
  sort: ShopSort;
  collection: ShopCollection | null;
  q: string;
  limit: number;
};

type SearchParamsLike = Record<string, string | string[] | undefined>;

const list = (value: string | string[] | undefined): string[] =>
  (Array.isArray(value) ? value.join(",") : (value ?? ""))
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

const num = (value: string | string[] | undefined): number | null => {
  const raw = Array.isArray(value) ? value[0] : value;
  if (raw === undefined || raw.trim() === "") return null;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? n : null;
};

const one = (value: string | string[] | undefined) =>
  (Array.isArray(value) ? value[0] : value) ?? "";

/** The shop's own words for the URL's "men"/"women"/"unisex", so the filter shows them ticked. */
const GENDER_WORDS: Record<string, string> = {
  men: "Masculine",
  male: "Masculine",
  women: "Feminine",
  female: "Feminine",
  unisex: "Unisex",
};

const canonicalGender = (value: string) => GENDER_WORDS[value.trim().toLowerCase()] ?? value;

export const parseShopQuery = (params: SearchParamsLike): ShopQuery => {
  const sort = one(params.sort) as ShopSort;
  const collection = one(params.collection);
  const limit = num(params.limit);
  return {
    segments: list(params.segment),
    houses: list(params.house),
    families: list(params.family),
    genders: list(params.gender).map(canonicalGender),
    concentrations: list(params.concentration),
    sizes: list(params.size).map(Number).filter((n) => Number.isFinite(n) && n > 0),
    min: num(params.min),
    max: num(params.max),
    inStock: one(params.instock) === "1",
    sort: SORTS.some((s) => s.value === sort) ? sort : "newest",
    collection: collection === "new" || collection === "bestsellers" ? collection : null,
    q: one(params.q).trim().slice(0, 80),
    limit: limit && limit > 0 ? Math.min(Math.floor(limit), 500) : PAGE_SIZE,
  };
};

/** Back to a query string; defaults are left out so URLs stay short. */
export const shopQueryString = (query: Partial<ShopQuery>): string => {
  const params = new URLSearchParams();
  const put = (key: string, values: Array<string | number> | undefined) => {
    if (values && values.length) params.set(key, values.join(","));
  };
  if (query.collection) params.set("collection", query.collection);
  if (query.q) params.set("q", query.q);
  put("segment", query.segments);
  put("house", query.houses);
  put("family", query.families);
  put("gender", query.genders);
  put("concentration", query.concentrations);
  put("size", query.sizes);
  if (query.min !== null && query.min !== undefined) params.set("min", String(query.min));
  if (query.max !== null && query.max !== undefined) params.set("max", String(query.max));
  if (query.inStock) params.set("instock", "1");
  if (query.sort && query.sort !== "newest") params.set("sort", query.sort);
  if (query.limit && query.limit !== PAGE_SIZE) params.set("limit", String(query.limit));
  const s = params.toString();
  return s ? `?${s}` : "";
};

const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/**
 * Search words: no case, no accents, no punctuation — "ganymede" finds
 * "Ganymède", "angels share" finds "Angels' Share".
 */
const searchNorm = (value: string | null | undefined) =>
  norm(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

export const matchesSearch = (fragrance: Fragrance, q: string): boolean => {
  const needle = searchNorm(q);
  if (!needle) return true;
  const haystack = [
    fragrance.name,
    fragrance.house?.name,
    fragrance.familyName,
    fragrance.concentration,
    ...fragrance.keyNotes,
    ...fragrance.notes.top,
    ...fragrance.notes.heart,
    ...fragrance.notes.base,
  ]
    .map(searchNorm)
    .join(" | ");
  return needle.split(/\s+/).every((word) => haystack.includes(word));
};

// Every word the catalogue may use for one gender, so "Man" and "Masculine"
// are one filter, not two (2026-12-27: the filter listed Masculine twice).
const GENDER_ALIASES: Record<string, string> = {
  men: "masculine",
  male: "masculine",
  man: "masculine",
  gentleman: "masculine",
  gentlemen: "masculine",
  him: "masculine",
  women: "feminine",
  female: "feminine",
  woman: "feminine",
  ladies: "feminine",
  lady: "feminine",
  her: "feminine",
};

/** One key per gender, whatever word the URL or the catalogue used. */
export const genderKey = (value: string | null | undefined) => {
  const key = norm(value);
  return GENDER_ALIASES[key] ?? key;
};

/**
 * How the shop names who a fragrance is for: "Feminine", "Masculine" or
 * "Unisex" (the owner's choice, 2026-12-13: they describe the scent, not who may wear it), on cards, the filter and the
 * product page alike. Display only: the stored value and the URL keep the
 * catalogue's own word.
 */
export const genderLabel = (value: string | null | undefined): string | null => {
  const key = genderKey(value);
  if (!key) return null;
  if (key === "unisex") return "Unisex";
  if (key === "feminine") return "Feminine";
  if (key === "masculine") return "Masculine";
  return value ?? null;
};

/**
 * Whether a fragrance answers a gender filter. A Unisex fragrance is worn by
 * anyone, so it also shows under Masculine (Men) and Feminine (Women);
 * filtering by Unisex still shows Unisex alone.
 */
export const matchesGender = (fragrance: Pick<Fragrance, "gender">, genders: string[]): boolean => {
  if (!genders.length) return true;
  const own = genderKey(fragrance.gender);
  return genders.map(genderKey).some((wanted) =>
    wanted === own || (own === "unisex" && (wanted === "masculine" || wanted === "feminine")),
  );
};

export const filterFragrances = (
  fragrances: Fragrance[],
  query: ShopQuery,
  options: { ignore?: keyof ShopQuery } = {},
): Fragrance[] =>
  fragrances.filter((f) => {
    const skip = (key: keyof ShopQuery) => options.ignore === key;
    if (query.collection === "new" && !f.isNew) return false;
    if (query.collection === "bestsellers" && !f.isBestseller) return false;
    if (query.q && !matchesSearch(f, query.q)) return false;
    if (!skip("segments") && query.segments.length && !query.segments.includes(f.house?.segment?.slug ?? ""))
      return false;
    if (!skip("houses") && query.houses.length && !query.houses.includes(f.house?.slug ?? "")) return false;
    if (!skip("families") && query.families.length && !query.families.includes(f.family ?? "")) return false;
    if (!skip("genders") && !matchesGender(f, query.genders)) return false;
    if (
      !skip("concentrations") &&
      query.concentrations.length &&
      !query.concentrations.map(norm).includes(norm(f.concentration))
    )
      return false;
    if (!skip("sizes") && query.sizes.length && !f.sizes.some((s) => s.ml !== null && query.sizes.includes(s.ml)))
      return false;
    if (query.min !== null || query.max !== null) {
      const lo = query.min ?? 0;
      const hi = query.max ?? Infinity;
      if (!f.sizes.some((s) => s.price >= lo && s.price <= hi)) return false;
    }
    if (query.inStock && !f.inStock) return false;
    return true;
  });

export const sortFragrances = (fragrances: Fragrance[], sort: ShopSort): Fragrance[] => {
  const copy = [...fragrances];
  switch (sort) {
    case "price-asc":
      return copy.sort((a, b) => a.priceFrom - b.priceFrom || a.rank - b.rank);
    case "price-desc":
      return copy.sort((a, b) => b.priceFrom - a.priceFrom || a.rank - b.rank);
    case "name":
      return copy.sort((a, b) => a.name.localeCompare(b.name));
    case "bestselling":
      return copy.sort(
        (a, b) => Number(b.isBestseller) - Number(a.isBestseller) || a.rank - b.rank,
      );
    default:
      return copy.sort((a, b) => a.rank - b.rank);
  }
};

export type ShopResult = {
  items: Fragrance[];
  total: number;
  limit: number;
};

export const runShopQuery = (fragrances: Fragrance[], query: ShopQuery): ShopResult => {
  const matched = sortFragrances(filterFragrances(fragrances, query), query.sort);
  return { items: matched.slice(0, query.limit), total: matched.length, limit: query.limit };
};

/** `group`: the heading it is listed under (a house under its segment). */
export type FacetOption = { value: string; label: string; count: number; group?: string };

export type ShopFacets = {
  segments: FacetOption[];
  houses: FacetOption[];
  families: FacetOption[];
  genders: FacetOption[];
  concentrations: FacetOption[];
  sizes: FacetOption[];
  priceMin: number;
  priceMax: number;
};

const count = <T>(items: T[], keyOf: (item: T) => string[]) => {
  const map = new Map<string, number>();
  for (const item of items) for (const key of new Set(keyOf(item))) if (key) map.set(key, (map.get(key) ?? 0) + 1);
  return map;
};

// The filter's order — the menu's links and the quick chips follow it.
const GENDER_ORDER = ["Unisex", "Feminine", "Masculine"];

/** Houses that sit in no group, listed after the groups' own. */
export const UNGROUPED_HOUSES = "Other houses";

/**
 * The segments — the groups the business put its houses in ("Niche",
 * "Designer": Hawili's parent categories) — the one with most fragrances
 * first. Their names come from the catalogue, never from here.
 */
const segmentOptions = (fragrances: Fragrance[]): FacetOption[] => {
  const names = new Map<string, string>();
  for (const f of fragrances) {
    const segment = f.house?.segment;
    if (segment) names.set(segment.slug, segment.name);
  }
  const counts = count(fragrances, (f) => [f.house?.segment?.slug ?? ""]);
  return [...names.entries()]
    .map(([value, label]) => ({ value, label, count: counts.get(value) ?? 0 }))
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
};

/** What the segment filter is called: its own options, "Niche / Designer". */
export const segmentsTitle = (options: FacetOption[]): string =>
  options.map((option) => option.label).join(" / ");

/** The options each filter offers, from the whole catalogue (stable while filtering). */
export const shopFacets = (fragrances: Fragrance[], houses: House[]): ShopFacets => {
  const segments = segmentOptions(fragrances);
  const segmentRank = new Map(segments.map((s, index) => [s.value, index] as const));
  const houseCounts = count(fragrances, (f) => [f.house?.slug ?? ""]);
  const familyCounts = count(fragrances, (f) => [f.family ?? ""]);
  const familyNames = new Map(fragrances.map((f) => [f.family ?? "", f.familyName ?? ""]));
  // Unisex counts towards Masculine and Feminine too, as the filter shows it there.
  // One option per gender, however the catalogue spelt it.
  const genderByKey = new Map<string, string>();
  for (const f of fragrances) {
    if (!f.gender?.trim()) continue;
    const key = genderKey(f.gender);
    if (!genderByKey.has(key)) genderByKey.set(key, genderLabel(f.gender) ?? f.gender.trim());
  }
  const genderValues = [...genderByKey.values()];
  const genderCounts = new Map(
    genderValues.map((g) => [g, fragrances.filter((f) => matchesGender(f, [g])).length] as const),
  );
  const concentrationCounts = count(fragrances, (f) => [f.concentration ?? ""]);
  const sizeCounts = count(fragrances, (f) => f.sizes.map((s) => (s.ml === null ? "" : String(s.ml))));
  const prices = fragrances.flatMap((f) => f.sizes.map((s) => s.price));
  const knownFamilyOrder = SCENT_FAMILIES.map((f) => f.slug);

  // Each house under its segment, in the segments' order (a stable sort keeps
  // the houses' own order within one); with no segments, the plain list.
  const rankOf = (h: House) =>
    h.segment ? (segmentRank.get(h.segment.slug) ?? segments.length) : segments.length;
  const groupOf = (h: House) => (segments.length ? (h.segment?.name ?? UNGROUPED_HOUSES) : undefined);

  return {
    segments,
    houses: [...houses]
      .filter((h) => houseCounts.has(h.slug))
      .sort((a, b) => rankOf(a) - rankOf(b))
      .map((h) => ({ value: h.slug, label: h.name, count: houseCounts.get(h.slug) ?? 0, group: groupOf(h) })),
    families: [...familyCounts.entries()]
      .sort(
        ([a], [b]) =>
          (knownFamilyOrder.indexOf(a) + 1 || 99) - (knownFamilyOrder.indexOf(b) + 1 || 99) ||
          a.localeCompare(b),
      )
      .map(([value, n]) => ({ value, label: familyNames.get(value) || value, count: n })),
    genders: [...genderCounts.entries()]
      .sort(
        ([a], [b]) => (GENDER_ORDER.indexOf(a) + 1 || 9) - (GENDER_ORDER.indexOf(b) + 1 || 9),
      )
      .map(([value, n]) => ({ value, label: genderLabel(value) ?? value, count: n })),
    concentrations: [...concentrationCounts.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([value, n]) => ({ value, label: value, count: n })),
    sizes: [...sizeCounts.entries()]
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([value, n]) => ({ value, label: `${value} ml`, count: n })),
    priceMin: prices.length ? Math.min(...prices) : 0,
    priceMax: prices.length ? Math.max(...prices) : 0,
  };
};
