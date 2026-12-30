import { describe, expect, it } from "vitest";
import { beginsWithinOneTypo, withinOneTypo } from "@/utils/typo";

describe("withinOneTypo", () => {
  it.each([
    ["the same", "vanilla", "vanilla"],
    ["missing", "vanila", "vanilla"],
    ["missing at the start", "anilla", "vanilla"],
    ["missing at the end", "vanill", "vanilla"],
    ["extra", "vanillla", "vanilla"],
    ["changed", "vanylla", "vanilla"],
    ["changed at the end", "vanille", "vanilla"],
    ["swapped", "vanlila", "vanilla"],
    ["swapped at the start", "avnilla", "vanilla"],
  ])("one letter %s: %s ~ %s", (_, a, b) => {
    expect(withinOneTypo(a, b)).toBe(true);
    expect(withinOneTypo(b, a)).toBe(true);
  });

  it.each([
    ["vanila", "vanille"],
    ["vanla", "vanilla"],
    ["rose", "rouge"],
    ["amber", "ambrette"],
  ])("two or more apart: %s, %s", (a, b) => {
    expect(withinOneTypo(a, b)).toBe(false);
  });
});

describe("beginsWithinOneTypo", () => {
  it("compares with the start of a longer word", () => {
    expect(beginsWithinOneTypo("vanilq", "vanilla")).toBe(true);
    expect(beginsWithinOneTypo("goddse", "goddess")).toBe(true);
    expect(beginsWithinOneTypo("vaxilq", "vanilla")).toBe(false);
  });
});
