import { describe, expect, it } from "vitest";
import {
  RECENTLY_VIEWED_KEY,
  pushRecent,
  readRecent,
  recordRecentlyViewed,
} from "./use-recently-viewed";

const memory = () => {
  const store = new Map<string, string>();
  return {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    store,
  };
};

describe("recently viewed", () => {
  it("puts the newest first, without repeats, at most six", () => {
    let list: string[] = [];
    for (const slug of ["a", "b", "c", "a", "d", "e", "f", "g"])
      list = pushRecent(list, slug);
    expect(list).toEqual(["g", "f", "e", "d", "a", "c"]);
  });

  it("remembers through storage", () => {
    const storage = memory();
    recordRecentlyViewed("one", storage);
    recordRecentlyViewed("two", storage);
    expect(readRecent(storage)).toEqual(["two", "one"]);
  });

  it("never throws: blocked storage, broken JSON, no browser", () => {
    const blocked = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
    };
    expect(() => recordRecentlyViewed("x", blocked)).not.toThrow();
    expect(readRecent(blocked)).toEqual([]);
    const broken = memory();
    broken.setItem(RECENTLY_VIEWED_KEY, "{not json");
    expect(readRecent(broken)).toEqual([]);
    broken.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(["ok", 7, null, ""]));
    expect(readRecent(broken)).toEqual(["ok"]);
    expect(readRecent(null)).toEqual([]);
  });
});
