import "server-only";
import { cache } from "react";
import { apiClient } from "@/services/api/client";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import { cachedPublicRead, expirePublicRead } from "@/services/api/ssr-cache";
import {
  buildCatalog,
  withDetail,
  type RawProduct,
} from "@/features/catalog/build-catalog";
import type { RawCategory } from "@/features/catalog/house";
import { matchesSearch } from "@/features/catalog/query";
import type {
  Catalog,
  Fragrance,
  House,
  Review,
  ReviewSummary,
} from "@/features/catalog/types";

/**
 * The shop's whole catalogue, read on the server from HawiliERP and shaped
 * into houses and fragrances (see features/catalog/build-catalog.ts).
 * Cached per host for STOREFRONT_CACHE_SECONDS (60 s by default), so a
 * visitor costs the API nothing most of the time.
 */

const PAGE_SIZE = 100;
const MAX_PAGES = 20;

type ListResponse<T> = { data?: T[]; meta?: { count?: number } };

const fetchAllProducts = async (): Promise<RawProduct[]> => {
  const all: RawProduct[] = [];
  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const response = await apiClient.get<ListResponse<RawProduct>>(API_ENDPOINTS.products.list, {
      query: { page, pageSize: PAGE_SIZE, sort: "newest" },
    });
    const rows = Array.isArray(response?.data) ? response.data : [];
    all.push(...rows);
    const total = response?.meta?.count;
    if (rows.length < PAGE_SIZE || (typeof total === "number" && all.length >= total)) break;
  }
  return all;
};

/**
 * HawiliERP's list resource does not carry `specifications`, `sizes`, the
 * New/Bestseller flags or the whole gallery yet (backend item B5). Until it
 * does, each product's detail is read too — fine for a boutique catalogue,
 * cached with it, and skipped automatically once the list carries them.
 */
const MAX_DETAIL_ENRICHMENT = 300;
const DETAIL_CONCURRENCY = 8;

const enrichFromDetail = async (rows: RawProduct[]): Promise<RawProduct[]> => {
  const needsDetail = rows.some((row) => row.specifications === undefined);
  if (!needsDetail) return rows;
  if (rows.length > MAX_DETAIL_ENRICHMENT) {
    console.warn(
      `[catalog] ${rows.length} products and the list has no specifications: skipping per-product detail. Ship backend item B5.`,
    );
    return rows;
  }
  const out = [...rows];
  let next = 0;
  const worker = async () => {
    while (next < rows.length) {
      const index = next++;
      const row = rows[index];
      try {
        const detail = await apiClient.get<{ data?: RawProduct }>(
          API_ENDPOINTS.products.bySlug(String(row.slug ?? row.id)),
        );
        if (detail?.data) out[index] = { ...row, ...detail.data, stockStatus: row.stockStatus ?? detail.data.stockStatus };
      } catch {
        // Keep the list row; the fragrance just shows less.
      }
    }
  };
  await Promise.all(Array.from({ length: Math.min(DETAIL_CONCURRENCY, rows.length) }, worker));
  return out;
};

const fetchCategories = async (): Promise<RawCategory[]> => {
  const response = await apiClient.get<ListResponse<RawCategory>>(API_ENDPOINTS.categories.list);
  return Array.isArray(response?.data) ? response.data : [];
};

const EMPTY: Catalog = { houses: [], fragrances: [] };

const loadCatalog = async (): Promise<Catalog> => {
  try {
    return await cachedPublicRead("catalog", "all", async () => {
      const [categories, products] = await Promise.all([
        fetchCategories(),
        fetchAllProducts().then(enrichFromDetail),
      ]);
      return buildCatalog(categories, products);
    });
  } catch (error) {
    console.error("[catalog] could not load the catalogue", error);
    return EMPTY;
  }
};

export const getCatalog = cache(loadCatalog);

/** Per server process: when HawiliERP was last asked, and the catalogue last reloaded, for a search. */
let lastSearchCheck = 0;
let lastSearchReload = 0;
const SEARCH_CHECK_EVERY_MS = 3_000;
const SEARCH_RELOAD_EVERY_MS = 15_000;

/**
 * The catalogue for a search (2026-12-27: "Halwa Kiss" was on sale, yet the
 * search said nothing matched — the cached catalogue was older than the
 * product). When the cache finds nothing, HawiliERP's own search is asked
 * once; if it knows a product the cache does not, the cache is behind, so
 * the catalogue is read again now and the shopper finds the new scent at
 * once. A search that truly matches nothing costs one small request; the
 * checks and reloads are spaced out so a flood of searches cannot flood the
 * API.
 */
