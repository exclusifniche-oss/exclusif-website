import { describe, expect, it, beforeEach } from "vitest";
import {
  cachedPublicRead,
  expireAllPublicReads,
  resetPublicReadCache,
  stableKey,
} from "@/services/api/ssr-cache";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

describe("stableKey", () => {
  it("does not depend on the order the options were written in", () => {
    expect(stableKey({ featured: true, pageSize: 8 })).toBe(
      stableKey({ pageSize: 8, featured: true }),
    );
  });

  it("ignores options that are undefined, as the API does", () => {
    expect(stableKey({ featured: true, category: undefined })).toBe(
      stableKey({ featured: true }),
    );
  });

  it("keeps different queries apart", () => {
    expect(stableKey({ featured: true })).not.toBe(
      stableKey({ featured: false }),
    );
  });
});

describe("cachedPublicRead", () => {
  beforeEach(() => resetPublicReadCache());

  it("loads once while the entry is fresh", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };

    expect(await cachedPublicRead("ns", "k", load, 10_000)).toBe(1);
    expect(await cachedPublicRead("ns", "k", load, 10_000)).toBe(1);
    expect(calls).toBe(1);
  });

  it("loads again once the entry has expired", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };

    expect(await cachedPublicRead("ns", "k", load, 5)).toBe(1);
    await sleep(15);
    expect(await cachedPublicRead("ns", "k", load, 5)).toBe(2);
  });

  it("caches nothing when the lifetime is zero", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };

    await cachedPublicRead("ns", "k", load, 0);
    await cachedPublicRead("ns", "k", load, 0);
    expect(calls).toBe(2);
  });

  it("keeps namespaces and keys apart", async () => {
    await cachedPublicRead("products", "a", async () => "products-a", 10_000);
    await cachedPublicRead("products", "b", async () => "products-b", 10_000);
    await cachedPublicRead("categories", "a", async () => "cats-a", 10_000);

    const unreachable = async () => {
      throw new Error("should have been cached");
    };
    expect(await cachedPublicRead("products", "a", unreachable, 10_000)).toBe(
      "products-a",
    );
    expect(await cachedPublicRead("products", "b", unreachable, 10_000)).toBe(
      "products-b",
    );
    expect(await cachedPublicRead("categories", "a", unreachable, 10_000)).toBe(
      "cats-a",
    );
  });

  it("serves the stale entry when a refresh fails", async () => {
    await cachedPublicRead("ns", "k", async () => "first", 5);
    await sleep(15);

    const failing = async (): Promise<string> => {
      throw new Error("API down");
    };
    expect(await cachedPublicRead("ns", "k", failing, 5)).toBe("first");
  });

  it("throws when the first load fails, so callers keep their error path", async () => {
    const failing = async (): Promise<string> => {
      throw new Error("API down");
    };
    await expect(cachedPublicRead("ns", "k", failing, 10_000)).rejects.toThrow(
      "API down",
    );
  });

  it("does not cache a failure", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      if (calls === 1) throw new Error("API down");
      return "second try";
    };

    await expect(cachedPublicRead("ns", "k", load, 10_000)).rejects.toThrow();
    expect(await cachedPublicRead("ns", "k", load, 10_000)).toBe("second try");
  });
});

describe("expireAllPublicReads", () => {
  beforeEach(() => resetPublicReadCache());

  it("makes every read due, but keeps one younger than the floor", async () => {
    let calls = 0;
    const load = async () => {
      calls += 1;
      return calls;
    };
    await cachedPublicRead("a", "k", load, 60_000);

    expireAllPublicReads(10_000);
    expect(await cachedPublicRead("a", "k", load, 60_000)).toBe(1);

    expireAllPublicReads();
    expect(await cachedPublicRead("a", "k", load, 60_000)).toBe(2);
  });

  it("answers with the last read when the new one fails", async () => {
    await cachedPublicRead("a", "k", async () => "kept", 60_000);
    expireAllPublicReads();
    expect(
      await cachedPublicRead("a", "k", async () => {
        throw new Error("429");
      }, 60_000),
    ).toBe("kept");
  });
});
