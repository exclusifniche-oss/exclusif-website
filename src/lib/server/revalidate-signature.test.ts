import { describe, expect, it } from "vitest";
import {
  signRevalidation,
  verifyRevalidation,
} from "@/lib/server/revalidate-signature";

describe("revalidation signature", () => {
  const secret = "shared-secret";
  const now = 1_800_000_000;
  const timestamp = String(now);
  const signature = signRevalidation(secret, timestamp, "exclusifniche.co.tz");

  it("accepts Hawili's signature for this domain", () => {
    expect(
      verifyRevalidation({
        secret,
        timestamp,
        domain: "exclusifniche.co.tz",
        signature,
        nowSeconds: now,
      }),
    ).toBe(true);
  });

  it("refuses a wrong secret, another domain, an old request or no secret", () => {
    const base = {
      timestamp,
      domain: "exclusifniche.co.tz",
      signature,
      nowSeconds: now,
    };
    expect(verifyRevalidation({ ...base, secret: "other" })).toBe(false);
    expect(verifyRevalidation({ ...base, secret, domain: "evil.test" })).toBe(
      false,
    );
    expect(
      verifyRevalidation({ ...base, secret, nowSeconds: now + 3600 }),
    ).toBe(false);
    expect(verifyRevalidation({ ...base, secret: undefined })).toBe(false);
  });
});
