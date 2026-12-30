import { SCENT_FAMILIES } from "@/features/catalog/families";
import type { Fragrance, House } from "@/features/catalog/types";
import { beginsWithinOneTypo, withinOneTypo } from "@/utils/typo";

/**
 * The shop's filters, sort and paging, read from and written to the URL so
 * every view can be shared and survives a reload. Filtering runs over the
 * whole catalogue on the server (see services/catalog): a niche shop's
 * catalogue is small enough that this is instant, and it lets every filter
 * the design needs work before the API can filter by them itself.
 */

const RELEVANCE = { value: "relevance", label: "Relevance" } as const;

const SORTS = [
  { value: "newest", label: "Newest" },
  { value: "bestselling", label: "Bestselling" },
  { value: "price-asc", label: "Price: low to high" },
  { value: "price-desc", label: "Price: high to low" },
  { value: "name", label: "Name" },
] as const;

export type ShopSort = (typeof SORTS)[number]["value"] | (typeof RELEVANCE)["value"];

/** The sorts on offer: Relevance only while there is a search to be relevant to. */
export const sortOptions = (q: string): ReadonlyArray<{ value: ShopSort; label: string }> =>
  q ? [RELEVANCE, ...SORTS] : SORTS;

/** Best matches first in a search, newest first otherwise. */
const defaultSort = (q: string | undefined): ShopSort => (q ? RELEVANCE.value : "newest");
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
  const q = one(params.q).trim().slice(0, 80);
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
    sort: sortOptions(q).find((s) => s.value === one(params.sort))?.value ?? defaultSort(q),
    collection: collection === "new" || collection === "bestsellers" ? collection : null,
    q,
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
  // Relevance means nothing without a search: it goes when the search does.
  const sort = query.sort === RELEVANCE.value && !query.q ? undefined : query.sort;
  if (sort && sort !== defaultSort(query.q)) params.set("sort", sort);
  if (query.limit && query.limit !== PAGE_SIZE) params.set("limit", String(query.limit));
  const s = params.toString();
  return s ? `?${s}` : "";
};

const norm = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();

/** Letters that are not an accent on another one, as they are typed. */
const LETTERS: Record<string, string> = { œ: "oe", æ: "ae", ø: "o", ß: "ss", ł: "l", đ: "d" };

/**
 * Search words: no case, no accents, no punctuation — "ganymede" finds
 * "Ganymède", "angels share" finds "Angels' Share", "coeur" finds "Cœur".
 */
export const searchNorm = (value: string | null | undefined) =>
  norm(value)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[œæøßłđ]/g, (letter) => LETTERS[letter])
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();

/**
 * How well a fragrance answers a search, best first (the owner's order,
 * 2026-12-30: "vanilla" listed the newest of 68 fragrances with a vanilla
 * note, and Vanilla 28 never showed). From `inside` up it is the fragrance
 * that was typed — its name, its house; `note` is only what it smells of.
 */
export const SEARCH_SCORE = {
  /** Its name, exactly. */
  name: 7,
  /** Its name starts with it: "vanilla" → Vanilla 28. */
  nameStart: 6,
  /** A word of its name does: "mistral" → Vanilla Mistral. */
  nameWord: 5,
  /** Every word of it starts a word of its name: "mistral vanilla". */
  inName: 4,
  /** … or a word of its house's: "kajal", "kayali vanilla". */
  house: 3,
  /** Only inside other words of the two: "man" in Armani, "her" in Leather — after every real word. */
  inside: 2,
  /** Every word is there, some only among its notes, its family or its concentration. */
  note: 1,
} as const;

/** A fragrance's words, as searchNorm writes them; " | " keeps one note's words from joining the next's. */
type SearchText = { name: string; house: string; notes: string };

const searchText = (fragrance: Fragrance): SearchText => ({
  name: searchNorm(fragrance.name),
  house: searchNorm(fragrance.house?.name),
  notes: [
    fragrance.familyName,
    fragrance.concentration,
    ...fragrance.keyNotes,
    ...fragrance.notes.top,
    ...fragrance.notes.heart,
    ...fragrance.notes.base,
  ]
    .map(searchNorm)
    .join(" | "),
});

/** Whether a word of `text` starts with `words`. */
const startsAWord = (text: string, words: string) => ` ${text}`.includes(` ${words}`);

