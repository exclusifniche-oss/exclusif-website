import { describe, expect, it } from "vitest";
import { ApiError } from "@/services/api/client";
import type { PaymentMethod } from "@/types/content";
import {
  amountText,
  chosenMethod,
  confirmationStatus,
  OTHER_METHOD,
  parseAmount,
  paymentMethodChoices,
  paymentMethodDetail,
  isPaidUp,
  paymentPanelMode,
  proofErrors,
  proofFormProblems,
  type ProofForm,
} from "./pay-first";

const method = (overrides: Partial<PaymentMethod>): PaymentMethod => ({
  kind: "bank",
  provider: "Bank A",
  accountName: "The Shop Ltd",
  accountNumber: "0150 1234",
  branch: "",
  ...overrides,
});

const form = (overrides: Partial<ProofForm> = {}): ProofForm => ({
  message: "QX12AB Confirmed. Tsh385,000.00 sent to THE SHOP",
  method: "Bank A",
  amount: "385000",
  hasProof: false,
  ...overrides,
});

describe("paymentMethodChoices", () => {
  it("offers each provider once, in the business's order", () => {
    expect(
      paymentMethodChoices([
        method({ provider: "Bank A" }),
        method({ provider: "Network B", kind: "mobile" }),
        method({ provider: "bank a ", accountNumber: "999" }),
        method({ provider: "" }),
      ]),
    ).toEqual(["Bank A", "Network B"]);
  });

  it("offers nothing when the business lists no way to pay", () => {
    expect(paymentMethodChoices([])).toEqual([]);
  });
});

describe("paymentMethodDetail", () => {
  it("names the account, and the branch for a bank only", () => {
    expect(paymentMethodDetail(method({ branch: "City" }))).toBe("The Shop Ltd · Branch: City");
    expect(paymentMethodDetail(method({ kind: "mobile", branch: "City" }))).toBe("The Shop Ltd");
    expect(paymentMethodDetail(method({ accountName: "", branch: "" }))).toBe("");
  });
});

describe("isPaidUp", () => {
  it("counts below half a cent as paid, as the server does", () => {
    expect(isPaidUp(0)).toBe(true);
    expect(isPaidUp(0.004)).toBe(true);
    expect(isPaidUp(0.005)).toBe(false);
    expect(isPaidUp(25000)).toBe(false);
  });
});

describe("paymentPanelMode", () => {
  const owed = { payFirst: true, orderStatus: "new", outstanding: 385000, sent: 0 };

  it("offers the form while the order owes money", () => {
    expect(paymentPanelMode(owed)).toBe("pay");
    expect(paymentPanelMode({ ...owed, orderStatus: "confirmed", sent: 2 })).toBe("pay");
  });

  it("shows nothing while pay first is off, or on a cancelled or refunded order nothing was sent for", () => {
    expect(paymentPanelMode({ ...owed, payFirst: false })).toBe("hidden");
    expect(paymentPanelMode({ ...owed, orderStatus: "cancelled" })).toBe("hidden");
    expect(paymentPanelMode({ ...owed, orderStatus: "refunded" })).toBe("hidden");
  });

  it("on a cancelled order something was sent for, shows what was sent and no form", () => {
    expect(paymentPanelMode({ ...owed, orderStatus: "cancelled", sent: 1 })).toBe("closed");
    expect(paymentPanelMode({ ...owed, orderStatus: "refunded", outstanding: 0, sent: 2 })).toBe("closed");
  });

  it("once paid, shows only what was sent — or nothing if nothing was", () => {
    expect(paymentPanelMode({ ...owed, outstanding: 0, sent: 1 })).toBe("history");
    expect(paymentPanelMode({ ...owed, outstanding: 0.004, sent: 1 })).toBe("history");
    expect(paymentPanelMode({ ...owed, outstanding: 0, sent: 0 })).toBe("hidden");
  });
});

