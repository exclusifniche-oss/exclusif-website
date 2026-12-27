import { describe, expect, it } from "vitest";
import {
  buildProofFormData,
  normalizeOrderPayments,
  normalizePaymentConfirmation,
  type PaymentProofInput,
} from "./payment-confirmation.service";

const guard = { referralNote: "", formElapsedMs: 4200 };

const input = (overrides: Partial<PaymentProofInput> = {}): PaymentProofInput => ({
  method: " M-Pesa ",
  reference: " QX12AB ",
  amount: 385000,
  note: "",
  proof: null,
  access: { email: "guest@example.com" },
  ...overrides,
});

describe("normalizePaymentConfirmation", () => {
  it("keeps the server's shape, numbers as numbers and nulls as nulls", () => {
    expect(
      normalizePaymentConfirmation({
        id: "7",
        status: "rejected",
        method: "Bank A",
        reference: null,
        amount: "385000.00",
        submittedAt: "2026-12-24T09:00:00+03:00",
        reviewedAt: "2026-12-24T10:00:00+03:00",
        reason: "No such payment reached us.",
        amountReceived: null,
      }),
    ).toEqual({
      id: 7,
      status: "rejected",
      method: "Bank A",
      reference: null,
      amount: 385000,
      submittedAt: "2026-12-24T09:00:00+03:00",
      reviewedAt: "2026-12-24T10:00:00+03:00",
      reason: "No such payment reached us.",
      amountReceived: null,
    });
  });

  it("reads an approved amount, and an unknown status as waiting", () => {
    const approved = normalizePaymentConfirmation({ id: 1, status: "approved", amount: 100, amountReceived: "90.5" });
    expect(approved.amountReceived).toBe(90.5);
    expect(normalizePaymentConfirmation({ id: 2, status: "odd" }).status).toBe("pending");
  });

  it("fills what is missing", () => {
    expect(normalizePaymentConfirmation(undefined)).toEqual({
      id: 0,
      status: "pending",
      method: "",
      reference: null,
      amount: 0,
      submittedAt: null,
      reviewedAt: null,
      reason: null,
      amountReceived: null,
    });
  });
});

describe("normalizeOrderPayments", () => {
  it("reads the outstanding amount and the list, newest first as sent", () => {
    const payments = normalizeOrderPayments(
      { orderNumber: "ORD-1", outstanding: "120000", confirmations: [{ id: 2, status: "pending" }, { id: 1, status: "rejected" }] },
      "ORD-1",
    );
    expect(payments.outstanding).toBe(120000);
    expect(payments.confirmations.map((c) => c.id)).toEqual([2, 1]);
    expect(payments.orderStatus).toBeNull();
    expect(normalizeOrderPayments({ orderStatus: "cancelled" }, "ORD-1").orderStatus).toBe("cancelled");
  });

  it("answers an empty list and nothing owed when the server leaves them out", () => {
    expect(normalizeOrderPayments({}, "ORD-2")).toEqual({ orderNumber: "ORD-2", orderStatus: null, outstanding: 0, confirmations: [] });
    expect(normalizeOrderPayments({ outstanding: -5, confirmations: null }, "ORD-3").outstanding).toBe(0);
  });
});

describe("buildProofFormData", () => {
  it("sends the fields trimmed, the amount in TZS, the email and the bot-guard fields", () => {
    const body = buildProofFormData(input({ note: " Paid from my sister's phone " }), guard);
    expect(body.get("method")).toBe("M-Pesa");
    expect(body.get("reference")).toBe("QX12AB");
    expect(body.get("amount")).toBe("385000");
    expect(body.get("note")).toBe("Paid from my sister's phone");
    expect(body.get("email")).toBe("guest@example.com");
    expect(body.get("referralNote")).toBe("");
    expect(body.get("formElapsedMs")).toBe("4200");
    expect(body.has("proof")).toBe(false);
  });

  it("leaves blanks out, so a photo alone is enough", () => {
    const proof = new File([new Uint8Array([1, 2, 3])], "receipt.webp", { type: "image/webp" });
    const body = buildProofFormData(input({ reference: "  ", note: "", access: {}, proof }), guard);
    expect(body.has("reference")).toBe(false);
    expect(body.has("note")).toBe(false);
    expect(body.has("email")).toBe(false);
    const sent = body.get("proof");
    expect(sent).toBeInstanceOf(File);
    expect((sent as File).name).toBe("receipt.webp");
    expect((sent as File).size).toBe(3);
  });

  it("sends no email for a signed-in shopper's own order", () => {
    expect(buildProofFormData(input({ access: { email: "" } }), guard).has("email")).toBe(false);
  });

  it("sends the order's key instead of the email when it has one", () => {
    const body = buildProofFormData(input({ access: { key: " k3y ", email: "guest@example.com" } }), guard);
    expect(body.get("key")).toBe("k3y");
    expect(body.has("email")).toBe(false);
  });
});
