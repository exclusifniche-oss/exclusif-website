import { describe, expect, it } from "vitest";
import { governingLawOf, operatorOf, retentionOf } from "./legal-identity";

describe("legal identity", () => {
  it("names the business with whatever of its identity it filled in", () => {
    expect(
      operatorOf("Zurie", {
        businessName: "Zurie Ltd",
        tin: "123-456-789",
        address: "Plot 4, Dar es Salaam",
      }),
    ).toBe("Zurie Ltd (TIN 123-456-789), at Plot 4, Dar es Salaam");
    expect(
      operatorOf("Zurie", { businessName: "", tin: " ", address: "" }),
    ).toBe("Zurie");
    expect(operatorOf("Zurie")).toBe("Zurie");
  });

  it("answers to Tanzanian law unless the business is registered elsewhere", () => {
    expect(governingLawOf({ countryCode: "TZ" })).toContain("Tanzania");
    expect(governingLawOf()).toContain("Tanzania");
    expect(governingLawOf({ countryCode: "KE" })).not.toContain("Tanzania");
    expect(retentionOf({ countryCode: "tz" })).toContain("five years");
    expect(retentionOf({ countryCode: "KE" })).not.toContain("five years");
  });
});