describe("amounts", () => {
  it("reads typed amounts with or without thousands commas", () => {
    expect(parseAmount("385,000")).toBe(385000);
    expect(parseAmount(" 385000.5 ")).toBe(385000.5);
    expect(parseAmount("")).toBeNaN();
    expect(parseAmount("12abc")).toBeNaN();
    expect(parseAmount("-5")).toBeNaN();
    expect(parseAmount("1.234")).toBeNaN();
  });

  it("starts the box at what is owed, without needless decimals", () => {
    expect(amountText(385000)).toBe("385000");
    expect(amountText(385000.5)).toBe("385000.50");
    expect(amountText(-3)).toBe("0");
  });
});

describe("proofFormProblems", () => {
  it("passes the message alone, and a photo without one", () => {
    expect(proofFormProblems(form())).toEqual({});
    expect(proofFormProblems(form({ message: "", hasProof: true }))).toEqual({});
  });

  it("needs the message, its code or a photo", () => {
    expect(proofFormProblems(form({ message: " " })).message).toBe(
      "Paste the payment message or type its code — or add a photo of the receipt.",
    );
  });

  it("needs how they paid; Other needs it typed", () => {
    expect(proofFormProblems(form({ method: "" })).method).toBeTruthy();
    expect(proofFormProblems(form({ method: chosenMethod({ method: OTHER_METHOD, otherMethod: "" }) })).method).toBeTruthy();
    expect(chosenMethod({ method: OTHER_METHOD, otherMethod: " Cash deposit " })).toBe("Cash deposit");
    expect(chosenMethod({ method: "Bank A", otherMethod: "ignored" })).toBe("Bank A");
  });

  it("needs an amount above nothing, and keeps to the server's limits", () => {
    expect(proofFormProblems(form({ amount: "0" })).amount).toBeTruthy();
    expect(proofFormProblems(form({ amount: "abc" })).amount).toBeTruthy();
    expect(proofFormProblems(form({ method: "x".repeat(81) })).method).toBeTruthy();
  });
});

describe("confirmationStatus", () => {
  it("says where a proof stands in plain words", () => {
    expect(confirmationStatus({ status: "pending", reason: null })).toEqual({ label: "Waiting to be checked", tone: "muted", reason: null });
    expect(confirmationStatus({ status: "approved", reason: null }).label).toBe("Payment confirmed");
    expect(confirmationStatus({ status: "rejected", reason: " Not received. " })).toEqual({ label: "Not confirmed", tone: "error", reason: "Not received." });
    expect(confirmationStatus({ status: "rejected", reason: null }).reason).toBeNull();
  });
});

describe("proofErrors", () => {
  it("puts the server's field messages beside their fields", () => {
    const error = new ApiError("x", { reference: ["Give the transaction reference, or a photo of the receipt."], amount: ["Too much."] }, 422);
    expect(proofErrors(error)).toEqual({
      fields: { message: "Give the transaction reference, or a photo of the receipt.", amount: "Too much." },
      form: null,
    });
    // The note is read from the same box: its message shows there too, the first one kept.
    const both = new ApiError("x", { reference: ["Too long."], note: ["Note too long."] }, 422);
    expect(proofErrors(both).fields).toEqual({ message: "Too long." });
  });

  it("says an order-wide refusal in one line", () => {
    const error = new ApiError("Order ORD-1 is already paid.", { order: ["Order ORD-1 is already paid."] }, 422);
    expect(proofErrors(error)).toEqual({ fields: {}, form: "Order ORD-1 is already paid." });
    const honeypot = new ApiError("We could not verify this submission. Reload the page and try again.", undefined, 422);
    expect(proofErrors(honeypot).form).toBe("We could not verify this submission. Reload the page and try again.");
  });

  it("explains a link that no longer opens the order, someone else's order and too many tries", () => {
    expect(proofErrors(new ApiError("Not found", undefined, 404)).form).toMatch(/could not find this order\. Open it again from your order link/);
    expect(proofErrors(new ApiError("Forbidden", undefined, 403)).form).toMatch(/another account/);
    expect(proofErrors(new ApiError("Too Many Attempts.", undefined, 429)).form).toMatch(/Too many tries/);
    expect(proofErrors(new Error("offline")).form).toMatch(/connection/);
  });
});
