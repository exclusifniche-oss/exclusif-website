/**
 * The shop's own vocabulary. HawiliERP knows "products" and "categories";
 * this site sells fragrances, each offered in one or more bottle sizes, from
 * perfume houses. `build-catalog.ts` is the one place that maps between them:
 *
 *   Hawili category            → House
 *   its parent category        → the house's Segment ("Niche", "Designer")
 *   Hawili product (one size)  → SizeOption
 *   products sharing house+name → one Fragrance with several SizeOptions
 *   product `specifications`    → the fragrance's profile ("Key: Value" lines)
 *
 * When the backend gains real variants/attributes, only that mapping changes.
 */

export type StockStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

/**
 * The group a house sits in: its Hawili category's parent ("Niche",
 * "Designer" — whatever the business named them, never written here). A
 * group holds houses, not fragrances; the shop filters by it (?segment=).
 */
export type Segment = {
  id: string;
  slug: string;
  name: string;
};

export type HouseSummary = {
  id: string;
  slug: string;
  name: string;
  /** Null when the house sits in no group. */
  segment?: Segment | null;
};

export type House = HouseSummary & {
  country: string | null;
  founded: number | null;
  /** One or two sentences, used on cards and the home page. */
  summary: string;
  /** The full story, one string per paragraph. */
  story: string[];
  imageUrl: string | null;
  sortOrder: number;
  fragranceCount: number;
};

export type SizeOption = {
  /** The Hawili product id — what the bag and the order carry. */
  productId: string;
  productSlug: string;
  /** As shown: "50 ml", "Travel spray 10 ml". */
  label: string;
  /**
   * True when nothing said the size — the list carries no specifications
   * and the detail was not read — so `label` is only the "One size"
   * stand-in. Shown on the page, never written into a title or an offer.
   */
  placeholder?: boolean;
  ml: number | null;
  /** What the customer pays now (the sale price when there is one). */
  price: number;
  /** The struck-through price, only when on sale. */
  compareAt: number | null;
  stockStatus: StockStatus;
  vatExempted: boolean;
  sku: string | null;
};

export type ScentNotes = { top: string[]; heart: string[]; base: string[] };

export type Fragrance = {
  slug: string;
  name: string;
  house: HouseSummary | null;
  concentration: string | null;
  /** Family slug ("woody") and its display name ("Woody"). */
  family: string | null;
  familyName: string | null;
  gender: string | null;
  notes: ScentNotes;
  keyNotes: string[];
  /** 1–5 */
  longevity: number | null;
  /** 1–5 */
  sillage: number | null;
  seasons: string[];
  bestWorn: string | null;
  perfumer: string | null;
  year: number | null;
  /** One line under the name. */
  tagline: string;
  /** Paragraphs; empty on list views (the API sends the story on detail only). */
  story: string[];
  images: string[];
  /** Sorted smallest bottle first. */
  sizes: SizeOption[];
  priceFrom: number;
  priceTo: number;
  /** Largest discount across sizes, in whole percent; 0 when none. */
  discountPct: number;
  isNew: boolean;
  isBestseller: boolean;
  isFeatured: boolean;
  inStock: boolean;
  /** Position in the API's newest-first list (lower = newer). */
  rank: number;
  seoTitle: string | null;
  seoDescription: string | null;
  /** When it last changed in Hawili (ISO 8601), null when not sent. */
  updatedAt: string | null;
};

export type Review = {
  id: string;
  name: string;
  rating: number;
  comment: string;
  date: string | null;
};

export type ReviewSummary = {
  average: number;
  count: number;
  reviews: Review[];
};

export type Catalog = {
  houses: House[];
  fragrances: Fragrance[];
};