const scoreText = ({ name, house, notes }: SearchText, phrase: string): number => {
  if (name === phrase) return SEARCH_SCORE.name;
  if (name.startsWith(phrase)) return SEARCH_SCORE.nameStart;
  if (startsAWord(name, phrase)) return SEARCH_SCORE.nameWord;
  const words = phrase.split(" ");
  if (words.every((word) => startsAWord(name, word))) return SEARCH_SCORE.inName;
  if (words.every((word) => startsAWord(name, word) || startsAWord(house, word))) return SEARCH_SCORE.house;
  if (words.every((word) => name.includes(word) || house.includes(word))) return SEARCH_SCORE.inside;
  return words.every((word) => [name, house, notes].some((text) => text.includes(word))) ? SEARCH_SCORE.note : 0;
};

/** One of SEARCH_SCORE, or 0 when it does not match. Exact words only: typos are searchFragrances' to forgive. */
export const searchScore = (fragrance: Fragrance, q: string): number => {
  const phrase = searchNorm(q);
  return phrase ? scoreText(searchText(fragrance), phrase) : 0;
};

export const matchesSearch = (fragrance: Fragrance, q: string): boolean =>
  !searchNorm(q) || searchScore(fragrance, q) > 0;

const TYPO_MIN_LETTERS = 5;
const MAX_PHRASES = 12;

/**
 * What the shopper meant, when nothing is written the way they wrote it: each
 * word the catalogue has nowhere, of five letters or more, becomes the words
 * one typo away from it — "vanila" → "vanilla". The last word may be one typo
 * from how a word begins, as it is still being typed, but only when no whole
 * word is that close. Words of names come first, then houses', then notes'.
 */
const correctedPhrases = (texts: SearchText[], phrase: string): string[] => {
  const fields = (["name", "house", "notes"] as const).flatMap((key) => texts.map((text) => text[key]));
  const known = [...new Set(fields.flatMap((field) => field.split(/[ |]+/)))].filter(Boolean);
  const words = phrase.split(" ");
  return words
    .map((word, index) => {
      if (fields.some((field) => field.includes(word))) return [word];
      if (word.length < TYPO_MIN_LETTERS) return [];
      const close = known.filter((other) => withinOneTypo(word, other));
      return close.length || index < words.length - 1 ? close : known.filter((other) => beginsWithinOneTypo(word, other));
    })
    .reduce<string[]>(
      (phrases, choices) =>
        phrases.flatMap((start) => choices.map((word) => `${start} ${word}`.trim())).slice(0, MAX_PHRASES),
      [""],
    );
};

export type SearchHit = { fragrance: Fragrance; score: number };

/**
 * Every fragrance that answers a search, best first and equal ones newest
 * first, with the words it was answered by: the shopper's own, or — only when
 * those match nothing at all — theirs with small typos put right.
 */
export const searchFragrances = (fragrances: Fragrance[], q: string): { phrases: string[]; hits: SearchHit[] } => {
  const phrase = searchNorm(q);
  if (!phrase) return { phrases: [], hits: [] };
  const texts = fragrances.map(searchText);
  const answer = (phrases: string[]) => ({
    phrases,
    hits: fragrances
      .map((fragrance, index) => ({ fragrance, score: Math.max(0, ...phrases.map((p) => scoreText(texts[index], p))) }))
      .filter((hit) => hit.score > 0)
      .sort((a, b) => b.score - a.score || a.fragrance.rank - b.fragrance.rank),
  });
  const exact = answer([phrase]);
  if (exact.hits.length) return exact;
  const corrected = correctedPhrases(texts, phrase);
  return corrected.length ? answer(corrected) : exact;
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

/** Every filter but the search itself, which runShopQuery answers first. */
export const filterFragrances = (
  fragrances: Fragrance[],
  query: ShopQuery,
  options: { ignore?: keyof ShopQuery } = {},
): Fragrance[] =>
  fragrances.filter((f) => {
    const skip = (key: keyof ShopQuery) => options.ignore === key;
    if (query.collection === "new" && !f.isNew) return false;
    if (query.collection === "bestsellers" && !f.isBestseller) return false;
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
  // The search first, over everything: a typo is judged against the whole
  // catalogue, not against what the other filters leave of it.
  const hits = searchNorm(query.q) ? searchFragrances(fragrances, query.q).hits : null;
  const found = filterFragrances(hits ? hits.map((hit) => hit.fragrance) : fragrances, query);
  // Hits come best first already.
  const matched = hits && query.sort === RELEVANCE.value ? found : sortFragrances(found, query.sort);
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
