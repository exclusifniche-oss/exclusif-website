import { describe, expect, it } from "vitest";
import { normalizeCheckout, normalizePaymentMethods, normalizeSettings } from "./content.service";

describe("checkout settings: pay first", () => {
  it("is off, with no ways to pay, when HawiliERP says nothing", () => {
    expect(normalizeCheckout(undefined)).toEqual({
      guestCheckout: true,
      giftWrap: { enabled: false, fee: 0 },
      payFirst: false,
      paymentMethods: [],
    });
    expect(normalizeSettings({}).checkout.payFirst).toBe(false);
    expect(normalizeSettings({ checkout: { guestCheckout: true } }).checkout.paymentMethods).toEqual([]);
  });

  it("is on only when it says true", () => {
    expect(normalizeCheckout({ payFirst: true }).payFirst).toBe(true);
    expect(normalizeCheckout({ payFirst: "true" as unknown as boolean }).payFirst).toBe(false);
  });

  it("shows no way to pay while pay first is off, whatever is sent", () => {
    const checkout = normalizeCheckout({
      payFirst: false,
      paymentMethods: [{ kind: "mobile", provider: "M-Pesa", accountName: "Shop", accountNumber: "0700 000 000", branch: null }],
    });
    expect(checkout.paymentMethods).toEqual([]);
  });

  it("keeps the ways to pay while pay first is on, blanks as empty text", () => {
    const checkout = normalizeCheckout({
      payFirst: true,
      paymentMethods: [
        { kind: "bank", provider: "Bank A", accountName: "The Shop Ltd", accountNumber: " 0150 1234 ", branch: "City" },
        { kind: "mobile", provider: "Network B", accountName: null, accountNumber: "0700 000 000", branch: null },
      ],
    });
    expect(checkout.paymentMethods).toEqual([
      { kind: "bank", provider: "Bank A", accountName: "The Shop Ltd", accountNumber: "0150 1234", branch: "City" },
      { kind: "mobile", provider: "Network B", accountName: "", accountNumber: "0700 000 000", branch: "" },
    ]);
  });

  it("treats a missing list as none", () => {
    expect(normalizeCheckout({ payFirst: true }).paymentMethods).toEqual([]);
    expect(normalizeCheckout({ payFirst: true, paymentMethods: null }).paymentMethods).toEqual([]);
  });
});

describe("normalizePaymentMethods", () => {
  it("reads an unknown kind as a bank, and leaves out entries with nothing to pay to", () => {
    expect(
      normalizePaymentMethods([
        { kind: "card", provider: "Bank C", accountNumber: "123" },
        { kind: "mobile", provider: "Network D", accountNumber: "  " },
        { provider: "Bank E" },
        null as unknown as { provider: string },
      ]),
    ).toEqual([{ kind: "bank", provider: "Bank C", accountName: "", accountNumber: "123", branch: "" }]);
  });

  it("answers [] for anything that is not a list", () => {
    expect(normalizePaymentMethods(undefined)).toEqual([]);
    expect(normalizePaymentMethods({} as unknown as [])).toEqual([]);
  });
});
