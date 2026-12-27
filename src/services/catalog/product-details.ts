import "server-only";
import { apiClient, ApiError } from "@/services/api/client";
import { API_ENDPOINTS } from "@/services/api/endpoints";
import { cacheScope } from "@/services/api/ssr-cache";
import type { RawProduct } from "@/features/catalog/build-catalog";

/**
 * Each product's detail — its whole gallery, description, specifications
 * (size, concentration, notes) — read from HawiliERP one product at a time,
 * because the list does not carry them yet (backend item B5).
 *
 * Why this exists (2026-12-27, Bianco Latte with one photo, no story and
 * "One size"): the catalogue used to read all 131 details every 60 s, from
 * this ONE server, against HawiliERP's 120 requests a minute for a visitor —
 * so the rest came back 429, every shopper's own requests (which this
 * server forwards) with them, and the list-only rows were cached as if
 * they were the product. Now:
 * - a detail is kept per product until a newer one is read; a failed read
 *   never replaces it (or anything else);
 * - the catalogue reads at most a few details a minute (missing ones
 *   first, then the stalest), and stops on a 429 until its Retry-After;
 * - a product's own page reads its sizes fresh — retrying a 429, a 5xx or a
 *   timeout — once its copy is a minute old or HawiliERP said something
 *   changed, and falls back to the last complete copy, never caching less.
 */

type Entry = { data: RawProduct; readAt: number; stale: boolean };

const entries = new Map<string, Entry>();
/** When background reads were made, for the per-minute budgets. */
let backgroundReads: number[] = [];
let staleReads: number[] = [];
/** No background read before this (a 429 said to wait). */
let backoffUntil = 0;

const MINUTE = 60_000;

const envNumber = (name: string, fallback: number) => {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value >= 0 ? value : fallback;
};

/** Background detail reads a minute (the catalogue filling in). */
export const detailBudgetPerMinute = () =>
  envNumber("STOREFRONT_DETAIL_BUDGET", 45);
/**
 * Of those, the ones re-reading a detail already kept (stale, or old): few,
 * since Hawili marks every copy stale at each stock movement and a page
 * re-reads its own product anyway.
 */
export const staleBudgetPerMinute = () =>
  envNumber("STOREFRONT_DETAIL_STALE_BUDGET", 10);
/** A detail older than this is read again in the background. */
const detailMaxAgeMs = () => envNumber("STOREFRONT_DETAIL_MAX_AGE_SECONDS", 1800) * 1000;
/** A product page reads its own sizes again once its copy is this old. */
const pageMaxAgeMs = () => envNumber("STOREFRONT_CACHE_SECONDS", 60) * 1000;

/** A request worth trying again: rate-limited, a server error, or no answer. */
export const isRetryable = (error: unknown): boolean => {
  if (!(error instanceof ApiError)) return true;
  const status = error.status;
  return status === undefined || status === 429 || status === 408 || status >= 500;
};

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** The longest a page waits on one Retry-After before trying again. */
const MAX_PAGE_WAIT_MS = 2_000;
const DETAIL_TIMEOUT_MS = 8_000;

/**
 * One product's detail, tried up to `attempts` times: a 429 waits its
 * Retry-After (at most 2 s), a 5xx or timeout a moment longer each time. A
 * 404 or 422 is an answer and is not tried again.
 */
export const readDetail = async (
  slug: string,
  attempts = 3,
): Promise<RawProduct> => {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await apiClient.get<{ data?: RawProduct }>(
        API_ENDPOINTS.products.bySlug(slug),
        { timeoutMs: DETAIL_TIMEOUT_MS },
      );
      if (!response?.data) throw new ApiError("No product in the answer", undefined, 502);
      return response.data;
    } catch (error) {
      lastError = error;
      if (error instanceof ApiError && error.status === 429 && error.retryAfter !== undefined) {
        backoffUntil = Math.max(backoffUntil, Date.now() + error.retryAfter * 1000);
      }
      if (!isRetryable(error) || attempt === attempts) break;
      const wait =
        error instanceof ApiError && error.status === 429
          ? Math.min(MAX_PAGE_WAIT_MS, ((error.retryAfter ?? 0) * 1000) || 500 * attempt)
          : 300 * attempt;
      await sleep(wait);
    }
  }
  throw lastError;
};

const keyFor = (scope: string, slug: string) => `${scope}\u0000${slug}`;

const scopeNow = async () => (await cacheScope()) ?? "\u0000browser";

const store = (scope: string, slug: string, data: RawProduct) => {
  entries.set(keyFor(scope, slug), { data, readAt: Date.now(), stale: false });
};

/**
 * HawiliERP said something changed (no word on what): every copy is due
 * for a fresh read — a product page reads its own at once, the catalogue
 * the rest within its budget. The copies stay until then.
 */