export const getCatalogForSearch = async (q: string): Promise<Catalog> => {
  const catalog = await getCatalog();
  const needle = q.trim().slice(0, 80);
  if (needle.length < 2 || catalog.fragrances.some((f) => matchesSearch(f, needle))) return catalog;

  const now = Date.now();
  if (now - lastSearchCheck < SEARCH_CHECK_EVERY_MS || now - lastSearchReload < SEARCH_RELOAD_EVERY_MS) {
    return catalog;
  }
  lastSearchCheck = now;
  try {
    const response = await apiClient.get<ListResponse<RawProduct>>(API_ENDPOINTS.products.list, {
      query: { search: needle, pageSize: 12 },
    });
    const rows = Array.isArray(response?.data) ? response.data : [];
    const known = new Set(catalog.fragrances.flatMap((f) => f.sizes.map((size) => size.productSlug)));
    if (!rows.some((row) => !known.has(String(row.slug ?? row.id)))) return catalog;

    lastSearchReload = Date.now();
    expirePublicRead("catalog");
    return await loadCatalog();
  } catch {
    return catalog;
  }
};

export const getHouses = async (): Promise<House[]> => (await getCatalog()).houses;

export const getHouse = async (slug: string): Promise<House | null> =>
  (await getCatalog()).houses.find((h) => h.slug === slug) ?? null;

/** By the fragrance's own slug, or by any of its sizes' product slugs. */
export const findFragrance = async (slug: string): Promise<Fragrance | null> => {
  const { fragrances } = await getCatalog();
  return (
    fragrances.find((f) => f.slug === slug) ??
    fragrances.find((f) => f.sizes.some((s) => s.productSlug === slug)) ??
    null
  );
};

/** The fragrance with its story and full gallery (one detail call per size). */
export const getFragrance = cache(async (slug: string): Promise<Fragrance | null> => {
  const fragrance = await findFragrance(slug);
  if (!fragrance) return null;
  try {
    const details = await cachedPublicRead("fragrance-detail", fragrance.slug, () =>
      Promise.all(
        fragrance.sizes.map((size) =>
          apiClient
            .get<{ data?: RawProduct }>(API_ENDPOINTS.products.bySlug(size.productSlug))
            .then((response) => response?.data ?? null)
            .catch(() => null),
        ),
      ),
    );
    return withDetail(
      fragrance,
      details.filter((d): d is RawProduct => d !== null),
    );
  } catch {
    return fragrance;
  }
});

type RawReview = {
  id: string | number;
  rating?: number;
  comment?: string | null;
  reviewerName?: string | null;
  createdAt?: string | null;
};

/** Approved reviews across every size of the fragrance, newest first. */
export const getReviews = cache(async (fragrance: Fragrance): Promise<ReviewSummary> => {
  try {
    const lists = await cachedPublicRead("fragrance-reviews", fragrance.slug, () =>
      Promise.all(
        fragrance.sizes.map((size) =>
          apiClient
            .get<ListResponse<RawReview>>(API_ENDPOINTS.products.reviews(size.productId), {
              query: { pageSize: 50 },
            })
            .then((response) => (Array.isArray(response?.data) ? response.data : []))
            .catch(() => [] as RawReview[]),
        ),
      ),
    );
    const reviews: Review[] = lists
      .flat()
      .map((r) => ({
        id: String(r.id),
        name: (r.reviewerName ?? "").trim() || "Customer",
        rating: Math.max(1, Math.min(5, Number(r.rating) || 0)),
        comment: (r.comment ?? "").trim(),
        date: r.createdAt ?? null,
      }))
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    const average = reviews.length
      ? Math.round((reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length) * 10) / 10
      : 0;
    return { average, count: reviews.length, reviews };
  } catch {
    return { average: 0, count: 0, reviews: [] };
  }
});

export type FaqItem = { id: string; question: string; answer: string };

export const getFaq = cache(async (): Promise<FaqItem[]> => {
  try {
    const rows = await cachedPublicRead("faq", "all", () =>
      apiClient
        .get<ListResponse<{ id: number; question?: string; answer?: string; sortOrder?: number }>>(
          API_ENDPOINTS.faq.list,
        )
        .then((response) => (Array.isArray(response?.data) ? response.data : [])),
    );
    return rows
      .sort((a, b) => (a.sortOrder ?? 0) - (b.sortOrder ?? 0))
      .map((row) => ({
        id: String(row.id),
        question: (row.question ?? "").trim(),
        answer: (row.answer ?? "").trim(),
      }))
      .filter((row) => row.question && row.answer);
  } catch {
    return [];
  }
});
