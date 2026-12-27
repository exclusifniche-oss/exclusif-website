type Entry = { data: unknown; expiresAt: number; loadedAt: number };

const stores = new Map<string, Map<string, Entry>>();

const MAX_ENTRIES_PER_NAMESPACE = 200;

export const DEFAULT_TTL_MS = 60_000;

export const storefrontTtlMs = (): number => {
  const configured = Number(process.env.STOREFRONT_CACHE_SECONDS);
  return Number.isFinite(configured) && configured >= 0
    ? configured * 1000
    : DEFAULT_TTL_MS;
};

const BUILD_KEY = "\u0000build";

/**
 * Whose reads these are: the shop host the request came for (so two shops
 * served from one process never share), a fixed key at build time, or null
 * in the browser (nothing is cached there).
 */
export const cacheScope = async (): Promise<string | null> => {
  if (typeof window !== "undefined") return null;
  try {
    const { headers } = await import("next/headers");
    const incoming = await headers();
    const host = incoming.get("x-forwarded-host") ?? incoming.get("host");
    return host ? host.split(",")[0].trim().toLowerCase() : null;
  } catch {
    return BUILD_KEY;
  }
};

const storeFor = (namespace: string): Map<string, Entry> => {
  const existing = stores.get(namespace);
  if (existing) return existing;
  const created = new Map<string, Entry>();
  stores.set(namespace, created);
  return created;
};

export const cachedPublicRead = async <T>(
  namespace: string,
  key: string,
  load: () => Promise<T>,
  ttlMs: number = storefrontTtlMs(),
  /**
   * How long THIS answer may be kept, when it depends on what came back —
   * a catalogue still missing details is kept briefly, so it fills in soon.
   */
  ttlFor?: (data: T) => number,
): Promise<T> => {
  const scope = await cacheScope();
  if (scope === null || ttlMs <= 0) return load();

  const store = storeFor(namespace);
  const cacheKey = `${scope}\u0000${key}`;
  const now = Date.now();
  const hit = store.get(cacheKey);
  if (hit && hit.expiresAt > now) return hit.data as T;

  let data: T;
  try {
    data = await load();
  } catch (error) {
    if (hit) return hit.data as T;
    throw error;
  }

  store.delete(cacheKey);
  while (store.size >= MAX_ENTRIES_PER_NAMESPACE) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
  store.set(cacheKey, {
    data,
    expiresAt: now + (ttlFor ? Math.min(ttlMs, ttlFor(data)) : ttlMs),
    loadedAt: now,
  });

  return data;
};

export const stableKey = (query: Record<string, unknown>): string =>
  JSON.stringify(
    Object.keys(query)
      .filter((key) => query[key] !== undefined)
      .sort()
      .map((key) => [key, query[key]]),
  );

export const resetPublicReadCache = () => stores.clear();

/**
 * Marks a namespace's reads stale, so the next one loads again — but keeps
 * them, so a load that fails still answers with what was there.
 */
export const expirePublicRead = (namespace: string, notBeforeMs = 0) => {
  for (const entry of stores.get(namespace)?.values() ?? []) {
    entry.expiresAt = Math.min(entry.expiresAt, entry.loadedAt + notBeforeMs);
  }
};

/**
 * Every namespace's reads stale at once (Hawili said something changed):
 * the next page reads again, and a read that fails — a 429 — still answers
 * with what was there, instead of with nothing. A read younger than
 * `notBeforeMs` stays until then: Hawili sends this on every stock
 * movement, and a busy shop must not re-read its catalogue at each one.
 */
export const expireAllPublicReads = (notBeforeMs = 0) => {
  for (const namespace of stores.keys()) expirePublicRead(namespace, notBeforeMs);
};
