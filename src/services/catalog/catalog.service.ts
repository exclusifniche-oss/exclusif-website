import "server-only";
import { cache } from "react";
import { apiClient } from "@/services/api/client";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import { cachedPublicRead, expirePublicRead } from "@/services/api/ssr-cache";
import { freshDetails, withKeptDetails } from "@/services/catalog/product-details";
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

/** While some product still has no detail, the catalogue is read again this soon. */
const INCOMPLETE_TTL_MS = 15_000;

const fetchCategories = async (): Promise<RawCategory[]> => {
  const response = await apiClient.get<ListResponse<RawCategory>>(API_ENDPOINTS.categories.list);
  return Array.isArray(response?.data) ? response.data : [];
};

const EMPTY: Catalog = { houses: [], fragrances: [] };

const loadCatalog = async (): Promise<Catalog> => {
  try {
    // Each product's detail is kept apart (product-details.ts) and read a
    // few a minute — never all of them at every refresh, which used up
    // HawiliERP's allowance for this server and cached half-empty pages.
    const { catalog } = await cachedPublicRead(
      "catalog",
      "all",
      async () => {
        const [categories, listed] = await Promise.all([
          fetchCategories(),
          fetchAllProducts().then(withKeptDetails),
        ]);
        return { catalog: buildCatalog(categories, listed.rows), complete: listed.complete };
      },
      undefined,
      (loaded) => (loaded.complete ? Number.POSITIVE_INFINITY : INCOMPLETE_TTL_MS),
    );
    return catalog;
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
const SEARCH_RELOAD_EVERY_MS = 30_000;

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

/**
 * The fragrance with its story, full gallery and sizes: each size's detail
 * read fresh (a 429, 5xx or timeout is tried again), or its last complete
 * copy. A size with neither shows what the list knows — kept nowhere, so
 * the next visit tries again.
 */
export const getFragrance = cache(async (slug: string): Promise<Fragrance | null> => {
  const fragrance = await findFragrance(slug);
  if (!fragrance) return null;
  const { details } = await freshDetails(fragrance.sizes.map((size) => size.productSlug));
  return withDetail(fragrance, details);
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
    // A failed read throws: the last answer is shown, or none — but "no
    // reviews" is never kept because HawiliERP was busy.
    const lists = await cachedPublicRead("fragrance-reviews", fragrance.slug, () =>
      Promise.all(
        fragrance.sizes.map((size) =>
          apiClient
            .get<ListResponse<RawReview>>(API_ENDPOINTS.products.reviews(size.productId), {
              query: { pageSize: 50 },
            })
            .then((response) => (Array.isArray(response?.data) ? response.data : [])),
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
