import { afterEach, describe, expect, it, vi } from "vitest";

const load = async (vars: Record<string, string | undefined>) => {
  vi.resetModules();
  for (const [key, value] of Object.entries(vars)) vi.stubEnv(key, value as string);
  return import("./env");
};

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("tracking IDs", () => {
  it("is off with neither ID", async () => {
    const { tracking, hasTracking } = await load({
      NEXT_PUBLIC_GA4_ID: "",
      NEXT_PUBLIC_GA_ID: "",
      NEXT_PUBLIC_META_PIXEL_ID: "",
    });
    expect(tracking).toEqual({ ga4Id: null, metaPixelId: null });
    expect(hasTracking).toBe(false);
  });

  it("reads GA4 (or its older name) and the Meta Pixel", async () => {
    const both = await load({ NEXT_PUBLIC_GA4_ID: "G-ABC123XYZ", NEXT_PUBLIC_META_PIXEL_ID: "123456789012345" });
    expect(both.tracking).toEqual({ ga4Id: "G-ABC123XYZ", metaPixelId: "123456789012345" });
    const legacy = await load({ NEXT_PUBLIC_GA4_ID: "", NEXT_PUBLIC_GA_ID: "G-OLD1234", NEXT_PUBLIC_META_PIXEL_ID: "" });
    expect(legacy.tracking.ga4Id).toBe("G-OLD1234");
    expect(legacy.hasTracking).toBe(true);
  });

  it("refuses an ID that is not shaped like one, before it reaches a script", async () => {
    await expect(load({ NEXT_PUBLIC_GA4_ID: "G-1'); alert(1);//" })).rejects.toThrow(/NEXT_PUBLIC_GA4_ID/);
    await expect(load({ NEXT_PUBLIC_GA4_ID: "", NEXT_PUBLIC_META_PIXEL_ID: "12ab" })).rejects.toThrow(
      /NEXT_PUBLIC_META_PIXEL_ID/,
    );
  });
});
