import { describe, expect, it } from "vitest";
import {
  findPaymentMethod,
  findTransactionCode,
  paymentFieldsFromMessage,
} from "./payment-message";

const LIMITS = { reference: 100, note: 500 };

describe("the payment box: the transaction code", () => {
  it("reads M-Pesa's code from the start of its message, in either language", () => {
    expect(
      findTransactionCode(
        "CL45HG7XYZ Confirmed. Tsh150,000.00 paid to ZURIE SHOP on 27/12/26 at 10:15 AM. New M-Pesa balance is Tsh12,000.00.",
      ),
    ).toBe("CL45HG7XYZ");
    expect(
      findTransactionCode(
        "CL45HG7XYZ Imethibitishwa. Umelipa Tsh150,000.00 kwa ZURIE SHOP. Salio jipya la M-Pesa ni Tsh12,000.00",
      ),
    ).toBe("CL45HG7XYZ");
  });

  it("reads a labelled code: TxnId, Trans ID, Kumbukumbu, Muamala, Ref", () => {
    expect(
      findTransactionCode(
        "Umetuma TSh 150,000 kwa ZURIE. TxnId: 9876543210123. Salio TSh 5,000. Mixx by Yas",
      ),
    ).toBe("9876543210123");
    expect(
      findTransactionCode(
        "Trans ID: MP230512.1234.A12345. You have sent TSh 150,000 to 0712345678. Airtel Money",
      ),
    ).toBe("MP230512.1234.A12345");
    expect(
      findTransactionCode(
        "Malipo yamekamilika. Kumbukumbu no. 7HB2K9QW1 HaloPesa",
      ),
    ).toBe("7HB2K9QW1");
    expect(findTransactionCode("Muamala ID: AB12CD34EF, kiasi 150,000")).toBe(
      "AB12CD34EF",
    );
    expect(findTransactionCode("CRDB: Ref: FT2336112345. Amount 150,000")).toBe(
      "FT2336112345",
    );
  });

  it("takes a code typed on its own, in capitals", () => {
    expect(findTransactionCode("  cl45hg7xyz ")).toBe("CL45HG7XYZ");
    expect(findTransactionCode("123456789")).toBe("123456789");
  });

  it("finds nothing where there is no code", () => {
    expect(findTransactionCode("")).toBeNull();
    expect(findTransactionCode("I paid by bank this morning")).toBeNull();
    expect(findTransactionCode("Ref: Payment for my bag")).toBeNull();
  });
});

describe("the payment box: what was paid with", () => {
  it("names the one service the message names", () => {
    expect(findPaymentMethod("… New M-Pesa balance is Tsh12,000", [])).toBe(
      "M-Pesa",
    );
    expect(findPaymentMethod("Airtel Money: Trans ID MP2305…", [])).toBe(
      "Airtel Money",
    );
  });

  it("picks the shop's own name for that service", () => {
    expect(
      findPaymentMethod("Salio jipya la M-Pesa ni Tsh12,000", [
        "Vodacom M-Pesa",
        "CRDB Bank",
      ]),
    ).toBe("Vodacom M-Pesa");
    expect(
      findPaymentMethod("Tigo Pesa: umetuma TSh 150,000", [
        "Mixx by Yas (Tigo Pesa)",
        "Airtel Money",
      ]),
    ).toBe("Mixx by Yas (Tigo Pesa)");
    expect(
      findPaymentMethod("paid via lipa namba", ["Lipa Namba", "NMB"]),
    ).toBe("Lipa Namba");
  });

  it("leaves it to the shopper when the message names none, or two", () => {
    expect(
      findPaymentMethod("CL45HG7XYZ", ["M-Pesa", "Airtel Money"]),
    ).toBeNull();
    expect(
      findPaymentMethod("Umetuma kutoka Tigo Pesa kwenda M-Pesa 0754…", [
        "M-Pesa",
        "Tigo Pesa",
      ]),
    ).toBeNull();
  });
});

describe("the payment box: what is sent", () => {
  it("sends the code as the reference and the message as the note", () => {
    const sms =
      "CL45HG7XYZ Confirmed. Tsh150,000.00 paid to ZURIE SHOP. New M-Pesa balance is Tsh12,000.00.";
    expect(paymentFieldsFromMessage(sms, LIMITS)).toEqual({
      reference: "CL45HG7XYZ",
      note: sms,
    });
  });

  it("sends a code typed alone with no note", () => {
    expect(paymentFieldsFromMessage(" cl45hg7xyz ", LIMITS)).toEqual({
      reference: "CL45HG7XYZ",
      note: "",
    });
  });

  it("keeps to the server's lengths when no code is found", () => {
    const words = "I paid by bank this morning ".repeat(30);
    const fields = paymentFieldsFromMessage(words, LIMITS);
    expect(fields.reference.length).toBeLessThanOrEqual(100);
    expect(fields.reference.startsWith("I paid by bank")).toBe(true);
    expect(fields.note.length).toBe(500);
  });

  it("sends nothing for an empty box", () => {
    expect(paymentFieldsFromMessage("   ", LIMITS)).toEqual({
      reference: "",
      note: "",
    });
  });
});
