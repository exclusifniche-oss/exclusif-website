import { describe, expect, it } from "vitest";
import {
  DURATION_MS,
  MAX_STEPS,
  RISE_PX,
  STAGGER_MS,
  staggerDelays,
} from "./timing";

describe("entry motion timing", () => {
  it("rises 8–12px, cascades at most 60ms apart and stays short", () => {
    expect(RISE_PX).toBeGreaterThanOrEqual(8);
    expect(RISE_PX).toBeLessThanOrEqual(12);
    expect(STAGGER_MS).toBeLessThanOrEqual(60);
    expect(DURATION_MS).toBeLessThanOrEqual(500);
  });

  it("delays each arrival one step after the one before", () => {
    expect(staggerDelays(4)).toEqual([0, 60, 120, 180]);
    expect(staggerDelays(0)).toEqual([]);
  });

  it("never makes the last of a long batch wait more than six steps", () => {
    const delays = staggerDelays(20);
    expect(delays).toHaveLength(20);
    expect(Math.max(...delays)).toBe(MAX_STEPS * STAGGER_MS);
  });
});
