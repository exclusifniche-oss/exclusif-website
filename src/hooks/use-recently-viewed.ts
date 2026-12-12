import { useEffect, useState } from "react";

/**
 * The fragrances a shopper opened lately, newest first, kept in their own
 * browser (localStorage). Storage can be full, blocked or private: every
 * touch is wrapped so the shop never breaks over it.
 */
export const RECENTLY_VIEWED_KEY = "exclusif-recently-viewed";
export const RECENTLY_VIEWED_MAX = 6;

/** `slug` moved to the front, without repeats, at most `max` long. */
export const pushRecent = (
  list: string[],
  slug: string,
  max = RECENTLY_VIEWED_MAX,
): string[] => [slug, ...list.filter((s) => s !== slug)].slice(0, max);

export const readRecent = (
  storage: Pick<Storage, "getItem"> | null = safeStorage(),
): string[] => {
  try {
    const parsed: unknown = JSON.parse(
      storage?.getItem(RECENTLY_VIEWED_KEY) ?? "[]",
    );
    return Array.isArray(parsed)
      ? parsed
          .filter((s): s is string => typeof s === "string" && s.length > 0)
          .slice(0, RECENTLY_VIEWED_MAX)
      : [];
  } catch {
    return [];
  }
};

export const recordRecentlyViewed = (
  slug: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null = safeStorage(),
) => {
  try {
    storage?.setItem(
      RECENTLY_VIEWED_KEY,
      JSON.stringify(pushRecent(readRecent(storage), slug)),
    );
  } catch {
    // Full or blocked storage: nothing is remembered, nothing breaks.
  }
};

function safeStorage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    return null;
  }
}

/** The list after the page has mounted (null before, so the server's HTML matches). */
export const useRecentlyViewed = (exclude?: string): string[] | null => {
  const [slugs, setSlugs] = useState<string[] | null>(null);
  useEffect(() => setSlugs(readRecent()), []);
  return slugs ? slugs.filter((s) => s !== exclude) : null;
};
