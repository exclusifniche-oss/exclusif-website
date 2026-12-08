import { describe, expect, it } from "vitest";
import {
  formatTzs,
  generalMessage,
  orderMessage,
  pickWhatsAppPhone,
  productMessage,
  toWhatsAppNumber,
  whatsappUrl,
} from "@/features/whatsapp/whatsapp";

describe("whatsapp", () => {
  it("prices in shillings", () => {
    expect(formatTzs(85000)).toBe("TSh 85,000");
    expect(formatTzs(1250000.4)).toBe("TSh 1,250,000");
  });

  it("uses only the phone labelled WhatsApp", () => {
    expect(
      pickWhatsAppPhone([
        { label: "Shop", value: "0711 000 000" },
        { label: "WhatsApp orders", value: "0718 123 456" },
      ]),
    ).toBe("0718 123 456");
    expect(pickWhatsAppPhone([{ label: "Shop", value: "0711 000 000" }])).toBe(
      "",
    );
  });

  it("turns a local number into wa.me's international digits", () => {
    expect(toWhatsAppNumber("0718 123 456")).toBe("255718123456");
    expect(toWhatsAppNumber("+255 718-123-456")).toBe("255718123456");
    expect(toWhatsAppNumber("00255718123456")).toBe("255718123456");
    expect(toWhatsAppNumber("718123456")).toBe("255718123456");
    expect(toWhatsAppNumber("")).toBeNull();
    expect(toWhatsAppNumber("12345")).toBeNull();
  });

  const bag = {
    shopName: "Zuriè",
    productName: "Brown Leather Saddle Bag",
    price: "TSh 396,999",
    quantity: 1,
    url: "https://zurie.co.tz/shop/brown-leather-saddle-bag",
  };
  const order = {
    shopName: "Zuriè",
    orderNumber: "ORD-000123",
    items: [
      { name: "Saddle Bag", quantity: 2, variant: "Brown" },
      { name: "Tote", quantity: 1 },
    ],
    total: "TSh 190,000",
  };

  it("prefills professional English by default (the site's language)", () => {
    expect(productMessage(bag)).toBe(
      "Hello Zuriè, I'm interested in the Brown Leather Saddle Bag (TSh 396,999): https://zurie.co.tz/shop/brown-leather-saddle-bag. Is it available?",
    );
    expect(productMessage({ ...bag, variant: "Brown", quantity: 2 })).toBe(
      "Hello Zuriè, I'm interested in the Brown Leather Saddle Bag (Brown, quantity 2, TSh 396,999): https://zurie.co.tz/shop/brown-leather-saddle-bag. Is it available?",
    );
    expect(generalMessage("Zuriè", "your handbags")).toBe(
      "Hello Zuriè, I'd like to ask about your handbags.",
    );
    expect(orderMessage(order)).toBe(
      "Hello Zuriè, I've just placed order ORD-000123 (Saddle Bag (Brown) ×2, Tote ×1), total TSh 190,000. Could you confirm it?",
    );
  });

  it("keeps Swahili ready for when the site offers it", () => {
    expect(productMessage({ ...bag, variant: "Brown", quantity: 2 }, "sw")).toBe(
      "Habari Zuriè, ninapenda Brown Leather Saddle Bag (Brown) — TSh 396,999. Idadi: 2. https://zurie.co.tz/shop/brown-leather-saddle-bag",
    );
    expect(generalMessage("Zuriè", "mikoba yenu", "sw")).toBe(
      "Habari Zuriè, nina swali kuhusu mikoba yenu.",
    );
    expect(orderMessage(order, "sw")).toBe(
      "Habari Zuriè, nimeweka oda ORD-000123 — Saddle Bag (Brown) ×2, Tote ×1 — jumla TSh 190,000.",
    );
  });

  it("builds the wa.me link", () => {
    expect(whatsappUrl("255718123456", "Habari & karibu")).toBe(
      "https://wa.me/255718123456?text=Habari%20%26%20karibu",
    );
  });
});
