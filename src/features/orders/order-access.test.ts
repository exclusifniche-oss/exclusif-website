import { describe, expect, it } from "vitest";
import { orderLink, pruneOrderAccess } from "./order-access";

const DAY = 24 * 60 * 60 * 1000;

describe("order access on this device", () => {
  it("keeps the newest ten orders of the last sixty days", () => {
    const now = 100 * DAY;
    const saved = Object.fromEntries(
      Array.from({ length: 12 }, (_, i) => [`ORD-${i}`, { key: `k${i}`, savedAt: now - i * DAY }]),
    );
    saved["ORD-old"] = { key: "old", savedAt: now - 61 * DAY };
    const kept = pruneOrderAccess(saved, now);
    expect(Object.keys(kept)).toHaveLength(10);
    expect(kept["ORD-0"]).toBeDefined();
    expect(kept["ORD-10"]).toBeUndefined();
    expect(kept["ORD-old"]).toBeUndefined();
  });

  it("links to the order's own page, with its key when there is one", () => {
    expect(orderLink("https://exclusifniche.co.tz/", "ORD-000123", "a b")).toBe(
      "https://exclusifniche.co.tz/order-confirmation/ORD-000123?key=a%20b",
    );
    expect(orderLink("https://exclusifniche.co.tz", "ORD-000123")).toBe("https://exclusifniche.co.tz/order-confirmation/ORD-000123");
  });
});