export const markDetailsStale = () => {
  for (const entry of entries.values()) entry.stale = true;
};

/** For tests: forget every copy and every wait. */
export const resetProductDetails = () => {
  entries.clear();
  backgroundReads = [];
  staleReads = [];
  backoffUntil = 0;
};

/**
 * The details a product page shows, one per size slug, read fresh unless
 * the copy is recent and nothing changed since. `complete` is false when a
 * size has no detail at all (never read and the read failed): the page then
 * shows what the list knows, and nothing of it is kept.
 */
export const freshDetails = async (
  slugs: string[],
): Promise<{ details: RawProduct[]; complete: boolean }> => {
  const scope = await scopeNow();
  const now = Date.now();
  const results = await Promise.all(
    slugs.map(async (slug) => {
      const entry = entries.get(keyFor(scope, slug));
      if (entry && !entry.stale && now - entry.readAt < pageMaxAgeMs()) return entry.data;
      // HawiliERP asked us to wait: the last complete copy, not another 429.
      if (entry && now < backoffUntil) return entry.data;
      try {
        const data = await readDetail(slug);
        store(scope, slug, data);
        return data;
      } catch {
        return entry?.data ?? null;
      }
    }),
  );
  const details = results.filter((d): d is RawProduct => d !== null);
  return { details, complete: details.length === slugs.length };
};

/** What the list knows better than a detail kept for a while. */
const LIST_FIELDS = [
  "name",
  "price",
  "salePrice",
  "fromPrice",
  "vatExempted",
  "stockStatus",
  "availableQuantity",
  "stockCount",
] as const;

const slugOf = (row: RawProduct) => String(row.slug ?? row.id);

/**
 * The catalogue's rows with each product's detail folded in: the kept copy
 * where there is one (the list's price, stock and name win — they are
 * fresh), after reading, within the minute's budget, the details still
 * missing and then the stalest. `complete` is false while some product has
 * no detail yet; the catalogue is then kept only briefly.
 */
export const withKeptDetails = async (
  rows: RawProduct[],
): Promise<{ rows: RawProduct[]; complete: boolean }> => {
  // The list carries everything (backend item B5 shipped): nothing to add.
  if (!rows.some((row) => row.specifications === undefined)) {
    return { rows, complete: true };
  }
  const scope = await scopeNow();
  await refreshInBackgroundBudget(scope, rows);

  let missing = 0;
  const merged = rows.map((row) => {
    const entry = entries.get(keyFor(scope, slugOf(row)));
    if (!entry) {
      missing += 1;
      return row;
    }
    const fresh = Object.fromEntries(
      LIST_FIELDS.filter((field) => row[field as keyof RawProduct] !== undefined).map(
        (field) => [field, row[field as keyof RawProduct]],
      ),
    );
    return { ...row, ...entry.data, ...fresh } as RawProduct;
  });
  return { rows: merged, complete: missing === 0 };
};

const DETAIL_CONCURRENCY = 4;

const refreshInBackgroundBudget = async (scope: string, rows: RawProduct[]) => {
  const now = Date.now();
  if (now < backoffUntil) return;
  backgroundReads = backgroundReads.filter((at) => now - at < MINUTE);
  staleReads = staleReads.filter((at) => now - at < MINUTE);
  const left = detailBudgetPerMinute() - backgroundReads.length;
  if (left <= 0) return;

  const maxAge = detailMaxAgeMs();
  const due = rows
    .map((row) => ({ slug: slugOf(row), entry: entries.get(keyFor(scope, slugOf(row))) }))
    .filter(({ entry }) => !entry || entry.stale || now - entry.readAt >= maxAge)
    // Missing first, then the oldest.
    .sort((a, b) => (a.entry?.readAt ?? -1) - (b.entry?.readAt ?? -1));
  if (due.length === 0) return;

  const missing = due.filter(({ entry }) => !entry);
  const kept = due.filter(({ entry }) => entry);
  const staleLeft = Math.max(0, staleBudgetPerMinute() - staleReads.length);
  const queue = [
    ...missing.slice(0, left),
    ...kept.slice(0, Math.max(0, Math.min(left - missing.length, staleLeft))),
  ];
  if (queue.length === 0) return;
  let stopped = false;
  const worker = async () => {
    while (queue.length > 0 && !stopped) {
      const next = queue.shift();
      if (!next) break;
      backgroundReads.push(Date.now());
      if (next.entry) staleReads.push(Date.now());
      try {
        // One try: the next round picks up what this one could not.
        store(scope, next.slug, await readDetail(next.slug, 1));
      } catch (error) {
        if (error instanceof ApiError && error.status === 429) {
          stopped = true;
          backoffUntil = Math.max(
            backoffUntil,
            Date.now() + (error.retryAfter ?? 30) * 1000,
          );
        }
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(DETAIL_CONCURRENCY, queue.length) }, worker),
  );
};
