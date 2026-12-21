import { describe, expect, it } from "vitest";
import { passwordProblem } from "./password-rule";
import { orderDate, orderStatusLabel } from "./order-words";

describe("passwordProblem", () => {
  it("accepts what the server accepts: 8+, both cases, a number", () => {
    expect(passwordProblem("Perfume2026")).toBeNull();
  });

  it("names the first thing missing", () => {
    expect(passwordProblem("Ab1")).toBe("Use at least 8 characters.");
    expect(passwordProblem("perfume2026")).toBe("Use both capital and small letters.");
    expect(passwordProblem("PERFUME2026")).toBe("Use both capital and small letters.");
    expect(passwordProblem("PerfumeShop")).toBe("Add at least one number.");
  });
});

describe("orderStatusLabel", () => {
  it("says each status in a shopper's words", () => {
    expect(orderStatusLabel("new")).toBe("Received");
    expect(orderStatusLabel("processing")).toBe("Being prepared");
    expect(orderStatusLabel("ready_for_delivery")).toBe("Ready for delivery");
  });

  it("shows a status it does not know without underscores", () => {
    expect(orderStatusLabel("on_hold")).toBe("on hold");
  });
});

describe("orderDate", () => {
  it("writes the day the same on every device", () => {
    expect(orderDate("2026-12-21T09:30:00")).toBe("21 Dec 2026");
  });

  it("is empty for a missing or broken date", () => {
    expect(orderDate(null)).toBe("");
    expect(orderDate("not a date")).toBe("");
  });
});
